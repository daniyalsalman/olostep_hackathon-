import {
  createBusiness,
  createWorkspace,
  getReport,
  listMyNotifications,
  requestReport,
  withUserContext,
} from "@avp/database";
import { createTestDatabase, type TestDatabase } from "@avp/database/testing";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { runReportGeneration, type ReportDeps } from "./processor";

let t: TestDatabase;
let owner: string;
let ws: string;
const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() } as unknown as ReportDeps["log"];
const as = <T>(fn: Parameters<typeof withUserContext<T>>[2]) =>
  withUserContext(t.db, { authUserId: owner }, fn);

beforeAll(async () => {
  t = await createTestDatabase();
  owner = await t.signUp("owner@example.com");
  ws = await as((tx) => createWorkspace(tx, { name: "Acme", slug: "acme" }));
});
afterAll(() => t.close());

describe("report generation processor", () => {
  it("freezes a snapshot once and skips on redelivery", async () => {
    const { reportId, jobId } = await as(async (tx) => {
      const biz = await createBusiness(tx, ws, { name: "Acme Dental" }, {});
      return requestReport(tx, {
        workspaceId: ws,
        businessId: biz,
        reportType: "visibility_audit",
        periodStart: new Date(Date.now() - 30 * 86_400_000),
        periodEnd: new Date(),
        correlationId: randomUUID(),
      });
    });
    const input = { jobId, workspaceId: ws, attempt: 1, maxAttempts: 3 };
    const res = await runReportGeneration({ db: t.db, log }, input);
    expect(res).toMatchObject({ skipped: false, reportId, observations: 0 });
    const report = await as((tx) => getReport(tx, ws, reportId));
    expect(report?.status).toBe("ready");
    expect(report?.snapshot?.title).toBe("AI visibility audit: Acme Dental");
    expect(report?.snapshot?.limitations.length).toBeGreaterThan(3);
    const mine = await as((tx) => listMyNotifications(tx, ws));
    expect(mine.items[0]).toMatchObject({ notificationType: "report_ready" });
    expect(mine.items[0]?.metadata).toMatchObject({ reportId, reportType: "visibility_audit" });
    expect(await runReportGeneration({ db: t.db, log }, input)).toEqual({ skipped: true });
  });

  it("rejects jobs from another workspace", async () => {
    await expect(
      runReportGeneration(
        { db: t.db, log },
        { jobId: randomUUID(), workspaceId: ws, attempt: 1, maxAttempts: 3 },
      ),
    ).rejects.toThrow(/not found/);
  });
});
