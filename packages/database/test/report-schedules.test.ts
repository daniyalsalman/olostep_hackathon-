import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createBusiness } from "../src/repositories/businesses";
import { notifyWorkspace } from "../src/repositories/notifications";
import {
  createScheduledReport,
  deleteReportSchedule,
  dueReportSchedules,
  getReport,
  listReportSchedules,
  saveReportSchedule,
  setReportScheduleEnabled,
} from "../src/repositories/reports";
import { createWorkspace } from "../src/repositories/workspaces";
import { withUserContext } from "../src/rls";
import { queryRows } from "../src/raw";
import { createTestDatabase, type TestDatabase } from "./harness";

let t: TestDatabase;
let owner: string;
let ownerProfile: string;
let viewer: string;
let stranger: string;
let ws: string;
let biz: string;
const as = <T>(id: string, fn: Parameters<typeof withUserContext<T>>[2]) =>
  withUserContext(t.db, { authUserId: id }, fn);

beforeAll(async () => {
  t = await createTestDatabase();
  owner = await t.signUp("owner@example.com");
  ownerProfile = await t.profileId(owner);
  viewer = await t.signUp("viewer@example.com");
  stranger = await t.signUp("stranger@example.com");
  ws = await as(owner, (tx) => createWorkspace(tx, { name: "Acme", slug: "acme" }));
  await t.db.execute(
    sql`insert into public.workspace_members (workspace_id, user_id, role) values (${ws}, ${await t.profileId(viewer)}, 'viewer')`,
  );
  biz = await as(owner, (tx) => createBusiness(tx, ws, { name: "Acme Dental" }, {}));
});
afterAll(() => t.close());

describe("report schedules", () => {
  it("lets only analysts+ manage schedules and starts one period ahead", async () => {
    await expect(
      as(viewer, (tx) =>
        saveReportSchedule(
          tx,
          ws,
          biz,
          { reportType: "weekly_summary", frequency: "weekly" },
          ownerProfile,
        ),
      ),
    ).rejects.toThrow();

    const row = await as(owner, (tx) =>
      saveReportSchedule(
        tx,
        ws,
        biz,
        { reportType: "weekly_summary", frequency: "weekly" },
        ownerProfile,
      ),
    );
    expect(row).toMatchObject({ reportType: "weekly_summary", frequency: "weekly" });
    const ahead = row!.nextRunAt!.getTime() - Date.now();
    expect(ahead).toBeGreaterThan(6.9 * 86_400_000);
    expect(ahead).toBeLessThan(7.1 * 86_400_000);
  });

  it("keeps one schedule per business and type, and hides it from other workspaces", async () => {
    await as(owner, (tx) =>
      saveReportSchedule(
        tx,
        ws,
        biz,
        { reportType: "weekly_summary", frequency: "monthly" },
        ownerProfile,
      ),
    );
    const mine = await as(owner, (tx) => listReportSchedules(tx, ws, biz));
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ frequency: "monthly" });
    // The re-save re-enables a paused schedule.
    await as(owner, (tx) => setReportScheduleEnabled(tx, ws, mine[0]!.id, false));
    expect((await as(owner, (tx) => listReportSchedules(tx, ws, biz)))[0]!.nextRunAt).toBeNull();
    await as(owner, (tx) =>
      saveReportSchedule(
        tx,
        ws,
        biz,
        { reportType: "weekly_summary", frequency: "monthly" },
        ownerProfile,
      ),
    );
    expect((await as(owner, (tx) => listReportSchedules(tx, ws, biz)))[0]!.enabled).toBe(true);

    expect(await as(stranger, (tx) => listReportSchedules(tx, ws, biz))).toEqual([]);
    expect(await as(stranger, (tx) => deleteReportSchedule(tx, ws, mine[0]!.id))).toBe(false);
  });

  it("creates one report per due slot and advances the schedule", async () => {
    await t.db.execute(
      sql`update public.report_schedules set next_run_at = now() - interval '1 hour' where business_id = ${biz}`,
    );
    const [schedule] = await dueReportSchedules(t.db, new Date());
    expect(schedule).toBeDefined();

    const first = await createScheduledReport(
      t.db,
      { ...schedule!, nextRunAt: schedule!.nextRunAt! },
      randomUUID(),
    );
    expect(first.created).toBe(true);
    const report = await as(owner, (tx) => getReport(tx, ws, first.reportId!));
    expect(report).toMatchObject({ businessId: biz, status: "generating" });

    // A racing or repeated tick with the same stale slot must not create a second report.
    const again = await createScheduledReport(
      t.db,
      { ...schedule!, nextRunAt: schedule!.nextRunAt! },
      randomUUID(),
    );
    expect(again).toEqual({ created: false, reportId: null, jobId: null });

    const [after] = await as(owner, (tx) => listReportSchedules(tx, ws, biz));
    expect(after!.lastRunAt).not.toBeNull();
    expect(after!.nextRunAt!.getTime()).toBeGreaterThan(Date.now());

    // The job that was enqueued points at the report and carries IDs only.
    const [job] = await queryRows<{ job_type: string; queue_name: string }>(
      t.db,
      sql`select job_type, queue_name from public.jobs where id = ${first.jobId}`,
    );
    expect(job).toEqual({ job_type: "report_generation", queue_name: "reporting" });
  });

  it("accepts the report_ready notification type at the database level", async () => {
    const res = await notifyWorkspace(t.db, { workspaceId: ws, businessId: biz }, [
      {
        type: "report_ready",
        dedupKey: `report_ready:${randomUUID()}`,
        title: "Acme Dental report is ready",
        message: "Open it to download the PDF.",
        metadata: { reportId: randomUUID() },
      },
    ]);
    // Owner and viewer by default (email is on for scheduled reports).
    expect(res).toEqual({ created: 2, emailPending: 2 });
  });
});
