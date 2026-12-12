import { and, desc, eq, sql } from "drizzle-orm";
import type { Database } from "../client";
import { queryRows } from "../raw";
import {
  auditLogs,
  businesses,
  businessIdentifiers,
  crawledPages,
  discoveredUrls,
  jobs,
} from "../schema";

export const BUSINESS_RESEARCH_JOB = "business_research";

// ---------------------------------------------------------------------------------------------
// Member-facing (call inside withUserContext; RLS applies)
// ---------------------------------------------------------------------------------------------

/** Creates (or reuses an in-flight) research job. Throws 42501 / P0002 from the database. */
export async function requestBusinessResearch(
  tx: Database,
  workspaceId: string,
  businessId: string,
  correlationId: string,
) {
  const [row] = await queryRows<{ job_id: string; created: boolean }>(
    tx,
    sql`select * from app.request_business_research(${workspaceId}, ${businessId}, ${correlationId})`,
  );
  if (!row) throw new Error("request_business_research returned no row");
  return { jobId: row.job_id, created: row.created };
}

const jobColumns = {
  id: jobs.id,
  status: jobs.status,
  progress: jobs.progress,
  attempts: jobs.attempts,
  error: jobs.error,
  outputMetadata: jobs.outputMetadata,
  createdAt: jobs.createdAt,
  startedAt: jobs.startedAt,
  completedAt: jobs.completedAt,
};

export function listResearchJobs(tx: Database, businessId: string, limit = 20) {
  return tx
    .select(jobColumns)
    .from(jobs)
    .where(and(eq(jobs.businessId, businessId), eq(jobs.jobType, BUSINESS_RESEARCH_JOB)))
    .orderBy(desc(jobs.createdAt))
    .limit(limit);
}

export function listDiscoveredUrls(tx: Database, businessId: string, limit = 200) {
  return tx
    .select({
      id: discoveredUrls.id,
      url: discoveredUrls.url,
      discoveredVia: discoveredUrls.discoveredVia,
      lastSeenAt: discoveredUrls.lastSeenAt,
    })
    .from(discoveredUrls)
    .where(eq(discoveredUrls.businessId, businessId))
    .orderBy(discoveredUrls.url)
    .limit(limit);
}

/** Page metadata only; page bodies are fetched individually when needed. */
export function listCrawledPages(tx: Database, businessId: string, limit = 50) {
  return tx
    .select({
      id: crawledPages.id,
      url: crawledPages.url,
      title: crawledPages.title,
      httpStatus: crawledPages.httpStatus,
      contentHash: crawledPages.contentHash,
      fetchedAt: crawledPages.fetchedAt,
    })
    .from(crawledPages)
    .where(eq(crawledPages.businessId, businessId))
    .orderBy(desc(crawledPages.fetchedAt))
    .limit(limit);
}

// ---------------------------------------------------------------------------------------------
// Worker-only (privileged connection; RLS bypassed, so every query is scoped explicitly)
// ---------------------------------------------------------------------------------------------

export async function loadResearchTarget(db: Database, jobId: string, workspaceId: string) {
  const [row] = await db
    .select({
      jobId: jobs.id,
      status: jobs.status,
      businessId: businesses.id,
      website: businesses.website,
      name: businesses.name,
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
        eq(jobs.jobType, BUSINESS_RESEARCH_JOB),
      ),
    );
  return row ?? null;
}

export async function markJobRunning(db: Database, jobId: string) {
  await db
    .update(jobs)
    .set({ status: "running", startedAt: sql`now()`, attempts: sql`${jobs.attempts} + 1` })
    .where(eq(jobs.id, jobId));
}

export async function setJobProgress(db: Database, jobId: string, progress: number) {
  await db
    .update(jobs)
    .set({ progress: Math.max(0, Math.min(100, Math.round(progress))) })
    .where(eq(jobs.id, jobId));
}

export async function markJobCompleted(
  db: Database,
  jobId: string,
  outputMetadata: Record<string, unknown>,
) {
  await db
    .update(jobs)
    .set({
      status: "completed",
      progress: 100,
      outputMetadata,
      error: null,
      completedAt: sql`now()`,
    })
    .where(eq(jobs.id, jobId));
}

export async function markJobFailed(
  db: Database,
  jobId: string,
  error: { code: string; message: string; retryable?: boolean },
  final: boolean,
) {
  await db
    .update(jobs)
    .set({
      status: final ? "failed" : "queued",
      error,
      ...(final ? { completedAt: sql`now()` } : {}),
    })
    .where(eq(jobs.id, jobId));
}

export async function upsertDiscoveredUrls(
  db: Database,
  target: { workspaceId: string; businessId: string; jobId: string },
  urls: string[],
  via: string,
) {
  if (urls.length === 0) return 0;
  const unique = [...new Set(urls)];
  await db
    .insert(discoveredUrls)
    .values(unique.map((url) => ({ ...target, url, discoveredVia: via })))
    .onConflictDoUpdate({
      target: [discoveredUrls.businessId, discoveredUrls.url],
      set: { lastSeenAt: sql`now()`, jobId: target.jobId },
    });
  return unique.length;
}

export async function insertCrawledPage(db: Database, page: typeof crawledPages.$inferInsert) {
  const [row] = await db.insert(crawledPages).values(page).returning({ id: crawledPages.id });
  return row?.id ?? null;
}

type IdentifierType = (typeof businessIdentifiers.$inferInsert)["identifierType"];

/** Adds inferred identifiers that are not already known (user or inferred). Returns count added. */
export async function addInferredIdentifiers(
  db: Database,
  target: { workspaceId: string; businessId: string },
  items: { identifierType: IdentifierType; identifierValue: string; confidence: number }[],
) {
  if (items.length === 0) return 0;
  const inserted = await db
    .insert(businessIdentifiers)
    .values(items.map((i) => ({ ...target, ...i, source: "inferred" as const })))
    .onConflictDoNothing()
    .returning({ id: businessIdentifiers.id });
  return inserted.length;
}

export async function writeAudit(db: Database, entry: typeof auditLogs.$inferInsert) {
  await db.insert(auditLogs).values(entry);
}
