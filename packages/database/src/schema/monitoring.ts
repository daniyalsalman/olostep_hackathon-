import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { businesses } from "./businesses";
import { users } from "./identity";
import { jobs } from "./system";

export const monitoringFrequency = pgEnum("monitoring_frequency", [
  "manual",
  "daily",
  "weekly",
  "monthly",
]);
/** Module 09 run states. `processing_results` is used once classification (Phase 8) runs. */
export const monitoringRunStatus = pgEnum("monitoring_run_status", [
  "queued",
  "preparing",
  "running",
  "partially_completed",
  "processing_results",
  "completed",
  "failed",
  "cancelled",
]);
export const monitoringTrigger = pgEnum("monitoring_trigger", ["manual", "scheduled"]);

/** Per-business monitoring configuration (Module 09). One row per business. */
export const monitoringConfigs = pgTable(
  "monitoring_configs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id").notNull(),
    businessId: uuid("business_id").notNull(),
    providers: text("providers")
      .array()
      .notNull()
      .default(sql`'{openai}'::text[]`),
    modes: text("modes")
      .array()
      .notNull()
      .default(sql`'{model_only}'::text[]`),
    repetitionCount: smallint("repetition_count").notNull().default(1),
    /** Highest-priority approved prompts included in each run. */
    maxPrompts: smallint("max_prompts").notNull().default(25),
    frequency: monitoringFrequency("frequency").notNull().default("manual"),
    enabled: boolean("enabled").notNull().default(false),
    geoCountry: text("geo_country"),
    geoCity: text("geo_city"),
    nextRunAt: timestamp("next_run_at", { withTimezone: true }),
    updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: "monitoring_configs_business_fk",
      columns: [t.businessId, t.workspaceId],
      foreignColumns: [businesses.id, businesses.workspaceId],
    }).onDelete("cascade"),
    uniqueIndex("monitoring_configs_business_key").on(t.businessId),
    index("monitoring_configs_due_idx")
      .on(t.nextRunAt)
      .where(sql`${t.enabled} and ${t.frequency} <> 'manual'`),
    check(
      "monitoring_configs_providers_check",
      sql`cardinality(${t.providers}) between 1 and 3 and ${t.providers} <@ array['openai','anthropic','gemini']::text[]`,
    ),
    check(
      "monitoring_configs_modes_check",
      sql`cardinality(${t.modes}) between 1 and 2 and ${t.modes} <@ array['model_only','web_grounded']::text[]`,
    ),
    check("monitoring_configs_repetition_check", sql`${t.repetitionCount} between 1 and 5`),
    check("monitoring_configs_max_prompts_check", sql`${t.maxPrompts} between 1 and 100`),
    check(
      "monitoring_configs_geo_country_check",
      sql`${t.geoCountry} is null or ${t.geoCountry} ~ '^[A-Z]{2}$'`,
    ),
  ],
).enableRLS();

/** Frozen execution plan of a run: which prompt versions, providers and modes, how many times. */
export interface MonitoringRunSnapshot {
  providers: string[];
  modes: string[];
  repetitionCount: number;
  geo: { country: string | null; city: string | null };
  prompts: { id: string; version: number; text: string }[];
}

export const monitoringRuns = pgTable(
  "monitoring_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id").notNull(),
    businessId: uuid("business_id").notNull(),
    status: monitoringRunStatus("status").notNull().default("queued"),
    trigger: monitoringTrigger("trigger").notNull(),
    triggeredBy: uuid("triggered_by").references(() => users.id, { onDelete: "set null" }),
    /** Duplicate prevention: one run per business per slot (scheduled period or request key). */
    samplingSlot: text("sampling_slot").notNull(),
    configSnapshot: jsonb("config_snapshot").$type<MonitoringRunSnapshot>().notNull(),
    configHash: text("config_hash").notNull(),
    /** The job currently executing this run (replaced on retry). */
    jobId: uuid("job_id").references(() => jobs.id, { onDelete: "set null" }),
    retryCount: integer("retry_count").notNull().default(0),
    totalTasks: integer("total_tasks").notNull(),
    succeededTasks: integer("succeeded_tasks").notNull().default(0),
    failedTasks: integer("failed_tasks").notNull().default(0),
    error: jsonb("error").$type<{ code: string; message: string }>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [
    foreignKey({
      name: "monitoring_runs_business_fk",
      columns: [t.businessId, t.workspaceId],
      foreignColumns: [businesses.id, businesses.workspaceId],
    }).onDelete("cascade"),
    unique("monitoring_runs_id_workspace_key").on(t.id, t.workspaceId),
    uniqueIndex("monitoring_runs_slot_key").on(t.businessId, t.samplingSlot),
    index("monitoring_runs_business_created_idx").on(t.businessId, t.createdAt.desc()),
    check("monitoring_runs_total_check", sql`${t.totalTasks} >= 0`),
  ],
).enableRLS();
