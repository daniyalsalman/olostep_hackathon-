import {
  loadWorkspaceLimits,
  monthToDateSpend,
  notifyWorkspace,
  type Database,
} from "@avp/database";
import type { Logger } from "pino";
import { PermanentJobError } from "../jobs/errors";

const usd = (n: number) => `$${n.toFixed(2)}`;

/**
 * Module 18 execution preflight: rejects a run whose request volume exceeds the per-run limit or
 * whose estimated cost would exceed the workspace's monthly budget. Estimates, not charges.
 */
export async function assertRunWithinBudget(
  db: Database,
  input: { workspaceId: string; requests: number; estimatedCostUsd: number },
) {
  const limits = await loadWorkspaceLimits(db, input.workspaceId);
  if (limits.maxRequestsPerRun !== null && input.requests > limits.maxRequestsPerRun) {
    throw new PermanentJobError(
      "REQUEST_LIMIT_EXCEEDED",
      `This run needs ${input.requests} provider requests; the workspace limit is ${limits.maxRequestsPerRun} per run.`,
    );
  }
  if (limits.monthlyBudgetUsd !== null) {
    const spent = await monthToDateSpend(db, input.workspaceId);
    if (spent + input.estimatedCostUsd > limits.monthlyBudgetUsd) {
      throw new PermanentJobError(
        "BUDGET_EXCEEDED",
        `Estimated cost ${usd(input.estimatedCostUsd)} would exceed the monthly budget (${usd(spent)} of ${usd(limits.monthlyBudgetUsd)} used).`,
      );
    }
  }
}

/** Sends one "usage limit approached" alert per month per level (threshold, 100%). */
export async function notifyBudgetUsage(
  db: Database,
  workspaceId: string,
  log: Pick<Logger, "warn">,
  now = new Date(),
) {
  try {
    const limits = await loadWorkspaceLimits(db, workspaceId);
    if (!limits.monthlyBudgetUsd) return;
    const spent = await monthToDateSpend(db, workspaceId, now);
    const ratio = spent / limits.monthlyBudgetUsd;
    const level =
      ratio >= 1
        ? 100
        : ratio >= limits.alertThreshold
          ? Math.round(limits.alertThreshold * 100)
          : 0;
    if (!level) return;
    const month = now.toISOString().slice(0, 7);
    const blocked =
      level === 100
        ? " New monitoring runs are blocked until the budget is raised or the month ends."
        : "";
    await notifyWorkspace(db, { workspaceId, businessId: null }, [
      {
        type: "usage_limit_approached",
        dedupKey: `usage_limit:${month}:${level}`,
        title: level === 100 ? "Monthly budget reached" : `${level}% of the monthly budget used`,
        message: `Estimated spend this month is ${usd(spent)} of ${usd(limits.monthlyBudgetUsd)}.${blocked}`,
        metadata: { month, spent, budget: limits.monthlyBudgetUsd },
      },
    ]);
  } catch (err) {
    log.warn({ err: (err as Error).message }, "budget usage check failed");
  }
}
