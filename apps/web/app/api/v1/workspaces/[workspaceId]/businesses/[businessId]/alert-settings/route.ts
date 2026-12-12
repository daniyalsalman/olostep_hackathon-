import {
  getBusinessAlertSettings,
  updateBusinessAlertSettings,
} from "@/features/notifications/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok, readJson } from "@/lib/api/handler";
import { alertSettingsSchema, parseInput } from "@avp/validation";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/businesses/[businessId]/alert-settings">;

export const GET = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId, businessId } = await params;
  return ok(await getBusinessAlertSettings(await requireContext(), workspaceId, businessId));
});

export const PUT = apiRoute(async (request: Request, { params }: Ctx) => {
  const { workspaceId, businessId } = await params;
  const input = parseInput(alertSettingsSchema, await readJson(request));
  return ok(
    await updateBusinessAlertSettings(await requireContext(), workspaceId, businessId, input),
  );
});
