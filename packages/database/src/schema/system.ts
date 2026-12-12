import { JOB_STATUSES } from "@avp/shared";
import { sql } from "drizzle-orm";
import {
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { users, workspaces } from "./identity";

export const jobStatus = pgEnum("job_status", JOB_STATUSES);

/**
 * Authoritative record of every long-running operation. BullMQ executes; this table is the audit
 * trail. `id` doubles as the BullMQ jobId so re-enqueueing the same row is idempotent.
 */
export const jobs = pgTable(
  "jobs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    /** Optional subject of the job, for listing a business's research history. */
    businessId: uuid("business_id"),
    jobType: text("job_type").notNull(),
    queueName: text("queue_name").notNull(),
    externalJobId: text("external_job_id"),
    idempotencyKey: text("idempotency_key"),
    correlationId: uuid("correlation_id").notNull(),
    initiatedBy: uuid("initiated_by").references(() => users.id, { onDelete: "set null" }),
    status: jobStatus("status").notNull().default("queued"),
    inputMetadata: jsonb("input_metadata").$type<Record<string, unknown>>().notNull().default({}),
    outputMetadata: jsonb("output_metadata").$type<Record<string, unknown>>(),
    error: jsonb("error").$type<{ code: string; message: string; retryable?: boolean }>(),
    attempts: integer("attempts").notNull().default(0),
    progress: integer("progress").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [
    index("jobs_workspace_created_idx").on(t.workspaceId, t.createdAt.desc()),
    index("jobs_workspace_status_idx").on(t.workspaceId, t.status),
    index("jobs_business_created_idx")
      .on(t.businessId, t.createdAt.desc())
      .where(sql`${t.businessId} is not null`),
    uniqueIndex("jobs_workspace_idempotency_key")
      .on(t.workspaceId, t.idempotencyKey)
      .where(sql`${t.idempotencyKey} is not null`),
  ],
).enableRLS();

/** Append-only audit trail. Written by the server with elevated credentials only. */
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id").references(() => workspaces.id, { onDelete: "cascade" }),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    resourceType: text("resource_type").notNull(),
    resourceId: uuid("resource_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_logs_workspace_created_idx").on(t.workspaceId, t.createdAt.desc())],
).enableRLS();
