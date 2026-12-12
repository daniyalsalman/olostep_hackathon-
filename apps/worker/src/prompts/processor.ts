import {
  addGeneratedPrompts,
  loadPromptGenerationInput,
  markJobCompleted,
  markJobFailed,
  markJobRunning,
  writeAudit,
  type Database,
} from "@avp/database";
import type { Logger } from "pino";
import { errorInfo, PermanentJobError, toQueueError } from "../jobs/errors";
import type { JobInput } from "../jobs/queue-worker";
import { generatePrompts } from "./generate";
import { generatePromptsWithLLM } from "./generate-llm";
import type { LLMProvider } from "@avp/llm-providers";

export interface PromptGenerationDeps {
  db: Database;
  llmProvider?: LLMProvider;
  log: Pick<Logger, "info" | "warn" | "error">;
}

/** Generates draft prompts for customer approval. Idempotent: duplicates are skipped by the DB. */
export async function runPromptGeneration(deps: PromptGenerationDeps, input: JobInput) {
  const { db, log } = deps;
  const data = await loadPromptGenerationInput(db, input.jobId, input.workspaceId);
  if (!data) throw new PermanentJobError("JOB_NOT_FOUND", "Generation job or business not found");
  if (data.jobStatus === "completed" || data.jobStatus === "cancelled") {
    return { skipped: true as const };
  }
  try {
    if (data.business.deletedAt) {
      throw new PermanentJobError("BUSINESS_DELETED", "Business was deleted");
    }
    await markJobRunning(db, input.jobId);
    const method = deps.llmProvider ? "llm" : "template";
    const generated = deps.llmProvider
      ? await generatePromptsWithLLM(data, deps.llmProvider)
      : generatePrompts(data);
    if (generated.length === 0) {
      throw new PermanentJobError(
        "INSUFFICIENT_PROFILE",
        "Add services, a category or locations to the business profile first",
      );
    }
    const added = await addGeneratedPrompts(
      db,
      { workspaceId: input.workspaceId, businessId: data.business.id, jobId: input.jobId },
      generated,
      method,
    );
    const output = {
      method,
      generated: generated.length,
      added,
      duplicates: generated.length - added,
    };
    await markJobCompleted(db, input.jobId, output);
    await writeAudit(db, {
      workspaceId: input.workspaceId,
      action: "prompts.generation_completed",
      resourceType: "business",
      resourceId: data.business.id,
      metadata: { jobId: input.jobId, ...output },
    });
    log.info({ jobId: input.jobId, ...output }, "prompt generation completed");
    return { skipped: false as const, ...output };
  } catch (err) {
    const info = errorInfo(err);
    const final = !info.retryable || input.attempt >= input.maxAttempts;
    await markJobFailed(db, input.jobId, info, final);
    log.error({ jobId: input.jobId, err: info, final }, "prompt generation failed");
    throw toQueueError(err, info);
  }
}
