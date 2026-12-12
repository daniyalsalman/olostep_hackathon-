import { sql } from "drizzle-orm";
import {
  check,
  doublePrecision,
  index,
  integer,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { businesses } from "./businesses";
import { workspaces } from "./identity";
import { jobs } from "./system";

/**
 * Append-only record of billable third-party calls (Module 18). Written by the worker only.
 * `estimated_cost_usd` comes from the pricing configuration; `actual_cost_usd` only when the
 * provider reports a cost. `request_ref` makes recording idempotent.
 */
export const usageEvents = pgTable(
  "usage_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    businessId: uuid("business_id").references(() => businesses.id, { onDelete: "set null" }),
    jobId: uuid("job_id").references(() => jobs.id, { onDelete: "set null" }),
    provider: text("provider").notNull(),
    operation: text("operation").notNull(),
    unit: text("unit").notNull().default("request"),
    quantity: doublePrecision("quantity").notNull().default(1),
    inputTokens: integer("input_tokens"),
    outputTokens: integer("output_tokens"),
    estimatedCostUsd: doublePrecision("estimated_cost_usd").notNull(),
    actualCostUsd: doublePrecision("actual_cost_usd"),
    requestRef: text("request_ref"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("usage_events_request_ref_key")
      .on(t.provider, t.requestRef)
      .where(sql`${t.requestRef} is not null`),
    index("usage_events_workspace_created_idx").on(t.workspaceId, t.createdAt.desc()),
    check(
      "usage_events_costs_check",
      sql`${t.estimatedCostUsd} >= 0 and coalesce(${t.actualCostUsd}, 0) >= 0`,
    ),
  ],
).enableRLS();

/** Workspace budget controls. Missing row or null values mean "no limit". */
export const workspaceLimits = pgTable(
  "workspace_limits",
  {
    workspaceId: uuid("workspace_id")
      .primaryKey()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    monthlyBudgetUsd: doublePrecision("monthly_budget_usd"),
    maxRequestsPerRun: integer("max_requests_per_run"),
    /** Fraction of the budget at which a usage alert is sent. */
    alertThreshold: real("alert_threshold").notNull().default(0.8),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check(
      "workspace_limits_budget_check",
      sql`${t.monthlyBudgetUsd} is null or ${t.monthlyBudgetUsd} >= 0`,
    ),
    check(
      "workspace_limits_requests_check",
      sql`${t.maxRequestsPerRun} is null or ${t.maxRequestsPerRun} >= 1`,
    ),
    check("workspace_limits_threshold_check", sql`${t.alertThreshold} between 0.1 and 1`),
  ],
).enableRLS();
