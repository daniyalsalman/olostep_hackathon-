import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pgErrorCode } from "../src/errors";
import {
  acceptInvitation,
  createInvitation,
  listPendingInvitations,
  previewInvitation,
  revokeInvitation,
} from "../src/repositories/invitations";
import { createWorkspace, listMyWorkspaces } from "../src/repositories/workspaces";
import { withUserContext } from "../src/rls";
import { createInviteToken, hashInviteToken } from "../src/tokens";
import { createTestDatabase, type TestDatabase } from "./harness";

let t: TestDatabase;
let owner: string;
let invitee: string;
let stranger: string;
let ws: string;
const as = <T>(id: string, fn: Parameters<typeof withUserContext<T>>[2]) =>
  withUserContext(t.db, { authUserId: id }, fn);
const code = (p: Promise<unknown>) =>
  p.then(
    () => undefined,
    (e: unknown) => pgErrorCode(e),
  );
const inDays = (d: number) => new Date(Date.now() + d * 86_400_000);

beforeAll(async () => {
  t = await createTestDatabase();
  owner = await t.signUp("owner@example.com");
  invitee = await t.signUp("Invitee@Example.com");
  stranger = await t.signUp("stranger@example.com");
  ws = await as(owner, (tx) => createWorkspace(tx, { name: "Acme", slug: "acme" }));
});
afterAll(() => t.close());

describe("invitations", () => {
  it("tokens hash deterministically and are unguessable length", () => {
    const { token, tokenHash } = createInviteToken();
    expect(token.length).toBeGreaterThanOrEqual(43);
    expect(hashInviteToken(token)).toBe(tokenHash);
  });

  it("only admins can create; one pending invite per email", async () => {
    const { tokenHash } = createInviteToken();
    const input = {
      workspaceId: ws,
      email: "invitee@example.com",
      role: "analyst" as const,
      tokenHash,
      expiresAt: inDays(7),
    };
    expect(await code(as(stranger, (tx) => createInvitation(tx, input)))).toBe("42501");
    await as(owner, (tx) => createInvitation(tx, input));
    expect(
      await code(
        as(owner, (tx) =>
          createInvitation(tx, {
            ...input,
            email: "INVITEE@example.com",
            tokenHash: createInviteToken().tokenHash,
          }),
        ),
      ),
    ).toBe("23505");
    expect(await as(owner, (tx) => listPendingInvitations(tx, ws))).toHaveLength(1);
    expect(await as(stranger, (tx) => listPendingInvitations(tx, ws))).toEqual([]);
  });

  it("previews and accepts only for the invited email (case-insensitive)", async () => {
    const { token, tokenHash } = createInviteToken();
    await as(owner, (tx) =>
      createInvitation(tx, {
        workspaceId: ws,
        email: "other@example.com",
        role: "viewer",
        tokenHash: createInviteToken().tokenHash,
        expiresAt: inDays(7),
      }),
    );
    const [pending] = await as(owner, (tx) => listPendingInvitations(tx, ws));
    expect(pending).toBeDefined();
    // Recreate a known token for the invitee.
    await as(owner, async (tx) => {
      for (const i of await listPendingInvitations(tx, ws)) await revokeInvitation(tx, ws, i.id);
      await createInvitation(tx, {
        workspaceId: ws,
        email: "invitee@example.com",
        role: "analyst",
        tokenHash,
        expiresAt: inDays(7),
      });
    });
    expect(await as(stranger, (tx) => previewInvitation(tx, hashInviteToken(token)))).toMatchObject(
      {
        workspace_name: "Acme",
        role: "analyst",
        status: "pending",
      },
    );
    expect(await code(as(stranger, (tx) => acceptInvitation(tx, tokenHash)))).toBe("42501");
    expect(await as(invitee, (tx) => acceptInvitation(tx, tokenHash))).toBe(ws);
    expect(await as(invitee, (tx) => listMyWorkspaces(tx))).toMatchObject([
      { id: ws, role: "analyst" },
    ]);
    expect(await code(as(invitee, (tx) => acceptInvitation(tx, tokenHash)))).toBe("22023");
    expect((await as(invitee, (tx) => previewInvitation(tx, tokenHash)))?.status).toBe("accepted");
  });

  it("rejects expired and unknown tokens", async () => {
    const { tokenHash } = createInviteToken();
    await as(owner, (tx) =>
      createInvitation(tx, {
        workspaceId: ws,
        email: "stranger@example.com",
        role: "viewer",
        tokenHash,
        expiresAt: inDays(-1),
      }),
    );
    expect(await code(as(stranger, (tx) => acceptInvitation(tx, tokenHash)))).toBe("22023");
    expect(await code(as(stranger, (tx) => acceptInvitation(tx, "f".repeat(64))))).toBe("P0002");
    expect(await as(stranger, (tx) => previewInvitation(tx, "f".repeat(64)))).toBeNull();
  });
});
