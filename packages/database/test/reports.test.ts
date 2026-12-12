import { randomUUID } from "node:crypto";
import { buildReportSnapshot } from "@avp/shared";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createBusiness } from "../src/repositories/businesses";
import {
  completeReport,
  getReport,
  listReports,
  loadReportJob,
  requestReport,
} from "../src/repositories/reports";
import { createWorkspace } from "../src/repositories/workspaces";
import { withUserContext } from "../src/rls";
import { createTestDatabase, type TestDatabase } from "./harness";

let t: TestDatabase;
let owner: string;
let viewer: string;
let stranger: string;
let ws: string;
let biz: string;
const as = <T>(id: string, fn: Parameters<typeof withUserContext<T>>[2]) =>
  withUserContext(t.db, { authUserId: id }, fn);
const day = 86_400_000;
const period = () => ({ periodStart: new Date(Date.now() - 7 * day), periodEnd: new Date() });

beforeAll(async () => {
  t = await createTestDatabase();
  owner = await t.signUp("owner@example.com");
  viewer = await t.signUp("viewer@example.com");
  stranger = await t.signUp("stranger@example.com");
  ws = await as(owner, (tx) => createWorkspace(tx, { name: "Acme", slug: "acme" }));
  await t.db.execute(
    sql`insert into public.workspace_members (workspace_id, user_id, role) values (${ws}, ${await t.profileId(viewer)}, 'viewer')`,
  );
  biz = await as(owner, (tx) => createBusiness(tx, ws, { name: "Acme Dental" }, {}));
});
afterAll(() => t.close());

describe("reports", () => {
  const req = (user: string, over: Partial<Parameters<typeof requestReport>[1]> = {}) =>
    as(user, (tx) =>
      requestReport(tx, {
        workspaceId: ws,
        businessId: biz,
        reportType: "weekly_summary",
        correlationId: randomUUID(),
        ...period(),
        ...over,
      }),
    );

  it("only analysts+ request reports, with a valid period", async () => {
    await expect(req(viewer)).rejects.toThrow();
    await expect(req(stranger)).rejects.toThrow();
    await expect(
      req(owner, { periodStart: new Date(), periodEnd: new Date(Date.now() - day) }),
    ).rejects.toThrow();
    await expect(
      req(owner, { periodStart: new Date(Date.now() - 400 * day), periodEnd: new Date() }),
    ).rejects.toThrow();
  });

  it("creates a pending report, freezes the snapshot once, isolates tenants", async () => {
    const { reportId, jobId } = await req(owner);
    const job = await loadReportJob(t.db, jobId, ws);
    expect(job).toMatchObject({
      reportId,
      reportStatus: "generating",
      reportType: "weekly_summary",
    });
    expect(await loadReportJob(t.db, jobId, randomUUID())).toBeNull();

    const snapshot = buildReportSnapshot({
      type: "weekly_summary",
      business: { name: "Acme Dental", website: null, category: null, country: null },
      periodStart: job!.periodStart.toISOString(),
      periodEnd: job!.periodEnd.toISOString(),
      observations: [],
      recommendations: [],
      generatedAt: new Date().toISOString(),
    });
    expect(await completeReport(t.db, reportId, snapshot)).toBe(true);
    expect(await completeReport(t.db, reportId, { ...snapshot, title: "changed" })).toBe(false);

    const list = await as(viewer, (tx) => listReports(tx, ws, biz));
    expect(list).toHaveLength(1);
    const report = await as(viewer, (tx) => getReport(tx, ws, reportId));
    expect(report).toMatchObject({ status: "ready", title: snapshot.title });
    expect(report?.snapshot?.executiveSummary[0]).toMatch(/No monitoring/);
    expect(await as(stranger, (tx) => getReport(tx, ws, reportId))).toBeNull();
    await expect(
      as(owner, (tx) =>
        tx.execute(sql`update public.reports set title = 'x' where id = ${reportId}`),
      ),
    ).rejects.toThrow();
  });
});
