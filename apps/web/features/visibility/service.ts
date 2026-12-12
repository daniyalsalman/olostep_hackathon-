import { assertCan } from "@avp/auth";
import { getBusinessProfile, loadMetricObservations, withUserContext } from "@avp/database";
import {
  competitorMetrics,
  computeMetrics,
  groupBy,
  promptPerformance,
  topCitedDomains,
  type MetricObservation,
} from "@avp/shared";
import { ApiError, type VisibilityQuery } from "@avp/validation";
import { requireMembership, type RequestContext } from "../workspaces/service";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notFound = () => new ApiError("RESOURCE_NOT_FOUND", "The requested resource was not found.");

const present = (rows: MetricObservation[], key: "mode" | "cohort" | "provider") =>
  [...new Set(rows.map((r) => r[key]))].sort();

/**
 * Visibility analytics (Modules 13–14) computed from stored observations. One testing mode and
 * one prompt cohort are measured at a time; defaults are the primary cohort (non-branded) and
 * model-only mode when present. Every figure carries its sample size.
 */
export function getVisibility(
  ctx: RequestContext,
  workspaceId: string,
  businessId: string,
  query: VisibilityQuery,
) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "monitoring:read");
    if (!UUID_RE.test(businessId)) throw notFound();
    if (!(await getBusinessProfile(tx, workspaceId, businessId))) throw notFound();

    const since = new Date(Date.now() - query.days * 86_400_000);
    const all = await loadMetricObservations(tx, businessId, {
      since,
      ...(query.runId ? { runId: query.runId } : {}),
    });
    const modes = present(all, "mode");
    const mode = query.mode ?? (modes.includes("model_only") ? "model_only" : modes[0]);
    const inMode = all.filter((r) => r.mode === mode);
    const cohorts = present(inMode, "cohort");
    const cohort = query.cohort ?? (cohorts.includes("non_branded") ? "non_branded" : cohorts[0]);
    const inSegment = inMode.filter((r) => r.cohort === cohort);
    const providers = present(inSegment, "provider");
    const selected = query.provider
      ? inSegment.filter((r) => r.provider === query.provider)
      : inSegment;

    // Trend: one point per monitoring run (or per day for ad-hoc observations), oldest first.
    const trend = [...groupBy(selected, (r) => r.runId ?? r.observedAt.slice(0, 10))]
      .map(([key, rows]) => {
        const m = computeMetrics(rows);
        const observedAt = rows.reduce(
          (a, r) => (r.observedAt < a ? r.observedAt : a),
          rows[0]!.observedAt,
        );
        return {
          key,
          observedAt,
          mentionRate: m.mentionRate,
          recommendationRate: m.recommendationRate,
          shareOfVoice: m.shareOfVoice,
          sample: m.sample.valid,
        };
      })
      .sort((a, b) => a.observedAt.localeCompare(b.observedAt));

    return {
      segment: {
        days: query.days,
        mode: mode ?? null,
        cohort: cohort ?? null,
        provider: query.provider ?? null,
      },
      available: { modes, cohorts, providers },
      lastObservedAt: all[0]?.observedAt ?? null,
      overview: computeMetrics(selected),
      byProvider: providers.map((p) => ({
        provider: p,
        metrics: computeMetrics(inSegment.filter((r) => r.provider === p)),
        lastObservedAt: inSegment.find((r) => r.provider === p)?.observedAt ?? null,
      })),
      byCohort: cohorts.map((c) => ({
        cohort: c,
        metrics: computeMetrics(inMode.filter((r) => r.cohort === c)),
      })),
      trend,
      competitors: competitorMetrics(selected),
      prompts: promptPerformance(selected),
      citations: topCitedDomains(selected),
    };
  });
}
