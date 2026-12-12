import { assertCan } from "@avp/auth";
import {
  currentProfileId,
  getAlertSettings,
  getBusinessProfile,
  getMyNotificationPreferences,
  listMyNotifications,
  markMyNotificationsRead,
  saveAlertSettings,
  setMyNotificationPreferences,
  withUserContext,
} from "@avp/database";
import {
  ApiError,
  type AlertSettingsBody,
  type MarkNotificationsReadInput,
  type NotificationPreferencesInput,
} from "@avp/validation";
import { requireMembership, type RequestContext } from "../workspaces/service";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notFound = () => new ApiError("RESOURCE_NOT_FOUND", "The requested resource was not found.");

/** The caller's own notifications in a workspace (RLS restricts rows to the recipient). */
export function getMyNotifications(ctx: RequestContext, workspaceId: string) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    await requireMembership(tx, workspaceId);
    return listMyNotifications(tx, workspaceId);
  });
}

export function markNotificationsRead(
  ctx: RequestContext,
  workspaceId: string,
  input: MarkNotificationsReadInput,
) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    await requireMembership(tx, workspaceId);
    return { updated: await markMyNotificationsRead(tx, workspaceId, input.ids) };
  });
}

export function getNotificationPreferences(ctx: RequestContext, workspaceId: string) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    await requireMembership(tx, workspaceId);
    return getMyNotificationPreferences(tx, workspaceId);
  });
}

export function updateNotificationPreferences(
  ctx: RequestContext,
  workspaceId: string,
  input: NotificationPreferencesInput,
) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    await requireMembership(tx, workspaceId);
    const me = await currentProfileId(tx);
    if (!me) throw notFound();
    await setMyNotificationPreferences(tx, workspaceId, me, input.preferences);
    return getMyNotificationPreferences(tx, workspaceId);
  });
}

async function requireBusiness(
  tx: Parameters<typeof getBusinessProfile>[0],
  workspaceId: string,
  businessId: string,
) {
  if (!UUID_RE.test(businessId)) throw notFound();
  if (!(await getBusinessProfile(tx, workspaceId, businessId))) throw notFound();
}

export function getBusinessAlertSettings(
  ctx: RequestContext,
  workspaceId: string,
  businessId: string,
) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "monitoring:read");
    await requireBusiness(tx, workspaceId, businessId);
    return getAlertSettings(tx, businessId);
  });
}

export function updateBusinessAlertSettings(
  ctx: RequestContext,
  workspaceId: string,
  businessId: string,
  input: AlertSettingsBody,
) {
  return withUserContext(ctx.db, ctx, async (tx) => {
    assertCan(await requireMembership(tx, workspaceId), "businesses:manage");
    await requireBusiness(tx, workspaceId, businessId);
    return saveAlertSettings(tx, workspaceId, businessId, input);
  });
}
