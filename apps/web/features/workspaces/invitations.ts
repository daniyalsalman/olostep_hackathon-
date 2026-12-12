import { assertCan, canAssignRole } from "@avp/auth";
import {
  acceptInvitation,
  createInvitation,
  createInviteToken,
  getCurrentUserProfile,
  getWorkspace,
  hashInviteToken,
  listPendingInvitations,
  listWorkspaceMembers,
  PG_UNIQUE_VIOLATION,
  pgErrorCode,
  previewInvitation,
  revokeInvitation,
  withUserContext,
} from "@avp/database";
import { invitationEmail, type EmailSender } from "@avp/notifications";
import { ApiError, type InviteMemberInput } from "@avp/validation";
import { requireMembership, type RequestContext } from "./service";

export const INVITATION_TTL_DAYS = 7;

export interface InviteDeps {
  sender: EmailSender;
  /** Absolute app origin used to build the accept link. */
  appUrl: string;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notFound = () => new ApiError("RESOURCE_NOT_FOUND", "The requested resource was not found.");

/**
 * Creates an invitation and emails it. The accept URL (containing the only copy of the raw token)
 * is returned to the inviting admin so the link can be shared manually if email is unavailable.
 */
export async function inviteMember(
  ctx: RequestContext,
  workspaceId: string,
  input: InviteMemberInput,
  deps: InviteDeps,
) {
  const { token, tokenHash } = createInviteToken();
  const expiresAt = new Date(Date.now() + INVITATION_TTL_DAYS * 86_400_000);

  const created = await withUserContext(ctx.db, ctx, async (tx) => {
    const role = await requireMembership(tx, workspaceId);
    assertCan(role, "members:manage");
    if (!canAssignRole(role, input.role)) {
      throw new ApiError("FORBIDDEN", "You cannot invite members with that role.");
    }
    const members = await listWorkspaceMembers(tx, workspaceId);
    if (members.some((m) => m.email.toLowerCase() === input.email)) {
      throw new ApiError("CONFLICT", "That person is already a member of this workspace.");
    }
    const ws = await getWorkspace(tx, workspaceId);
    const me = await getCurrentUserProfile(tx);
    const invitation = await createInvitation(tx, {
      workspaceId,
      email: input.email,
      role: input.role,
      tokenHash,
      expiresAt,
    });
    return {
      invitation,
      workspaceName: ws?.name ?? "a workspace",
      inviterName: me?.displayName ?? me?.email ?? "A teammate",
    };
  }).catch((err: unknown) => {
    if (pgErrorCode(err) === PG_UNIQUE_VIOLATION) {
      throw new ApiError(
        "CONFLICT",
        "That email already has a pending invitation. Revoke it to send a new one.",
      );
    }
    throw err;
  });

  const acceptUrl = new URL(`/invite/${token}`, deps.appUrl).toString();
  const sent = await deps.sender.send(
    invitationEmail({
      to: input.email,
      workspaceName: created.workspaceName,
      inviterName: created.inviterName,
      role: input.role,
      acceptUrl,
      expiresAt,
    }),
  );
  return { ...created.invitation, acceptUrl, emailDelivered: sent.delivered };
}

export function listInvitations(ctx: RequestContext, workspaceId: string) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "members:manage");
    return listPendingInvitations(tx, workspaceId);
  });
}

export function revokeInvite(ctx: RequestContext, workspaceId: string, invitationId: string) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "members:manage");
    if (!UUID_RE.test(invitationId) || !(await revokeInvitation(tx, workspaceId, invitationId))) {
      throw notFound();
    }
    return { id: invitationId, revoked: true as const };
  });
}

const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

export async function getInvitationPreview(ctx: RequestContext, token: string) {
  if (!TOKEN_RE.test(token)) throw notFound();
  const preview = await withUserContext(ctx.db, ctx, (tx) =>
    previewInvitation(tx, hashInviteToken(token)),
  );
  if (!preview) throw notFound();
  return {
    workspaceName: preview.workspace_name,
    role: preview.role,
    email: preview.email,
    status: preview.status,
  };
}

export async function acceptInvite(ctx: RequestContext, token: string) {
  if (!TOKEN_RE.test(token)) throw notFound();
  try {
    const workspaceId = await withUserContext(ctx.db, ctx, (tx) =>
      acceptInvitation(tx, hashInviteToken(token)),
    );
    return { workspaceId };
  } catch (err) {
    switch (pgErrorCode(err)) {
      case "P0002":
        throw notFound();
      case "22023":
        throw new ApiError("CONFLICT", "This invitation has expired or was already used.");
      case "42501":
        throw new ApiError("FORBIDDEN", "This invitation was sent to a different email address.");
      default:
        throw err;
    }
  }
}
