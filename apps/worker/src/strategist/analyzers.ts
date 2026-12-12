import type { StrategistInput } from "@avp/database";
import {
  competitorMetrics,
  computeMetrics,
  groupBy,
  type MetricObservation,
  type StrategistCategory,
  type StrategistEffort,
  type StrategistPriority,
} from "@avp/shared";

const MIN_INDEPENDENT_RUNS = 2;
const MAX_EVIDENCE_PER_RECOMMENDATION = 6;
const MIN_COMPETITOR_RECOMMENDATION_RATE = 0.5;
const MAX_TARGET_MENTION_RATE = 0.25;
const MIN_COMPETITOR_CITATION_RATE = 0.5;
const MAX_TARGET_CITATION_RATE = 0.25;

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

function percentage(value: number) {
  return `${Math.round(value * 100)}%`;
}

function eligibleObservations(input: StrategistInput) {
  return input.observations.filter(
    (row) =>
      row.status === "success" &&
      row.classified &&
      row.runId !== null &&
      row.cohort === "non_branded" &&
      row.target !== null &&
      row.target.matchLevel !== "ambiguous",
  );
}

function groupKey(row: MetricObservation) {
  return `${row.promptId}:${row.provider}:${row.mode}`;
}

function independentRunCount(rows: MetricObservation[]) {
  return new Set(rows.map((row) => row.runId).filter((runId) => runId !== null)).size;
}

function evidenceRows(rows: MetricObservation[], predicate: (row: MetricObservation) => boolean) {
  const latestPerRun = new Map<string, MetricObservation>();
  for (const row of rows) {
    if (!row.runId || !predicate(row)) continue;
    const current = latestPerRun.get(row.runId);
    if (!current || row.observedAt > current.observedAt) latestPerRun.set(row.runId, row);
  }
  return [...latestPerRun.values()]
    .sort((a, b) => b.observedAt.localeCompare(a.observedAt))
    .slice(0, MAX_EVIDENCE_PER_RECOMMENDATION);
}

function priorityFor(runCount: number, signalRate: number, targetRate: number): StrategistPriority {
  if (runCount >= 12 && signalRate >= 0.85 && targetRate <= 0.05) return "critical";
  if (runCount >= 6 && signalRate >= 0.7 && targetRate <= 0.15) return "high";
  return "medium";
}

function confidenceFor(runCount: number, signalRate: number, targetRate: number) {
  const runSignal = Math.min(runCount - MIN_INDEPENDENT_RUNS, 6) * 0.035;
  const metricContrast = Math.max(0, signalRate - targetRate) * 0.25;
  return Math.round(Math.min(0.9, 0.55 + runSignal + metricContrast) * 100) / 100;
}

function short(value: string, maxLength: number) {
  return value.length <= maxLength ? value : `${value.slice(0, maxLength - 1).trimEnd()}…`;
}

function analyzedFactRows(rows: MetricObservation[]) {
  return rows.filter((row) => row.target?.matchLevel !== "ambiguous");
}

function analyzeDiscoveryGaps(input: StrategistInput, rows: MetricObservation[]) {
  const candidates: StrategistCandidate[] = [];
  const segments = groupBy(rows, groupKey);
  for (const segmentRows of segments.values()) {
    const metricsRows = analyzedFactRows(segmentRows);
    if (independentRunCount(metricsRows) < MIN_INDEPENDENT_RUNS) continue;
    const prompt = segmentRows[0]!;
    const competitorIds = new Set(
      segmentRows.flatMap((row) => row.competitors.map((item) => item.key)),
    );
    for (const competitorId of competitorIds) {
      const pairedRows = metricsRows.filter((row) =>
        row.competitors.some((item) => item.key === competitorId),
      );
      const runCount = independentRunCount(pairedRows);
      if (runCount < MIN_INDEPENDENT_RUNS) continue;
      const targetMentionRate = computeMetrics(pairedRows).mentionRate.value;
      const competitor = competitorMetrics(pairedRows).find((item) => item.key === competitorId);
      const competitorRecommendationRate = competitor?.recommendationRate.value;
      if (
        targetMentionRate === null ||
        targetMentionRate === undefined ||
        competitorRecommendationRate === null ||
        competitorRecommendationRate === undefined ||
        targetMentionRate > MAX_TARGET_MENTION_RATE ||
        competitorRecommendationRate < MIN_COMPETITOR_RECOMMENDATION_RATE
      )
        continue;

      const competitorProfile = input.competitors.find((item) => item.id === competitorId);
      if (!competitorProfile) continue;
      const supportingRows = evidenceRows(pairedRows, (row) => {
        const entity = row.competitors.find((item) => item.key === competitorId);
        return row.target?.mentioned === false && entity?.recommendationStatus === "recommended";
      });
      if (independentRunCount(supportingRows) < MIN_INDEPENDENT_RUNS) continue;

      const sample = pairedRows.length;
      const evidence = supportingRows.map((row) => ({
        observationId: row.id,
        explanation: `The completed monitoring run classified ${competitorProfile.name} as recommended while the target was not mentioned.`,
      }));
      const targetPercent = percentage(targetMentionRate);
      const competitorPercent = percentage(competitorRecommendationRate);
      candidates.push({
        dedupKey: `discovery:${prompt.promptId}:${prompt.provider}:${prompt.mode}:${competitorId}`,
        title: short(`Review visibility for ${prompt.promptText}`, 240),
        description: `Across ${runCount} completed monitoring runs (${sample} classified responses) for “${prompt.promptText}” on ${prompt.provider} ${prompt.mode.replaceAll("_", "-")}, ${competitorProfile.name} was recommended in ${competitorPercent} of responses while ${input.business.name} was mentioned in ${targetPercent}.`,
        observedFact: `${competitorProfile.name} was explicitly classified as recommended and ${input.business.name} was omitted in ${supportingRows.length} linked responses across at least ${MIN_INDEPENDENT_RUNS} completed runs. The target mention rate was ${targetPercent}; the competitor recommendation rate was ${competitorPercent}.`,
        inference: `This repeated, segmented pattern may indicate a discovery gap for this prompt. It does not establish why the provider selected that business.`,
        suggestedActions: [
          `Review whether ${input.business.name}'s official site clearly describes the service and area relevant to this prompt.`,
          `Compare the linked classified answers and the visibility report before deciding on any content change.`,
        ],
        uncertainty: `Metrics use ${sample} classified responses from ${runCount} completed runs for one provider and mode. Classification can be imperfect, and this sample is not population-wide.`,
        category: "competitive_gap",
        priority: priorityFor(runCount, competitorRecommendationRate, targetMentionRate),
        effort: "medium",
        confidence: confidenceFor(runCount, competitorRecommendationRate, targetMentionRate),
        evidence,
      });
    }
  }
  return candidates;
}

function analyzeCitationGaps(input: StrategistInput, rows: MetricObservation[]) {
  const candidates: StrategistCandidate[] = [];
  const grounded = rows.filter((row) => row.mode === "web_grounded");
  for (const segmentRows of groupBy(grounded, groupKey).values()) {
    const metricsRows = analyzedFactRows(segmentRows);
    const targetCitationRate = computeMetrics(metricsRows).citationCoverage.targetDomain.value;
    if (targetCitationRate === null || targetCitationRate === undefined) continue;
    const prompt = segmentRows[0]!;
    const competitorIds = new Set(
      segmentRows.flatMap((row) =>
        row.citationDomains.flatMap((citation) =>
          citation.sourceType === "competitor" && citation.competitorId
            ? [citation.competitorId]
            : [],
        ),
      ),
    );
    for (const competitorId of competitorIds) {
      const citedRows = metricsRows.filter((row) =>
        row.citationDomains.some(
          (citation) =>
            citation.sourceType === "competitor" && citation.competitorId === competitorId,
        ),
      );
      const runCount = independentRunCount(citedRows);
      if (runCount < MIN_INDEPENDENT_RUNS || targetCitationRate > MAX_TARGET_CITATION_RATE)
        continue;
      const competitorCitationRate = citedRows.length / metricsRows.length;
      if (competitorCitationRate < MIN_COMPETITOR_CITATION_RATE) continue;

      const competitorProfile = input.competitors.find((item) => item.id === competitorId);
      if (!competitorProfile) continue;
      const supportingRows = evidenceRows(
        citedRows,
        (row) =>
          row.citationDomains.some(
            (citation) =>
              citation.sourceType === "competitor" && citation.competitorId === competitorId,
          ) && !row.citationDomains.some((citation) => citation.sourceType === "business"),
      );
      if (independentRunCount(supportingRows) < MIN_INDEPENDENT_RUNS) continue;

      const targetPercent = percentage(targetCitationRate);
      const competitorPercent = percentage(competitorCitationRate);
      candidates.push({
        dedupKey: `citations:${prompt.promptId}:${prompt.provider}:${prompt.mode}:${competitorId}`,
        title: short(`Review cited sources for ${prompt.promptText}`, 240),
        description: `Across ${runCount} completed grounded runs for “${prompt.promptText}” on ${prompt.provider}, ${competitorProfile.name}'s classified source was cited in ${competitorPercent} of responses while the verified business domain appeared in ${targetPercent}.`,
        observedFact: `${competitorProfile.name}'s domain was classified as a competitor citation in ${competitorPercent} of classified grounded responses. The verified business domain appeared in ${targetPercent}; it was absent in ${supportingRows.length} linked responses across at least ${MIN_INDEPENDENT_RUNS} completed runs.`,
        inference: `This may indicate that other classified sources are more visible in these grounded answers. Citation presence does not prove source influence or explain the answer.`,
        suggestedActions: [
          `Review whether ${input.business.name}'s verified site has clear, indexable information relevant to this prompt.`,
          `Inspect the linked citation records and visibility metrics before considering outreach or content changes.`,
        ],
        uncertainty: `Citation coverage uses ${metricsRows.length} classified grounded responses from ${runCount} completed runs. Citations are correlations, not proof of influence or a population-wide result.`,
        category: "citations",
        priority: priorityFor(runCount, competitorCitationRate, targetCitationRate),
        effort: "medium",
        confidence: confidenceFor(runCount, competitorCitationRate, targetCitationRate),
        evidence: supportingRows.map((row) => ({
          observationId: row.id,
          explanation: `The normalized citation classifier linked a source from ${competitorProfile.name} and no target-business source in this grounded answer.`,
        })),
      });
    }
  }
  return candidates;
}

export function analyzeStrategistEvidence(input: StrategistInput): StrategistAnalysis {
  const observations = eligibleObservations(input);
  const promptIds = new Set(observations.map((item) => item.promptId));
  const candidates = [
    ...analyzeDiscoveryGaps(input, observations),
    ...analyzeCitationGaps(input, observations),
  ];
  return {
    candidates,
    observationsConsidered: observations.length,
    promptsConsidered: promptIds.size,
  };
}
