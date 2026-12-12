import {
  REPORT_SCHEDULE_PERIOD_DAYS,
  REPORT_TYPE_LABELS,
  type ReportScheduleFrequency,
  type ReportSnapshot,
  type ReportType,
} from "@avp/shared";
import { and, desc, eq, isNotNull, lte, sql } from "drizzle-orm";
import type { Database } from "../client";
import { queryRows } from "../raw";
import { businesses, jobs, recommendations, reportSchedules, reports } from "../schema";
import { writeAudit } from "./jobs";

export const REPORT_JOB = "report_generation";

// ---------------------------------------------------------------------------------------------
// Member-facing (call inside withUserContext; RLS applies)
// ---------------------------------------------------------------------------------------------

/** Creates a pending report and its job. Throws 42501 (role), 22023 (period), P0002 (business). */
export async function requestReport(
  tx: Database,
  input: {
    workspaceId: string;
    businessId: string;
    reportType: ReportType;
    periodStart: Date;
    periodEnd: Date;
    correlationId: string;
  },
) {
  const [row] = await queryRows<{ report_id: string; job_id: string }>(
    tx,
    sql`select * from app.request_report(${input.workspaceId}, ${input.businessId}, ${input.reportType}::public.report_type, ${input.periodStart.toISOString()}::timestamptz, ${input.periodEnd.toISOString()}::timestamptz, ${input.correlationId})`,
  );
  if (!row) throw new Error("request_report returned no row");
  return { reportId: row.report_id, jobId: row.job_id };
}

const summaryColumns = {
  id: reports.id,
  businessId: reports.businessId,
  reportType: reports.reportType,
  status: reports.status,
  title: reports.title,
  periodStart: reports.periodStart,
  periodEnd: reports.periodEnd,
  error: reports.error,
  generatedAt: reports.generatedAt,
  createdAt: reports.createdAt,
};

export function listReports(tx: Database, workspaceId: string, businessId: string, limit = 50) {
  return tx
    .select(summaryColumns)
    .from(reports)
    .where(and(eq(reports.workspaceId, workspaceId), eq(reports.businessId, businessId)))
    .orderBy(desc(reports.createdAt))
    .limit(limit);
}

export async function getReport(tx: Database, workspaceId: string, reportId: string) {
  const [row] = await tx
    .select({ ...summaryColumns, snapshot: reports.snapshot, reportVersion: reports.reportVersion })
    .from(reports)
    .where(and(eq(reports.workspaceId, workspaceId), eq(reports.id, reportId)));
  return row ?? null;
}

export interface ReportScheduleInput {
  reportType: ReportType;
  frequency: ReportScheduleFrequency;
}

const scheduleColumns = {
  id: reportSchedules.id,
  businessId: reportSchedules.businessId,
  reportType: reportSchedules.reportType,
  frequency: reportSchedules.frequency,
  enabled: reportSchedules.enabled,
  nextRunAt: reportSchedules.nextRunAt,
  lastRunAt: reportSchedules.lastRunAt,
  createdAt: reportSchedules.createdAt,
};

export function listReportSchedules(tx: Database, workspaceId: string, businessId: string) {
  return tx
    .select(scheduleColumns)
    .from(reportSchedules)
    .where(
      and(eq(reportSchedules.workspaceId, workspaceId), eq(reportSchedules.businessId, businessId)),
    )
    .orderBy(desc(reportSchedules.createdAt));
}

/** One schedule per business and report type: re-saving a type updates it and re-enables it. */
export async function saveReportSchedule(
  tx: Database,
  workspaceId: string,
  businessId: string,
  input: ReportScheduleInput,
  userId: string,
) {
  await tx
    .insert(reportSchedules)
    .values({
      workspaceId,
      businessId,
      reportType: input.reportType,
      frequency: input.frequency,
      createdBy: userId,
    })
    .onConflictDoUpdate({
      target: [reportSchedules.businessId, reportSchedules.reportType],
      set: { frequency: input.frequency, enabled: true },
    });
  const [row] = await tx
    .select(scheduleColumns)
    .from(reportSchedules)
    .where(
      and(
        eq(reportSchedules.workspaceId, workspaceId),
        eq(reportSchedules.businessId, businessId),
        eq(reportSchedules.reportType, input.reportType),
      ),
    );
  return row ?? null;
}

export async function setReportScheduleEnabled(
  tx: Database,
  workspaceId: string,
  scheduleId: string,
  enabled: boolean,
) {
  const rows = await tx
    .update(reportSchedules)
    .set({ enabled })
    .where(and(eq(reportSchedules.workspaceId, workspaceId), eq(reportSchedules.id, scheduleId)))
    .returning(scheduleColumns);
  return rows[0] ?? null;
}

export async function deleteReportSchedule(tx: Database, workspaceId: string, scheduleId: string) {
  const rows = await tx
    .delete(reportSchedules)
    .where(and(eq(reportSchedules.workspaceId, workspaceId), eq(reportSchedules.id, scheduleId)))
    .returning({ id: reportSchedules.id });
  return rows.length === 1;
}

// ---------------------------------------------------------------------------------------------
// Worker-only (privileged connection; every query is scoped explicitly)
// ---------------------------------------------------------------------------------------------

export async function loadReportJob(db: Database, jobId: string, workspaceId: string) {
  const [row] = await db
    .select({
      jobStatus: jobs.status,
      reportId: reports.id,
      reportStatus: reports.status,
      reportType: reports.reportType,
      periodStart: reports.periodStart,
      periodEnd: reports.periodEnd,
      business: {
        id: businesses.id,
        name: businesses.name,
        website: businesses.website,
        category: businesses.category,
        country: businesses.country,
        deletedAt: businesses.deletedAt,
      },
    })
    .from(reports)
    .innerJoin(jobs, eq(jobs.id, reports.jobId))
    .innerJoin(businesses, eq(businesses.id, reports.businessId))
    .where(
      and(
        eq(reports.jobId, jobId),
        eq(reports.workspaceId, workspaceId),
        eq(jobs.workspaceId, workspaceId),
        eq(jobs.jobType, REPORT_JOB),
      ),
    );
  return row ?? null;
}

/** Current recommendations, frozen into the report as of generation time. */
export function loadReportRecommendations(db: Database, workspaceId: string, businessId: string) {
  return db
    .select({
      id: recommendations.id,
      title: recommendations.title,
      category: recommendations.category,
      priority: recommendations.priority,
      effort: recommendations.effort,
      status: recommendations.status,
      confidence: recommendations.confidence,
      observedFact: recommendations.observedFact,
      suggestedActions: recommendations.suggestedActions,
      uncertainty: recommendations.uncertainty,
    })
    .from(recommendations)
    .where(
      and(eq(recommendations.workspaceId, workspaceId), eq(recommendations.businessId, businessId)),
    )
    .orderBy(desc(recommendations.createdAt))
    .limit(50);
}

/** Writes the snapshot once. A report that is already ready is never overwritten. */
export async function completeReport(db: Database, reportId: string, snapshot: ReportSnapshot) {
  const rows = await db
    .update(reports)
    .set({
      status: "ready",
      snapshot,
      title: snapshot.title,
      reportVersion: snapshot.version,
      generatedAt: sql`now()`,
      error: null,
    })
    .where(and(eq(reports.id, reportId), eq(reports.status, "generating")))
    .returning({ id: reports.id });
  return rows.length === 1;
}

export async function failReport(
  db: Database,
  reportId: string,
  error: { code: string; message: string },
) {
  await db
    .update(reports)
    .set({ status: "failed", error })
    .where(and(eq(reports.id, reportId), eq(reports.status, "generating")));
}

export interface DueReportSchedule {
  id: string;
  workspaceId: string;
  businessId: string;
  reportType: ReportType;
  frequency: ReportScheduleFrequency;
  nextRunAt: Date;
  createdBy: string | null;
}

/** Enabled schedules whose slot has arrived, oldest first. */
export function dueReportSchedules(db: Database, now: Date, limit = 50) {
  return db
    .select({
      id: reportSchedules.id,
      workspaceId: reportSchedules.workspaceId,
      businessId: reportSchedules.businessId,
      reportType: reportSchedules.reportType,
      frequency: reportSchedules.frequency,
      nextRunAt: reportSchedules.nextRunAt,
      createdBy: reportSchedules.createdBy,
    })
    .from(reportSchedules)
    .where(
      and(
        eq(reportSchedules.enabled, true),
        isNotNull(reportSchedules.nextRunAt),
        lte(reportSchedules.nextRunAt, now),
      ),
    )
    .orderBy(reportSchedules.nextRunAt)
    .limit(limit);
}

/**
 * Creates the report and job for one due slot, then advances the schedule. The slot string is
 * unique per schedule, so a repeated or concurrent tick cannot generate the same slot twice; the
 * advance happens in the same transaction, so a crash leaves both untouched.
 */
export async function createScheduledReport(
  db: Database,
  schedule: DueReportSchedule & { nextRunAt: Date },
  correlationId: string,
) {
  return db.transaction(async (tx) => {
    const slot = `scheduled:${schedule.nextRunAt.toISOString()}`;
    const periodEnd = schedule.nextRunAt;
    const periodStart = new Date(
      periodEnd.getTime() - REPORT_SCHEDULE_PERIOD_DAYS[schedule.frequency] * 86_400_000,
    );
    const [created] = await tx
      .insert(reports)
      .values({
        workspaceId: schedule.workspaceId,
        businessId: schedule.businessId,
        reportType: schedule.reportType,
        title: REPORT_TYPE_LABELS[schedule.reportType],
        periodStart,
        periodEnd,
        scheduleId: schedule.id,
        scheduleSlot: slot,
        createdBy: schedule.createdBy,
      })
      .onConflictDoNothing({
        target: [reports.scheduleId, reports.scheduleSlot],
        where: sql`${reports.scheduleId} is not null`,
      })
      .returning({ id: reports.id });

    await tx
      .update(reportSchedules)
      .set({
        lastRunAt: sql`now()`,
        // Skip slots missed while the worker was down instead of replaying them.
        nextRunAt: sql`case
          when app.report_next_run(${reportSchedules.frequency}, ${reportSchedules.nextRunAt}) > now()
            then app.report_next_run(${reportSchedules.frequency}, ${reportSchedules.nextRunAt})
          else app.report_next_run(${reportSchedules.frequency}, now()) end`,
      })
      .where(eq(reportSchedules.id, schedule.id));

    if (!created) return { created: false as const, reportId: null, jobId: null };

    const [job] = await tx
      .insert(jobs)
      .values({
        workspaceId: schedule.workspaceId,
        businessId: schedule.businessId,
        jobType: REPORT_JOB,
        queueName: "reporting",
        correlationId,
        initiatedBy: schedule.createdBy,
        inputMetadata: { reportId: created.id, scheduleId: schedule.id },
      })
      .returning({ id: jobs.id });
    if (!job) throw new Error("scheduled report job insert returned no row");
    await tx.update(reports).set({ jobId: job.id }).where(eq(reports.id, created.id));
    await writeAudit(tx, {
      workspaceId: schedule.workspaceId,
      action: "reports.generation_requested",
      resourceType: "report",
      resourceId: created.id,
      metadata: { scheduleId: schedule.id, slot, reportType: schedule.reportType },
    });
    return { created: true as const, reportId: created.id, jobId: job.id };
  });
}
