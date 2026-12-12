import type { GeneratedPrompt, PromptGenerationInput } from "@avp/database";
import type { PromptCategory, PromptCohort } from "@avp/shared";

/**
 * Deterministic prompt generation (Module 07) from the business profile. Every prompt carries an
 * explainable priority built from named factors; it is NOT a search-volume estimate. LLM-assisted
 * generation (Phase 6) will add to this set through the same de-duplicated draft pipeline.
 */

export const MAX_PROMPTS = 40;

/** Commercial intent per category (0–1): how directly the answer leads to choosing a provider. */
const COMMERCIAL_INTENT: Record<PromptCategory, number> = {
  recommendation: 1,
  discovery: 0.9,
  location_discovery: 0.9,
  service_discovery: 0.9,
  product_discovery: 0.9,
  comparison: 0.8,
  alternatives: 0.8,
  pricing: 0.7,
  reputation_trust: 0.6,
  brand_research: 0.5,
  problem_solving: 0.4,
  informational: 0.2,
};

/** Non-branded prompts reveal whether AI recommends the business unprompted: higher value. */
const DISCOVERY_VALUE: Record<PromptCohort, number> = { non_branded: 1, branded: 0.4 };

const WEIGHTS = {
  commercialIntent: 0.35,
  serviceRelevance: 0.25,
  geographicRelevance: 0.2,
  discoveryValue: 0.2,
};

interface Draft {
  text: string;
  category: PromptCategory;
  cohort: PromptCohort;
  intent: string;
  location: string | null;
  serviceName: string | null;
}

export function normalizePromptText(text: string) {
  return text.trim().replace(/\s+/g, " ").toLowerCase();
}

function sentence(text: string) {
  const t = text.trim().replace(/\s+/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Quality gate: length, no unresolved placeholders, no emails or phone numbers. */
export function isAcceptablePrompt(text: string) {
  if (text.length < 8 || text.length > 300) return false;
  if (/[{}]|\b(undefined|null)\b/i.test(text)) return false;
  if (/\S+@\S+\.\S+/.test(text) || /\+?\d[\d\s().-]{7,}\d/.test(text)) return false;
  return true;
}

export function scorePrompt(d: Pick<Draft, "category" | "cohort" | "location" | "serviceName">) {
  const factors = {
    commercialIntent: COMMERCIAL_INTENT[d.category],
    serviceRelevance: d.serviceName ? 1 : 0.5,
    geographicRelevance: d.location ? 1 : 0.5,
    discoveryValue: DISCOVERY_VALUE[d.cohort],
  };
  const score =
    factors.commercialIntent * WEIGHTS.commercialIntent +
    factors.serviceRelevance * WEIGHTS.serviceRelevance +
    factors.geographicRelevance * WEIGHTS.geographicRelevance +
    factors.discoveryValue * WEIGHTS.discoveryValue;
  return { priority: Math.round(score * 100), factors };
}

export function generatePrompts(
  input: Omit<PromptGenerationInput, "jobId" | "jobStatus" | "workspaceId">,
) {
  const b = input.business;
  const name = b.name;
  const segment = (b.category ?? b.industry)?.toLowerCase() ?? null;
  const places = (input.cities.length ? input.cities : b.serviceAreas).slice(0, 2);
  const place = places[0] ?? null;
  const services = input.services.slice(0, 4);
  const products = input.products.slice(0, 3);
  const problems = (b.audience.customerProblems ?? []).slice(0, 3);
  const rivals = input.competitors.slice(0, 3);
  const drafts: Draft[] = [];
  const add = (d: Omit<Draft, "text"> & { text: string }) =>
    drafts.push({ ...d, text: sentence(d.text) });
  const nb = "non_branded" as const;
  const br = "branded" as const;

  for (const s of services) {
    const svc = s.toLowerCase();
    for (const p of places.length ? places : [null]) {
      const at = p ? ` in ${p}` : "";
      add({
        text: `best ${svc}${at}`,
        category: "service_discovery",
        cohort: nb,
        intent: "recommendation",
        location: p,
        serviceName: s,
      });
      add({
        text: `who offers ${svc}${p ? ` near ${p}` : ""}?`,
        category: "location_discovery",
        cohort: nb,
        intent: "find_provider",
        location: p,
        serviceName: s,
      });
    }
    add({
      text: `how much does ${svc} cost${place ? ` in ${place}` : ""}?`,
      category: "pricing",
      cohort: nb,
      intent: "price_check",
      location: place,
      serviceName: s,
    });
    add({
      text: `what should I look for when choosing a provider for ${svc}?`,
      category: "informational",
      cohort: nb,
      intent: "education",
      location: null,
      serviceName: s,
    });
    add({
      text: `is ${name} good for ${svc}?`,
      category: "brand_research",
      cohort: br,
      intent: "evaluate_brand",
      location: null,
      serviceName: s,
    });
  }
  for (const pr of products) {
    add({
      text: `what is the best ${pr.toLowerCase()}?`,
      category: "product_discovery",
      cohort: nb,
      intent: "recommendation",
      location: null,
      serviceName: pr,
    });
  }
  if (segment) {
    add({
      text: `can you recommend a good ${segment}${place ? ` in ${place}` : ""}?`,
      category: "recommendation",
      cohort: nb,
      intent: "recommendation",
      location: place,
      serviceName: null,
    });
    add({
      text: `top rated ${segment} companies${place ? ` in ${place}` : ""}`,
      category: "discovery",
      cohort: nb,
      intent: "shortlist",
      location: place,
      serviceName: null,
    });
  }
  for (const problem of problems) {
    add({
      text: `how can I solve ${problem.replace(/[.?!]+$/, "").toLowerCase()}?`,
      category: "problem_solving",
      cohort: nb,
      intent: "solve_problem",
      location: null,
      serviceName: null,
    });
  }
  add({
    text: `what are the best alternatives to ${name}?`,
    category: "alternatives",
    cohort: br,
    intent: "alternatives",
    location: null,
    serviceName: null,
  });
  add({
    text: `is ${name} trustworthy?`,
    category: "reputation_trust",
    cohort: br,
    intent: "trust",
    location: null,
    serviceName: null,
  });
  add({
    text: `what do customers say about ${name}?`,
    category: "reputation_trust",
    cohort: br,
    intent: "reviews",
    location: null,
    serviceName: null,
  });
  for (const r of rivals) {
    add({
      text: `${name} vs ${r}: which is better?`,
      category: "comparison",
      cohort: br,
      intent: "compare",
      location: null,
      serviceName: null,
    });
  }

  const seen = new Set<string>();
  const out: GeneratedPrompt[] = [];
  for (const d of drafts) {
    const key = normalizePromptText(d.text);
    if (seen.has(key) || !isAcceptablePrompt(d.text)) continue;
    seen.add(key);
    const { priority, factors } = scorePrompt(d);
    out.push({
      ...d,
      language: b.defaultLanguage,
      country: b.country,
      priority,
      priorityFactors: factors,
    });
  }
  return out.sort((a, b2) => b2.priority - a.priority).slice(0, MAX_PROMPTS);
}
