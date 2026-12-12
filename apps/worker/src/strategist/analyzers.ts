import type { StrategistInput } from "@avp/database";
import type { StrategistCategory, StrategistEffort, StrategistPriority } from "@avp/shared";
import { z } from "zod";

const citationListSchema = z
  .array(z.object({ url: z.url() }).passthrough())
  .max(500)
  .catch([]);
const MIN_INDEPENDENT_RUNS = 2;
const MAX_EVIDENCE_PER_RECOMMENDATION = 6;

export interface StrategistCandidate {
  dedupKey: string;
  title: string;
  description: string;
  observedFact: string;
  inference: string;
  suggestedActions: string[];
  uncertainty: string;
  category: StrategistCategory;
  priority: StrategistPriority;
  effort: StrategistEffort;
  confidence: number;
  evidence: Array<{ observationId: string; explanation: string }>;
}

export interface StrategistAnalysis {
  candidates: StrategistCandidate[];
  observationsConsidered: number;
  promptsConsidered: number;
}

const phrasePattern = (value: string) => {
  const escaped = value.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!escaped) return null;
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}])`, "iu");
};

function containsPhrase(text: string, phrases: string[]) {
  return phrases.some((phrase) => {
    const pattern = phrasePattern(phrase);
    return pattern?.test(text) ?? false;
  });
}

function normalizedHost(raw: string): string | null {
  try {
    const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const url = new URL(candidate);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.hostname
      .toLowerCase()
      .replace(/^www\./, "")
      .replace(/\.$/, "");
  } catch {
    return null;
  }
}

function domainMatchesHost(host: string, domain: string) {
  return host === domain || host.endsWith(`.${domain}`);
}

function citationHosts(citations: unknown) {
  const parsed = citationListSchema.safeParse(citations);
  if (!parsed.success) return [];
  return parsed.data.flatMap((citation) => {
    const host = normalizedHost(citation.url);
    return host ? [host] : [];
  });
}

function distinctRuns<T extends { jobId: string; observedAt: Date }>(rows: T[]) {
  const byJob = new Map<string, T>();
  for (const row of rows) {
    const prior = byJob.get(row.jobId);
    if (!prior || row.observedAt > prior.observedAt) byJob.set(row.jobId, row);
  }
  return [...byJob.values()].sort(
    (left, right) => right.observedAt.getTime() - left.observedAt.getTime(),
  );
}

function priorityFor(runCount: number, providerCount: number): StrategistPriority {
  if (runCount >= 6 && providerCount >= 3) return "critical";
  if (runCount >= 4 && providerCount >= 2) return "high";
  return "medium";
}

function confidenceFor(runCount: number, providerCount: number) {
  const repeatedRunSignal = Math.min(runCount - MIN_INDEPENDENT_RUNS, 5) * 0.035;
  const providerSignal = Math.min(providerCount - 1, 3) * 0.04;
  return Math.round(Math.min(0.82, 0.55 + repeatedRunSignal + providerSignal) * 100) / 100;
}

function short(value: string, maxLength: number) {
  return value.length <= maxLength ? value : `${value.slice(0, maxLength - 1).trimEnd()}…`;
}

export function analyzeStrategistEvidence(input: StrategistInput): StrategistAnalysis {
  const candidates: StrategistCandidate[] = [];
  const businessAliases = [
    ...new Set(input.verifiedAliases.map((item) => item.trim()).filter(Boolean)),
  ];
  const eligibleObservations = input.observations.filter(
    (item) =>
      item.promptCohort === "non_branded" && item.promptVersion === item.currentPromptVersion,
  );
  const promptsById = new Map<string, (typeof eligibleObservations)[number]>();
  for (const observation of eligibleObservations)
    promptsById.set(observation.promptId, observation);

  const discoveryGroups = new Map<
    string,
    {
      prompt: (typeof eligibleObservations)[number];
      competitor: StrategistInput["competitors"][number];
      rows: typeof eligibleObservations;
    }
  >();
  for (const observation of eligibleObservations) {
    if (containsPhrase(observation.answerText, businessAliases)) continue;
    const matchedCompetitors = input.competitors.filter((item) =>
      containsPhrase(observation.answerText, [item.name, ...item.aliases]),
    );
    for (const competitor of matchedCompetitors) {
      const key = `${observation.promptId}:${competitor.id}`;
      const group = discoveryGroups.get(key) ?? { prompt: observation, competitor, rows: [] };
      group.rows.push(observation);
      discoveryGroups.set(key, group);
    }
  }

  for (const [key, group] of discoveryGroups) {
    const runs = distinctRuns(group.rows);
    if (runs.length < MIN_INDEPENDENT_RUNS) continue;
    const evidenceRows = runs.slice(0, MAX_EVIDENCE_PER_RECOMMENDATION);
    const providerCount = new Set(runs.map((item) => item.provider)).size;
    const service = group.prompt.promptServiceName ?? group.prompt.promptText;
    const evidence = evidenceRows.map((item) => ({
      observationId: item.id,
      explanation: `The response named tracked competitor ${group.competitor.name}; no verified business name or alias matched.`,
    }));
    candidates.push({
      dedupKey: `discovery:${key}`,
      title: short(`Review AI visibility for ${service}`, 240),
      description: `Across ${runs.length} separate monitoring jobs, responses to “${group.prompt.promptText}” named ${group.competitor.name} without naming ${input.business.name}.`,
      observedFact: `${group.competitor.name} was explicitly named and no verified ${input.business.name} name or alias was found in ${runs.length} successful answers to the same non-branded prompt.`,
      inference: `This repeated answer pattern may indicate a discovery gap for ${service}. It does not establish why the provider selected that business.`,
      suggestedActions: [
        `Review whether ${input.business.name}'s official site clearly describes ${group.prompt.promptServiceName ?? "this service"} and its relevant service area.`,
        `Compare the cited and uncited public evidence in the linked answers before choosing any content change.`,
      ],
      uncertainty: `The signal comes from ${runs.length} API-observed answers across ${providerCount} providers. It is not a population-wide ranking and literal name matching can miss unverified aliases.`,
      category: "competitive_gap",
      priority: priorityFor(runs.length, providerCount),
      effort: "medium",
      confidence: confidenceFor(runs.length, providerCount),
      evidence,
    });
  }

  const verifiedTargetDomains = input.verifiedDomains
    .map(normalizedHost)
    .filter((item): item is string => item !== null);
  if (verifiedTargetDomains.length > 0) {
    const citationGroups = new Map<
      string,
      {
        prompt: (typeof eligibleObservations)[number];
        competitor: StrategistInput["competitors"][number];
        rows: typeof eligibleObservations;
      }
    >();
    for (const observation of eligibleObservations) {
      if (
        observation.mode !== "web_grounded" ||
        (!observation.searchUsed && !observation.groundingUsed)
      )
        continue;
      const hosts = citationHosts(observation.citations);
      if (
        verifiedTargetDomains.some((domain) =>
          hosts.some((host) => domainMatchesHost(host, domain)),
        )
      )
        continue;
      const matchedCompetitors = input.competitors.filter((item) => {
        const domain = item.domain ? normalizedHost(item.domain) : null;
        return domain !== null && hosts.some((host) => domainMatchesHost(host, domain));
      });
      for (const competitor of matchedCompetitors) {
        const key = `${observation.promptId}:${competitor.id}`;
        const group = citationGroups.get(key) ?? { prompt: observation, competitor, rows: [] };
        group.rows.push(observation);
        citationGroups.set(key, group);
      }
    }

    for (const [key, group] of citationGroups) {
      const runs = distinctRuns(group.rows);
      if (runs.length < MIN_INDEPENDENT_RUNS) continue;
      const evidenceRows = runs.slice(0, MAX_EVIDENCE_PER_RECOMMENDATION);
      const providerCount = new Set(runs.map((item) => item.provider)).size;
      const targetDomainList = verifiedTargetDomains.join(", ");
      candidates.push({
        dedupKey: `citation:${key}`,
        title: short(`Review cited sources for ${group.prompt.promptText}`, 240),
        description: `In ${runs.length} separate grounded observations for “${group.prompt.promptText}”, a tracked competitor's domain was cited while the verified business domain was not.`,
        observedFact: `${group.competitor.name}'s tracked domain appeared in citations and none of ${targetDomainList} appeared in ${runs.length} successful grounded answers.`,
        inference: `This may indicate that relevant public sources are more visible in these answers than the business's official domain. A citation does not prove that it caused the recommendation.`,
        suggestedActions: [
          `Review whether ${input.business.name}'s verified site has a clear, indexable page for this prompt's service and location.`,
          `Inspect the linked answers and decide whether the cited source coverage is relevant before pursuing outreach or content changes.`,
        ],
        uncertainty: `The signal comes from ${runs.length} API-observed grounded answers across ${providerCount} providers. Citation presence does not establish source influence or represent every user's result.`,
        category: "citations",
        priority: priorityFor(runs.length, providerCount),
        effort: "medium",
        confidence: confidenceFor(runs.length, providerCount),
        evidence: evidenceRows.map((item) => ({
          observationId: item.id,
          explanation: `This grounded answer cited ${group.competitor.name}'s tracked domain and omitted the verified business domain.`,
        })),
      });
    }
  }

  return {
    candidates,
    observationsConsidered: eligibleObservations.length,
    promptsConsidered: promptsById.size,
  };
}
