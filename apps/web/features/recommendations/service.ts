import { assertCan } from "@avp/auth";
import {
  changeRecommendationStatus as updateRecommendationStatus,
  getBusinessProfile,
  listRecommendationEvidence,
  listRecommendations,
  listStrategistJobs,
  pgErrorCode,
  requestStrategistGeneration as createStrategistJob,
  withUserContext,
  type Database,
} from "@avp/database";
import type { Enqueue } from "@avp/queue";
import {
  ApiError,
  type RequestStrategistGenerationInput,
  type UpdateStrategistStatusInput,
} from "@avp/validation";
import { randomUUID } from "node:crypto";
import { requireMembership, type RequestContext } from "../workspaces/service";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notFound = () => new ApiError("RESOURCE_NOT_FOUND", "The requested resource was not found.");

async function requireBusiness(tx: Database, workspaceId: string, businessId: string) {
  if (!UUID_RE.test(businessId)) throw notFound();
  if (!(await getBusinessProfile(tx, workspaceId, businessId))) throw notFound();
}

export function getBusinessRecommendations(
  ctx: RequestContext,
  workspaceId: string,
  businessId: string,
) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "recommendations:read");
    await requireBusiness(tx, workspaceId, businessId);
    const [records, jobs] = await Promise.all([
      listRecommendations(tx, workspaceId, businessId),
      listStrategistJobs(tx, workspaceId, businessId),
    ]);
    const evidence = await listRecommendationEvidence(
      tx,
      workspaceId,
      records.map((item) => item.id),
    );
    const evidenceByRecommendation = new Map<string, typeof evidence>();
    for (const item of evidence) {
      const current = evidenceByRecommendation.get(item.recommendationId) ?? [];
      current.push({ ...item, answerText: item.answerText.slice(0, 1800) });
      evidenceByRecommendation.set(item.recommendationId, current);
    }
    return {
      recommendations: records.map((item) => ({
        ...item,
        evidence: evidenceByRecommendation.get(item.id) ?? [],
      })),
      jobs,
    };
  });
}

export async function startStrategistGeneration(
  ctx: RequestContext,
  enqueue: Enqueue | null,
  workspaceId: string,
  businessId: string,
  input: RequestStrategistGenerationInput,
) {
  if (!enqueue)
    throw new ApiError("SERVICE_UNAVAILABLE", "Background processing is not configured.");
  const correlationId = randomUUID();
  const result = await withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "recommendations:manage");
    await requireBusiness(tx, workspaceId, businessId);
    try {
      return await createStrategistJob(tx, {
        workspaceId,
        businessId,
        idempotencyKey: input.idempotencyKey,
        correlationId,
      });
    } catch (error) {
      if (pgErrorCode(error) === "P0002") throw notFound();
      throw error;
    }
  });
  await enqueue("agent-analysis", {
    jobId: result.jobId,
    workspaceId,
    correlationId,
    requestedAt: new Date().toISOString(),
  });
  return result;
}

export async function setBusinessRecommendationStatus(
  ctx: RequestContext,
  workspaceId: string,
  recommendationId: string,
  input: UpdateStrategistStatusInput,
) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "recommendations:manage");
    if (!UUID_RE.test(recommendationId)) throw notFound();
    try {
      if (!(await updateRecommendationStatus(tx, workspaceId, recommendationId, input.status)))
        throw notFound();
    } catch (error) {
      if (pgErrorCode(error) === "22023") {
        throw new ApiError("CONFLICT", "This recommendation cannot move to that status.");
      }
      throw error;
    }
    return { updated: true as const };
  });
}
