import {
  findPreviousComparableRun,
  loadAlertSettings,
  loadMetricObservations,
  markNotificationEmail,
  notifyWorkspace,
  pendingNotificationEmails,
  type Database,
} from "@avp/database";
import { alertEmail, type EmailSender } from "@avp/notifications";
import { detectRunAlerts, type AlertCandidate } from "@avp/shared";
import type { Logger } from "pino";

type Log = Pick<Logger, "info" | "warn" | "error">;

/**
 * Module 17: after a run finishes, notify about the run outcome and about qualifying changes
 * versus the previous comparable run. Never throws: alerting must not fail a monitoring run.
 */
export async function evaluateRunAlerts(
  db: Database,
  run: {
    id: string;
    workspaceId: string;
    businessId: string;
    businessName: string;
    status: string;
    succeeded: number;
    failed: number;
  },
  log: Log,
) {
  try {
    const candidates: AlertCandidate[] = [];
    const meta = { runId: run.id, succeeded: run.succeeded, failed: run.failed };
    if (run.status === "failed") {
      candidates.push({
        type: "monitoring_failed",
        dedupKey: `monitoring_failed:${run.id}`,
        title: `Monitoring run failed for ${run.businessName}`,
        message: `No provider request in this run succeeded (${run.failed} failed). Check provider configuration and retry the run.`,
        metadata: meta,
      });
    } else if (run.status === "completed" || run.status === "partially_completed") {
      candidates.push({
        type: "monitoring_completed",
        dedupKey: `monitoring_completed:${run.id}`,
        title: `Monitoring run ${run.status === "completed" ? "completed" : "partially completed"} for ${run.businessName}`,
        message: `${run.succeeded} responses collected${run.failed ? `, ${run.failed} failed` : ""}.`,
        metadata: meta,
      });
      const settings = await loadAlertSettings(db, run.businessId);
      const previousRunId = settings.enabled ? await findPreviousComparableRun(db, run.id) : null;
      if (previousRunId) {
        const [current, previous] = await Promise.all([
          loadMetricObservations(db, run.businessId, { runId: run.id }),
          loadMetricObservations(db, run.businessId, { runId: previousRunId }),
        ]);
        candidates.push(
          ...detectRunAlerts({
            businessName: run.businessName,
            runId: run.id,
            previousRunId,
            current,
            previous,
            thresholds: { minSample: settings.minSample, changePoints: settings.changePoints },
          }),
        );
      }
    }
    const result = await notifyWorkspace(
      db,
      { workspaceId: run.workspaceId, businessId: run.businessId },
      candidates,
    );
    log.info({ runId: run.id, alerts: candidates.length, ...result }, "run alerts evaluated");
    return result;
  } catch (err) {
    log.error({ runId: run.id, err: (err as Error).message }, "run alert evaluation failed");
    return { created: 0, emailPending: 0 };
  }
}

/** Sends pending alert emails. Without a configured sender they are marked skipped. */
export async function deliverPendingEmails(
  db: Database,
  sender: EmailSender | null,
  appUrl: string,
  log: Log,
) {
  const pending = await pendingNotificationEmails(db);
  let sent = 0;
  for (const n of pending) {
    if (!sender) {
      await markNotificationEmail(db, n.id, "skipped", "email delivery is not configured");
      continue;
    }
    const reportId = typeof n.metadata?.reportId === "string" ? n.metadata.reportId : null;
    const url = reportId
      ? `${appUrl}/workspaces/${n.workspaceId}/reports/${reportId}`
      : n.businessId
        ? `${appUrl}/workspaces/${n.workspaceId}/businesses/${n.businessId}/visibility`
        : `${appUrl}/workspaces/${n.workspaceId}/businesses`;
    const res = await sender.send(
      alertEmail({
        to: n.to,
        title: n.title,
        message: n.message,
        businessName: n.businessName,
        url,
        cta: reportId ? "Open report" : undefined,
      }),
    );
    if (res.delivered) {
      sent++;
      await markNotificationEmail(db, n.id, "sent");
    } else {
      await markNotificationEmail(db, n.id, "failed", res.reason);
    }
  }
  if (pending.length) log.info({ pending: pending.length, sent }, "alert emails processed");
  return { pending: pending.length, sent };
}
