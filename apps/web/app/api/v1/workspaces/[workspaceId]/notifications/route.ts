import { getMyNotifications } from "@/features/notifications/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok } from "@/lib/api/handler";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/notifications">;

export const GET = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId } = await params;
  return ok(await getMyNotifications(await requireContext(), workspaceId));
});
