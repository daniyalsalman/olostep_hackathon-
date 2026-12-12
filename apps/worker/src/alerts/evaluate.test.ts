import {
  createBusiness,
  createWorkspace,
  listMyNotifications,
  withUserContext,
} from "@avp/database";
import { createTestDatabase, type TestDatabase } from "@avp/database/testing";
import type { EmailSender } from "@avp/notifications";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { deliverPendingEmails, evaluateRunAlerts } from "./evaluate";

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
});
afterAll(() => t.close());

describe("run alerts", () => {
  it("notifies once about a failed run and emails it", async () => {
    const run = {
      id: randomUUID(),
      workspaceId: ws,
      businessId: biz,
      businessName: "Acme Dental",
      status: "failed",
      succeeded: 0,
      failed: 3,
    };
    expect(await evaluateRunAlerts(t.db, run, log)).toEqual({ created: 1, emailPending: 1 });
    expect(await evaluateRunAlerts(t.db, run, log)).toEqual({ created: 0, emailPending: 0 });
    const mine = await as((tx) => listMyNotifications(tx, ws));
    expect(mine.items[0]).toMatchObject({ notificationType: "monitoring_failed", businessId: biz });

    const send = vi.fn<EmailSender["send"]>(async () => ({ delivered: true as const, id: "e1" }));
    expect(await deliverPendingEmails(t.db, { send }, "https://app.example", log)).toEqual({
      pending: 1,
      sent: 1,
    });
    expect(send.mock.calls[0]![0]).toMatchObject({
      to: "owner@example.com",
      subject: "[Acme Dental] Monitoring run failed for Acme Dental",
    });
    expect(send.mock.calls[0]![0].text).toContain(
      `https://app.example/workspaces/${ws}/businesses/${biz}/visibility`,
    );
    expect(await deliverPendingEmails(t.db, { send }, "https://app.example", log)).toEqual({
      pending: 0,
      sent: 0,
    });
  });

  it("never throws, even when the database rejects the alert", async () => {
    const bad = {
      id: "x",
      workspaceId: randomUUID(),
      businessId: randomUUID(),
      businessName: "X",
      status: "failed",
      succeeded: 0,
      failed: 1,
    };
    expect(await evaluateRunAlerts(t.db, bad, log)).toEqual({ created: 0, emailPending: 0 });
  });
});
