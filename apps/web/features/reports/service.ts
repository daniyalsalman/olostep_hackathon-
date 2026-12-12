import { assertCan } from "@avp/auth";
import {
  currentProfileId,
  deleteReportSchedule,
  getBusinessProfile,
  getReport,
  listReportSchedules,
  listReports,
  pgErrorCode,
  requestReport,
  saveReportSchedule,
  setReportScheduleEnabled,
  withUserContext,
} from "@avp/database";
import type { Enqueue } from "@avp/queue";
import { REPORT_DEFAULT_DAYS, reportToCsv } from "@avp/shared";
import {
  ApiError,
  type CreateReportInput,
  type CreateReportScheduleInput,
  type ReportExportQuery,
  type UpdateReportScheduleInput,
} from "@avp/validation";
import { randomUUID } from "node:crypto";
import { requireMembership, type RequestContext } from "../workspaces/service";
import { generateReportPdf } from "./pdf";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notFound = () => new ApiError("RESOURCE_NOT_FOUND", "The requested resource was not found.");

export function getBusinessReports(ctx: RequestContext, workspaceId: string, businessId: string) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "reports:read");
    if (!UUID_RE.test(businessId)) throw notFound();
    if (!(await getBusinessProfile(tx, workspaceId, businessId))) throw notFound();
    return listReports(tx, workspaceId, businessId);
  });
}

/** Creates a pending report; the snapshot is built by the reporting worker. */
export async function startReport(
  ctx: RequestContext,
  enqueue: Enqueue | null,
  workspaceId: string,
  businessId: string,
  input: CreateReportInput,
) {
  if (!enqueue)
    throw new ApiError("SERVICE_UNAVAILABLE", "Background processing is not configured.");
  const correlationId = randomUUID();
  const days = input.days ?? REPORT_DEFAULT_DAYS[input.reportType];
  const periodEnd = new Date();
  const periodStart = new Date(periodEnd.getTime() - days * 86_400_000);
  const { reportId, jobId } = await withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "reports:generate");
    if (!UUID_RE.test(businessId)) throw notFound();
    try {
      return await requestReport(tx, {
        workspaceId,
        businessId,
        reportType: input.reportType,
        periodStart,
        periodEnd,
        correlationId,
      });
    } catch (err) {
      if (pgErrorCode(err) === "P0002") throw notFound();
      throw err;
    }
  });
  await enqueue("reporting", {
    jobId,
    workspaceId,
    correlationId,
    requestedAt: new Date().toISOString(),
  });
  return { reportId, jobId };
}

export function getReportSchedules(ctx: RequestContext, workspaceId: string, businessId: string) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "reports:read");
    if (!UUID_RE.test(businessId)) throw notFound();
    if (!(await getBusinessProfile(tx, workspaceId, businessId))) throw notFound();
    return listReportSchedules(tx, workspaceId, businessId);
  });
}

/** Creates or updates the schedule for one report type; the scheduler generates the reports. */
export function saveReportScheduleForBusiness(
  ctx: RequestContext,
  workspaceId: string,
  businessId: string,
  input: CreateReportScheduleInput,
) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "reports:generate");
    if (!UUID_RE.test(businessId)) throw notFound();
    if (!(await getBusinessProfile(tx, workspaceId, businessId))) throw notFound();
    const userId = await currentProfileId(tx);
    if (!userId) throw new ApiError("UNAUTHENTICATED", "Sign in again to manage reports.");
    try {
      const row = await saveReportSchedule(tx, workspaceId, businessId, input, userId);
      if (!row) throw notFound();
      return row;
    } catch (err) {
      if (pgErrorCode(err) === "42501")
        throw new ApiError("FORBIDDEN", "You cannot schedule reports in this workspace.");
      throw err;
    }
  });
}

export function updateReportSchedule(
  ctx: RequestContext,
  workspaceId: string,
  scheduleId: string,
  input: UpdateReportScheduleInput,
) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "reports:generate");
    if (!UUID_RE.test(scheduleId)) throw notFound();
    const row = await setReportScheduleEnabled(tx, workspaceId, scheduleId, input.enabled);
    if (!row) throw notFound();
    return row;
  });
}

export function removeReportSchedule(ctx: RequestContext, workspaceId: string, scheduleId: string) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "reports:generate");
    if (!UUID_RE.test(scheduleId)) throw notFound();
    if (!(await deleteReportSchedule(tx, workspaceId, scheduleId))) throw notFound();
    return { deleted: true };
  });
}

export function getReportDetail(ctx: RequestContext, workspaceId: string, reportId: string) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "reports:read");
    if (!UUID_RE.test(reportId)) throw notFound();
    const report = await getReport(tx, workspaceId, reportId);
    if (!report) throw notFound();
    return report;
  });
}

type ReportPdfFile = { filename: string; contentType: "application/pdf"; body: Uint8Array };
type ReportTextFile = { filename: string; contentType: string; body: string };
type ReportExportFile = ReportPdfFile | ReportTextFile;

/** Exports a ready report from its frozen snapshot (never recomputed). */
export function exportReport(
  ctx: RequestContext,
  workspaceId: string,
  reportId: string,
  query: ReportExportQuery & { format: "pdf" },
): Promise<ReportPdfFile>;
export function exportReport(
  ctx: RequestContext,
  workspaceId: string,
  reportId: string,
  query: ReportExportQuery & { format: "csv" | "json" },
): Promise<ReportTextFile>;
export function exportReport(
  ctx: RequestContext,
  workspaceId: string,
  reportId: string,
  query: ReportExportQuery,
): Promise<ReportExportFile>;
export async function exportReport(
  ctx: RequestContext,
  workspaceId: string,
  reportId: string,
  query: ReportExportQuery,
) {
  const report = await getReportDetail(ctx, workspaceId, reportId);
  if (report.status !== "ready" || !report.snapshot) {
    throw new ApiError("CONFLICT", "The report is not ready yet.");
  }
  const base = `${report.reportType}-${report.periodEnd.toISOString().slice(0, 10)}`;
  if (query.format === "pdf") {
    return {
      filename: `${base}.pdf`,
      contentType: "application/pdf",
      body: await generateReportPdf(report.snapshot),
    };
  }
  return query.format === "csv"
    ? {
        filename: `${base}.csv`,
        contentType: "text/csv; charset=utf-8",
        body: reportToCsv(report.snapshot),
      }
    : {
        filename: `${base}.json`,
        contentType: "application/json; charset=utf-8",
        body: JSON.stringify(report.snapshot, null, 2),
      };
}
