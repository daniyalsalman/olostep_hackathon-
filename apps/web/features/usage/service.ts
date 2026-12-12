import { assertCan } from "@avp/auth";
import {
  getWorkspaceLimits,
  monthToDateSpend,
  saveWorkspaceLimits,
  scheduledMonitoringLoad,
  usageSummary,
  withUserContext,
} from "@avp/database";
import {
  estimateMonitoringRun,
  FORECAST_MODELS,
  PRICING_VERSION,
  RUNS_PER_MONTH,
} from "@avp/shared";
import type { WorkspaceLimitsBody } from "@avp/validation";
import { requireMembership, type RequestContext } from "../workspaces/service";

/** Month-to-date usage with budget status. Costs are estimates unless provider-reported. */
export function getUsage(ctx: RequestContext, workspaceId: string) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "usage:read");
    const [summary, limits] = await Promise.all([
      usageSummary(tx, workspaceId),
      getWorkspaceLimits(tx, workspaceId),
    ]);
    return { ...summary, limits, pricingVersion: PRICING_VERSION };
  });
}

/** Projected monthly cost of enabled scheduled monitoring, using configured pricing. */
export function getUsageForecast(ctx: RequestContext, workspaceId: string) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "usage:read");
    const [load, spent, limits] = await Promise.all([
      scheduledMonitoringLoad(tx, workspaceId),
      monthToDateSpend(tx, workspaceId),
      getWorkspaceLimits(tx, workspaceId),
    ]);
    const businesses = load.map((c) => {
      const perRun = estimateMonitoringRun({
        prompts: c.prompts,
        providers: c.providers.map((p) => ({
          provider: p,
          model: FORECAST_MODELS[p] ?? "unknown",
        })),
        modes: c.modes,
        repetitions: c.repetitionCount,
      });
      const runs = RUNS_PER_MONTH[c.frequency] ?? 0;
      return {
        businessId: c.businessId,
        frequency: c.frequency,
        requestsPerRun: perRun.requests,
        estimatedCostPerRunUsd: perRun.estimatedCostUsd,
        runsPerMonth: runs,
        estimatedMonthlyCostUsd: Math.round(perRun.estimatedCostUsd * runs * 100) / 100,
        exceedsRequestLimit:
          limits.maxRequestsPerRun !== null && perRun.requests > limits.maxRequestsPerRun,
      };
    });
    const projected = businesses.reduce((s, b) => s + b.estimatedMonthlyCostUsd, 0);
    return {
      monthToDateUsd: spent,
      projectedScheduledMonthlyUsd: Math.round(projected * 100) / 100,
      monthlyBudgetUsd: limits.monthlyBudgetUsd,
      businesses,
      pricingVersion: PRICING_VERSION,
      note: "Estimates from configured pricing with default models; actual charges may differ.",
    };
  });
}

export function getLimits(ctx: RequestContext, workspaceId: string) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "usage:read");
    return getWorkspaceLimits(tx, workspaceId);
  });
}

export function updateLimits(ctx: RequestContext, workspaceId: string, input: WorkspaceLimitsBody) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "settings:manage");
    return saveWorkspaceLimits(tx, workspaceId, input);
  });
}
