import { createTestDatabase, type TestDatabase } from "@avp/database/testing";
import type { EmailMessage, EmailSender } from "@avp/notifications";
import { ApiError } from "@avp/validation";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  acceptInvite,
  getInvitationPreview,
  inviteMember,
  listInvitations,
  revokeInvite,
} from "./invitations";
import { createWorkspaceForUser, listWorkspaces, type RequestContext } from "./service";

let t: TestDatabase;
let owner: RequestContext;
let dana: RequestContext;
let ws: string;
const sent: EmailMessage[] = [];
const fakeSender: EmailSender = {
  send: async (m) => {
    sent.push(m);
    return { delivered: true, id: "test" };
  },
};
const deps = { sender: fakeSender, appUrl: "https://app.example" };
const ctx = (authUserId: string): RequestContext => ({ db: t.db, authUserId });
const code = (p: Promise<unknown>) =>
  p.then(
    () => "none",
    (e: unknown) =>
      e instanceof ApiError
        ? e.code
        : e instanceof Error && e.name === "ForbiddenError"
          ? "FORBIDDEN"
          : "other",
  );

beforeAll(async () => {
  t = await createTestDatabase();
  owner = ctx(await t.signUp("owner@example.com", "Olivia"));
  dana = ctx(await t.signUp("dana@example.com"));
  ws = (await createWorkspaceForUser(owner, { name: "Acme Dental" })).id;
});
afterAll(() => t.close());

describe("invitation flow", () => {
  let token: string;

  it("emails an accept link and returns it to the inviter", async () => {
    const res = await inviteMember(owner, ws, { email: "dana@example.com", role: "analyst" }, deps);
    expect(res).toMatchObject({ email: "dana@example.com", role: "analyst", emailDelivered: true });
    expect(res.acceptUrl).toMatch(/^https:\/\/app\.example\/invite\/[A-Za-z0-9_-]{43}$/);
    expect(sent.at(-1)).toMatchObject({
      to: "dana@example.com",
      subject: "Olivia invited you to Acme Dental",
    });
    token = res.acceptUrl.split("/").at(-1)!;
  });

  it("rejects duplicates, existing members, and non-admin inviters", async () => {
    expect(
      await code(inviteMember(owner, ws, { email: "dana@example.com", role: "viewer" }, deps)),
    ).toBe("CONFLICT");
    expect(
      await code(inviteMember(owner, ws, { email: "owner@example.com", role: "viewer" }, deps)),
    ).toBe("CONFLICT");
    expect(
      await code(inviteMember(dana, ws, { email: "x@example.com", role: "viewer" }, deps)),
    ).toBe("RESOURCE_NOT_FOUND");
  });

  it("previews and accepts, then the workspace appears for the invitee", async () => {
    expect(await getInvitationPreview(dana, token)).toMatchObject({
      workspaceName: "Acme Dental",
      status: "pending",
    });
    expect(await acceptInvite(dana, token)).toEqual({ workspaceId: ws });
    expect(await listWorkspaces(dana)).toMatchObject([{ id: ws, role: "analyst" }]);
    expect(await code(acceptInvite(dana, token))).toBe("CONFLICT");
  });

  it("analysts cannot list invitations; malformed tokens are not found", async () => {
    expect(await code(listInvitations(dana, ws))).toBe("FORBIDDEN");
    expect(await code(getInvitationPreview(dana, "short"))).toBe("RESOURCE_NOT_FOUND");
  });

  it("the wrong account cannot accept; revoked invitations disappear", async () => {
    const res = await inviteMember(owner, ws, { email: "erin@example.com", role: "viewer" }, deps);
    const erinToken = res.acceptUrl.split("/").at(-1)!;
    expect(await code(acceptInvite(dana, erinToken))).toBe("FORBIDDEN");
    expect(await revokeInvite(owner, ws, res.id)).toEqual({ id: res.id, revoked: true });
    expect(await listInvitations(owner, ws)).toEqual([]);
    expect(await code(acceptInvite(dana, erinToken))).toBe("RESOURCE_NOT_FOUND");
  });

  it("reports non-delivery when email is not configured", async () => {
    const res = await inviteMember(
      owner,
      ws,
      { email: "fay@example.com", role: "viewer" },
      { ...deps, sender: { send: async () => ({ delivered: false, reason: "off" }) } },
    );
    expect(res.emailDelivered).toBe(false);
  });
});
