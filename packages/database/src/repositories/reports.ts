import type { ReportSnapshot, ReportType } from "@avp/shared";
import { and, desc, eq, sql } from "drizzle-orm";
import type { Database } from "../client";
import { queryRows } from "../raw";
import { businesses, jobs, recommendations, reports } from "../schema";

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
