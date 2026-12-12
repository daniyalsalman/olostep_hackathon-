import { createScheduledRun, dueMonitoringConfigs, type Database } from "@avp/database";
import type { Enqueue } from "@avp/queue";
import { randomUUID } from "node:crypto";
import type { Logger } from "pino";

export const SCHEDULER_INTERVAL_MS = 60_000;

/**
 * One scheduler pass: creates a run for each due daily/weekly/monthly config and enqueues it.
 * Slots are deterministic (`scheduled:<due time>`), so concurrent or repeated passes never create
 * duplicate runs; a run whose enqueue failed is re-enqueued on the next pass by job id.
 */
export async function runSchedulerTick(
  deps: {
    db: Database;
    enqueue: Enqueue;
    log: Pick<Logger, "info" | "warn" | "error">;
    /** Housekeeping run on every tick (e.g. alert email delivery). Failures are logged only. */
    afterTick?: () => Promise<unknown>;
  },
  now = new Date(),
) {
  const due = await dueMonitoringConfigs(deps.db, now);
  let created = 0;
  for (const cfg of due) {
    if (!cfg.nextRunAt) continue;
    const correlationId = randomUUID();
    try {
      const { result, skipped } = await createScheduledRun(
        deps.db,
        { ...cfg, nextRunAt: cfg.nextRunAt },
        correlationId,
      );
      if (skipped) {
        deps.log.warn({ businessId: cfg.businessId, reason: skipped }, "scheduled run skipped");
        continue;
      }
      if (result?.jobId) {
        await deps.enqueue("monitoring-runs", {
          jobId: result.jobId,
          workspaceId: cfg.workspaceId,
          correlationId,
          requestedAt: now.toISOString(),
        });
        if (result.created) created++;
      }
    } catch (err) {
      deps.log.error(
        { businessId: cfg.businessId, err: (err as Error).message },
        "scheduler failed for config",
      );
    }
  }
  if (deps.afterTick) {
    await deps
      .afterTick()
      .catch((err: unknown) =>
        deps.log.error({ err: (err as Error).message }, "scheduler housekeeping failed"),
      );
  }
  return { due: due.length, created };
}

export function startScheduler(deps: Parameters<typeof runSchedulerTick>[0]) {
  let running = false;
  const timer = setInterval(() => {
    if (running) return;
    running = true;
    runSchedulerTick(deps)
      .catch((err: unknown) =>
        deps.log.error({ err: (err as Error).message }, "scheduler tick failed"),
      )
      .finally(() => {
        running = false;
      });
  }, SCHEDULER_INTERVAL_MS);
  timer.unref();
  return { close: () => clearInterval(timer) };
}
