import {
  findLLMObservationByIdempotencyKey,
  loadLLMObservationJobInput,
  markJobCompleted,
  markJobFailed,
  markJobRunning,
  saveLLMObservation,
  setJobProgress,
  writeAudit,
  type Database,
} from "@avp/database";
import {
  failureResponse,
  providerIdSchema,
  testingModeSchema,
  type LLMProvider,
} from "@avp/llm-providers";
import type { SupportedLlmProvider } from "@avp/shared";
import type { Logger } from "pino";
import { z } from "zod";
import { errorInfo, PermanentJobError, RetryableJobError, toQueueError } from "../jobs/errors";
import type { JobInput } from "../jobs/queue-worker";

const requestMetadataSchema = z.object({
  promptIds: z.array(z.uuid()).min(1).max(30),
  providers: z.array(providerIdSchema).min(1).max(3),
  modes: z.array(testingModeSchema).min(1).max(2),
});

export interface LLMObservationDeps {
  db: Database;
  providers: Partial<Record<SupportedLlmProvider, LLMProvider>>;
  models: Record<SupportedLlmProvider, string | undefined>;
  log: Pick<Logger, "info" | "warn" | "error">;
}

/** Runs the requested prompt × provider × mode matrix and persists each completed observation. */
export async function runLLMObservations(deps: LLMObservationDeps, input: JobInput) {
  const { db, log } = deps;
  const data = await loadLLMObservationJobInput(db, input.jobId, input.workspaceId);
  if (!data) throw new PermanentJobError("JOB_NOT_FOUND", "Observation job or business not found");
  if (data.jobStatus === "completed" || data.jobStatus === "cancelled")
    return { skipped: true as const };

  const metadata = requestMetadataSchema.safeParse(data.inputMetadata);
  if (!metadata.success)
    throw new PermanentJobError("INVALID_JOB_INPUT", "Observation job input is invalid");
  if (data.prompts.length !== metadata.data.promptIds.length) {
    throw new PermanentJobError(
      "PROMPTS_NOT_AVAILABLE",
      "One or more prompts are no longer approved",
    );
  }

  await markJobRunning(db, input.jobId);
  const total = data.prompts.length * metadata.data.providers.length * metadata.data.modes.length;
  let processed = 0;
  let saved = 0;
  let alreadySaved = 0;
  let failed = 0;
  const retryableErrors: Array<{ code: string; message: string }> = [];

  try {
    for (const prompt of data.prompts) {
      for (const providerName of metadata.data.providers) {
        for (const mode of metadata.data.modes) {
          const idempotencyKey = `${input.jobId}:${prompt.id}:v${prompt.promptVersion}:${providerName}:${mode}`;
          if (await findLLMObservationByIdempotencyKey(db, idempotencyKey)) {
            alreadySaved++;
            processed++;
            continue;
          }

          const provider = deps.providers[providerName];
          const result = provider
            ? await provider.generateAnswer({ promptId: prompt.id, promptText: prompt.text, mode })
            : failureResponse(
                providerName,
                prompt.id,
                mode,
                {
                  code: "PROVIDER_NOT_CONFIGURED",
                  message: "This provider is not configured on the worker",
                  retryable: false,
                },
                deps.models[providerName] ?? "unknown",
              );

          const retryableFailure = result.status === "failed" && result.error?.retryable === true;
          if (retryableFailure && input.attempt < input.maxAttempts) {
            retryableErrors.push({
              code: result.error?.code ?? "PROVIDER_ERROR",
              message: result.error?.message ?? "Provider request failed",
            });
          } else {
            await saveLLMObservation(db, {
              workspaceId: input.workspaceId,
              businessId: data.businessId,
              promptId: prompt.id,
              promptVersion: prompt.promptVersion,
              jobId: input.jobId,
              provider: providerName,
              model: result.model,
              mode,
              status: result.status,
              responseId: result.responseId ?? null,
              answerText: result.answerText,
              citations: result.citations,
              usage: result.usage,
              providerMetadata: result.metadata,
              error: result.error ?? null,
              searchUsed: result.searchUsed,
              groundingUsed: result.groundingUsed,
              latencyMs: result.latencyMs,
              idempotencyKey,
            });
            saved++;
            if (result.status === "failed") failed++;
          }
          processed++;
          await setJobProgress(db, input.jobId, (processed / total) * 100);
        }
      }
    }

    if (retryableErrors.length > 0 && input.attempt < input.maxAttempts) {
      const first = retryableErrors[0];
      throw new RetryableJobError(
        first?.code ?? "PROVIDER_ERROR",
        first?.message ?? "Provider request failed",
      );
    }

    const output = { requested: total, saved, alreadySaved, failed };
    await markJobCompleted(db, input.jobId, output);
    await writeAudit(db, {
      workspaceId: input.workspaceId,
      action: "llm.observations_completed",
      resourceType: "business",
      resourceId: data.businessId,
      metadata: { jobId: input.jobId, ...output },
    });
    log.info({ jobId: input.jobId, ...output }, "LLM observations completed");
    return { skipped: false as const, ...output };
  } catch (err) {
    const info = errorInfo(err);
    const final = !info.retryable || input.attempt >= input.maxAttempts;
    await markJobFailed(db, input.jobId, info, final);
    log.error({ jobId: input.jobId, err: info, final }, "LLM observation job failed");
    throw toQueueError(err, info);
  }
}
