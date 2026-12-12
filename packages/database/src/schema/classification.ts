import {
  CITATION_SOURCE_TYPES,
  ENTITY_MATCH_LEVELS,
  RECOMMENDATION_STATUSES,
  SENTIMENTS,
} from "@avp/shared";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  real,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { competitors } from "./competitors";
import { users } from "./identity";
import { llmObservations } from "./llm-observations";

export const entityMatchLevel = pgEnum("entity_match_level", ENTITY_MATCH_LEVELS);
export const recommendationStatus = pgEnum("recommendation_status", RECOMMENDATION_STATUSES);
export const sentiment = pgEnum("sentiment", SENTIMENTS);
export const citationSourceType = pgEnum("citation_source_type", CITATION_SOURCE_TYPES);
export const entityType = pgEnum("entity_type", ["target", "competitor"]);

/**
 * Per-observation classification of one entity (the target business or a tracked competitor):
 * Modules 10 and 11. Recommendation status and sentiment are separate fields by design.
 * Every row is explainable through `excerpt` and `reason`; human corrections are preserved.
 */
export const observationEntities = pgTable(
  "observation_entities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id").notNull(),
    businessId: uuid("business_id").notNull(),
    observationId: uuid("observation_id").notNull(),
    entityType: entityType("entity_type").notNull(),
    competitorId: uuid("competitor_id").references(() => competitors.id, { onDelete: "cascade" }),
    entityName: text("entity_name").notNull(),
    matchLevel: entityMatchLevel("match_level").notNull(),
    mentioned: boolean("mentioned").notNull(),
    mentionCount: integer("mention_count").notNull().default(0),
    recommendationStatus: recommendationStatus("recommendation_status").notNull(),
    sentiment: sentiment("sentiment").notNull(),
    /** Only set for explicitly numbered lists (never inferred from paragraph order). */
    listPosition: smallint("list_position"),
    excerpt: text("excerpt"),
    reason: text("reason").notNull(),
    confidence: real("confidence").notNull(),
    extractionMethod: text("extraction_method").notNull(),
    classifierVersion: text("classifier_version").notNull(),
    correctedBy: uuid("corrected_by").references(() => users.id, { onDelete: "set null" }),
    correctedAt: timestamp("corrected_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: "observation_entities_observation_fk",
      columns: [t.observationId, t.workspaceId],
      foreignColumns: [llmObservations.id, llmObservations.workspaceId],
    }).onDelete("cascade"),
    uniqueIndex("observation_entities_entity_key").on(
      t.observationId,
      t.entityType,
      sql`coalesce(${t.competitorId}, '00000000-0000-0000-0000-000000000000'::uuid)`,
    ),
    index("observation_entities_business_idx").on(t.businessId, t.entityType),
    check("observation_entities_confidence_check", sql`${t.confidence} between 0 and 1`),
    check(
      "observation_entities_competitor_check",
      sql`(${t.entityType} = 'competitor') = (${t.competitorId} is not null)`,
    ),
  ],
).enableRLS();

/** Normalized provider citations (Module 12). Being cited is not evidence of causation. */
export const observationCitations = pgTable(
  "observation_citations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id").notNull(),
    businessId: uuid("business_id").notNull(),
    observationId: uuid("observation_id").notNull(),
    url: text("url").notNull(),
    normalizedUrl: text("normalized_url").notNull(),
    domain: text("domain").notNull(),
    title: text("title"),
    sourceType: citationSourceType("source_type").notNull(),
    competitorId: uuid("competitor_id").references(() => competitors.id, { onDelete: "set null" }),
    position: smallint("position").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: "observation_citations_observation_fk",
      columns: [t.observationId, t.workspaceId],
      foreignColumns: [llmObservations.id, llmObservations.workspaceId],
    }).onDelete("cascade"),
    uniqueIndex("observation_citations_url_key").on(t.observationId, t.normalizedUrl),
    index("observation_citations_business_domain_idx").on(t.businessId, t.domain),
  ],
).enableRLS();
