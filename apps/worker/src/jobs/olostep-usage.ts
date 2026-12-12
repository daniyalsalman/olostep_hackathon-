import { recordUsageEvent, type Database } from "@avp/database";
import type { OlostepClientOptions } from "@avp/olostep";
import { estimateOlostepCost } from "@avp/shared";
import type { Logger } from "pino";
import { jobContext } from "./context";

/** Olostep `onUsage` hook: records each billable call against the current job (Module 18). */
export function olostepUsageRecorder(
  db: Database,
  log: Pick<Logger, "warn">,
): NonNullable<OlostepClientOptions["onUsage"]> {
  return ({ operation, usage, resourceId }) => {
    const ctx = jobContext.getStore();
    if (!ctx) return;
    recordUsageEvent(db, {
      workspaceId: ctx.workspaceId,
      jobId: ctx.jobId,
      provider: "olostep",
      operation,
      unit: "request",
      quantity: 1,
      estimatedCostUsd: estimateOlostepCost(operation),
      actualCostUsd: usage.costUsd ?? null,
      requestRef: `olostep:${operation}:${resourceId}`,
    }).catch((err: unknown) =>
      log.warn({ err: (err as Error).message, operation }, "failed to record Olostep usage"),
    );
  };
}
