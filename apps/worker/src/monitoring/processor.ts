import {
  completedRunTasks,
  failRun,
  finalizeRun,
  getRunStatus,
  loadRunForJob,
  markJobCompleted,
  markJobFailed,
  markJobRunning,
  runTaskKey,
  saveLLMObservation,
  setJobProgress,
  setRunStatus,
  updateRunCounts,
  writeAudit,
  type Database,
} from "@avp/database";
import { failureResponse, type LLMProvider, type TestingMode } from "@avp/llm-providers";
import { estimateMonitoringRun, type SupportedLlmProvider } from "@avp/shared";
import type { Logger } from "pino";
import { evaluateRunAlerts } from "../alerts/evaluate";
import { assertRunWithinBudget, notifyBudgetUsage } from "../usage/budget";
import { classifyPendingObservations } from "../classification/run";
import { errorInfo, PermanentJobError, RetryableJobError, toQueueError } from "../jobs/errors";
import type { JobInput } from "../jobs/queue-worker";

export interface MonitoringRunDeps {
  db: Database;
  providers: Partial<Record<SupportedLlmProvider, LLMProvider>>;
  models: Record<SupportedLlmProvider, string | undefined>;
  log: Pick<Logger, "info" | "warn" | "error">;
}

interface Task {
  prompt: { id: string; version: number; text: string };
  provider: SupportedLlmProvider;
  mode: TestingMode;
  repetition: number;
}

/**
 * Executes one monitoring run (Module 09): the frozen prompt × provider × mode × repetition
 * matrix. Tasks already observed successfully are skipped, so BullMQ retries and user retries
 * never re-charge providers for completed work. Cancellation is checked before every task.
 * One provider failing never discards other providers' results (partial completion).
 */
export async function runMonitoringRun(deps: MonitoringRunDeps, input: JobInput) {
  const { db, log } = deps;
  const loaded = await loadRunForJob(db, input.jobId, input.workspaceId);
  if (!loaded) throw new PermanentJobError("JOB_NOT_FOUND", "Monitoring job or run not found");
  const { run } = loaded;
  if (
    loaded.jobStatus === "completed" ||
    loaded.jobStatus === "cancelled" ||
    run.status === "cancelled"
  ) {
    if (loaded.jobStatus !== "completed")
      await markJobCompleted(db, input.jobId, { cancelled: true });
    return { skipped: true as const };
  }

  const snapshot = run.configSnapshot;
  const tasks: Task[] = [];
  for (const prompt of snapshot.prompts) {
    for (const provider of snapshot.providers as SupportedLlmProvider[]) {
      for (const mode of snapshot.modes as TestingMode[]) {
        for (let repetition = 1; repetition <= snapshot.repetitionCount; repetition++) {
          tasks.push({ prompt, provider, mode, repetition });
        }
      }
    }
  }
  const geo = {
    ...(snapshot.geo.city ? { city: snapshot.geo.city } : {}),
    ...(snapshot.geo.country ? { country: snapshot.geo.country } : {}),
  };

  try {
    await markJobRunning(db, input.jobId);
    if (!(await setRunStatus(db, run.id, "preparing"))) return cancelled(deps, input, run.id);
    const done = await completedRunTasks(db, run.id);
    if (done.size === 0) {
      // Module 18 preflight: only before any request of this run has been made.
      await assertRunWithinBudget(db, {
        workspaceId: input.workspaceId,
        ...estimateMonitoringRun({
          prompts: snapshot.prompts.length,
          providers: (snapshot.providers as SupportedLlmProvider[]).map((p) => ({
            provider: p,
            model: deps.models[p] ?? "unknown",
          })),
          modes: snapshot.modes,
          repetitions: snapshot.repetitionCount,
        }),
      });
    }
    if (!(await setRunStatus(db, run.id, "running"))) return cancelled(deps, input, run.id);

    let attempted = 0;
    const retryable: { code: string; message: string }[] = [];
    for (const [i, task] of tasks.entries()) {
      const key = runTaskKey(
        task.prompt.id,
        task.prompt.version,
        task.provider,
        task.mode,
        task.repetition,
      );
      if (done.has(key)) continue;
      if ((await getRunStatus(db, run.id)) === "cancelled") return cancelled(deps, input, run.id);

      const provider = deps.providers[task.provider];
      const result = provider
        ? await provider.generateAnswer({
            promptId: task.prompt.id,
            promptText: task.prompt.text,
            mode: task.mode,
            ...(Object.keys(geo).length ? { geographicContext: geo } : {}),
          })
        : failureResponse(
            task.provider,
            task.prompt.id,
            task.mode,
            {
              code: "PROVIDER_NOT_CONFIGURED",
              message: "This provider is not configured on the worker",
              retryable: false,
            },
            deps.models[task.provider] ?? "unknown",
          );
      attempted++;

      const retryableFailure = result.status === "failed" && result.error?.retryable === true;
      if (retryableFailure && input.attempt < input.maxAttempts) {
        // Not stored yet: the queue retries the job and only unfinished tasks run again.
        retryable.push({
          code: result.error?.code ?? "PROVIDER_ERROR",
          message: result.error?.message ?? "Provider request failed",
        });
      } else {
        await saveLLMObservation(db, {
          workspaceId: input.workspaceId,
          businessId: run.businessId,
          promptId: task.prompt.id,
          promptVersion: task.prompt.version,
          jobId: input.jobId,
          monitoringRunId: run.id,
          repetition: task.repetition,
          provider: task.provider,
          model: result.model,
          mode: task.mode,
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
          // Deterministic: workspace, business, prompt version, provider, mode, config, run, slot.
          idempotencyKey: [
            "mr",
            input.workspaceId,
            run.businessId,
            run.configHash,
            run.id,
            `t${run.retryCount}`,
            key,
          ].join(":"),
        });
        if (result.status !== "failed") done.add(key);
      }
      await updateRunCounts(db, run.id, done.size);
      await setJobProgress(db, input.jobId, ((i + 1) / tasks.length) * 100);
    }

    if (retryable.length > 0) {
      const first = retryable[0]!;
      throw new RetryableJobError(first.code, first.message);
    }

    // Module 09: classify mentions, competitors and citations before finalizing the run.
    if (!(await setRunStatus(db, run.id, "processing_results")))
      return cancelled(deps, input, run.id);
    const classified = await classifyPendingObservations(db, run.businessId, { runId: run.id });
    const final = await finalizeRun(db, run.id);
    if (final) await evaluateRunAlerts(db, alertRun(run, input.workspaceId, final), log);
    await notifyBudgetUsage(db, input.workspaceId, log);
    const output = { tasks: tasks.length, attempted, classified, ...final };
    await markJobCompleted(db, input.jobId, output);
    await writeAudit(db, {
      workspaceId: input.workspaceId,
      action: "monitoring.run_finished",
      resourceType: "monitoring_run",
      resourceId: run.id,
      metadata: { jobId: input.jobId, ...output },
    });
    log.info({ jobId: input.jobId, runId: run.id, ...output }, "monitoring run finished");
    return { skipped: false as const, ...output };
  } catch (err) {
    const info = errorInfo(err);
    const finalAttempt = !info.retryable || input.attempt >= input.maxAttempts;
    await markJobFailed(db, input.jobId, info, finalAttempt);
    if (finalAttempt) {
      // Keep whatever succeeded: finalize from stored observations, or fail if nothing ran.
      const final = await finalizeRun(db, run.id);
      if (!final || final.succeeded === 0)
        await failRun(db, run.id, { code: info.code, message: info.message });
      await evaluateRunAlerts(
        db,
        alertRun(
          run,
          input.workspaceId,
          final && final.succeeded > 0
            ? final
            : { status: "failed", succeeded: 0, failed: run.totalTasks },
        ),
        log,
      );
    }
    log.error(
      { jobId: input.jobId, runId: run.id, err: info, final: finalAttempt },
      "monitoring run failed",
    );
    throw toQueueError(err, info);
  }
}

function alertRun(
  run: { id: string; businessId: string; businessName: string },
  workspaceId: string,
  final: { status: string; succeeded: number; failed: number },
) {
  return {
    ...final,
    id: run.id,
    workspaceId,
    businessId: run.businessId,
    businessName: run.businessName,
  };
}

async function cancelled(deps: MonitoringRunDeps, input: JobInput, runId: string) {
  await finalizeRun(deps.db, runId);
  await markJobCompleted(deps.db, input.jobId, { cancelled: true });
  deps.log.info({ jobId: input.jobId, runId }, "monitoring run cancelled");
  return { skipped: true as const, cancelled: true };
}
