import { and, desc, eq, gte, inArray, isNotNull, sql } from "drizzle-orm";
import type { Database } from "../client";
import { jobs, monitoringConfigs, prompts, usageEvents, workspaceLimits } from "../schema";

export interface UsageEventInput {
  workspaceId: string;
  businessId?: string | null;
  jobId?: string | null;
  provider: string;
  operation: string;
  unit?: string;
  quantity?: number;
  inputTokens?: number | null;
  outputTokens?: number | null;
  estimatedCostUsd: number;
  actualCostUsd?: number | null;
  requestRef?: string | null;
}

export interface WorkspaceLimitsInput {
  monthlyBudgetUsd: number | null;
  maxRequestsPerRun: number | null;
  alertThreshold: number;
}

const NO_LIMITS: WorkspaceLimitsInput = {
  monthlyBudgetUsd: null,
  maxRequestsPerRun: null,
  alertThreshold: 0.8,
};

/** Start of the current calendar month in UTC (budget period). */
export function monthStart(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

/** Spend counts the provider-reported cost when present, otherwise the estimate. */
const spend = sql<number>`coalesce(sum(coalesce(${usageEvents.actualCostUsd}, ${usageEvents.estimatedCostUsd})), 0)::float8`;

// ---------------------------------------------------------------------------------------------
// Worker-only (privileged connection)
// ---------------------------------------------------------------------------------------------

/** Idempotent by (provider, request_ref). Business is taken from the job when not given. */
export async function recordUsageEvent(db: Database, e: UsageEventInput) {
  let businessId = e.businessId ?? null;
  if (!businessId && e.jobId) {
    const [job] = await db
      .select({ businessId: jobs.businessId })
      .from(jobs)
      .where(and(eq(jobs.id, e.jobId), eq(jobs.workspaceId, e.workspaceId)));
    businessId = job?.businessId ?? null;
  }
  await db
    .insert(usageEvents)
    .values({ ...e, businessId })
    .onConflictDoNothing();
}

export async function loadWorkspaceLimits(db: Database, workspaceId: string) {
  const [row] = await db
    .select({
      monthlyBudgetUsd: workspaceLimits.monthlyBudgetUsd,
      maxRequestsPerRun: workspaceLimits.maxRequestsPerRun,
      alertThreshold: workspaceLimits.alertThreshold,
    })
    .from(workspaceLimits)
    .where(eq(workspaceLimits.workspaceId, workspaceId));
  return row ?? NO_LIMITS;
}

export async function monthToDateSpend(db: Database, workspaceId: string, now = new Date()) {
  const [row] = await db
    .select({ spend })
    .from(usageEvents)
    .where(
      and(eq(usageEvents.workspaceId, workspaceId), gte(usageEvents.createdAt, monthStart(now))),
    );
  return row?.spend ?? 0;
}

// ---------------------------------------------------------------------------------------------
// Member-facing (call inside withUserContext; RLS applies)
// ---------------------------------------------------------------------------------------------

export async function usageSummary(tx: Database, workspaceId: string, now = new Date()) {
  const since = monthStart(now);
  const scope = and(eq(usageEvents.workspaceId, workspaceId), gte(usageEvents.createdAt, since));
  const [byProvider, daily, [totals]] = await Promise.all([
    tx
      .select({
        provider: usageEvents.provider,
        operation: usageEvents.operation,
        requests: sql<number>`count(*)::int`,
        inputTokens: sql<number>`coalesce(sum(${usageEvents.inputTokens}), 0)::int`,
        outputTokens: sql<number>`coalesce(sum(${usageEvents.outputTokens}), 0)::int`,
        costUsd: spend,
      })
      .from(usageEvents)
      .where(scope)
      .groupBy(usageEvents.provider, usageEvents.operation)
      .orderBy(desc(spend)),
    tx
      .select({
        day: sql<string>`to_char(date_trunc('day', ${usageEvents.createdAt} at time zone 'UTC'), 'YYYY-MM-DD')`,
        requests: sql<number>`count(*)::int`,
        costUsd: spend,
      })
      .from(usageEvents)
      .where(scope)
      .groupBy(sql`1`)
      .orderBy(sql`1`),
    tx
      .select({
        requests: sql<number>`count(*)::int`,
        costUsd: spend,
        reportedCostUsd: sql<number>`coalesce(sum(${usageEvents.actualCostUsd}), 0)::float8`,
        reportedRequests: sql<number>`count(${usageEvents.actualCostUsd})::int`,
      })
      .from(usageEvents)
      .where(scope),
  ]);
  return {
    periodStart: since.toISOString(),
    totals: totals ?? { requests: 0, costUsd: 0, reportedCostUsd: 0, reportedRequests: 0 },
    byProvider,
    daily,
  };
}

/** Enabled scheduled monitoring configurations with their approved prompt counts (forecast). */
export async function scheduledMonitoringLoad(tx: Database, workspaceId: string) {
  const configs = await tx
    .select({
      businessId: monitoringConfigs.businessId,
      providers: monitoringConfigs.providers,
      modes: monitoringConfigs.modes,
      repetitionCount: monitoringConfigs.repetitionCount,
      maxPrompts: monitoringConfigs.maxPrompts,
      frequency: monitoringConfigs.frequency,
    })
    .from(monitoringConfigs)
    .where(
      and(
        eq(monitoringConfigs.workspaceId, workspaceId),
        eq(monitoringConfigs.enabled, true),
        isNotNull(monitoringConfigs.nextRunAt),
      ),
    );
  if (configs.length === 0) return [];
  const counts = await tx
    .select({ businessId: prompts.businessId, n: sql<number>`count(*)::int` })
    .from(prompts)
    .where(
      and(
        inArray(
          prompts.businessId,
          configs.map((c) => c.businessId),
        ),
        eq(prompts.status, "approved"),
      ),
    )
    .groupBy(prompts.businessId);
  return configs.map((c) => ({
    ...c,
    prompts: Math.min(c.maxPrompts, counts.find((x) => x.businessId === c.businessId)?.n ?? 0),
  }));
}

export async function getWorkspaceLimits(tx: Database, workspaceId: string) {
  return loadWorkspaceLimits(tx, workspaceId);
}

export async function saveWorkspaceLimits(
  tx: Database,
  workspaceId: string,
  input: WorkspaceLimitsInput,
) {
  await tx
    .insert(workspaceLimits)
    .values({ workspaceId, ...input })
    .onConflictDoUpdate({
      target: workspaceLimits.workspaceId,
      set: {
        monthlyBudgetUsd: input.monthlyBudgetUsd,
        maxRequestsPerRun: input.maxRequestsPerRun,
        alertThreshold: input.alertThreshold,
      },
    });
  return loadWorkspaceLimits(tx, workspaceId);
}
