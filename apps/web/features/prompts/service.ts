import { assertCan } from "@avp/auth";
import {
  createPrompt,
  deletePrompt,
  getBusinessProfile,
  getPrompt,
  listBusinessJobs,
  listLLMObservations,
  listPromptGenerationJobs,
  listPrompts,
  PG_UNIQUE_VIOLATION,
  pgErrorCode,
  requestPromptGeneration,
  requestPromptObservations,
  LLM_OBSERVATION_JOB,
  setPromptStatus,
  updatePrompt,
  withUserContext,
  type Database,
  type PromptStatus,
} from "@avp/database";
import type { Enqueue } from "@avp/queue";
import {
  ApiError,
  type CreatePromptInput,
  type PromptStatusBatchInput,
  type UpdatePromptInput,
  type RequestPromptObservationsInput,
} from "@avp/validation";
import { randomUUID } from "node:crypto";
import { requireMembership, type RequestContext } from "../workspaces/service";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notFound = () => new ApiError("RESOURCE_NOT_FOUND", "The requested resource was not found.");

function mapError(err: unknown): unknown {
  if (pgErrorCode(err) === PG_UNIQUE_VIOLATION) {
    return new ApiError("CONFLICT", "This prompt already exists for the business and language.");
  }
  return err;
}

async function requireBusiness(tx: Database, workspaceId: string, businessId: string) {
  if (!UUID_RE.test(businessId)) throw notFound();
  if (!(await getBusinessProfile(tx, workspaceId, businessId))) throw notFound();
}

const defined = <T extends object>(o: T) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

export function getBusinessPrompts(
  ctx: RequestContext,
  workspaceId: string,
  businessId: string,
  status?: PromptStatus,
) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "prompts:read");
    await requireBusiness(tx, workspaceId, businessId);
    const [prompts, jobs] = await Promise.all([
      listPrompts(tx, businessId, status),
      listPromptGenerationJobs(tx, businessId),
    ]);
    return { prompts, jobs };
  });
}

export async function addPrompt(
  ctx: RequestContext,
  workspaceId: string,
  businessId: string,
  input: CreatePromptInput,
) {
  try {
    return await withUserContext(ctx.db, ctx, async (tx) => {
      assertCan(await requireMembership(tx, workspaceId), "prompts:manage");
      await requireBusiness(tx, workspaceId, businessId);
      const id = await createPrompt(tx, workspaceId, businessId, defined(input));
      return getPrompt(tx, workspaceId, id);
    });
  } catch (err) {
    throw mapError(err);
  }
}

export async function editPrompt(
  ctx: RequestContext,
  workspaceId: string,
  promptId: string,
  input: UpdatePromptInput,
) {
  try {
    return await withUserContext(ctx.db, ctx, async (tx) => {
      assertCan(await requireMembership(tx, workspaceId), "prompts:manage");
      if (!UUID_RE.test(promptId)) throw notFound();
      if (!(await updatePrompt(tx, workspaceId, promptId, defined(input)))) throw notFound();
      return getPrompt(tx, workspaceId, promptId);
    });
  } catch (err) {
    throw mapError(err);
  }
}

export function removePrompt(ctx: RequestContext, workspaceId: string, promptId: string) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "prompts:manage");
    if (!UUID_RE.test(promptId)) throw notFound();
    if (!(await deletePrompt(tx, workspaceId, promptId))) throw notFound();
  });
}

export function changePromptStatus(
  ctx: RequestContext,
  workspaceId: string,
  businessId: string,
  input: PromptStatusBatchInput,
) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "prompts:manage");
    await requireBusiness(tx, workspaceId, businessId);
    const updated = await setPromptStatus(tx, businessId, input.promptIds, input.status);
    return { updated: updated.length, promptIds: updated };
  });
}

/** Starts prompt generation: job row first (idempotent), then enqueue by job id. */
export async function startPromptGeneration(
  ctx: RequestContext,
  enqueue: Enqueue | null,
  workspaceId: string,
  businessId: string,
) {
  if (!enqueue) {
    throw new ApiError("SERVICE_UNAVAILABLE", "Background processing is not configured.");
  }
  const correlationId = randomUUID();
  const { jobId, created } = await withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "prompts:manage");
    await requireBusiness(tx, workspaceId, businessId);
    try {
      return await requestPromptGeneration(tx, workspaceId, businessId, correlationId);
    } catch (err) {
      if (pgErrorCode(err) === "P0002") throw notFound();
      throw err;
    }
  });
  await enqueue("prompt-intelligence", {
    jobId,
    workspaceId,
    correlationId,
    requestedAt: new Date().toISOString(),
  });
  return { jobId, created };
}

/** Enqueues direct provider requests for approved prompts; jobs contain IDs and enum values only. */
export async function startPromptObservations(
  ctx: RequestContext,
  enqueue: Enqueue | null,
  workspaceId: string,
  businessId: string,
  input: RequestPromptObservationsInput,
) {
  if (!enqueue)
    throw new ApiError("SERVICE_UNAVAILABLE", "Background processing is not configured.");
  const correlationId = randomUUID();
  const { jobId, created } = await withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "prompts:manage");
    await requireBusiness(tx, workspaceId, businessId);
    try {
      return await requestPromptObservations(tx, {
        workspaceId,
        businessId,
        promptIds: input.promptIds,
        providers: input.providers,
        modes: input.modes,
        idempotencyKey: input.idempotencyKey,
        correlationId,
      });
    } catch (err) {
      if (pgErrorCode(err) === "P0002") throw notFound();
      if (pgErrorCode(err) === "22023") {
        throw new ApiError("VALIDATION_FAILED", "Select approved prompts and supported providers.");
      }
      throw err;
    }
  });
  await enqueue("llm-monitoring", {
    jobId,
    workspaceId,
    correlationId,
    requestedAt: new Date().toISOString(),
  });
  return { jobId, created };
}

export function getPromptObservations(
  ctx: RequestContext,
  workspaceId: string,
  businessId: string,
) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "prompts:read");
    await requireBusiness(tx, workspaceId, businessId);
    const [observations, jobs] = await Promise.all([
      listLLMObservations(tx, workspaceId, businessId),
      listBusinessJobs(tx, businessId, LLM_OBSERVATION_JOB, 20),
    ]);
    return { observations, jobs };
  });
}
