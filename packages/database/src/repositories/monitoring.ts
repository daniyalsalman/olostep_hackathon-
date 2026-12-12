import { and, desc, eq, lte, ne, sql } from "drizzle-orm";
import type { Database } from "../client";
import { queryRows } from "../raw";
import {
  businesses,
  jobs,
  llmObservations,
  monitoringConfigs,
  monitoringRuns,
  prompts,
} from "../schema";

export const MONITORING_RUN_JOB = "monitoring_run";

type ConfigInsert = typeof monitoringConfigs.$inferInsert;
export type MonitoringRunStatus = NonNullable<(typeof monitoringRuns.$inferInsert)["status"]>;

export interface MonitoringConfigFields {
  providers: string[];
  modes: string[];
  repetitionCount: number;
  maxPrompts: number;
  frequency: NonNullable<ConfigInsert["frequency"]>;
  enabled: boolean;
  geoCountry: string | null;
  geoCity: string | null;
}

const configColumns = {
  providers: monitoringConfigs.providers,
  modes: monitoringConfigs.modes,
  repetitionCount: monitoringConfigs.repetitionCount,
  maxPrompts: monitoringConfigs.maxPrompts,
  frequency: monitoringConfigs.frequency,
  enabled: monitoringConfigs.enabled,
  geoCountry: monitoringConfigs.geoCountry,
  geoCity: monitoringConfigs.geoCity,
  nextRunAt: monitoringConfigs.nextRunAt,
  updatedAt: monitoringConfigs.updatedAt,
};

const runColumns = {
  id: monitoringRuns.id,
  status: monitoringRuns.status,
  trigger: monitoringRuns.trigger,
  totalTasks: monitoringRuns.totalTasks,
  succeededTasks: monitoringRuns.succeededTasks,
  failedTasks: monitoringRuns.failedTasks,
  retryCount: monitoringRuns.retryCount,
  error: monitoringRuns.error,
  configSnapshot: monitoringRuns.configSnapshot,
  createdAt: monitoringRuns.createdAt,
  startedAt: monitoringRuns.startedAt,
  completedAt: monitoringRuns.completedAt,
};

// ---------------------------------------------------------------------------------------------
// Member-facing (call inside withUserContext; RLS: members read, admins configure and run)
// ---------------------------------------------------------------------------------------------

export async function getMonitoringConfig(tx: Database, businessId: string) {
  const [row] = await tx
    .select(configColumns)
    .from(monitoringConfigs)
    .where(eq(monitoringConfigs.businessId, businessId));
  return row ?? null;
}

export async function upsertMonitoringConfig(
  tx: Database,
  workspaceId: string,
  businessId: string,
  fields: MonitoringConfigFields,
) {
  await tx
    .insert(monitoringConfigs)
    .values({ ...fields, workspaceId, businessId })
    .onConflictDoUpdate({ target: monitoringConfigs.businessId, set: fields });
  return getMonitoringConfig(tx, businessId);
}

export function listMonitoringRuns(tx: Database, businessId: string, limit = 20) {
  return tx
    .select(runColumns)
    .from(monitoringRuns)
    .where(eq(monitoringRuns.businessId, businessId))
    .orderBy(desc(monitoringRuns.createdAt))
    .limit(limit);
}

export async function getMonitoringRun(tx: Database, workspaceId: string, runId: string) {
  const [row] = await tx
    .select({ ...runColumns, businessId: monitoringRuns.businessId })
    .from(monitoringRuns)
    .where(and(eq(monitoringRuns.id, runId), eq(monitoringRuns.workspaceId, workspaceId)));
  return row ?? null;
}

export function listRunObservations(tx: Database, runId: string) {
  return tx
    .select({
      id: llmObservations.id,
      promptId: llmObservations.promptId,
      promptText: prompts.text,
      promptVersion: llmObservations.promptVersion,
      provider: llmObservations.provider,
      model: llmObservations.model,
      mode: llmObservations.mode,
      repetition: llmObservations.repetition,
      status: llmObservations.status,
      answerText: llmObservations.answerText,
      citations: llmObservations.citations,
      error: llmObservations.error,
      searchUsed: llmObservations.searchUsed,
      groundingUsed: llmObservations.groundingUsed,
      latencyMs: llmObservations.latencyMs,
      observedAt: llmObservations.observedAt,
    })
    .from(llmObservations)
    .innerJoin(prompts, eq(prompts.id, llmObservations.promptId))
    .where(eq(llmObservations.monitoringRunId, runId))
    .orderBy(desc(llmObservations.observedAt));
}

/** Manual scan; the request key makes browser retries idempotent. 42501 / P0002 / 22023. */
export async function requestMonitoringRun(
  tx: Database,
  workspaceId: string,
  businessId: string,
  requestKey: string,
  correlationId: string,
) {
  const [row] = await queryRows<{ run_id: string; job_id: string; created: boolean }>(
    tx,
    sql`select * from app.request_monitoring_run(${workspaceId}, ${businessId}, ${requestKey}, ${correlationId})`,
  );
  if (!row) throw new Error("request_monitoring_run returned no row");
  return { runId: row.run_id, jobId: row.job_id, created: row.created };
}

/** 42501 / P0002 (unknown run) / 55000 (run already finished). */
export async function cancelMonitoringRun(tx: Database, workspaceId: string, runId: string) {
  await queryRows(tx, sql`select app.cancel_monitoring_run(${workspaceId}, ${runId}) as ok`);
}

/** Returns the new job id. 42501 / P0002 / 55000 (run not failed or partial). */
export async function retryMonitoringRun(
  tx: Database,
  workspaceId: string,
  runId: string,
  correlationId: string,
) {
  const [row] = await queryRows<{ job_id: string }>(
    tx,
    sql`select app.retry_monitoring_run(${workspaceId}, ${runId}, ${correlationId}) as job_id`,
  );
  if (!row) throw new Error("retry_monitoring_run returned no row");
  return row.job_id;
}

// ---------------------------------------------------------------------------------------------
// Worker-only (privileged connection; RLS bypassed, so every query is scoped explicitly)
// ---------------------------------------------------------------------------------------------

/** The run a monitoring job executes, if the job is still the run's current job. */
export async function loadRunForJob(db: Database, jobId: string, workspaceId: string) {
  const [row] = await db
    .select({
      jobStatus: jobs.status,
      run: {
        id: monitoringRuns.id,
        businessId: monitoringRuns.businessId,
        status: monitoringRuns.status,
        configSnapshot: monitoringRuns.configSnapshot,
        configHash: monitoringRuns.configHash,
        retryCount: monitoringRuns.retryCount,
        totalTasks: monitoringRuns.totalTasks,
        businessName: businesses.name,
      },
    })
    .from(jobs)
    .innerJoin(
      monitoringRuns,
      and(eq(monitoringRuns.jobId, jobs.id), eq(monitoringRuns.workspaceId, jobs.workspaceId)),
    )
    .innerJoin(businesses, eq(businesses.id, monitoringRuns.businessId))
    .where(
      and(
        eq(jobs.id, jobId),
        eq(jobs.workspaceId, workspaceId),
        eq(jobs.jobType, MONITORING_RUN_JOB),
      ),
    );
  return row ?? null;
}

export async function getRunStatus(db: Database, runId: string) {
  const [row] = await db
    .select({ status: monitoringRuns.status })
    .from(monitoringRuns)
    .where(eq(monitoringRuns.id, runId));
  return row?.status ?? null;
}

/** Moves a run forward unless it was cancelled meanwhile. Returns false if cancelled. */
export async function setRunStatus(db: Database, runId: string, status: MonitoringRunStatus) {
  const rows = await db
    .update(monitoringRuns)
    .set({
      status,
      ...(status === "preparing"
        ? { startedAt: sql`coalesce(${monitoringRuns.startedAt}, now())` }
        : {}),
    })
    .where(and(eq(monitoringRuns.id, runId), ne(monitoringRuns.status, "cancelled")))
    .returning({ id: monitoringRuns.id });
  return rows.length > 0;
}

/** Task keys (`prompt:version:provider:mode:repetition`) already observed without failure. */
export async function completedRunTasks(db: Database, runId: string) {
  const rows = await db
    .select({
      promptId: llmObservations.promptId,
      promptVersion: llmObservations.promptVersion,
      provider: llmObservations.provider,
      mode: llmObservations.mode,
      repetition: llmObservations.repetition,
    })
    .from(llmObservations)
    .where(and(eq(llmObservations.monitoringRunId, runId), ne(llmObservations.status, "failed")));
  return new Set(
    rows.map((r) => runTaskKey(r.promptId, r.promptVersion, r.provider, r.mode, r.repetition)),
  );
}

export const runTaskKey = (
  promptId: string,
  version: number,
  provider: string,
  mode: string,
  repetition: number,
) => `${promptId}:${version}:${provider}:${mode}:${repetition}`;

/**
 * Recounts the run from its observations and sets the final state (Module 09 partial completion):
 * all tasks succeeded → completed; some → partially_completed; none → failed.
 * A cancelled run keeps its status.
 */
export async function finalizeRun(db: Database, runId: string) {
  const [run] = await db
    .select({ total: monitoringRuns.totalTasks, status: monitoringRuns.status })
    .from(monitoringRuns)
    .where(eq(monitoringRuns.id, runId));
  if (!run) return null;
  const tasks = await completedRunTasks(db, runId);
  const succeeded = tasks.size;
  const failed = Math.max(0, run.total - succeeded);
  const status: MonitoringRunStatus =
    run.status === "cancelled"
      ? "cancelled"
      : failed === 0
        ? "completed"
        : succeeded > 0
          ? "partially_completed"
          : "failed";
  await db
    .update(monitoringRuns)
    .set({
      status,
      succeededTasks: succeeded,
      failedTasks: failed,
      completedAt: sql`coalesce(${monitoringRuns.completedAt}, now())`,
      ...(status === "failed"
        ? { error: { code: "ALL_TASKS_FAILED", message: "Every provider request failed" } }
        : {}),
    })
    .where(eq(monitoringRuns.id, runId));
  return { status, succeeded, failed };
}

export async function updateRunCounts(db: Database, runId: string, succeeded: number) {
  await db
    .update(monitoringRuns)
    .set({ succeededTasks: succeeded })
    .where(eq(monitoringRuns.id, runId));
}

export async function failRun(
  db: Database,
  runId: string,
  error: { code: string; message: string },
) {
  await db
    .update(monitoringRuns)
    .set({ status: "failed", error, completedAt: sql`now()` })
    .where(and(eq(monitoringRuns.id, runId), ne(monitoringRuns.status, "cancelled")));
}

/** Enabled scheduled configs whose next run is due. */
export function dueMonitoringConfigs(db: Database, now: Date, limit = 50) {
  return db
    .select({
      id: monitoringConfigs.id,
      workspaceId: monitoringConfigs.workspaceId,
      businessId: monitoringConfigs.businessId,
      frequency: monitoringConfigs.frequency,
      nextRunAt: monitoringConfigs.nextRunAt,
    })
    .from(monitoringConfigs)
    .where(
      and(
        eq(monitoringConfigs.enabled, true),
        ne(monitoringConfigs.frequency, "manual"),
        lte(monitoringConfigs.nextRunAt, now),
      ),
    )
    .limit(limit);
}

/** Creates the scheduled run for one due slot and advances the schedule (same transaction). */
export async function createScheduledRun(
  db: Database,
  config: { id: string; workspaceId: string; businessId: string; nextRunAt: Date },
  correlationId: string,
) {
  return db.transaction(async (tx) => {
    const slot = `scheduled:${config.nextRunAt.toISOString()}`;
    let result: { runId: string; jobId: string | null; created: boolean } | null = null;
    let skipped: string | null = null;
    try {
      await tx.execute(sql`savepoint create_run`);
      const [row] = await queryRows<{ run_id: string; job_id: string | null; created: boolean }>(
        tx,
        sql`select * from app.create_monitoring_run(${config.workspaceId}, ${config.businessId},
              'scheduled', ${slot}, null, ${correlationId})`,
      );
      if (row) result = { runId: row.run_id, jobId: row.job_id, created: row.created };
    } catch (err) {
      // No approved prompts / business deleted: skip this slot but keep the schedule moving.
      await tx.execute(sql`rollback to savepoint create_run`);
      skipped = err instanceof Error ? err.message : "skipped";
    }
    await tx
      .update(monitoringConfigs)
      .set({
        // Next slot after the one just handled; if the worker was down, skip missed slots.
        nextRunAt: sql`case
          when app.monitoring_next_run(${monitoringConfigs.frequency}, ${monitoringConfigs.nextRunAt}) > now()
            then app.monitoring_next_run(${monitoringConfigs.frequency}, ${monitoringConfigs.nextRunAt})
          else app.monitoring_next_run(${monitoringConfigs.frequency}, now()) end`,
      })
      .where(eq(monitoringConfigs.id, config.id));
    return { result, skipped };
  });
}
