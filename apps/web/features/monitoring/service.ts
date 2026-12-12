import { assertCan } from "@avp/auth";
import {
  cancelMonitoringRun,
  getBusinessProfile,
  getMonitoringConfig,
  getMonitoringRun,
  listMonitoringRuns,
  listObservationCitations,
  listObservationEntities,
  listRunObservations,
  correctObservationEntity,
  pgErrorCode,
  requestMonitoringRun,
  retryMonitoringRun,
  upsertMonitoringConfig,
  withUserContext,
  type Database,
} from "@avp/database";
import type { Enqueue } from "@avp/queue";
import { ApiError, type EntityCorrectionInput, type MonitoringConfigInput } from "@avp/validation";
import { randomUUID } from "node:crypto";
import { requireMembership, type RequestContext } from "../workspaces/service";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notFound = () => new ApiError("RESOURCE_NOT_FOUND", "The requested resource was not found.");

async function requireBusiness(tx: Database, workspaceId: string, businessId: string) {
  if (!UUID_RE.test(businessId)) throw notFound();
  if (!(await getBusinessProfile(tx, workspaceId, businessId))) throw notFound();
}

function mapRunError(err: unknown): unknown {
  switch (pgErrorCode(err)) {
    case "P0002":
      return notFound();
    case "22023":
      return new ApiError(
        "VALIDATION_FAILED",
        "Save a monitoring configuration and approve at least one prompt first.",
      );
    case "55000":
      return new ApiError("CONFLICT", "The run is not in a state that allows this action.");
    default:
      return err;
  }
}

const enqueueRun = (enqueue: Enqueue, jobId: string, workspaceId: string, correlationId: string) =>
  enqueue("monitoring-runs", {
    jobId,
    workspaceId,
    correlationId,
    requestedAt: new Date().toISOString(),
  });

/** Configuration plus recent runs for a business. */
export function getBusinessMonitoring(
  ctx: RequestContext,
  workspaceId: string,
  businessId: string,
) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "monitoring:read");
    await requireBusiness(tx, workspaceId, businessId);
    const [config, runs] = await Promise.all([
      getMonitoringConfig(tx, businessId),
      listMonitoringRuns(tx, businessId),
    ]);
    return {
      config,
      runs: runs.map(({ configSnapshot, ...r }) => ({
        ...r,
        promptCount: configSnapshot.prompts.length,
        providers: configSnapshot.providers,
        modes: configSnapshot.modes,
      })),
    };
  });
}

export function saveMonitoringConfig(
  ctx: RequestContext,
  workspaceId: string,
  businessId: string,
  input: MonitoringConfigInput,
) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "monitoring:manage");
    await requireBusiness(tx, workspaceId, businessId);
    return upsertMonitoringConfig(tx, workspaceId, businessId, input);
  });
}

/** Manual scan: run + job rows first (idempotent per request key), then enqueue by job id. */
export async function startMonitoringRun(
  ctx: RequestContext,
  enqueue: Enqueue | null,
  workspaceId: string,
  businessId: string,
  requestKey: string,
) {
  if (!enqueue) {
    throw new ApiError("SERVICE_UNAVAILABLE", "Background processing is not configured.");
  }
  const correlationId = randomUUID();
  const res = await withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "monitoring:manage");
    await requireBusiness(tx, workspaceId, businessId);
    try {
      return await requestMonitoringRun(tx, workspaceId, businessId, requestKey, correlationId);
    } catch (err) {
      throw mapRunError(err);
    }
  });
  await enqueueRun(enqueue, res.jobId, workspaceId, correlationId);
  return res;
}

export function getRunDetail(ctx: RequestContext, workspaceId: string, runId: string) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "monitoring:read");
    if (!UUID_RE.test(runId)) throw notFound();
    const run = await getMonitoringRun(tx, workspaceId, runId);
    if (!run) throw notFound();
    const observations = await listRunObservations(tx, runId);
    const ids = observations.map((o) => o.id);
    const [entities, citations] = await Promise.all([
      listObservationEntities(tx, ids),
      listObservationCitations(tx, ids),
    ]);
    return {
      run,
      observations: observations.map((o) => ({
        ...o,
        entities: entities.filter((e) => e.observationId === o.id),
        sources: citations.filter((c) => c.observationId === o.id),
      })),
    };
  });
}

export function cancelRun(ctx: RequestContext, workspaceId: string, runId: string) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "monitoring:manage");
    if (!UUID_RE.test(runId)) throw notFound();
    try {
      await cancelMonitoringRun(tx, workspaceId, runId);
    } catch (err) {
      throw mapRunError(err);
    }
    return { cancelled: true };
  });
}

export async function retryRun(
  ctx: RequestContext,
  enqueue: Enqueue | null,
  workspaceId: string,
  runId: string,
) {
  if (!enqueue) {
    throw new ApiError("SERVICE_UNAVAILABLE", "Background processing is not configured.");
  }
  const correlationId = randomUUID();
  const jobId = await withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "monitoring:manage");
    if (!UUID_RE.test(runId)) throw notFound();
    try {
      return await retryMonitoringRun(tx, workspaceId, runId, correlationId);
    } catch (err) {
      throw mapRunError(err);
    }
  });
  await enqueueRun(enqueue, jobId, workspaceId, correlationId);
  return { runId, jobId };
}

/** Human correction of one classification (Module 11); analysts and above. */
export function correctEntity(
  ctx: RequestContext,
  workspaceId: string,
  entityId: string,
  input: EntityCorrectionInput,
) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "monitoring:review");
    if (!UUID_RE.test(entityId)) throw notFound();
    const fields = Object.fromEntries(
      Object.entries(input).filter(([, v]) => v !== undefined),
    ) as EntityCorrectionInput;
    if (!(await correctObservationEntity(tx, workspaceId, entityId, fields))) throw notFound();
    return { corrected: true };
  });
}
