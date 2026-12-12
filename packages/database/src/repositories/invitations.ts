import type { WorkspaceRole } from "@avp/shared";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import type { Database } from "../client";
import { queryRows } from "../raw";
import { workspaceInvitations } from "../schema";

/** Call inside withUserContext: RLS restricts all of these to workspace admins. */

export async function createInvitation(
  tx: Database,
  input: {
    workspaceId: string;
    email: string;
    role: Exclude<WorkspaceRole, "owner">;
    tokenHash: string;
    expiresAt: Date;
  },
) {
  // Explicit column list: users hold INSERT only on these columns (migration 0002), and an ORM
  // insert would also name id/accepted_at/created_at.
  const [row] = await queryRows<{
    id: string;
    email: string;
    role: WorkspaceRole;
    expires_at: string | Date;
  }>(
    tx,
    sql`insert into public.workspace_invitations (workspace_id, email, role, token_hash, invited_by, expires_at)
        values (${input.workspaceId}, ${input.email}, ${input.role}, ${input.tokenHash}, app.current_user_id(), ${input.expiresAt.toISOString()})
        returning id, email, role, expires_at`,
  );
  if (!row) throw new Error("invitation insert returned no row");
  return { id: row.id, email: row.email, role: row.role, expiresAt: new Date(row.expires_at) };
}

export function listPendingInvitations(tx: Database, workspaceId: string) {
  return tx
    .select({
      id: workspaceInvitations.id,
      email: workspaceInvitations.email,
      role: workspaceInvitations.role,
      expiresAt: workspaceInvitations.expiresAt,
      createdAt: workspaceInvitations.createdAt,
    })
    .from(workspaceInvitations)
    .where(
      and(
        eq(workspaceInvitations.workspaceId, workspaceId),
        isNull(workspaceInvitations.acceptedAt),
      ),
    )
    .orderBy(desc(workspaceInvitations.createdAt));
}

export async function revokeInvitation(tx: Database, workspaceId: string, invitationId: string) {
  const rows = await tx
    .delete(workspaceInvitations)
    .where(
      and(
        eq(workspaceInvitations.id, invitationId),
        eq(workspaceInvitations.workspaceId, workspaceId),
        isNull(workspaceInvitations.acceptedAt),
      ),
    )
    .returning({ id: workspaceInvitations.id });
  return rows.length > 0;
}

export interface InvitationPreview {
  workspace_name: string;
  role: WorkspaceRole;
  email: string;
  status: "pending" | "accepted" | "expired";
}

export async function previewInvitation(tx: Database, tokenHash: string) {
  const [row] = await queryRows<InvitationPreview & Record<string, unknown>>(
    tx,
    sql`select * from app.invitation_preview(${tokenHash})`,
  );
  return row ?? null;
}

/** Returns the joined workspace id. Throws Postgres P0002 / 22023 / 42501 (see migration 0004). */
export async function acceptInvitation(tx: Database, tokenHash: string) {
  const [row] = await queryRows<{ id: string }>(
    tx,
    sql`select app.accept_invitation(${tokenHash}) as id`,
  );
  if (!row?.id) throw new Error("accept_invitation returned no id");
  return row.id;
}
