import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createWorkspace,
  getCurrentUserProfile,
  getWorkspace,
  listMyWorkspaces,
  listWorkspaceMembers,
  removeWorkspaceMember,
  updateWorkspace,
} from "../src/repositories/workspaces";
import { queryRows } from "../src/raw";
import { withUserContext } from "../src/rls";
import { auditLogs, jobs, workspaceInvitations, workspaceMembers, workspaces } from "../src/schema";
import { createTestDatabase, type TestDatabase } from "./harness";

let t: TestDatabase;
let alice: string; // auth ids
let bob: string;
let carol: string;
let aliceWs: string;
let bobWs: string;

const as = <T>(authUserId: string, fn: Parameters<typeof withUserContext<T>>[2]) =>
  withUserContext(t.db, { authUserId }, fn);

/** Postgres error code from a rejected promise (drizzle wraps driver errors in `cause`). */
async function pgError(p: Promise<unknown>): Promise<string | undefined> {
  try {
    await p;
    return undefined;
  } catch (err) {
    const e = err as { code?: string; cause?: { code?: string } };
    return e.code ?? e.cause?.code ?? "unknown";
  }
}

beforeAll(async () => {
  t = await createTestDatabase();
  alice = await t.signUp("alice@example.com", "Alice");
  bob = await t.signUp("bob@example.com", "Bob");
  carol = await t.signUp("carol@example.com", "Carol");
  aliceWs = await as(alice, (tx) =>
    createWorkspace(tx, { name: "Alice Dental", slug: "alice-dental" }),
  );
  bobWs = await as(bob, (tx) => createWorkspace(tx, { name: "Bob Bistro", slug: "bob-bistro" }));
  // A job in Alice's workspace, written with privileged credentials like the worker would.
  await t.db.insert(jobs).values({
    workspaceId: aliceWs,
    jobType: "business.research",
    queueName: "business-research",
    correlationId: randomUUID(),
  });
});
afterAll(() => t.close());

describe("workspace creation", () => {
  it("makes the creator owner and writes an audit entry", async () => {
    const mine = await as(alice, (tx) => listMyWorkspaces(tx));
    expect(mine).toMatchObject([{ id: aliceWs, role: "owner", slug: "alice-dental" }]);
    const audit = await t.db.select().from(auditLogs).where(eq(auditLogs.workspaceId, aliceWs));
    expect(audit).toMatchObject([{ action: "workspace.created", resourceId: aliceWs }]);
  });

  it("enforces slug format and uniqueness among live workspaces", async () => {
    expect(
      await pgError(as(carol, (tx) => createWorkspace(tx, { name: "X", slug: "Bad Slug" }))),
    ).toBe("23514");
    expect(
      await pgError(as(carol, (tx) => createWorkspace(tx, { name: "X", slug: "alice-dental" }))),
    ).toBe("23505");
  });

  it("forbids inserting workspaces or memberships directly", async () => {
    const profile = await t.profileId(carol);
    expect(
      await pgError(
        as(carol, (tx) =>
          tx.insert(workspaces).values({ name: "Sneaky", slug: "sneaky", ownerUserId: profile }),
        ),
      ),
    ).toBe("42501");
    expect(
      await pgError(
        as(carol, (tx) =>
          tx
            .insert(workspaceMembers)
            .values({ workspaceId: aliceWs, userId: profile, role: "owner" }),
        ),
      ),
    ).toBe("42501");
  });
});

describe("cross-tenant isolation", () => {
  it("non-members cannot see another workspace or its data", async () => {
    await as(bob, async (tx) => {
      expect(await getWorkspace(tx, aliceWs)).toBeNull();
      expect(await listWorkspaceMembers(tx, aliceWs)).toEqual([]);
      expect(await tx.select().from(jobs).where(eq(jobs.workspaceId, aliceWs))).toEqual([]);
      expect(await tx.select().from(auditLogs).where(eq(auditLogs.workspaceId, aliceWs))).toEqual(
        [],
      );
      expect((await listMyWorkspaces(tx)).map((w) => w.id)).toEqual([bobWs]);
    });
  });

  it("non-members cannot enumerate workspaces by scanning", async () => {
    const visible = await as(bob, (tx) => tx.select({ id: workspaces.id }).from(workspaces));
    expect(visible.map((w) => w.id)).toEqual([bobWs]);
  });

  it("non-members cannot modify another workspace", async () => {
    expect(await as(bob, (tx) => updateWorkspace(tx, aliceWs, { name: "Pwned" }))).toBeNull();
    expect((await getWorkspaceAsOwner()).name).toBe("Alice Dental");
  });

  it("users only see profiles of people they share a workspace with", async () => {
    const seen = await as(bob, (tx) =>
      queryRows<{ email: string }>(tx, sql`select email from public.users order by email`),
    );
    expect(seen.map((r) => r.email)).toEqual(["bob@example.com"]);
  });

  it("the members owner can see their jobs", async () => {
    const rows = await as(alice, (tx) => tx.select().from(jobs));
    expect(rows).toHaveLength(1);
  });
});

describe("roles within a workspace", () => {
  let carolMemberId: string;

  beforeAll(async () => {
    // Membership is granted by privileged server code (invitation acceptance arrives with P1-06).
    const [row] = await t.db
      .insert(workspaceMembers)
      .values({ workspaceId: aliceWs, userId: await t.profileId(carol), role: "viewer" })
      .returning({ id: workspaceMembers.id });
    carolMemberId = row!.id;
  });

  it("a viewer can read the workspace and its members", async () => {
    await as(carol, async (tx) => {
      expect((await getWorkspace(tx, aliceWs))?.name).toBe("Alice Dental");
      expect((await listWorkspaceMembers(tx, aliceWs)).map((m) => m.role).sort()).toEqual([
        "owner",
        "viewer",
      ]);
    });
  });

  it("a viewer cannot rename the workspace or remove the owner", async () => {
    expect(
      await as(carol, (tx) => updateWorkspace(tx, aliceWs, { name: "Viewer Edit" })),
    ).toBeNull();
    const ownerMember = (await as(alice, (tx) => listWorkspaceMembers(tx, aliceWs))).find(
      (m) => m.role === "owner",
    )!;
    expect(await as(carol, (tx) => removeWorkspaceMember(tx, aliceWs, ownerMember.id))).toBe(false);
  });

  it("a viewer cannot read the audit log; the owner can", async () => {
    expect(await as(carol, (tx) => tx.select().from(auditLogs))).toEqual([]);
    expect((await as(alice, (tx) => tx.select().from(auditLogs))).length).toBeGreaterThan(0);
  });

  it("admins cannot grant ownership", async () => {
    await t.db
      .update(workspaceMembers)
      .set({ role: "admin" })
      .where(eq(workspaceMembers.id, carolMemberId));
    const promoted = await as(carol, (tx) =>
      tx
        .update(workspaceMembers)
        .set({ role: "owner" })
        .where(eq(workspaceMembers.id, carolMemberId))
        .returning(),
    ).catch(() => []);
    expect(promoted).toEqual([]);
    const [row] = await t.db
      .select()
      .from(workspaceMembers)
      .where(eq(workspaceMembers.id, carolMemberId));
    expect(row?.role).toBe("admin");
  });

  it("admins can rename the workspace but not change its owner column", async () => {
    expect(
      await as(carol, (tx) => updateWorkspace(tx, aliceWs, { name: "Alice Dental Care" })),
    ).toMatchObject({
      name: "Alice Dental Care",
    });
    expect(
      await pgError(
        as(carol, (tx) =>
          tx
            .update(workspaces)
            .set({ ownerUserId: randomUUID() })
            .where(eq(workspaces.id, aliceWs)),
        ),
      ),
    ).toBe("42501");
  });

  it("invitation token hashes are not readable by users", async () => {
    await t.db.insert(workspaceInvitations).values({
      workspaceId: aliceWs,
      email: "dave@example.com",
      role: "analyst",
      tokenHash: "deadbeef",
      expiresAt: new Date(Date.now() + 86_400_000),
    });
    expect(
      await pgError(
        as(alice, (tx) => queryRows(tx, sql`select token_hash from public.workspace_invitations`)),
      ),
    ).toBe("42501");
    const visible = await as(alice, (tx) =>
      queryRows<{ email: string }>(tx, sql`select email from public.workspace_invitations`),
    );
    expect(visible).toEqual([{ email: "dave@example.com" }]);
    expect(
      await as(bob, (tx) => queryRows(tx, sql`select email from public.workspace_invitations`)),
    ).toEqual([]);
  });

  it("a non-owner member can leave", async () => {
    expect(await as(carol, (tx) => removeWorkspaceMember(tx, aliceWs, carolMemberId))).toBe(true);
    expect(await as(carol, (tx) => getWorkspace(tx, aliceWs))).toBeNull();
  });
});

describe("lifecycle and unauthenticated access", () => {
  it("updated_at is maintained by the database on rename", async () => {
    const before = await getWorkspaceAsOwner();
    await new Promise((r) => setTimeout(r, 5));
    await as(alice, (tx) => updateWorkspace(tx, aliceWs, { name: "Alice Dental Studio" }));
    const after = await getWorkspaceAsOwner();
    expect(after.updatedAt.getTime()).toBeGreaterThan(before.updatedAt.getTime());
  });

  it("soft-deleted workspaces disappear for members", async () => {
    await t.db.update(workspaces).set({ deletedAt: new Date() }).where(eq(workspaces.id, bobWs));
    await as(bob, async (tx) => {
      expect(await getWorkspace(tx, bobWs)).toBeNull();
      expect(await listMyWorkspaces(tx)).toEqual([]);
    });
  });

  it("a user who signs up but has no workspace sees nothing", async () => {
    const eve = await t.signUp("eve@example.com");
    await as(eve, async (tx) => {
      expect(await listMyWorkspaces(tx)).toEqual([]);
      expect(await tx.select().from(jobs)).toEqual([]);
      expect((await getCurrentUserProfile(tx))?.email).toBe("eve@example.com");
    });
  });

  it("an unknown auth identity cannot create a workspace", async () => {
    expect(
      await pgError(
        as(randomUUID(), (tx) => createWorkspace(tx, { name: "Ghost", slug: "ghost-ws" })),
      ),
    ).toBe("42501");
  });

  it("the anon role has no table access", async () => {
    const code = await pgError(
      t.db.transaction(async (tx) => {
        await tx.execute(sql`set local role anon`);
        await tx.select().from(workspaces);
      }),
    );
    expect(code).toBe("42501");
  });

  it("deleting an auth identity removes the profile and memberships", async () => {
    const frank = await t.signUp("frank@example.com");
    const frankProfile = await t.profileId(frank);
    await t.db
      .insert(workspaceMembers)
      .values({ workspaceId: aliceWs, userId: frankProfile, role: "viewer" });
    await t.client.query("delete from auth.users where id = $1", [frank]);
    const left = await t.db
      .select()
      .from(workspaceMembers)
      .where(eq(workspaceMembers.userId, frankProfile));
    expect(left).toEqual([]);
  });

  it("an owner's identity cannot be deleted while they own a workspace", async () => {
    const res = await pgError(t.client.query("delete from auth.users where id = $1", [alice]));
    expect(res).toBe("23001"); // restrict_violation (ON DELETE RESTRICT)
  });
});

async function getWorkspaceAsOwner() {
  const ws = await as(alice, (tx) => getWorkspace(tx, aliceWs));
  if (!ws) throw new Error("owner lost access");
  return ws;
}
