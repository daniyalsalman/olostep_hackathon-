import type { MetricObservation } from "@avp/shared";
import { and, desc, eq, exists, gte, inArray, lt } from "drizzle-orm";
import type { Database } from "../client";
import {
  llmObservations,
  monitoringRuns,
  observationCitations,
  observationEntities,
  prompts,
} from "../schema";

export const MAX_METRIC_OBSERVATIONS = 5_000;

/**
 * Loads observations with their classifications in the shape `computeMetrics` expects.
 * Member-facing: call inside withUserContext (RLS limits rows to the caller's workspaces).
 */
export async function loadMetricObservations(
  tx: Database,
  businessId: string,
  filters: {
    since?: Date;
    until?: Date;
    runId?: string;
    workspaceId?: string;
    successfulOnly?: boolean;
    completedRunsOnly?: boolean;
    approvedNonBrandedOnly?: boolean;
    classifierVersion?: string;
  } = {},
): Promise<MetricObservation[]> {
  const rows = await tx
    .select({
      id: llmObservations.id,
      status: llmObservations.status,
      provider: llmObservations.provider,
      mode: llmObservations.mode,
      runId: llmObservations.monitoringRunId,
      observedAt: llmObservations.observedAt,
      classifiedAt: llmObservations.classifiedAt,
      promptId: prompts.id,
      promptText: prompts.text,
      cohort: prompts.cohort,
      category: prompts.category,
    })
    .from(llmObservations)
    .innerJoin(prompts, eq(prompts.id, llmObservations.promptId))
    .where(
      and(
        eq(llmObservations.businessId, businessId),
        filters.workspaceId ? eq(llmObservations.workspaceId, filters.workspaceId) : undefined,
        filters.since ? gte(llmObservations.observedAt, filters.since) : undefined,
        filters.until ? lt(llmObservations.observedAt, filters.until) : undefined,
        filters.runId ? eq(llmObservations.monitoringRunId, filters.runId) : undefined,
        filters.successfulOnly ? eq(llmObservations.status, "success") : undefined,
        filters.classifierVersion
          ? eq(llmObservations.classifierVersion, filters.classifierVersion)
          : undefined,
        filters.approvedNonBrandedOnly
          ? and(
              eq(prompts.status, "approved"),
              eq(prompts.cohort, "non_branded"),
              eq(llmObservations.promptVersion, prompts.promptVersion),
            )
          : undefined,
        filters.completedRunsOnly
          ? exists(
              tx
                .select({ id: monitoringRuns.id })
                .from(monitoringRuns)
                .where(
                  and(
                    eq(monitoringRuns.id, llmObservations.monitoringRunId),
                    eq(monitoringRuns.workspaceId, llmObservations.workspaceId),
                    eq(monitoringRuns.businessId, businessId),
                    eq(monitoringRuns.status, "completed"),
                  ),
                ),
            )
          : undefined,
      ),
    )
    .orderBy(desc(llmObservations.observedAt))
    .limit(MAX_METRIC_OBSERVATIONS);
  const ids = rows.map((r) => r.id);
  const [entities, citations] = ids.length
    ? await Promise.all([
        tx
          .select({
            observationId: observationEntities.observationId,
            entityType: observationEntities.entityType,
            competitorId: observationEntities.competitorId,
            name: observationEntities.entityName,
            matchLevel: observationEntities.matchLevel,
            mentioned: observationEntities.mentioned,
            recommendationStatus: observationEntities.recommendationStatus,
            sentiment: observationEntities.sentiment,
            listPosition: observationEntities.listPosition,
          })
          .from(observationEntities)
          .where(
            and(
              inArray(observationEntities.observationId, ids),
              filters.workspaceId
                ? eq(observationEntities.workspaceId, filters.workspaceId)
                : undefined,
            ),
          ),
        tx
          .select({
            observationId: observationCitations.observationId,
            domain: observationCitations.domain,
            sourceType: observationCitations.sourceType,
            competitorId: observationCitations.competitorId,
          })
          .from(observationCitations)
          .where(
            and(
              inArray(observationCitations.observationId, ids),
              filters.workspaceId
                ? eq(observationCitations.workspaceId, filters.workspaceId)
                : undefined,
            ),
          ),
      ])
    : [[], []];

  const entitiesBy = new Map<string, typeof entities>();
  for (const e of entities)
    entitiesBy.set(e.observationId, [...(entitiesBy.get(e.observationId) ?? []), e]);
  const citesBy = new Map<string, typeof citations>();
  for (const c of citations)
    citesBy.set(c.observationId, [...(citesBy.get(c.observationId) ?? []), c]);

  return rows.map((r) => {
    const ents = entitiesBy.get(r.id) ?? [];
    const toResult = (e: (typeof ents)[number]) => ({
      key: e.competitorId ?? "target",
      name: e.name,
      matchLevel: e.matchLevel,
      mentioned: e.mentioned,
      recommendationStatus: e.recommendationStatus,
      sentiment: e.sentiment,
      listPosition: e.listPosition,
    });
    const target = ents.find((e) => e.entityType === "target");
    return {
      id: r.id,
      status: r.status as MetricObservation["status"],
      provider: r.provider,
      mode: r.mode,
      cohort: r.cohort,
      category: r.category,
      promptId: r.promptId,
      promptText: r.promptText,
      runId: r.runId,
      observedAt: r.observedAt.toISOString(),
      classified: !!r.classifiedAt,
      target: target ? toResult(target) : null,
      competitors: ents.filter((e) => e.entityType === "competitor").map(toResult),
      citationDomains: (citesBy.get(r.id) ?? []).map((c) => ({
        domain: c.domain,
        sourceType: c.sourceType,
        competitorId: c.competitorId,
      })),
    };
  });
}
