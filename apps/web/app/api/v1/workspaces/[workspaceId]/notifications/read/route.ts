import { markNotificationsRead } from "@/features/notifications/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok, readJson } from "@/lib/api/handler";
import { markNotificationsReadSchema, parseInput } from "@avp/validation";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/notifications/read">;

export const POST = apiRoute(async (request: Request, { params }: Ctx) => {
  const { workspaceId } = await params;
  const input = parseInput(markNotificationsReadSchema, await readJson(request));
  return ok(await markNotificationsRead(await requireContext(), workspaceId, input));
});
