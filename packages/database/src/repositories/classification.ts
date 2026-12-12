import { and, asc, eq, inArray, isNull, ne, or, sql } from "drizzle-orm";
import type { Database } from "../client";
import {
  brandAliases,
  businesses,
  businessIdentifiers,
  competitors,
  llmObservations,
  observationCitations,
  observationEntities,
} from "../schema";

type EntityInsert = typeof observationEntities.$inferInsert;
type CitationInsert = typeof observationCitations.$inferInsert;

export interface EntityClassification {
  entityType: "target" | "competitor";
  competitorId: string | null;
  entityName: string;
  matchLevel: NonNullable<EntityInsert["matchLevel"]>;
  mentioned: boolean;
  mentionCount: number;
  recommendationStatus: NonNullable<EntityInsert["recommendationStatus"]>;
  sentiment: NonNullable<EntityInsert["sentiment"]>;
  listPosition: number | null;
  excerpt: string | null;
  reason: string;
  confidence: number;
}

export interface CitationClassification {
  url: string;
  normalizedUrl: string;
  domain: string;
  title: string | null;
  sourceType: NonNullable<CitationInsert["sourceType"]>;
  competitorId: string | null;
  position: number;
}

// ---------------------------------------------------------------------------------------------
// Worker-only (privileged connection; RLS bypassed, so every query is scoped explicitly)
// ---------------------------------------------------------------------------------------------

/** Identities used by entity detection (Module 10): target names/domains and competitors. */
export async function loadClassificationContext(db: Database, businessId: string) {
  const [business] = await db
    .select({ id: businesses.id, name: businesses.name, website: businesses.website })
    .from(businesses)
    .where(eq(businesses.id, businessId));
  if (!business) return null;
  const [aliases, identifiers, rivals] = await Promise.all([
    db
      .select({
        alias: brandAliases.alias,
        verified: brandAliases.verified,
        source: brandAliases.source,
      })
      .from(brandAliases)
      .where(eq(brandAliases.businessId, businessId)),
    db
      .select({ value: businessIdentifiers.identifierValue })
      .from(businessIdentifiers)
      .where(
        and(
          eq(businessIdentifiers.businessId, businessId),
          eq(businessIdentifiers.identifierType, "domain"),
        ),
      ),
    db
      .select({
        id: competitors.id,
        name: competitors.name,
        domain: competitors.domain,
        aliases: competitors.aliases,
      })
      .from(competitors)
      .where(and(eq(competitors.businessId, businessId), eq(competitors.status, "approved"))),
  ]);
  return {
    target: {
      name: business.name,
      website: business.website,
      // User-entered aliases are trusted as verified; inferred ones only if verified.
      aliases: aliases.map((a) => ({
        alias: a.alias,
        verified: a.verified || a.source === "user",
      })),
      domains: identifiers.map((i) => i.value),
    },
    competitors: rivals,
  };
}

export type ClassificationContext = NonNullable<
  Awaited<ReturnType<typeof loadClassificationContext>>
>;

/** Successful observations of a run (or of the given ids) not yet classified by `version`. */
export function listObservationsToClassify(
  db: Database,
  scope: { runId?: string; observationIds?: string[] },
  version: string,
) {
  return db
    .select({
      id: llmObservations.id,
      workspaceId: llmObservations.workspaceId,
      businessId: llmObservations.businessId,
      answerText: llmObservations.answerText,
      citations: llmObservations.citations,
    })
    .from(llmObservations)
    .where(
      and(
        scope.runId ? eq(llmObservations.monitoringRunId, scope.runId) : undefined,
        scope.observationIds ? inArray(llmObservations.id, scope.observationIds) : undefined,
        ne(llmObservations.status, "failed"),
        or(
          isNull(llmObservations.classifierVersion),
          ne(llmObservations.classifierVersion, version),
        ),
      ),
    )
    .orderBy(asc(llmObservations.observedAt));
}

/**
 * Replaces an observation's machine classification atomically. Human-corrected entity rows are
 * kept (their unique key wins over the new machine row).
 */
export async function saveObservationClassification(
  db: Database,
  observation: { id: string; workspaceId: string; businessId: string },
  entities: EntityClassification[],
  citations: CitationClassification[],
  meta: { method: string; version: string },
) {
  await db.transaction(async (tx) => {
    const scope = {
      workspaceId: observation.workspaceId,
      businessId: observation.businessId,
      observationId: observation.id,
    };
    await tx
      .delete(observationEntities)
      .where(
        and(
          eq(observationEntities.observationId, observation.id),
          isNull(observationEntities.correctedAt),
        ),
      );
    if (entities.length) {
      await tx
        .insert(observationEntities)
        .values(
          entities.map((e) => ({
            ...e,
            ...scope,
            extractionMethod: meta.method,
            classifierVersion: meta.version,
          })),
        )
        .onConflictDoNothing();
    }
    await tx
      .delete(observationCitations)
      .where(eq(observationCitations.observationId, observation.id));
    if (citations.length) {
      await tx
        .insert(observationCitations)
        .values(citations.map((c) => ({ ...c, ...scope })))
        .onConflictDoNothing();
    }
    await tx
      .update(llmObservations)
      .set({ classifiedAt: sql`now()`, classifierVersion: meta.version })
      .where(eq(llmObservations.id, observation.id));
  });
}

// ---------------------------------------------------------------------------------------------
// Member-facing (call inside withUserContext; RLS applies)
// ---------------------------------------------------------------------------------------------

export function listObservationEntities(tx: Database, observationIds: string[]) {
  if (!observationIds.length) return Promise.resolve([]);
  return tx
    .select({
      id: observationEntities.id,
      observationId: observationEntities.observationId,
      entityType: observationEntities.entityType,
      competitorId: observationEntities.competitorId,
      entityName: observationEntities.entityName,
      matchLevel: observationEntities.matchLevel,
      mentioned: observationEntities.mentioned,
      recommendationStatus: observationEntities.recommendationStatus,
      sentiment: observationEntities.sentiment,
      listPosition: observationEntities.listPosition,
      excerpt: observationEntities.excerpt,
      reason: observationEntities.reason,
      confidence: observationEntities.confidence,
      extractionMethod: observationEntities.extractionMethod,
      correctedAt: observationEntities.correctedAt,
    })
    .from(observationEntities)
    .where(inArray(observationEntities.observationId, observationIds));
}

export function listObservationCitations(tx: Database, observationIds: string[]) {
  if (!observationIds.length) return Promise.resolve([]);
  return tx
    .select({
      observationId: observationCitations.observationId,
      url: observationCitations.url,
      domain: observationCitations.domain,
      title: observationCitations.title,
      sourceType: observationCitations.sourceType,
      position: observationCitations.position,
    })
    .from(observationCitations)
    .where(inArray(observationCitations.observationId, observationIds))
    .orderBy(asc(observationCitations.position));
}

/** Human correction (analysts+). Returns false when not visible / not permitted. */
export async function correctObservationEntity(
  tx: Database,
  workspaceId: string,
  entityId: string,
  fields: {
    recommendationStatus?: EntityClassification["recommendationStatus"];
    sentiment?: EntityClassification["sentiment"];
    listPosition?: number | null;
  },
) {
  const rows = await tx
    .update(observationEntities)
    .set(fields)
    .where(
      and(eq(observationEntities.id, entityId), eq(observationEntities.workspaceId, workspaceId)),
    )
    .returning({ id: observationEntities.id });
  return rows.length > 0;
}
