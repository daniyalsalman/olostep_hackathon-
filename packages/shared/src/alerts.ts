import { computeMetrics, groupBy, validObservations, type MetricObservation } from "./metrics";

/** Module 17 alert types. */
export const NOTIFICATION_TYPES = [
  "visibility_decline",
  "recommendation_decline",
  "competitor_visibility_increase",
  "prompt_omission",
  "new_competitor",
  "monitoring_completed",
  "monitoring_failed",
  "usage_limit_approached",
  "report_ready",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const NOTIFICATION_TYPE_LABELS: Record<NotificationType, string> = {
  visibility_decline: "Visibility decline",
  recommendation_decline: "Recommendation decline",
  competitor_visibility_increase: "Competitor visibility increase",
  prompt_omission: "Business dropped from a query",
  new_competitor: "New competitor discovered",
  monitoring_completed: "Monitoring completed",
  monitoring_failed: "Monitoring failed",
  usage_limit_approached: "Usage limit approached",
  report_ready: "Report ready",
};

/**
 * Delivery defaults when a user has no stored preference. Email is opt-in except for failures and
 * scheduled reports: a scheduled report exists to arrive by email, and users can turn it off.
 */
export const NOTIFICATION_DEFAULTS: Record<NotificationType, { inApp: boolean; email: boolean }> = {
  visibility_decline: { inApp: true, email: true },
  recommendation_decline: { inApp: true, email: false },
  competitor_visibility_increase: { inApp: true, email: false },
  prompt_omission: { inApp: true, email: false },
  new_competitor: { inApp: true, email: false },
  monitoring_completed: { inApp: true, email: false },
  monitoring_failed: { inApp: true, email: true },
  usage_limit_approached: { inApp: true, email: true },
  report_ready: { inApp: true, email: true },
};

/** Thresholds stop alerts on statistically meaningless fluctuations. */
export interface AlertThresholds {
  /** Minimum valid responses in BOTH runs of a segment before a change is reported. */
  minSample: number;
  /** Minimum absolute change in a rate (0.1 = 10 percentage points). */
  changePoints: number;
}
export const DEFAULT_ALERT_THRESHOLDS: AlertThresholds = { minSample: 20, changePoints: 0.1 };

export interface AlertCandidate {
  type: NotificationType;
  /** Stable per run and subject, so re-evaluation never notifies twice. */
  dedupKey: string;
  title: string;
  message: string;
  metadata: Record<string, string | number | null>;
}

const pts = (n: number) => `${Math.round(Math.abs(n) * 100)} points`;
const pct = (n: number) => `${Math.round(n * 100)}%`;
const seg = (key: string) => key.replace("|", ", ").replaceAll("_", "-");

/**
 * Compares a finished monitoring run with the previous comparable run (same configuration),
 * segment by segment (mode × cohort; never merged). Only changes at or above the thresholds, with
 * enough valid responses on both sides, become alerts. Changes are observations, not causes.
 */
export function detectRunAlerts(input: {
  businessName: string;
  runId: string;
  previousRunId: string;
  current: MetricObservation[];
  previous: MetricObservation[];
  thresholds: AlertThresholds;
}): AlertCandidate[] {
  const { thresholds: th } = input;
  const out: AlertCandidate[] = [];
  const prevBy = groupBy(input.previous, (r) => `${r.mode}|${r.cohort}`);
  for (const [key, rows] of groupBy(input.current, (r) => `${r.mode}|${r.cohort}`)) {
    const prevRows = prevBy.get(key);
    if (!prevRows) continue;
    const now = computeMetrics(rows);
    const before = computeMetrics(prevRows);
    const meta = { runId: input.runId, previousRunId: input.previousRunId, segment: key };
    const enough = now.sample.valid >= th.minSample && before.sample.valid >= th.minSample;
    const sampleNote = `(${before.sample.valid} → ${now.sample.valid} valid responses)`;

    if (enough) {
      const change = (now.mentionRate.value ?? 0) - (before.mentionRate.value ?? 0);
      if (change <= -th.changePoints)
        out.push({
          type: "visibility_decline",
          dedupKey: `visibility_decline:${input.runId}:${key}`,
          title: `${input.businessName} mention rate fell ${pts(change)}`,
          message: `In ${seg(key)} queries the mention rate went from ${pct(before.mentionRate.value ?? 0)} to ${pct(now.mentionRate.value ?? 0)} since the previous run ${sampleNote}.`,
          metadata: { ...meta, before: before.mentionRate.value, after: now.mentionRate.value },
        });
      const recChange =
        (now.recommendationRate.value ?? 0) - (before.recommendationRate.value ?? 0);
      if (recChange <= -th.changePoints)
        out.push({
          type: "recommendation_decline",
          dedupKey: `recommendation_decline:${input.runId}:${key}`,
          title: `${input.businessName} recommendation rate fell ${pts(recChange)}`,
          message: `In ${seg(key)} queries the recommendation rate went from ${pct(before.recommendationRate.value ?? 0)} to ${pct(now.recommendationRate.value ?? 0)} ${sampleNote}.`,
          metadata: {
            ...meta,
            before: before.recommendationRate.value,
            after: now.recommendationRate.value,
          },
        });

      // Competitors measured on the same responses in both runs.
      const rivalRate = (list: MetricObservation[], id: string) => {
        const measured = validObservations(list).flatMap((r) =>
          r.competitors.filter((c) => c.key === id),
        );
        return {
          sample: measured.length,
          value: measured.length ? measured.filter((c) => c.mentioned).length / measured.length : 0,
          name: measured[0]?.name ?? id,
        };
      };
      const rivalIds = new Set(
        validObservations(rows).flatMap((r) => r.competitors.map((c) => c.key)),
      );
      for (const id of rivalIds) {
        const a = rivalRate(prevRows, id);
        const b = rivalRate(rows, id);
        if (a.sample < th.minSample || b.sample < th.minSample) continue;
        if (b.value - a.value >= th.changePoints)
          out.push({
            type: "competitor_visibility_increase",
            dedupKey: `competitor_visibility_increase:${input.runId}:${key}:${id}`,
            title: `${b.name} mention rate rose ${pts(b.value - a.value)}`,
            message: `In ${seg(key)} queries ${b.name} went from ${pct(a.value)} to ${pct(b.value)} of responses since the previous run.`,
            metadata: { ...meta, competitorId: id, before: a.value, after: b.value },
          });
      }
    }

    // Queries where the business was always present before and is now always absent.
    const prompts = (list: MetricObservation[]) =>
      groupBy(validObservations(list), (r) => r.promptId);
    const prevPrompts = prompts(prevRows);
    const dropped: string[] = [];
    for (const [promptId, list] of prompts(rows)) {
      const was = prevPrompts.get(promptId);
      if (!was || was.length < 2 || list.length < 2) continue;
      if (was.every((r) => r.target!.mentioned) && list.every((r) => !r.target!.mentioned))
        dropped.push(list[0]!.promptText);
    }
    if (dropped.length)
      out.push({
        type: "prompt_omission",
        dedupKey: `prompt_omission:${input.runId}:${key}`,
        title: `${input.businessName} no longer appears for ${dropped.length} quer${dropped.length === 1 ? "y" : "ies"}`,
        message: `In ${seg(key)} queries, previously consistent mentions disappeared for: ${dropped
          .slice(0, 5)
          .map((p) => `"${p}"`)
          .join(", ")}.`,
        metadata: { ...meta, prompts: dropped.length },
      });
  }
  return out;
}
