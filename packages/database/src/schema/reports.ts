import { REPORT_SCHEDULE_FREQUENCIES, REPORT_TYPES, type ReportSnapshot } from "@avp/shared";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { businesses } from "./businesses";
import { users } from "./identity";
import { jobs } from "./system";

export const reportType = pgEnum("report_type", REPORT_TYPES);
export const reportStatus = pgEnum("report_status", ["generating", "ready", "failed"]);
export const reportFrequency = pgEnum("report_frequency", REPORT_SCHEDULE_FREQUENCIES);

/**
 * Recurring report definitions (Module 16). The scheduler creates one report per due slot; the
 * slot string is stored on the report so concurrent ticks cannot generate the same slot twice.
 */
export const reportSchedules = pgTable(
  "report_schedules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id").notNull(),
    businessId: uuid("business_id").notNull(),
    reportType: reportType("report_type").notNull(),
    frequency: reportFrequency("frequency").notNull().default("weekly"),
    enabled: boolean("enabled").notNull().default(true),
    /** Filled and advanced by `app.report_schedules_stamp`; null while disabled. */
    nextRunAt: timestamp("next_run_at", { withTimezone: true }),
    lastRunAt: timestamp("last_run_at", { withTimezone: true }),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: "report_schedules_business_fk",
      columns: [t.businessId, t.workspaceId],
      foreignColumns: [businesses.id, businesses.workspaceId],
    }).onDelete("cascade"),
    unique("report_schedules_business_type_key").on(t.businessId, t.reportType),
    index("report_schedules_due_idx")
      .on(t.nextRunAt)
      .where(sql`${t.enabled}`),
  ],
).enableRLS();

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
    /** Set when the report was produced by a recurring schedule rather than a user request. */
    scheduleId: uuid("schedule_id").references(() => reportSchedules.id, { onDelete: "set null" }),
    /** The schedule slot (`next_run_at` ISO) this report fills; prevents duplicate generation. */
    scheduleSlot: text("schedule_slot"),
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
    uniqueIndex("reports_schedule_slot_key")
      .on(t.scheduleId, t.scheduleSlot)
      .where(sql`${t.scheduleId} is not null`),
    index("reports_business_created_idx").on(t.businessId, t.createdAt.desc()),
    check("reports_period_check", sql`${t.periodStart} < ${t.periodEnd}`),
    check("reports_ready_check", sql`(${t.status} = 'ready') = (${t.snapshot} is not null)`),
  ],
).enableRLS();
