import { completeReport } from "@avp/database";
import { PDFDocument } from "pdf-lib";
import { createTestDatabase, type TestDatabase } from "@avp/database/testing";
import { buildReportSnapshot } from "@avp/shared";
import { ApiError, createBusinessSchema } from "@avp/validation";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createWorkspaceBusiness } from "../businesses/service";
import { createWorkspaceForUser, type RequestContext } from "../workspaces/service";
import {
  exportReport,
  getBusinessReports,
  getReportDetail,
  getReportSchedules,
  removeReportSchedule,
  saveReportScheduleForBusiness,
  startReport,
  updateReportSchedule,
} from "./service";

let t: TestDatabase;
let owner: RequestContext;
let outsider: RequestContext;
let ws: string;
let biz: string;

beforeAll(async () => {
  t = await createTestDatabase();
  owner = { db: t.db, authUserId: await t.signUp("owner@example.com") };
  outsider = { db: t.db, authUserId: await t.signUp("outsider@example.com") };
  ws = (await createWorkspaceForUser(owner, { name: "Agency" })).id;
  biz = (await createWorkspaceBusiness(owner, ws, createBusinessSchema.parse({ name: "Acme" })))!
    .id;
});
afterAll(() => t.close());

describe("reports service", () => {
  it("requires a queue", async () => {
    await expect(
      startReport(owner, null, ws, biz, { reportType: "weekly_summary" }),
    ).rejects.toMatchObject({
      code: "SERVICE_UNAVAILABLE",
    });
  });

  it("creates, enqueues IDs only, exports the frozen snapshot, hides from outsiders", async () => {
    const enqueue = vi.fn(async () => undefined);
    const { reportId, jobId } = await startReport(owner, enqueue, ws, biz, {
      reportType: "weekly_summary",
    });
    expect(enqueue).toHaveBeenCalledWith(
      "reporting",
      expect.objectContaining({ jobId, workspaceId: ws }),
    );
    const pending = await getReportDetail(owner, ws, reportId);
    expect(pending.periodEnd.getTime() - pending.periodStart.getTime()).toBe(7 * 86_400_000);
    await expect(exportReport(owner, ws, reportId, { format: "csv" })).rejects.toMatchObject({
      code: "CONFLICT",
    });

    await completeReport(
      t.db,
      reportId,
      buildReportSnapshot({
        type: "weekly_summary",
        business: { name: "Acme", website: null, category: null, country: null },
        periodStart: pending.periodStart.toISOString(),
        periodEnd: pending.periodEnd.toISOString(),
        observations: [],
        recommendations: [],
        generatedAt: new Date().toISOString(),
      }),
    );
    const csv = await exportReport(owner, ws, reportId, { format: "csv" });
    expect(csv.contentType).toMatch(/text\/csv/);
    expect(csv.body.startsWith("mode,cohort")).toBe(true);
    const json = await exportReport(owner, ws, reportId, { format: "json" });
    expect(JSON.parse(json.body).type).toBe("weekly_summary");
    const pdf = await exportReport(owner, ws, reportId, { format: "pdf" });
    expect(pdf.contentType).toBe("application/pdf");
    expect(pdf.filename).toMatch(/\.pdf$/);
    const parsedPdf = await PDFDocument.load(pdf.body);
    expect(parsedPdf.getTitle()).toBe("Weekly visibility summary: Acme");
    expect(parsedPdf.getPageCount()).toBeGreaterThan(0);
    expect(await getBusinessReports(owner, ws, biz)).toHaveLength(1);

    await expect(getReportDetail(outsider, ws, reportId)).rejects.toBeInstanceOf(ApiError);
    await expect(getBusinessReports(outsider, ws, biz)).rejects.toBeInstanceOf(ApiError);
  });

  it("schedules recurring reports for members and isolates other workspaces", async () => {
    const schedule = await saveReportScheduleForBusiness(owner, ws, biz, {
      reportType: "weekly_summary",
      frequency: "weekly",
    });
    expect(schedule).toMatchObject({ reportType: "weekly_summary", enabled: true });
    expect(schedule?.nextRunAt).toBeInstanceOf(Date);
    expect(await getReportSchedules(owner, ws, biz)).toHaveLength(1);

    await expect(
      saveReportScheduleForBusiness(outsider, ws, biz, {
        reportType: "weekly_summary",
        frequency: "weekly",
      }),
    ).rejects.toBeInstanceOf(ApiError);
    await expect(getReportSchedules(outsider, ws, biz)).rejects.toBeInstanceOf(ApiError);
    await expect(
      updateReportSchedule(outsider, ws, schedule!.id, { enabled: true }),
    ).rejects.toBeInstanceOf(ApiError);

    const paused = await updateReportSchedule(owner, ws, schedule!.id, { enabled: false });
    expect(paused).toMatchObject({ enabled: false, nextRunAt: null });
    await expect(
      updateReportSchedule(owner, ws, "not-a-uuid", { enabled: true }),
    ).rejects.toMatchObject({ code: "RESOURCE_NOT_FOUND" });
    expect(await removeReportSchedule(owner, ws, schedule!.id)).toEqual({ deleted: true });
    expect(await getReportSchedules(owner, ws, biz)).toEqual([]);
  });
});
