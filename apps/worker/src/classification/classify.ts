import type {
  CitationClassification,
  ClassificationContext,
  EntityClassification,
} from "@avp/database";
import {
  domainOf,
  type EntityMatchLevel,
  type RecommendationStatus,
  type Sentiment,
} from "@avp/shared";

/**
 * Deterministic classification (Modules 10–12, stage A). Versioned so that historical data can be
 * reprocessed when rules change. Every label carries the excerpt and the rule that produced it.
 * Contextual LLM classification (stage B) can later refine low-confidence results.
 */
export const CLASSIFIER_VERSION = "deterministic-1";
export const CLASSIFIER_METHOD = "deterministic";

const RECOMMEND_CUES = [
  "recommend",
  "best",
  "top choice",
  "top pick",
  "highly rated",
  "highly regarded",
  "excellent",
  "great option",
  "great choice",
  "go-to",
  "stands out",
  "standout",
  "leading",
  "trusted",
  "well-known for",
  "popular choice",
  "worth considering",
  "you should consider",
  "i'd suggest",
  "i would suggest",
  "a strong choice",
  "top-rated",
  "top rated",
];
const NEGATIVE_CUES = [
  "avoid",
  "poor",
  "complaint",
  "complaints",
  "bad review",
  "negative review",
  "not recommend",
  "wouldn't recommend",
  "would not recommend",
  "overpriced",
  "scam",
  "worst",
  "unreliable",
  "lawsuit",
  "rude",
  "disappointing",
  "issues with",
  "problems with",
];
const POSITIVE_WORDS = [
  "excellent",
  "great",
  "friendly",
  "professional",
  "reliable",
  "trusted",
  "affordable",
  "quality",
  "highly rated",
  "recommended",
  "experienced",
  "modern",
  "praised",
  "positive",
  "best",
];
const NEGATIVE_WORDS = [
  "poor",
  "bad",
  "expensive",
  "overpriced",
  "rude",
  "slow",
  "complaints",
  "unreliable",
  "negative",
  "disappointing",
  "worst",
  "avoid",
  "issues",
  "problems",
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const norm = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();

interface Identity {
  names: { value: string; level: EntityMatchLevel }[];
  domains: string[];
}

interface Match {
  index: number;
  level: EntityMatchLevel;
}

/** Word-boundary matches of names and domains; strongest level wins per position. */
export function findMentions(text: string, id: Identity): Match[] {
  const t = norm(text);
  const out: Match[] = [];
  for (const d of id.domains) {
    const re = new RegExp(`(?<![a-z0-9-])${escape(d)}(?![a-z0-9-])`, "g");
    for (const m of t.matchAll(re)) out.push({ index: m.index, level: "exact" });
  }
  for (const n of id.names) {
    const v = norm(n.value).trim();
    if (v.length < 2) continue;
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${escape(v)}(?![\\p{L}\\p{N}])`, "gu");
    for (const m of t.matchAll(re)) out.push({ index: m.index, level: n.level });
  }
  return out.sort((a, b) => a.index - b.index);
}

const RANK: Record<EntityMatchLevel, number> = {
  exact: 5,
  verified_alias: 4,
  strong_contextual: 3,
  weak_contextual: 2,
  ambiguous: 1,
  not_matched: 0,
};

/** Splits into sentences while keeping offsets, so excerpts point at the original text. */
function sentenceAt(text: string, index: number) {
  const start = Math.max(
    text.lastIndexOf(".", index - 1),
    text.lastIndexOf("\n", index - 1),
    text.lastIndexOf("!", index - 1),
    text.lastIndexOf("?", index - 1),
  );
  const ends = [".", "\n", "!", "?"].map((c) => text.indexOf(c, index)).filter((i) => i >= 0);
  const end = ends.length ? Math.min(...ends) + 1 : text.length;
  return text.slice(start + 1, end).trim();
}

/** Explicit numbered-list position of the line containing `index`, or null. */
export function listPositionAt(
  text: string,
  index: number,
): { numbered: number | null; bulleted: boolean } {
  const lineStart = text.lastIndexOf("\n", index - 1) + 1;
  // Walk back to the start of the list item (items can wrap over several lines).
  const line = text.slice(
    lineStart,
    text.indexOf("\n", index) === -1 ? undefined : text.indexOf("\n", index),
  );
  const numbered = /^\s*(?:\*\*)?(\d{1,2})[.)]\s+/.exec(line);
  if (numbered) return { numbered: Number(numbered[1]), bulleted: false };
  return { numbered: null, bulleted: /^\s*[-*•]\s+/.test(line) };
}

function hasCue(sentence: string, cues: string[]) {
  const s = norm(sentence);
  return cues.find((c) => s.includes(c)) ?? null;
}

function sentimentOf(sentences: string[]): Sentiment {
  let pos = 0;
  let neg = 0;
  for (const raw of sentences) {
    const s = norm(raw);
    pos += POSITIVE_WORDS.filter((w) => s.includes(w)).length;
    neg += NEGATIVE_WORDS.filter((w) => s.includes(w)).length;
  }
  if (pos && neg) return "mixed";
  if (pos) return "positive";
  if (neg) return "negative";
  return "neutral";
}

export function classifyEntity(
  answer: string,
  entity: {
    type: "target" | "competitor";
    competitorId: string | null;
    name: string;
    identity: Identity;
  },
): EntityClassification {
  const base = {
    entityType: entity.type,
    competitorId: entity.competitorId,
    entityName: entity.name,
  };
  const matches = findMentions(answer, entity.identity);
  if (!matches.length) {
    return {
      ...base,
      matchLevel: "not_matched",
      mentioned: false,
      mentionCount: 0,
      recommendationStatus: "not_mentioned",
      sentiment: "unknown",
      listPosition: null,
      excerpt: null,
      reason: "No name, alias or domain of this entity appears in the answer.",
      confidence: 0.9,
    };
  }
  const best = matches.reduce((a, b) => (RANK[b.level] > RANK[a.level] ? b : a));
  const first = matches[0]!;
  const sentences = [...new Set(matches.map((m) => sentenceAt(answer, m.index)))];
  const excerpt = (sentences[0] ?? "").slice(0, 400);
  const position = listPositionAt(answer, first.index);
  const sentiment = sentimentOf(sentences);

  if (best.level === "ambiguous") {
    return {
      ...base,
      matchLevel: "ambiguous",
      mentioned: false,
      mentionCount: matches.length,
      recommendationStatus: "ambiguous",
      sentiment: "unknown",
      listPosition: null,
      excerpt,
      reason: "Only a short or generic alias matched; the reference may be to another entity.",
      confidence: 0.4,
    };
  }

  const negative = sentences.map((s) => hasCue(s, NEGATIVE_CUES)).find(Boolean);
  const positive = sentences.map((s) => hasCue(s, RECOMMEND_CUES)).find(Boolean);
  let status: RecommendationStatus;
  let reason: string;
  let confidence: number;
  if (negative) {
    status = "negative_mention";
    reason = `Mentioned with negative wording ("${negative}").`;
    confidence = 0.75;
  } else if (positive) {
    status = "recommended";
    reason = `Mentioned with recommending wording ("${positive}")${position.numbered ? ` at position ${position.numbered} of a numbered list` : ""}.`;
    confidence = 0.8;
  } else if (position.numbered || position.bulleted) {
    status = "shortlisted";
    reason = `Listed as one of several options${position.numbered ? ` (item ${position.numbered})` : ""} without explicit recommendation.`;
    confidence = 0.7;
  } else {
    status = "neutral_mention";
    reason = "Mentioned without recommending or negative wording.";
    confidence = 0.65;
  }
  if (best.level !== "exact") confidence -= 0.1;
  return {
    ...base,
    matchLevel: best.level,
    mentioned: true,
    mentionCount: matches.length,
    recommendationStatus: status,
    sentiment,
    listPosition: position.numbered,
    excerpt,
    reason,
    confidence: Math.max(0.1, Math.round(confidence * 100) / 100),
  };
}

/** Aliases of 3 characters or fewer are treated as ambiguous (Module 10 stage C). */
function aliasLevel(alias: string, verified: boolean): EntityMatchLevel {
  if (alias.trim().length <= 3) return "ambiguous";
  return verified ? "verified_alias" : "weak_contextual";
}

export function targetIdentity(ctx: ClassificationContext): Identity {
  const domains = [ctx.target.website, ...ctx.target.domains]
    .map((d) => domainOf(d))
    .filter((d): d is string => !!d);
  return {
    names: [
      { value: ctx.target.name, level: "exact" },
      ...ctx.target.aliases.map((a) => ({
        value: a.alias,
        level: aliasLevel(a.alias, a.verified),
      })),
    ],
    domains: [...new Set(domains)],
  };
}

export function competitorIdentity(c: ClassificationContext["competitors"][number]): Identity {
  return {
    names: [
      { value: c.name, level: "exact" },
      ...c.aliases.map((a) => ({ value: a, level: aliasLevel(a, true) })),
    ],
    domains: c.domain ? [c.domain] : [],
  };
}

export function normalizeCitationUrl(raw: string): string | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    u.hash = "";
    u.hostname = u.hostname.toLowerCase().replace(/^www\./, "");
    for (const k of [...u.searchParams.keys()]) {
      if (/^utm_|^(fbclid|gclid|ref|source)$/i.test(k)) u.searchParams.delete(k);
    }
    u.protocol = "https:";
    return u.toString().replace(/\/$/, "");
  } catch {
    return null;
  }
}

export function classifyCitations(
  raw: Array<Record<string, unknown>>,
  ctx: ClassificationContext,
): CitationClassification[] {
  const target = targetIdentity(ctx).domains;
  const seen = new Set<string>();
  const out: CitationClassification[] = [];
  for (const c of raw) {
    const url = typeof c.url === "string" ? c.url : null;
    const normalizedUrl = url ? normalizeCitationUrl(url) : null;
    const domain = domainOf(normalizedUrl);
    if (!url || !normalizedUrl || !domain || seen.has(normalizedUrl)) continue;
    seen.add(normalizedUrl);
    const matches = (d: string) => domain === d || domain.endsWith(`.${d}`);
    const competitor = ctx.competitors.find((r) => r.domain && matches(r.domain));
    out.push({
      url,
      normalizedUrl,
      domain,
      title: typeof c.title === "string" ? c.title.slice(0, 500) : null,
      sourceType: target.some(matches) ? "business" : competitor ? "competitor" : "third_party",
      competitorId: competitor?.id ?? null,
      position: out.length + 1,
    });
  }
  return out;
}

export function classifyObservation(
  answer: string,
  citations: Array<Record<string, unknown>>,
  ctx: ClassificationContext,
) {
  const entities = [
    classifyEntity(answer, {
      type: "target",
      competitorId: null,
      name: ctx.target.name,
      identity: targetIdentity(ctx),
    }),
    ...ctx.competitors.map((c) =>
      classifyEntity(answer, {
        type: "competitor",
        competitorId: c.id,
        name: c.name,
        identity: competitorIdentity(c),
      }),
    ),
  ];
  return { entities, citations: classifyCitations(citations, ctx) };
}
