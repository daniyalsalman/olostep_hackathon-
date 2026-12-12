import { getUsageForecast } from "@/features/usage/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok } from "@/lib/api/handler";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/usage/forecast">;

export const GET = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId } = await params;
  return ok(await getUsageForecast(await requireContext(), workspaceId));
});
