import {
  getNotificationPreferences,
  updateNotificationPreferences,
} from "@/features/notifications/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok, readJson } from "@/lib/api/handler";
import { notificationPreferencesSchema, parseInput } from "@avp/validation";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/notification-preferences">;

export const GET = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId } = await params;
  return ok(await getNotificationPreferences(await requireContext(), workspaceId));
});

export const PUT = apiRoute(async (request: Request, { params }: Ctx) => {
  const { workspaceId } = await params;
  const input = parseInput(notificationPreferencesSchema, await readJson(request));
  return ok(await updateNotificationPreferences(await requireContext(), workspaceId, input));
});
