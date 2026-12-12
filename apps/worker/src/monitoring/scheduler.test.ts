import {
  createBusiness,
  createWorkspace,
  listReportSchedules,
  saveReportSchedule,
  withUserContext,
} from "@avp/database";
import { createTestDatabase, type TestDatabase } from "@avp/database/testing";
import type { Enqueue } from "@avp/queue";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { runSchedulerTick } from "./scheduler";

let t: TestDatabase;
let owner: string;
let ws: string;
let biz: string;
const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
const as = <T>(fn: Parameters<typeof withUserContext<T>>[2]) =>
  withUserContext(t.db, { authUserId: owner }, fn);

beforeAll(async () => {
  t = await createTestDatabase();
  owner = await t.signUp("owner@example.com");
  ws = await as((tx) => createWorkspace(tx, { name: "Acme", slug: "acme" }));
  biz = await as((tx) => createBusiness(tx, ws, { name: "Acme Dental" }, {}));
  const profileId = await t.profileId(owner);
  await as((tx) =>
    saveReportSchedule(
      tx,
      ws,
      biz,
      { reportType: "weekly_summary", frequency: "weekly" },
      profileId,
    ),
  );
  // Skip the first interval so the slot is due now.
  await t.db.execute(
    sql`update public.report_schedules set next_run_at = now() - interval '1 minute' where business_id = ${biz}`,
  );
});
afterAll(() => t.close());

describe("scheduler", () => {
  it("creates and enqueues one reporting job per due schedule, then advances it", async () => {
    const enqueue = vi.fn<Enqueue>(async () => undefined);
    const first = await runSchedulerTick({ db: t.db, enqueue, log }, new Date());
    expect(first).toMatchObject({ due: 0, created: 0, reportsDue: 1, reportsCreated: 1 });
    expect(enqueue).toHaveBeenCalledTimes(1);
    const [queue, payload] = enqueue.mock.calls[0]!;
    expect(queue).toBe("reporting");
    expect(payload).toMatchObject({ workspaceId: ws });

    const [schedule] = await as((tx) => listReportSchedules(tx, ws, biz));
    expect(schedule!.lastRunAt).not.toBeNull();
    expect(schedule!.nextRunAt!.getTime()).toBeGreaterThan(Date.now());

    // The slot moved forward: a second tick has nothing to do.
    const second = await runSchedulerTick({ db: t.db, enqueue, log }, new Date());
    expect(second).toMatchObject({ reportsDue: 0, reportsCreated: 0 });
    expect(enqueue).toHaveBeenCalledTimes(1);
  });
});
