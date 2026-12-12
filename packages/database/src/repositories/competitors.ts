import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import type { Database } from "../client";
import {
  businesses,
  businessLocations,
  businessServices,
  competitorObservations,
  competitors,
  jobs,
} from "../schema";
import { listBusinessJobs, requestBusinessJob } from "./jobs";

export const COMPETITOR_DISCOVERY_JOB = "competitor_discovery";

type Relationship = (typeof competitors.$inferInsert)["relationshipType"];
type Status = (typeof competitors.$inferInsert)["status"];

export interface CompetitorFields {
  name: string;
  website?: string | null;
  domain?: string | null;
  aliases?: string[];
  description?: string | null;
  relationshipType?: Relationship;
  status?: Status;
}

const competitorColumns = {
  id: competitors.id,
  name: competitors.name,
  website: competitors.website,
  domain: competitors.domain,
  aliases: competitors.aliases,
  description: competitors.description,
  relationshipType: competitors.relationshipType,
  status: competitors.status,
  source: competitors.source,
  confidence: competitors.confidence,
  createdAt: competitors.createdAt,
  updatedAt: competitors.updatedAt,
};

// ---------------------------------------------------------------------------------------------
// Member-facing (call inside withUserContext; RLS limits reads to members, writes to admins)
// ---------------------------------------------------------------------------------------------

export function listCompetitors(tx: Database, businessId: string) {
  return tx
    .select(competitorColumns)
    .from(competitors)
    .where(eq(competitors.businessId, businessId))
    .orderBy(asc(competitors.status), asc(competitors.name));
}

export async function getCompetitor(tx: Database, workspaceId: string, competitorId: string) {
  const [row] = await tx
    .select({ ...competitorColumns, businessId: competitors.businessId })
    .from(competitors)
    .where(and(eq(competitors.id, competitorId), eq(competitors.workspaceId, workspaceId)));
  return row ?? null;
}

/** Adds a user-sourced competitor. Throws 23505 on a duplicate name or domain. */
export async function createCompetitor(
  tx: Database,
  workspaceId: string,
  businessId: string,
  fields: CompetitorFields,
) {
  const [row] = await tx
    .insert(competitors)
    .values({
      ...fields,
      workspaceId,
      businessId,
      source: "user",
      createdBy: sql`app.current_user_id()`,
    })
    .returning({ id: competitors.id });
  if (!row) throw new Error("competitor insert returned no row");
  return row.id;
}

/** Returns false when the competitor is not visible or not in the workspace. */
export async function updateCompetitor(
  tx: Database,
  workspaceId: string,
  competitorId: string,
  fields: Partial<CompetitorFields>,
) {
  const scope = and(eq(competitors.id, competitorId), eq(competitors.workspaceId, workspaceId));
  const rows =
    Object.keys(fields).length > 0
      ? await tx.update(competitors).set(fields).where(scope).returning({ id: competitors.id })
      : await tx.select({ id: competitors.id }).from(competitors).where(scope);
  return rows.length > 0;
}

export async function deleteCompetitor(tx: Database, workspaceId: string, competitorId: string) {
  const rows = await tx
    .delete(competitors)
    .where(and(eq(competitors.id, competitorId), eq(competitors.workspaceId, workspaceId)))
    .returning({ id: competitors.id });
  return rows.length > 0;
}

export function listCompetitorObservations(tx: Database, competitorIds: string[]) {
  if (competitorIds.length === 0) return Promise.resolve([]);
  return tx
    .select({
      id: competitorObservations.id,
      competitorId: competitorObservations.competitorId,
      observationType: competitorObservations.observationType,
      observationData: competitorObservations.observationData,
      observedAt: competitorObservations.observedAt,
    })
    .from(competitorObservations)
    .where(inArray(competitorObservations.competitorId, competitorIds))
    .orderBy(desc(competitorObservations.observedAt));
}

/** Creates (or reuses an in-flight) discovery job. Admins only; throws 42501 / P0002. */
export function requestCompetitorDiscovery(
  tx: Database,
  workspaceId: string,
  businessId: string,
  correlationId: string,
) {
  return requestBusinessJob(tx, workspaceId, businessId, COMPETITOR_DISCOVERY_JOB, correlationId);
}

export function listDiscoveryJobs(tx: Database, businessId: string, limit = 10) {
  return listBusinessJobs(tx, businessId, COMPETITOR_DISCOVERY_JOB, limit);
}

// ---------------------------------------------------------------------------------------------
// Worker-only (privileged connection; RLS bypassed, so every query is scoped explicitly)
// ---------------------------------------------------------------------------------------------

/** Everything discovery needs about the target business, plus the competitors already known. */
export async function loadDiscoveryTarget(db: Database, jobId: string, workspaceId: string) {
  const [row] = await db
    .select({
      jobId: jobs.id,
      status: jobs.status,
      businessId: businesses.id,
      name: businesses.name,
      website: businesses.website,
      industry: businesses.industry,
      category: businesses.category,
      country: businesses.country,
      serviceAreas: businesses.serviceAreas,
      deletedAt: businesses.deletedAt,
    })
    .from(jobs)
    .innerJoin(
      businesses,
      and(eq(businesses.id, jobs.businessId), eq(businesses.workspaceId, jobs.workspaceId)),
    )
    .where(
      and(
        eq(jobs.id, jobId),
        eq(jobs.workspaceId, workspaceId),
        eq(jobs.jobType, COMPETITOR_DISCOVERY_JOB),
      ),
    );
  if (!row) return null;
  const [services, locations, known] = await Promise.all([
    db
      .select({ name: businessServices.name })
      .from(businessServices)
      .where(eq(businessServices.businessId, row.businessId)),
    db
      .select({ city: businessLocations.city, region: businessLocations.region })
      .from(businessLocations)
      .where(eq(businessLocations.businessId, row.businessId)),
    db
      .select({ name: competitors.name, domain: competitors.domain })
      .from(competitors)
      .where(eq(competitors.businessId, row.businessId)),
  ]);
  return {
    ...row,
    workspaceId,
    services: services.map((s) => s.name),
    cities: [...new Set(locations.flatMap((l) => (l.city ? [l.city] : [])))],
    known,
  };
}

export type DiscoveryTarget = NonNullable<Awaited<ReturnType<typeof loadDiscoveryTarget>>>;

export interface SuggestedCompetitor {
  name: string;
  website: string | null;
  domain: string | null;
  confidence: number;
  relationshipType: Relationship;
  evidence: { observationType: string; observationData: Record<string, unknown> }[];
}

/**
 * Inserts discovered competitors as `suggested` (never approved automatically). Candidates that
 * collide with a known name or domain, including ones the user rejected, are skipped.
 */
export async function addSuggestedCompetitors(
  db: Database,
  target: { workspaceId: string; businessId: string; jobId: string },
  candidates: SuggestedCompetitor[],
) {
  let added = 0;
  for (const c of candidates) {
    const [row] = await db
      .insert(competitors)
      .values({
        workspaceId: target.workspaceId,
        businessId: target.businessId,
        name: c.name,
        website: c.website,
        domain: c.domain,
        relationshipType: c.relationshipType,
        status: "suggested",
        source: "inferred",
        confidence: c.confidence,
        discoveredByJobId: target.jobId,
      })
      .onConflictDoNothing()
      .returning({ id: competitors.id });
    if (!row) continue;
    added++;
    if (c.evidence.length > 0) {
      await db.insert(competitorObservations).values(
        c.evidence.map((e) => ({
          workspaceId: target.workspaceId,
          competitorId: row.id,
          jobId: target.jobId,
          ...e,
        })),
      );
    }
  }
  return added;
}
