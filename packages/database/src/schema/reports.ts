import { REPORT_TYPES, type ReportSnapshot } from "@avp/shared";
import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { businesses } from "./businesses";
import { users } from "./identity";
import { jobs } from "./system";

export const reportType = pgEnum("report_type", REPORT_TYPES);
export const reportStatus = pgEnum("report_status", ["generating", "ready", "failed"]);

/**
 * Generated reports (Module 16). `snapshot` is written once when generation completes and is
 * never recomputed, so historical reports do not change when new metrics are collected.
 */
export const reports = pgTable(
  "reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id").notNull(),
    businessId: uuid("business_id").notNull(),
    reportType: reportType("report_type").notNull(),
    status: reportStatus("status").notNull().default("generating"),
    title: text("title").notNull(),
    periodStart: timestamp("period_start", { withTimezone: true }).notNull(),
    periodEnd: timestamp("period_end", { withTimezone: true }).notNull(),
    snapshot: jsonb("snapshot").$type<ReportSnapshot>(),
    reportVersion: text("report_version"),
    error: jsonb("error").$type<{ code: string; message: string }>(),
    jobId: uuid("job_id").references(() => jobs.id, { onDelete: "set null" }),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    generatedAt: timestamp("generated_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: "reports_business_fk",
      columns: [t.businessId, t.workspaceId],
      foreignColumns: [businesses.id, businesses.workspaceId],
    }).onDelete("cascade"),
    unique("reports_id_workspace_key").on(t.id, t.workspaceId),
    index("reports_business_created_idx").on(t.businessId, t.createdAt.desc()),
    check("reports_period_check", sql`${t.periodStart} < ${t.periodEnd}`),
    check("reports_ready_check", sql`(${t.status} = 'ready') = (${t.snapshot} is not null)`),
  ],
).enableRLS();
