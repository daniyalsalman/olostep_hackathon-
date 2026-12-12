import { assertCan, canManageMember } from "@avp/auth";
import {
  createWorkspace,
  getCurrentUserProfile,
  getWorkspace,
  listMyWorkspaces,
  listWorkspaceMembers,
  PG_CHECK_VIOLATION,
  PG_UNIQUE_VIOLATION,
  pgErrorCode,
  removeWorkspaceMember,
  schema,
  updateWorkspace,
  withUserContext,
  type Database,
} from "@avp/database";
import type { WorkspaceRole } from "@avp/shared";
import {
  ApiError,
  slugify,
  type CreateWorkspaceInput,
  type UpdateProfileInput,
  type UpdateWorkspaceInput,
} from "@avp/validation";
import { and, eq, sql } from "drizzle-orm";

/**
 * Workspace and profile use cases behind /api/v1. Everything runs through `withUserContext`, so
 * PostgreSQL RLS is the tenant boundary; the permission checks here add precise errors on top.
 * Framework-free so it can be tested end to end against a real (PGlite) database.
 */
export interface RequestContext {
  db: Database;
  /** Verified Supabase user id, never taken from request input. */
  authUserId: string;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const notFound = () => new ApiError("RESOURCE_NOT_FOUND", "The requested resource was not found.");

function run<T>(ctx: RequestContext, fn: (tx: Database) => Promise<T>) {
  return withUserContext(ctx.db, { authUserId: ctx.authUserId }, fn);
}

/** Caller's role in a workspace; unknown, foreign and deleted workspaces are all "not found". */
export async function requireMembership(tx: Database, workspaceId: string): Promise<WorkspaceRole> {
  if (!UUID_RE.test(workspaceId)) throw notFound();
  const [row] = await tx
    .select({ role: schema.workspaceMembers.role })
    .from(schema.workspaceMembers)
    .innerJoin(schema.users, eq(schema.users.id, schema.workspaceMembers.userId))
    .where(
      and(
        eq(schema.workspaceMembers.workspaceId, workspaceId),
        eq(schema.users.authUserId, sql`auth.uid()`),
        eq(schema.workspaceMembers.status, "active"),
      ),
    );
  // RLS already hides deleted or foreign workspaces from the join target.
  if (!row || !(await getWorkspace(tx, workspaceId))) throw notFound();
  return row.role;
}

// ------------------------------------------------------------------------------------------------
// Profile
// ------------------------------------------------------------------------------------------------

export async function getMe(ctx: RequestContext) {
  const profile = await run(ctx, getCurrentUserProfile);
  if (!profile) throw new ApiError("UNAUTHENTICATED", "No profile exists for this session.");
  return profile;
}

export async function updateMe(ctx: RequestContext, input: UpdateProfileInput) {
  return run(ctx, async (tx) => {
    const [row] = await tx
      .update(schema.users)
      .set({ displayName: input.displayName })
      .where(eq(schema.users.authUserId, sql`auth.uid()`))
      .returning({
        id: schema.users.id,
        email: schema.users.email,
        displayName: schema.users.displayName,
      });
    if (!row) throw new ApiError("UNAUTHENTICATED", "No profile exists for this session.");
    return row;
  });
}

// ------------------------------------------------------------------------------------------------
// Workspaces
// ------------------------------------------------------------------------------------------------

export function listWorkspaces(ctx: RequestContext) {
  return run(ctx, listMyWorkspaces);
}

const MAX_SLUG_ATTEMPTS = 4;

/** Creates a workspace owned by the caller. A derived slug gets a random suffix on collision. */
export async function createWorkspaceForUser(ctx: RequestContext, input: CreateWorkspaceInput) {
  const explicit = input.slug !== undefined;
  const base = input.slug ?? slugify(input.name);
  for (let attempt = 0; attempt < MAX_SLUG_ATTEMPTS; attempt++) {
    const slug =
      attempt === 0 ? base : `${base.slice(0, 43)}-${Math.random().toString(36).slice(2, 6)}`;
    try {
      const id = await run(ctx, (tx) => createWorkspace(tx, { name: input.name, slug }));
      return { id, name: input.name, slug, role: "owner" as const };
    } catch (err) {
      const code = pgErrorCode(err);
      if (code === PG_UNIQUE_VIOLATION && !explicit) continue;
      throw mapWriteError(err);
    }
  }
  throw new ApiError(
    "CONFLICT",
    "Could not find an available workspace URL. Choose one explicitly.",
  );
}

export async function getWorkspaceDetail(ctx: RequestContext, workspaceId: string) {
  return run(ctx, async (tx) => {
    const role = await requireMembership(tx, workspaceId);
    const ws = await getWorkspace(tx, workspaceId);
    if (!ws) throw notFound();
    return {
      id: ws.id,
      name: ws.name,
      slug: ws.slug,
      createdAt: ws.createdAt,
      updatedAt: ws.updatedAt,
      role,
    };
  });
}

export async function updateWorkspaceForUser(
  ctx: RequestContext,
  workspaceId: string,
  patch: UpdateWorkspaceInput,
) {
  try {
    return await run(ctx, async (tx) => {
      assertCan(await requireMembership(tx, workspaceId), "workspace:update");
      const row = await updateWorkspace(tx, workspaceId, patch);
      if (!row) throw notFound();
      return row;
    });
  } catch (err) {
    throw mapWriteError(err);
  }
}

// ------------------------------------------------------------------------------------------------
// Members
// ------------------------------------------------------------------------------------------------

export async function listMembers(ctx: RequestContext, workspaceId: string) {
  return run(ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "members:read");
    return listWorkspaceMembers(tx, workspaceId);
  });
}

/** Admins remove lower-or-equal non-owner members; any non-owner may remove themselves (leave). */
export async function removeMember(ctx: RequestContext, workspaceId: string, memberId: string) {
  return run(ctx, async (tx) => {
    const actorRole = await requireMembership(tx, workspaceId);
    if (!UUID_RE.test(memberId)) throw notFound();
    const members = await listWorkspaceMembers(tx, workspaceId);
    const target = members.find((m) => m.id === memberId);
    if (!target) throw notFound();
    const me = await getCurrentUserProfile(tx);
    const isSelf = me?.id === target.userId;

    if (target.role === "owner") {
      throw new ApiError(
        "FORBIDDEN",
        isSelf
          ? "Transfer ownership before leaving the workspace."
          : "The workspace owner cannot be removed.",
      );
    }
    if (!isSelf && !canManageMember(actorRole, target.role)) {
      throw new ApiError("FORBIDDEN", "You do not have permission to remove this member.");
    }
    if (!(await removeWorkspaceMember(tx, workspaceId, memberId))) throw notFound();
    return { id: memberId, removed: true as const };
  });
}

function mapWriteError(err: unknown): unknown {
  if (err instanceof ApiError) return err;
  const code = pgErrorCode(err);
  if (code === PG_UNIQUE_VIOLATION) {
    return new ApiError("CONFLICT", "That workspace URL is already taken.");
  }
  if (code === PG_CHECK_VIOLATION) {
    return new ApiError("VALIDATION_FAILED", "The workspace name or URL is invalid.");
  }
  return err;
}
