import type { WorkspaceRole } from "@avp/shared";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import type { Database } from "../client";
import { queryRows } from "../raw";
import { users, workspaceMembers, workspaces } from "../schema";

/**
 * Workspace data access for user-initiated requests. Call these inside `withUserContext` so RLS
 * enforces tenant isolation; the explicit filters here are for correctness, not security.
 */

export interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  role: WorkspaceRole;
  createdAt: Date;
}

export async function getCurrentUserProfile(tx: Database) {
  const [row] = await tx
    .select({ id: users.id, email: users.email, displayName: users.displayName })
    .from(users)
    .where(eq(users.authUserId, sql`auth.uid()`));
  return row ?? null;
}

/** Creates a workspace with the caller as owner (atomic, via app.create_workspace). */
export async function createWorkspace(tx: Database, input: { name: string; slug: string }) {
  const [row] = await queryRows<{ id: string }>(
    tx,
    sql`select app.create_workspace(${input.name}, ${input.slug}) as id`,
  );
  if (!row?.id) throw new Error("create_workspace returned no id");
  return row.id;
}

export async function listMyWorkspaces(tx: Database): Promise<WorkspaceSummary[]> {
  return tx
    .select({
      id: workspaces.id,
      name: workspaces.name,
      slug: workspaces.slug,
      role: workspaceMembers.role,
      createdAt: workspaces.createdAt,
    })
    .from(workspaces)
    .innerJoin(workspaceMembers, eq(workspaceMembers.workspaceId, workspaces.id))
    .innerJoin(users, eq(users.id, workspaceMembers.userId))
    .where(
      and(
        eq(users.authUserId, sql`auth.uid()`),
        eq(workspaceMembers.status, "active"),
        isNull(workspaces.deletedAt),
      ),
    )
    .orderBy(asc(workspaces.name));
}

export async function getWorkspace(tx: Database, workspaceId: string) {
  const [row] = await tx
    .select()
    .from(workspaces)
    .where(and(eq(workspaces.id, workspaceId), isNull(workspaces.deletedAt)));
  return row ?? null;
}

export async function updateWorkspace(
  tx: Database,
  workspaceId: string,
  patch: { name?: string; slug?: string },
) {
  const [row] = await tx
    .update(workspaces)
    .set(patch)
    .where(and(eq(workspaces.id, workspaceId), isNull(workspaces.deletedAt)))
    .returning({ id: workspaces.id, name: workspaces.name, slug: workspaces.slug });
  return row ?? null;
}

export async function listWorkspaceMembers(tx: Database, workspaceId: string) {
  return tx
    .select({
      id: workspaceMembers.id,
      userId: workspaceMembers.userId,
      email: users.email,
      displayName: users.displayName,
      role: workspaceMembers.role,
      status: workspaceMembers.status,
      joinedAt: workspaceMembers.joinedAt,
    })
    .from(workspaceMembers)
    .innerJoin(users, eq(users.id, workspaceMembers.userId))
    .where(eq(workspaceMembers.workspaceId, workspaceId))
    .orderBy(asc(workspaceMembers.joinedAt));
}

/** Returns true when a row was removed. RLS refuses owners and non-admins (except self-leave). */
export async function removeWorkspaceMember(tx: Database, workspaceId: string, memberId: string) {
  const rows = await tx
    .delete(workspaceMembers)
    .where(and(eq(workspaceMembers.id, memberId), eq(workspaceMembers.workspaceId, workspaceId)))
    .returning({ id: workspaceMembers.id });
  return rows.length > 0;
}
