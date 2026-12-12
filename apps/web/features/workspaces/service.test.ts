import { schema } from "@avp/database";
import { createTestDatabase, type TestDatabase } from "@avp/database/testing";
import { ApiError } from "@avp/validation";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createWorkspaceForUser,
  getMe,
  getWorkspaceDetail,
  listMembers,
  listWorkspaces,
  removeMember,
  updateMe,
  updateWorkspaceForUser,
  type RequestContext,
} from "./service";

let t: TestDatabase;
let alice: RequestContext;
let bob: RequestContext;
let aliceWs: string;

const ctx = (authUserId: string): RequestContext => ({ db: t.db, authUserId });

async function apiError(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (err) {
    if (err instanceof ApiError) return err.code;
    if (err instanceof Error && err.name === "ForbiddenError") return "FORBIDDEN";
    throw err;
  }
  throw new Error("expected an ApiError");
}

beforeAll(async () => {
  t = await createTestDatabase();
  alice = ctx(await t.signUp("alice@example.com", "Alice"));
  bob = ctx(await t.signUp("bob@example.com"));
  aliceWs = (await createWorkspaceForUser(alice, { name: "Alice Dental" })).id;
});
afterAll(() => t.close());

describe("profile", () => {
  it("returns and updates the caller's profile", async () => {
    expect(await getMe(alice)).toMatchObject({ email: "alice@example.com", displayName: "Alice" });
    expect(await updateMe(bob, { displayName: "Bobby" })).toMatchObject({ displayName: "Bobby" });
  });

  it("rejects a verified identity without a profile", async () => {
    expect(await apiError(getMe(ctx(randomUUID())))).toBe("UNAUTHENTICATED");
  });
});

describe("workspaces", () => {
  it("derives a slug and makes the creator owner", async () => {
    expect(await listWorkspaces(alice)).toMatchObject([
      { id: aliceWs, slug: "alice-dental", role: "owner" },
    ]);
  });

  it("adds a suffix when a derived slug collides", async () => {
    const ws = await createWorkspaceForUser(bob, { name: "Alice Dental" });
    expect(ws.slug).toMatch(/^alice-dental-[a-z0-9]{1,4}$/);
  });

  it("reports CONFLICT for a taken explicit slug", async () => {
    expect(await apiError(createWorkspaceForUser(bob, { name: "X", slug: "alice-dental" }))).toBe(
      "CONFLICT",
    );
  });

  it("hides foreign, unknown and malformed workspace ids behind 404", async () => {
    expect(await apiError(getWorkspaceDetail(bob, aliceWs))).toBe("RESOURCE_NOT_FOUND");
    expect(await apiError(getWorkspaceDetail(bob, randomUUID()))).toBe("RESOURCE_NOT_FOUND");
    expect(await apiError(getWorkspaceDetail(bob, "not-a-uuid"))).toBe("RESOURCE_NOT_FOUND");
    expect(await apiError(listMembers(bob, aliceWs))).toBe("RESOURCE_NOT_FOUND");
    expect(await apiError(updateWorkspaceForUser(bob, aliceWs, { name: "Pwned" }))).toBe(
      "RESOURCE_NOT_FOUND",
    );
  });

  it("lets the owner rename and returns the role with details", async () => {
    expect(
      await updateWorkspaceForUser(alice, aliceWs, { name: "Alice Dental Care" }),
    ).toMatchObject({
      name: "Alice Dental Care",
    });
    expect(await getWorkspaceDetail(alice, aliceWs)).toMatchObject({ role: "owner" });
  });
});

describe("members", () => {
  let carol: RequestContext;
  let carolMemberId: string;
  let ownerMemberId: string;

  beforeAll(async () => {
    carol = ctx(await t.signUp("carol@example.com"));
    const [row] = await t.db
      .insert(schema.workspaceMembers)
      .values({ workspaceId: aliceWs, userId: await t.profileId(carol.authUserId), role: "viewer" })
      .returning({ id: schema.workspaceMembers.id });
    carolMemberId = row!.id;
    ownerMemberId = (await listMembers(alice, aliceWs)).find((m) => m.role === "owner")!.id;
  });

  it("a viewer cannot rename (FORBIDDEN, not silent)", async () => {
    expect(await apiError(updateWorkspaceForUser(carol, aliceWs, { name: "Viewer" }))).toBe(
      "FORBIDDEN",
    );
  });

  it("nobody can remove the owner", async () => {
    expect(await apiError(removeMember(carol, aliceWs, ownerMemberId))).toBe("FORBIDDEN");
    expect(await apiError(removeMember(alice, aliceWs, ownerMemberId))).toBe("FORBIDDEN");
  });

  it("a member can leave", async () => {
    expect(await removeMember(carol, aliceWs, carolMemberId)).toEqual({
      id: carolMemberId,
      removed: true,
    });
    expect(await apiError(getWorkspaceDetail(carol, aliceWs))).toBe("RESOURCE_NOT_FOUND");
  });
});
