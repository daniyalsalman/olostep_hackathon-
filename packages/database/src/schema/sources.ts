import { sql } from "drizzle-orm";
import {
  foreignKey,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { businesses } from "./businesses";
import { jobs } from "./system";

/** URLs found for a business (Olostep maps, crawls, searches). Deduplicated per business. */
export const discoveredUrls = pgTable(
  "discovered_urls",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id").notNull(),
    businessId: uuid("business_id").notNull(),
    url: text("url").notNull(),
    discoveredVia: text("discovered_via").notNull(), // "map" | "crawl" | "search" | "scrape_links"
    jobId: uuid("job_id").references(() => jobs.id, { onDelete: "set null" }),
    firstSeenAt: timestamp("first_seen_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: "discovered_urls_business_fk",
      columns: [t.businessId, t.workspaceId],
      foreignColumns: [businesses.id, businesses.workspaceId],
    }).onDelete("cascade"),
    uniqueIndex("discovered_urls_business_url_key").on(t.businessId, t.url),
  ],
).enableRLS();

/**
 * Retrieved page content. Each fetch is a new row (history preserved); content_hash supports
 * deduplication and change detection.
 */
export const crawledPages = pgTable(
  "crawled_pages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id").notNull(),
    businessId: uuid("business_id").notNull(),
    jobId: uuid("job_id").references(() => jobs.id, { onDelete: "set null" }),
    url: text("url").notNull(),
    title: text("title"),
    httpStatus: integer("http_status"),
    markdown: text("markdown"),
    contentHash: text("content_hash"),
    provider: text("provider").notNull().default("olostep"),
    providerResourceId: text("provider_resource_id"),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: "crawled_pages_business_fk",
      columns: [t.businessId, t.workspaceId],
      foreignColumns: [businesses.id, businesses.workspaceId],
    }).onDelete("cascade"),
    index("crawled_pages_business_fetched_idx").on(t.businessId, t.fetchedAt.desc()),
    index("crawled_pages_hash_idx")
      .on(t.businessId, t.contentHash)
      .where(sql`${t.contentHash} is not null`),
  ],
).enableRLS();
