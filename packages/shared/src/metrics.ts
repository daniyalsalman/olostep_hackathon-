import type { RecommendationStatus, Sentiment } from "./enums";

/**
 * Visibility metrics (Module 13, docs/MEASUREMENT_METHODOLOGY.md). Pure and reproducible: the
 * same observation rows always produce the same numbers. Rates are 0–1 with their sample sizes.
 * Failed calls are excluded from denominators; partial responses are counted separately.
 */

export const METRICS_VERSION = "metrics-1";
export const SMALL_SAMPLE_THRESHOLD = 30;

export interface EntityResult {
  key: string; // "target" or competitor id
  name: string;
  matchLevel?: string;
  mentioned: boolean;
  recommendationStatus: RecommendationStatus;
  sentiment: Sentiment;
  listPosition: number | null;
}

export interface MetricObservation {
  id: string;
  status: "success" | "partial" | "failed";
  provider: string;
  mode: string;
  cohort: string;
  category: string;
  promptId: string;
  promptText: string;
  runId: string | null;
  observedAt: string;
  classified: boolean;
  target: EntityResult | null;
  competitors: EntityResult[];
  citationDomains: { domain: string; sourceType: string; competitorId?: string | null }[];
}

export interface Rate {
  value: number | null;
  count: number;
  sample: number;
}

const rate = (count: number, sample: number): Rate => ({
  value: sample ? count / sample : null,
  count,
  sample,
});

export interface VisibilityMetrics {
  version: string;
  sample: { valid: number; partial: number; failed: number; unclassified: number; small: boolean };
  mentionRate: Rate;
  recommendationRate: Rate;
  shortlistRate: Rate;
  negativeRate: Rate;
  shareOfVoice: Rate;
  topThreePresence: Rate;
  averagePosition: { value: number | null; sample: number };
  sentiment: Record<"positive" | "neutral" | "mixed" | "negative", number> & { sample: number };
  /** Web-grounded responses only; target domain vs third-party sources kept apart. */
  citationCoverage: { targetDomain: Rate; anyCitation: Rate };
}

/** Valid = not failed and classified. */
export function validObservations(rows: MetricObservation[]) {
  return rows.filter((r) => r.status !== "failed" && r.classified && r.target);
}

export function computeMetrics(rows: MetricObservation[]): VisibilityMetrics {
  const valid = validObservations(rows);
  const n = valid.length;
  const mentioned = valid.filter((r) => r.target!.mentioned);
  const positions = valid
    .map((r) => r.target!.listPosition)
    .filter((p): p is number => typeof p === "number");
  // Share of voice: each tracked entity at most once per response.
  let totalMentions = 0;
  for (const r of valid) {
    totalMentions +=
      (r.target!.mentioned ? 1 : 0) + r.competitors.filter((c) => c.mentioned).length;
  }
  const grounded = valid.filter((r) => r.mode === "web_grounded");
  const sentiment = { positive: 0, neutral: 0, mixed: 0, negative: 0 };
  for (const r of mentioned) {
    const s = r.target!.sentiment;
    if (s in sentiment) sentiment[s as keyof typeof sentiment]++;
  }
  const status = (s: RecommendationStatus) =>
    valid.filter((r) => r.target!.recommendationStatus === s).length;
  return {
    version: METRICS_VERSION,
    sample: {
      valid: n,
      partial: valid.filter((r) => r.status === "partial").length,
      failed: rows.filter((r) => r.status === "failed").length,
      unclassified: rows.filter((r) => r.status !== "failed" && !r.classified).length,
      small: n < SMALL_SAMPLE_THRESHOLD,
    },
    mentionRate: rate(mentioned.length, n),
    recommendationRate: rate(status("recommended"), n),
    shortlistRate: rate(status("shortlisted"), n),
    negativeRate: rate(status("negative_mention"), n),
    shareOfVoice: rate(mentioned.length, totalMentions),
    topThreePresence: rate(positions.filter((p) => p <= 3).length, n),
    averagePosition: {
      value: positions.length ? positions.reduce((a, b) => a + b, 0) / positions.length : null,
      sample: positions.length,
    },
    sentiment: { ...sentiment, sample: mentioned.length },
    citationCoverage: {
      targetDomain: rate(
        grounded.filter((r) => r.citationDomains.some((c) => c.sourceType === "business")).length,
        grounded.length,
      ),
      anyCitation: rate(
        grounded.filter((r) => r.citationDomains.length > 0).length,
        grounded.length,
      ),
    },
  };
}

export function groupBy<T>(rows: T[], key: (r: T) => string) {
  const out = new Map<string, T[]>();
  for (const r of rows) {
    const k = key(r);
    const list = out.get(k);
    if (list) list.push(r);
    else out.set(k, [r]);
  }
  return out;
}

/** Same metrics for each competitor, over exactly the same responses as the target. */
export function competitorMetrics(rows: MetricObservation[]) {
  const valid = validObservations(rows);
  const names = new Map<string, string>();
  for (const r of valid) for (const c of r.competitors) names.set(c.key, c.name);
  const totalMentions = valid.reduce(
    (sum, r) =>
      sum + (r.target!.mentioned ? 1 : 0) + r.competitors.filter((c) => c.mentioned).length,
    0,
  );
  return [...names]
    .map(([key, name]) => {
      const results = valid.map((r) => ({ r, c: r.competitors.find((c) => c.key === key) }));
      const measured = results.filter((x) => x.c);
      const mentions = measured.filter((x) => x.c!.mentioned).length;
      return {
        key,
        name,
        mentionRate: rate(mentions, measured.length),
        recommendationRate: rate(
          measured.filter((x) => x.c!.recommendationStatus === "recommended").length,
          measured.length,
        ),
        shareOfVoice: rate(mentions, totalMentions),
        /** Responses where target and this competitor co-occur (Metric 8). */
        overlap: rate(
          measured.filter((x) => x.c!.mentioned && x.r.target!.mentioned).length,
          measured.length,
        ),
      };
    })
    .sort((a, b) => (b.shareOfVoice.value ?? 0) - (a.shareOfVoice.value ?? 0));
}

/** Per-prompt results: is the business visible for each question, and who appears instead. */
export function promptPerformance(rows: MetricObservation[]) {
  const valid = validObservations(rows);
  return [...groupBy(valid, (r) => r.promptId)]
    .map(([promptId, list]) => {
      const first = list[0]!;
      const rivals = new Map<string, number>();
      for (const r of list)
        for (const c of r.competitors)
          if (c.mentioned) rivals.set(c.name, (rivals.get(c.name) ?? 0) + 1);
      return {
        promptId,
        promptText: first.promptText,
        category: first.category,
        cohort: first.cohort,
        mentionRate: rate(list.filter((r) => r.target!.mentioned).length, list.length),
        recommendationRate: rate(
          list.filter((r) => r.target!.recommendationStatus === "recommended").length,
          list.length,
        ),
        competitorsMentioned: [...rivals]
          .sort((a, b) => b[1] - a[1])
          .map(([name, count]) => ({ name, count })),
      };
    })
    .sort((a, b) => (a.mentionRate.value ?? 0) - (b.mentionRate.value ?? 0));
}

/** Most-cited domains across valid responses, with their relation to the business. */
export function topCitedDomains(rows: MetricObservation[], limit = 15) {
  const counts = new Map<string, { domain: string; sourceType: string; responses: number }>();
  for (const r of validObservations(rows)) {
    for (const d of new Map(r.citationDomains.map((c) => [c.domain, c])).values()) {
      const cur = counts.get(d.domain) ?? {
        domain: d.domain,
        sourceType: d.sourceType,
        responses: 0,
      };
      cur.responses++;
      counts.set(d.domain, cur);
    }
  }
  return [...counts.values()].sort((a, b) => b.responses - a.responses).slice(0, limit);
}
