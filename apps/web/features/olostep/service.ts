import { assertCan } from "@avp/auth";
import {
  listOlostepJobs,
  loadOlostepJob,
  requestOlostepJob,
  withUserContext,
  type OlostepJobType,
} from "@avp/database";
import type { Enqueue } from "@avp/queue";
import { ApiError } from "@avp/validation";
import { randomUUID } from "node:crypto";
import { requireMembership, type RequestContext } from "../workspaces/service";

export async function startOlostepJob(
  ctx: RequestContext,
  enqueue: Enqueue | null,
  workspaceId: string,
  jobType: OlostepJobType,
  inputMetadata: Record<string, unknown>,
  idempotencyKey?: string,
) {
  if (!enqueue) {
    throw new ApiError("SERVICE_UNAVAILABLE", "Background processing is not configured.");
  }
  const correlationId = randomUUID();
  const result = await withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "research:run");
    return requestOlostepJob(
      tx,
      workspaceId,
      jobType,
      inputMetadata,
      correlationId,
      idempotencyKey,
    );
  });
  await enqueue("olostep-operations", {
    jobId: result.jobId,
    workspaceId,
    correlationId,
    requestedAt: new Date().toISOString(),
  });
  return result;
}

export function getOlostepJob(
  ctx: RequestContext,
  workspaceId: string,
  jobId: string,
) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "businesses:read");
    const [job] = await loadOlostepJob(tx, workspaceId, jobId);
    if (!job) throw new ApiError("RESOURCE_NOT_FOUND", "The requested job was not found.");
    return job;
  });
}

export function getOlostepJobs(ctx: RequestContext, workspaceId: string) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "businesses:read");
    return listOlostepJobs(tx, workspaceId);
  });
}
