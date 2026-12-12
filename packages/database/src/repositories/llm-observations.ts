import { estimateLlmCost } from "@avp/shared";
import { recordUsageEvent } from "./usage";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type { SupportedLlmProvider, TestingMode } from "@avp/shared";
import type { Database } from "../client";
import { queryRows } from "../raw";
import { jobs, llmObservations, prompts } from "../schema";

export const LLM_OBSERVATION_JOB = "llm_observation";

export async function requestPromptObservations(
  tx: Database,
  input: {
    workspaceId: string;
    businessId: string;
    promptIds: string[];
    providers: SupportedLlmProvider[];
    modes: TestingMode[];
    idempotencyKey: string;
    correlationId: string;
  },
) {
  const [row] = await queryRows<{ job_id: string; created: boolean }>(
    tx,
    sql`
      select * from app.request_prompt_observations(
        ${input.workspaceId}, ${input.businessId}, ${sql.param(input.promptIds)}::uuid[],
        ${sql.param(input.providers)}::text[], ${sql.param(input.modes)}::text[],
        ${input.idempotencyKey}, ${input.correlationId}
      )
    `,
  );
  if (!row) throw new Error("request_prompt_observations returned no row");
  return { jobId: row.job_id, created: row.created };
}

export async function loadLLMObservationJobInput(db: Database, jobId: string, workspaceId: string) {
  const [job] = await db
    .select({ businessId: jobs.businessId, inputMetadata: jobs.inputMetadata, status: jobs.status })
    .from(jobs)
    .where(
      and(
        eq(jobs.id, jobId),
        eq(jobs.workspaceId, workspaceId),
        eq(jobs.jobType, LLM_OBSERVATION_JOB),
      ),
    );
  if (!job?.businessId) return null;
  const promptIds = Array.isArray(job.inputMetadata.promptIds)
    ? job.inputMetadata.promptIds.filter((id): id is string => typeof id === "string")
    : [];
  const selectedPrompts = promptIds.length
    ? await db
        .select({ id: prompts.id, text: prompts.text, promptVersion: prompts.promptVersion })
        .from(prompts)
        .where(
          and(
            eq(prompts.workspaceId, workspaceId),
            eq(prompts.businessId, job.businessId),
            eq(prompts.status, "approved"),
            inArray(prompts.id, promptIds),
          ),
        )
    : [];
  return {
    jobStatus: job.status,
    businessId: job.businessId,
    workspaceId,
    inputMetadata: job.inputMetadata,
    prompts: selectedPrompts,
  };
}

export type LLMObservationInsert = typeof llmObservations.$inferInsert;

export async function findLLMObservationByIdempotencyKey(db: Database, idempotencyKey: string) {
  const [row] = await db
    .select({ id: llmObservations.id })
    .from(llmObservations)
    .where(eq(llmObservations.idempotencyKey, idempotencyKey));
  return row ?? null;
}

export async function saveLLMObservation(db: Database, observation: LLMObservationInsert) {
  const [row] = await db
    .insert(llmObservations)
    .values(observation)
    .onConflictDoNothing({ target: llmObservations.idempotencyKey })
    .returning({ id: llmObservations.id });
  // Module 18: one usage event per stored (billable) provider request; idempotent by observation.
  if (row && observation.status !== "failed") {
    const usage = (observation.usage ?? {}) as {
      inputTokens?: number;
      outputTokens?: number;
      estimatedCost?: number;
    };
    const route = (observation.providerMetadata as { route?: string } | undefined)?.route;
    await recordUsageEvent(db, {
      workspaceId: observation.workspaceId,
      businessId: observation.businessId,
      jobId: observation.jobId,
      provider: observation.provider,
      operation: `llm_${observation.mode}`,
      inputTokens: usage.inputTokens ?? null,
      outputTokens: usage.outputTokens ?? null,
      estimatedCostUsd: estimateLlmCost({
        model: observation.model,
        mode: observation.mode,
        ...(usage.inputTokens !== undefined ? { inputTokens: usage.inputTokens } : {}),
        ...(usage.outputTokens !== undefined ? { outputTokens: usage.outputTokens } : {}),
      }),
      // OpenRouter reports the billed cost; direct adapters do not.
      actualCostUsd: route === "openrouter" ? (usage.estimatedCost ?? null) : null,
      requestRef: `llm_observation:${row.id}`,
    });
  }
  return row?.id ?? null;
}

export function listLLMObservations(
  db: Database,
  workspaceId: string,
  businessId: string,
  limit = 100,
) {
  return db
    .select({
      id: llmObservations.id,
      promptId: llmObservations.promptId,
      promptVersion: llmObservations.promptVersion,
      provider: llmObservations.provider,
      model: llmObservations.model,
      mode: llmObservations.mode,
      status: llmObservations.status,
      responseId: llmObservations.responseId,
      answerText: llmObservations.answerText,
      citations: llmObservations.citations,
      usage: llmObservations.usage,
      error: llmObservations.error,
      searchUsed: llmObservations.searchUsed,
      groundingUsed: llmObservations.groundingUsed,
      latencyMs: llmObservations.latencyMs,
      observedAt: llmObservations.observedAt,
    })
    .from(llmObservations)
    .where(
      and(eq(llmObservations.workspaceId, workspaceId), eq(llmObservations.businessId, businessId)),
    )
    .orderBy(desc(llmObservations.observedAt))
    .limit(limit);
}
