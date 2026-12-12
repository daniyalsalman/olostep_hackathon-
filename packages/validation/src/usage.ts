import { z } from "zod";

export const workspaceLimitsSchema = z.object({
  /** Monthly estimated-spend budget in USD; null removes the limit. */
  monthlyBudgetUsd: z.number().min(0).max(1_000_000).nullable(),
  /** Maximum provider requests one monitoring run may make; null removes the limit. */
  maxRequestsPerRun: z.number().int().min(1).max(100_000).nullable(),
  alertThreshold: z.number().min(0.1).max(1),
});
export type WorkspaceLimitsBody = z.infer<typeof workspaceLimitsSchema>;
