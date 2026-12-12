import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  smallint,
  jsonb,
  pgTable,
  boolean,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { businesses } from "./businesses";
import { prompts } from "./prompts";
import { monitoringRuns } from "./monitoring";
import { jobs } from "./system";

/** Append-only provider observations. Raw answers and citations are retained for auditability. */
export const llmObservations = pgTable(
  "llm_observations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id").notNull(),
    businessId: uuid("business_id").notNull(),
    promptId: uuid("prompt_id").notNull(),
    promptVersion: integer("prompt_version").notNull(),
    jobId: uuid("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    /** Set when the observation belongs to a monitoring run (Phase 7). */
    monitoringRunId: uuid("monitoring_run_id").references(() => monitoringRuns.id, {
      onDelete: "cascade",
    }),
    /** 1-based repetition within a run's sampling configuration. */
    repetition: smallint("repetition").notNull().default(1),
    provider: text("provider").notNull(),
    model: text("model").notNull(),
    mode: text("mode").notNull(),
    status: text("status").notNull(),
    responseId: text("response_id"),
    answerText: text("answer_text").notNull().default(""),
    citations: jsonb("citations").$type<Array<Record<string, unknown>>>().notNull().default([]),
    usage: jsonb("usage").$type<Record<string, unknown>>().notNull().default({}),
    providerMetadata: jsonb("provider_metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    error: jsonb("error").$type<{ code: string; message: string; retryable: boolean }>(),
    searchUsed: boolean("search_used").notNull().default(false),
    groundingUsed: boolean("grounding_used").notNull().default(false),
    latencyMs: integer("latency_ms").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    /** Set when entity/citation classification last ran (Phase 8). */
    classifiedAt: timestamp("classified_at", { withTimezone: true }),
    classifierVersion: text("classifier_version"),
    observedAt: timestamp("observed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: "llm_observations_business_fk",
      columns: [t.businessId, t.workspaceId],
      foreignColumns: [businesses.id, businesses.workspaceId],
    }).onDelete("cascade"),
    foreignKey({
      name: "llm_observations_prompt_fk",
      columns: [t.promptId, t.workspaceId],
      foreignColumns: [prompts.id, prompts.workspaceId],
    }).onDelete("cascade"),
    unique("llm_observations_id_workspace_key").on(t.id, t.workspaceId),
    unique("llm_observations_id_workspace_business_key").on(t.id, t.workspaceId, t.businessId),
    uniqueIndex("llm_observations_idempotency_key").on(t.idempotencyKey),
    index("llm_observations_business_observed_idx").on(t.businessId, t.observedAt.desc()),
    index("llm_observations_run_idx")
      .on(t.monitoringRunId)
      .where(sql`${t.monitoringRunId} is not null`),
    index("llm_observations_prompt_observed_idx").on(t.promptId, t.observedAt.desc()),
    check(
      "llm_observations_provider_check",
      sql`${t.provider} in ('openai', 'anthropic', 'gemini')`,
    ),
    check("llm_observations_mode_check", sql`${t.mode} in ('model_only', 'web_grounded')`),
    check("llm_observations_status_check", sql`${t.status} in ('success', 'partial', 'failed')`),
    check("llm_observations_latency_check", sql`${t.latencyMs} >= 0`),
  ],
).enableRLS();
