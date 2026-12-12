import { PROMPT_CATEGORIES, PROMPT_COHORTS } from "@avp/shared";
import { sql, type SQL } from "drizzle-orm";
import {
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

export const promptCategory = pgEnum("prompt_category", PROMPT_CATEGORIES);
export const promptCohort = pgEnum("prompt_cohort", PROMPT_COHORTS);
/**
 * Lifecycle (Module 07): generated prompts start as `draft` and need approval; only `approved`
 * prompts are monitored. `paused` keeps a prompt in the library without monitoring it.
 */
export const promptStatus = pgEnum("prompt_status", [
  "draft",
  "approved",
  "paused",
  "rejected",
  "archived",
]);
export const promptGenerationMethod = pgEnum("prompt_generation_method", [
  "manual",
  "template",
  "llm",
]);

/** Explainable priority: each factor is 0–1; the score is their weighted sum (0–100). */
export interface PromptPriorityFactors {
  commercialIntent: number;
  serviceRelevance: number;
  geographicRelevance: number;
  discoveryValue: number;
}

export const prompts = pgTable(
  "prompts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id").notNull(),
    businessId: uuid("business_id").notNull(),
    text: text("text").notNull(),
    /** Case- and whitespace-insensitive form used for de-duplication. */
    normalizedText: text("normalized_text").generatedAlwaysAs(
      (): SQL => sql`lower(regexp_replace(btrim(${prompts.text}), '\\s+', ' ', 'g'))`,
    ),
    category: promptCategory("category").notNull(),
    /** Free-form intent label, e.g. `recommendation`, `price_check`. */
    intent: text("intent"),
    cohort: promptCohort("cohort").notNull(),
    language: text("language").notNull().default("en"),
    country: text("country"),
    location: text("location"),
    /** Service or product the prompt targets (by name: business collections are replaceable). */
    serviceName: text("service_name"),
    priority: smallint("priority").notNull().default(50),
    priorityFactors: jsonb("priority_factors").$type<PromptPriorityFactors>(),
    status: promptStatus("status").notNull().default("draft"),
    generationMethod: promptGenerationMethod("generation_method").notNull().default("manual"),
    generationJobId: uuid("generation_job_id").references(() => jobs.id, { onDelete: "set null" }),
    /** Bumped by the database whenever the text changes, so observations stay comparable. */
    promptVersion: integer("prompt_version").notNull().default(1),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    approvedBy: uuid("approved_by").references(() => users.id, { onDelete: "set null" }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: "prompts_business_fk",
      columns: [t.businessId, t.workspaceId],
      foreignColumns: [businesses.id, businesses.workspaceId],
    }).onDelete("cascade"),
    unique("prompts_id_workspace_key").on(t.id, t.workspaceId),
    uniqueIndex("prompts_business_text_key").on(t.businessId, t.language, t.normalizedText),
    index("prompts_business_status_idx").on(t.businessId, t.status, t.priority.desc()),
    check("prompts_text_length", sql`char_length(${t.text}) between 3 and 500`),
    check("prompts_priority_range", sql`${t.priority} between 0 and 100`),
    check("prompts_country_format", sql`${t.country} is null or ${t.country} ~ '^[A-Z]{2}$'`),
  ],
).enableRLS();
