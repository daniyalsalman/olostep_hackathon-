import {
  STRATEGIST_CATEGORIES,
  STRATEGIST_EFFORTS,
  STRATEGIST_PRIORITIES,
  STRATEGIST_STATUSES,
} from "@avp/shared";
import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  jsonb,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { businesses } from "./businesses";
import { users } from "./identity";
import { llmObservations } from "./llm-observations";
import { jobs } from "./system";

export const strategistCategory = pgEnum("strategist_category", STRATEGIST_CATEGORIES);
export const strategistPriority = pgEnum("strategist_priority", STRATEGIST_PRIORITIES);
export const strategistEffort = pgEnum("strategist_effort", STRATEGIST_EFFORTS);
export const strategistStatus = pgEnum("strategist_status", STRATEGIST_STATUSES);

/** One durable, human-reviewable finding. Only the worker creates recommendations. */
export const recommendations = pgTable(
  "recommendations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id").notNull(),
    businessId: uuid("business_id").notNull(),
    generationJobId: uuid("generation_job_id").references(() => jobs.id, { onDelete: "set null" }),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    dedupKey: text("dedup_key").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    observedFact: text("observed_fact").notNull(),
    inference: text("inference").notNull(),
    suggestedActions: jsonb("suggested_actions").$type<string[]>().notNull(),
    uncertainty: text("uncertainty").notNull(),
    category: strategistCategory("category").notNull(),
    priority: strategistPriority("priority").notNull(),
    effort: strategistEffort("effort").notNull(),
    confidence: real("confidence").notNull(),
    status: strategistStatus("status").notNull().default("suggested"),
    agentVersion: text("agent_version").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: "recommendations_business_fk",
      columns: [t.businessId, t.workspaceId],
      foreignColumns: [businesses.id, businesses.workspaceId],
    }).onDelete("cascade"),
    unique("recommendations_id_workspace_business_key").on(t.id, t.workspaceId, t.businessId),
    uniqueIndex("recommendations_business_dedup_key").on(t.businessId, t.dedupKey),
    index("recommendations_business_created_idx").on(t.businessId, t.createdAt.desc()),
    check("recommendations_confidence_range", sql`${t.confidence} between 0 and 1`),
    check("recommendations_title_length", sql`char_length(${t.title}) between 1 and 240`),
    check(
      "recommendations_action_count",
      sql`jsonb_array_length(${t.suggestedActions}) between 1 and 8`,
    ),
  ],
).enableRLS();

/** Evidence must reference a successful raw answer belonging to the same workspace and business. */
export const recommendationEvidence = pgTable(
  "recommendation_evidence",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id").notNull(),
    businessId: uuid("business_id").notNull(),
    recommendationId: uuid("recommendation_id").notNull(),
    observationId: uuid("observation_id").notNull(),
    explanation: text("explanation").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: "recommendation_evidence_recommendation_fk",
      columns: [t.recommendationId, t.workspaceId, t.businessId],
      foreignColumns: [recommendations.id, recommendations.workspaceId, recommendations.businessId],
    }).onDelete("cascade"),
    foreignKey({
      name: "recommendation_evidence_observation_fk",
      columns: [t.observationId, t.workspaceId, t.businessId],
      foreignColumns: [llmObservations.id, llmObservations.workspaceId, llmObservations.businessId],
    }).onDelete("cascade"),
    uniqueIndex("recommendation_evidence_unique").on(t.recommendationId, t.observationId),
    index("recommendation_evidence_recommendation_idx").on(t.recommendationId),
  ],
).enableRLS();

/** Append-only history written by the database lifecycle trigger. */
export const recommendationStatusHistory = pgTable(
  "recommendation_status_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id").notNull(),
    businessId: uuid("business_id").notNull(),
    recommendationId: uuid("recommendation_id").notNull(),
    previousStatus: strategistStatus("previous_status"),
    newStatus: strategistStatus("new_status").notNull(),
    changedBy: uuid("changed_by").references(() => users.id, { onDelete: "set null" }),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: "recommendation_status_history_recommendation_fk",
      columns: [t.recommendationId, t.workspaceId, t.businessId],
      foreignColumns: [recommendations.id, recommendations.workspaceId, recommendations.businessId],
    }).onDelete("cascade"),
    index("recommendation_status_history_recommendation_idx").on(t.recommendationId, t.changedAt),
  ],
).enableRLS();
