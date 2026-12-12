import {
  completeReport,
  failReport,
  loadMetricObservations,
  loadReportJob,
  loadReportRecommendations,
  markJobCompleted,
  markJobFailed,
  markJobRunning,
  notifyWorkspace,
  writeAudit,
  type Database,
} from "@avp/database";
import { buildReportSnapshot } from "@avp/shared";
import type { Logger } from "pino";
import { errorInfo, PermanentJobError, toQueueError } from "../jobs/errors";
import type { JobInput } from "../jobs/queue-worker";

export interface ReportDeps {
  db: Database;
  log: Pick<Logger, "info" | "warn" | "error">;
  now?: () => Date;
}

/** Builds and freezes a report snapshot. Idempotent: a ready report is never rewritten. */
export async function runReportGeneration(deps: ReportDeps, input: JobInput) {
  const { db, log } = deps;
  const job = await loadReportJob(db, input.jobId, input.workspaceId);
  if (!job) throw new PermanentJobError("JOB_NOT_FOUND", "Report job not found");
  if (job.reportStatus !== "generating" || job.jobStatus === "completed") {
    return { skipped: true as const };
  }
  try {
    if (job.business.deletedAt)
      throw new PermanentJobError("BUSINESS_DELETED", "Business was deleted");
    await markJobRunning(db, input.jobId);
    const [observations, recommendations] = await Promise.all([
      loadMetricObservations(db, job.business.id, { since: job.periodStart, until: job.periodEnd }),
      loadReportRecommendations(db, input.workspaceId, job.business.id),
    ]);
    const { deletedAt: _d, id: _id, ...business } = job.business;
    const snapshot = buildReportSnapshot({
      type: job.reportType,
      business,
      periodStart: job.periodStart.toISOString(),
      periodEnd: job.periodEnd.toISOString(),
      observations,
      recommendations,
      generatedAt: (deps.now?.() ?? new Date()).toISOString(),
    });
    await completeReport(db, job.reportId, snapshot);
    const output = {
      reportId: job.reportId,
      observations: observations.length,
      version: snapshot.version,
    };
    await markJobCompleted(db, input.jobId, output);
    await writeAudit(db, {
      workspaceId: input.workspaceId,
      action: "reports.generation_completed",
      resourceType: "report",
      resourceId: job.reportId,
      metadata: { jobId: input.jobId, observations: observations.length },
    });
    // Alerting must never fail a generated report: the snapshot is already frozen.
    try {
      const day = (d: Date) => d.toISOString().slice(0, 10);
      await notifyWorkspace(db, { workspaceId: input.workspaceId, businessId: job.business.id }, [
        {
          type: "report_ready",
          dedupKey: `report_ready:${job.reportId}`,
          title: `${job.business.name} report is ready`,
          message: `"${snapshot.title}" covers ${day(job.periodStart)} to ${day(job.periodEnd)}. Open it to read it or download the PDF.`,
          metadata: { reportId: job.reportId, reportType: job.reportType },
        },
      ]);
    } catch (err) {
      log.error(
        { jobId: input.jobId, err: (err as Error).message },
        "report-ready notification failed",
      );
    }
    log.info({ jobId: input.jobId, ...output }, "report generated");
    return { skipped: false as const, ...output };
  } catch (err) {
    const info = errorInfo(err);
    const final = !info.retryable || input.attempt >= input.maxAttempts;
    await markJobFailed(db, input.jobId, info, final);
    if (final) await failReport(db, job.reportId, { code: info.code, message: info.message });
    log.error({ jobId: input.jobId, err: info, final }, "report generation failed");
    throw toQueueError(err, info);
  }
}
