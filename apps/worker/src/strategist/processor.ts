import {
  loadStrategistJobInput,
  markJobCompleted,
  markJobFailed,
  markJobRunning,
  saveStrategistRecommendations,
  setJobProgress,
  writeAudit,
  type Database,
} from "@avp/database";
import type { Logger } from "pino";
import { errorInfo, PermanentJobError, toQueueError } from "../jobs/errors";
import type { JobInput } from "../jobs/queue-worker";
import { CLASSIFIER_VERSION } from "../classification/classify";
import { analyzeStrategistEvidence } from "./analyzers";

export interface StrategistProcessorDeps {
  db: Database;
  log: Pick<Logger, "info" | "warn" | "error">;
}

/** Runs deterministic evidence tools and persists only reviewable, evidence-backed candidates. */
export async function runStrategistAnalysis(deps: StrategistProcessorDeps, input: JobInput) {
  const { db, log } = deps;
  const data = await loadStrategistJobInput(db, input.jobId, input.workspaceId, CLASSIFIER_VERSION);
  if (!data) throw new PermanentJobError("JOB_NOT_FOUND", "Strategist job or business not found");
  if (data.job.status === "completed" || data.job.status === "cancelled")
    return { skipped: true as const };

  try {
    await markJobRunning(db, input.jobId);
    await setJobProgress(db, input.jobId, 25);
    const analysis = analyzeStrategistEvidence(data);
    await setJobProgress(db, input.jobId, 70);
    const saved = await saveStrategistRecommendations(db, {
      workspaceId: input.workspaceId,
      businessId: data.business.id,
      jobId: input.jobId,
      createdBy: data.job.initiatedBy,
      candidates: analysis.candidates,
    });
    const output = {
      observationsConsidered: analysis.observationsConsidered,
      promptsConsidered: analysis.promptsConsidered,
      candidates: analysis.candidates.length,
      recommendationsCreated: saved.created,
      evidenceAdded: saved.evidenceAdded,
    };
    await markJobCompleted(db, input.jobId, output);
    await writeAudit(db, {
      workspaceId: input.workspaceId,
      action: "strategist.generation_completed",
      resourceType: "business",
      resourceId: data.business.id,
      metadata: { jobId: input.jobId, ...output },
    });
    log.info({ jobId: input.jobId, ...output }, "strategist analysis completed");
    return { skipped: false as const, ...output };
  } catch (err) {
    const info = errorInfo(err);
    const final = !info.retryable || input.attempt >= input.maxAttempts;
    await markJobFailed(db, input.jobId, info, final);
    log.error({ jobId: input.jobId, err: info, final }, "strategist analysis failed");
    throw toQueueError(err, info);
  }
}
