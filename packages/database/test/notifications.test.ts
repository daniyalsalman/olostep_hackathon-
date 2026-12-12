import type { AlertCandidate } from "@avp/shared";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createBusiness } from "../src/repositories/businesses";
import {
  getAlertSettings,
  getMyNotificationPreferences,
  listMyNotifications,
  loadAlertSettings,
  markMyNotificationsRead,
  markNotificationEmail,
  notifyWorkspace,
  pendingNotificationEmails,
  saveAlertSettings,
  setMyNotificationPreferences,
} from "../src/repositories/notifications";
import { createWorkspace } from "../src/repositories/workspaces";
import { withUserContext } from "../src/rls";
import { createTestDatabase, type TestDatabase } from "./harness";

let t: TestDatabase;
let owner: string;
let viewer: string;
let viewerProfile: string;
let ws: string;
let biz: string;
const as = <T>(id: string, fn: Parameters<typeof withUserContext<T>>[2]) =>
  withUserContext(t.db, { authUserId: id }, fn);
const alert = (type: AlertCandidate["type"], key: string): AlertCandidate => ({
  type,
  dedupKey: key,
  title: `${type} title`,
  message: "message",
  metadata: { runId: "r1" },
});

beforeAll(async () => {
  t = await createTestDatabase();
  owner = await t.signUp("owner@example.com");
  viewer = await t.signUp("viewer@example.com");
  viewerProfile = await t.profileId(viewer);
  ws = await as(owner, (tx) => createWorkspace(tx, { name: "Acme", slug: "acme" }));
  await t.db.execute(
    sql`insert into public.workspace_members (workspace_id, user_id, role) values (${ws}, ${viewerProfile}, 'viewer')`,
  );
  biz = await as(owner, (tx) => createBusiness(tx, ws, { name: "Acme Dental" }, {}));
});
afterAll(() => t.close());

describe("notifications", () => {
  it("fans out per member, respects preferences, never duplicates", async () => {
    await as(viewer, (tx) =>
      setMyNotificationPreferences(tx, ws, viewerProfile, [
        { type: "monitoring_completed", inApp: false, email: false },
      ]),
    );
    const scope = { workspaceId: ws, businessId: biz };
    const first = await notifyWorkspace(t.db, scope, [
      alert("visibility_decline", "vd:r1"),
      alert("monitoring_completed", "mc:r1"),
    ]);
    // owner: 2 rows; viewer: only the decline (completed opted out). Decline emails by default.
    expect(first).toEqual({ created: 3, emailPending: 2 });
    expect(await notifyWorkspace(t.db, scope, [alert("visibility_decline", "vd:r1")])).toEqual({
      created: 0,
      emailPending: 0,
    });

    const mine = await as(viewer, (tx) => listMyNotifications(tx, ws));
    expect(mine.items.map((n) => n.notificationType)).toEqual(["visibility_decline"]);
    expect(mine.unread).toBe(1);
    expect((await as(owner, (tx) => listMyNotifications(tx, ws))).items).toHaveLength(2);

    expect(await as(viewer, (tx) => markMyNotificationsRead(tx, ws))).toBe(1);
    expect((await as(viewer, (tx) => listMyNotifications(tx, ws))).unread).toBe(0);
    expect((await as(owner, (tx) => listMyNotifications(tx, ws))).unread).toBe(2);
  });

  it("email queue reports and settles pending deliveries", async () => {
    const pending = await pendingNotificationEmails(t.db);
    expect(pending.map((p) => p.to).sort()).toEqual(["owner@example.com", "viewer@example.com"]);
    for (const p of pending) await markNotificationEmail(t.db, p.id, "skipped", "not configured");
    expect(await pendingNotificationEmails(t.db)).toHaveLength(0);
  });

  it("preferences merge with defaults and are private", async () => {
    const prefs = await as(viewer, (tx) => getMyNotificationPreferences(tx, ws));
    expect(prefs.find((p) => p.type === "monitoring_completed")).toMatchObject({ inApp: false });
    expect(prefs.find((p) => p.type === "monitoring_failed")).toMatchObject({
      inApp: true,
      email: true,
    });
    const ownerPrefs = await as(owner, (tx) => getMyNotificationPreferences(tx, ws));
    expect(ownerPrefs.find((p) => p.type === "monitoring_completed")).toMatchObject({
      inApp: true,
    });
    const ownerProfile = await t.profileId(owner);
    await expect(
      as(viewer, (tx) =>
        setMyNotificationPreferences(tx, ws, ownerProfile, [
          { type: "visibility_decline", inApp: false, email: false },
        ]),
      ),
    ).rejects.toThrow();
  });

  it("alert thresholds: defaults, admin-only changes", async () => {
    expect(await loadAlertSettings(t.db, biz)).toEqual({
      enabled: true,
      minSample: 20,
      changePoints: 0.1,
    });
    await expect(
      as(viewer, (tx) =>
        saveAlertSettings(tx, ws, biz, { enabled: false, minSample: 50, changePoints: 0.2 }),
      ),
    ).rejects.toThrow();
    await as(owner, (tx) =>
      saveAlertSettings(tx, ws, biz, { enabled: true, minSample: 50, changePoints: 0.2 }),
    );
    expect(await as(viewer, (tx) => getAlertSettings(tx, biz))).toMatchObject({ minSample: 50 });
    await expect(
      as(owner, (tx) =>
        saveAlertSettings(tx, ws, biz, { enabled: true, minSample: 1, changePoints: 0.2 }),
      ),
    ).rejects.toThrow();
  });
});
