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
import { businesses, dataSource } from "./businesses";
import { users } from "./identity";
import { jobs } from "./system";

/** Module 06 categories. */
export const competitorRelationship = pgEnum("competitor_relationship", [
  "direct",
  "indirect",
  "geographic",
  "product",
  "service",
  "alternative",
]);

/**
 * Discovered competitors start as `suggested`; only `approved` ones are measured. A competitor is
 * never approved automatically from a single signal (Module 06 "Important rule").
 */
export const competitorStatus = pgEnum("competitor_status", ["suggested", "approved", "rejected"]);

/**
 * A tracked competitor of one target business. Stored as its own identity (name, domain, aliases)
 * rather than as a full `businesses` row: competitors need just enough identity for entity
 * detection and comparison, and must not appear as the workspace's own businesses.
 */
export const competitors = pgTable(
  "competitors",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id").notNull(),
    businessId: uuid("business_id").notNull(),
    name: text("name").notNull(),
    website: text("website"),
    /** Lower-case registrable host without `www.`, derived from website; used for de-duplication. */
    domain: text("domain"),
    aliases: text("aliases")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    description: text("description"),
    relationshipType: competitorRelationship("relationship_type").notNull().default("direct"),
    status: competitorStatus("status").notNull().default("approved"),
    source: dataSource("source").notNull().default("user"),
    /** 0–1 for inferred competitors; null for user-added ones. */
    confidence: real("confidence"),
    discoveredByJobId: uuid("discovered_by_job_id").references(() => jobs.id, {
      onDelete: "set null",
    }),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: "competitors_business_fk",
      columns: [t.businessId, t.workspaceId],
      foreignColumns: [businesses.id, businesses.workspaceId],
    }).onDelete("cascade"),
    unique("competitors_id_workspace_key").on(t.id, t.workspaceId),
    index("competitors_business_idx").on(t.businessId, t.status),
    uniqueIndex("competitors_business_name_key").on(t.businessId, sql`lower(${t.name})`),
    uniqueIndex("competitors_business_domain_key")
      .on(t.businessId, t.domain)
      .where(sql`${t.domain} is not null`),
    check("competitors_name_length", sql`char_length(${t.name}) between 1 and 200`),
    check(
      "competitors_confidence_range",
      sql`${t.confidence} is null or ${t.confidence} between 0 and 1`,
    ),
  ],
).enableRLS();

/** Evidence behind a competitor: each signal that suggested or confirmed it. Append-only. */
export const competitorObservations = pgTable(
  "competitor_observations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id").notNull(),
    competitorId: uuid("competitor_id").notNull(),
    /** e.g. `search_result`, `comparison_article`, `directory_listing`. */
    observationType: text("observation_type").notNull(),
    observationData: jsonb("observation_data").$type<Record<string, unknown>>().notNull(),
    jobId: uuid("job_id").references(() => jobs.id, { onDelete: "set null" }),
    observedAt: timestamp("observed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: "competitor_observations_competitor_fk",
      columns: [t.competitorId, t.workspaceId],
      foreignColumns: [competitors.id, competitors.workspaceId],
    }).onDelete("cascade"),
    index("competitor_observations_competitor_idx").on(t.competitorId, t.observedAt.desc()),
  ],
).enableRLS();
