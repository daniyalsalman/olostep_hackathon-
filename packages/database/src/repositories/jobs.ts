import { and, desc, eq, sql } from "drizzle-orm";
import type { Database } from "../client";
import { queryRows } from "../raw";
import { auditLogs, jobs } from "../schema";

/** Business-scoped job types accepted by app.request_business_job (migration 0012). */
export type BusinessJobType =
  "business_research" | "competitor_discovery" | "prompt_generation" | "llm_observation";

export type OlostepJobType =
  | "olostep_crawl"
  | "olostep_batch"
  | "olostep_answer"
  | "olostep_monitor";

export async function requestOlostepJob(
  tx: Database,
  workspaceId: string,
  jobType: OlostepJobType,
  inputMetadata: Record<string, unknown>,
  correlationId: string,
  idempotencyKey?: string,
) {
  const [row] = await queryRows<{ job_id: string; created: boolean }>(
    tx,
    sql`select * from app.request_olostep_job(
      ${workspaceId}, ${jobType}, ${JSON.stringify(inputMetadata)}::jsonb,
      ${correlationId}, ${idempotencyKey ?? null}
    )`,
  );
  if (!row) throw new Error("request_olostep_job returned no row");
  return { jobId: row.job_id, created: row.created };
}

export function loadOlostepJob(db: Database, workspaceId: string, jobId: string) {
  return db
    .select({
      id: jobs.id,
      jobType: jobs.jobType,
      status: jobs.status,
      progress: jobs.progress,
      externalJobId: jobs.externalJobId,
      inputMetadata: jobs.inputMetadata,
      outputMetadata: jobs.outputMetadata,
      error: jobs.error,
      createdAt: jobs.createdAt,
      startedAt: jobs.startedAt,
      completedAt: jobs.completedAt,
    })
    .from(jobs)
    .where(and(eq(jobs.id, jobId), eq(jobs.workspaceId, workspaceId)))
    .limit(1);
}

export function listOlostepJobs(db: Database, workspaceId: string, limit = 20) {
  return db
    .select({
      id: jobs.id,
      jobType: jobs.jobType,
      status: jobs.status,
      progress: jobs.progress,
      externalJobId: jobs.externalJobId,
      outputMetadata: jobs.outputMetadata,
      error: jobs.error,
      createdAt: jobs.createdAt,
      completedAt: jobs.completedAt,
    })
    .from(jobs)
    .where(
      and(
        eq(jobs.workspaceId, workspaceId),
        sql`${jobs.jobType} in ('olostep_crawl','olostep_batch','olostep_answer','olostep_monitor')`,
      ),
    )
    .orderBy(desc(jobs.createdAt))
    .limit(limit);
}

// ---------------------------------------------------------------------------------------------
// Member-facing (call inside withUserContext; RLS applies)
// ---------------------------------------------------------------------------------------------

/**
 * Creates (or reuses an in-flight) job of `jobType` for a business. The database checks the
 * caller's role for that job type. Throws 42501 (not allowed) / P0002 (no such business).
 */
export async function requestBusinessJob(
  tx: Database,
  workspaceId: string,
  businessId: string,
  jobType: BusinessJobType,
  correlationId: string,
) {
  const [row] = await queryRows<{ job_id: string; created: boolean }>(
    tx,
    sql`select * from app.request_business_job(${workspaceId}, ${businessId}, ${jobType}, ${correlationId})`,
  );
  if (!row) throw new Error("request_business_job returned no row");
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

export function listBusinessJobs(
  tx: Database,
  businessId: string,
  jobType: BusinessJobType,
  limit = 20,
) {
  return tx
    .select(jobColumns)
    .from(jobs)
    .where(and(eq(jobs.businessId, businessId), eq(jobs.jobType, jobType)))
    .orderBy(desc(jobs.createdAt))
    .limit(limit);
}

// ---------------------------------------------------------------------------------------------
// Worker-only (privileged connection; RLS bypassed, so every query is scoped explicitly)
// ---------------------------------------------------------------------------------------------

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

export async function setExternalJobId(
  db: Database,
  jobId: string,
  externalJobId: string,
  outputMetadata: Record<string, unknown> = {},
) {
  await db
    .update(jobs)
    .set({ externalJobId, status: "running", outputMetadata })
    .where(eq(jobs.id, jobId));
}

export async function setJobOutput(
  db: Database,
  jobId: string,
  outputMetadata: Record<string, unknown>,
) {
  await db.update(jobs).set({ outputMetadata }).where(eq(jobs.id, jobId));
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

/** Records a failure. Non-final failures return the job to `queued` for BullMQ's retry. */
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

export async function writeAudit(db: Database, entry: typeof auditLogs.$inferInsert) {
  await db.insert(auditLogs).values(entry);
}
