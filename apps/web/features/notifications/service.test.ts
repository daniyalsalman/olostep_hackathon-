import { notifyWorkspace } from "@avp/database";
import { createTestDatabase, type TestDatabase } from "@avp/database/testing";
import { ApiError, createBusinessSchema } from "@avp/validation";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createWorkspaceBusiness } from "../businesses/service";
import { createWorkspaceForUser, type RequestContext } from "../workspaces/service";
import {
  getBusinessAlertSettings,
  getMyNotifications,
  getNotificationPreferences,
  markNotificationsRead,
  updateBusinessAlertSettings,
  updateNotificationPreferences,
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

describe("notifications service", () => {
  it("lists and marks the caller's notifications; outsiders get 404", async () => {
    await notifyWorkspace(t.db, { workspaceId: ws, businessId: biz }, [
      { type: "monitoring_completed", dedupKey: "mc:1", title: "Done", message: "m", metadata: {} },
    ]);
    expect((await getMyNotifications(owner, ws)).unread).toBe(1);
    expect(await markNotificationsRead(owner, ws, {})).toEqual({ updated: 1 });
    expect((await getMyNotifications(owner, ws)).unread).toBe(0);
    await expect(getMyNotifications(outsider, ws)).rejects.toBeInstanceOf(ApiError);
  });

  it("updates the caller's preferences", async () => {
    const updated = await updateNotificationPreferences(owner, ws, {
      preferences: [{ type: "monitoring_completed", inApp: false, email: true }],
    });
    expect(updated.find((p) => p.type === "monitoring_completed")).toEqual({
      type: "monitoring_completed",
      inApp: false,
      email: true,
    });
    expect(await getNotificationPreferences(owner, ws)).toHaveLength(updated.length);
  });

  it("alert thresholds round-trip for admins", async () => {
    expect(await getBusinessAlertSettings(owner, ws, biz)).toMatchObject({ minSample: 20 });
    expect(
      await updateBusinessAlertSettings(owner, ws, biz, {
        enabled: true,
        minSample: 40,
        changePoints: 0.15,
      }),
    ).toMatchObject({ minSample: 40 });
    await expect(getBusinessAlertSettings(outsider, ws, biz)).rejects.toBeInstanceOf(ApiError);
  });
});
