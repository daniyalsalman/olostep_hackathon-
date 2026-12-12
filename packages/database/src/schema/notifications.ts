import { NOTIFICATION_TYPES } from "@avp/shared";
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
  real,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { businesses } from "./businesses";
import { users, workspaces } from "./identity";

export const notificationType = pgEnum("notification_type", NOTIFICATION_TYPES);
export const emailStatus = pgEnum("email_status", ["pending", "sent", "failed", "skipped"]);

/** In-app notifications, one row per recipient. `dedup_key` prevents duplicate alerts. */
export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    businessId: uuid("business_id").references(() => businesses.id, { onDelete: "cascade" }),
    notificationType: notificationType("notification_type").notNull(),
    title: text("title").notNull(),
    message: text("message").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    dedupKey: text("dedup_key").notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    emailStatus: emailStatus("email_status"),
    emailError: text("email_error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("notifications_user_dedup_key").on(t.userId, t.dedupKey),
    index("notifications_user_created_idx").on(t.userId, t.workspaceId, t.createdAt.desc()),
    index("notifications_email_pending_idx")
      .on(t.createdAt)
      .where(sql`${t.emailStatus} = 'pending'`),
  ],
).enableRLS();

/** Per user, per workspace, per type delivery choices. Missing rows use NOTIFICATION_DEFAULTS. */
export const notificationPreferences = pgTable(
  "notification_preferences",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    notificationType: notificationType("notification_type").notNull(),
    inApp: boolean("in_app").notNull(),
    email: boolean("email").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("notification_preferences_key").on(t.workspaceId, t.userId, t.notificationType)],
).enableRLS();

/** Per-business alert thresholds (Module 17: configurable thresholds and minimum samples). */
export const alertSettings = pgTable(
  "alert_settings",
  {
    businessId: uuid("business_id").primaryKey(),
    workspaceId: uuid("workspace_id").notNull(),
    enabled: boolean("enabled").notNull().default(true),
    minSample: integer("min_sample").notNull().default(20),
    changePoints: real("change_points").notNull().default(0.1),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: "alert_settings_business_fk",
      columns: [t.businessId, t.workspaceId],
      foreignColumns: [businesses.id, businesses.workspaceId],
    }).onDelete("cascade"),
    check("alert_settings_min_sample_check", sql`${t.minSample} between 5 and 1000`),
    check("alert_settings_change_points_check", sql`${t.changePoints} between 0.01 and 1`),
  ],
).enableRLS();
