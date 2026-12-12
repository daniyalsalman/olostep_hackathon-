import { startCompetitorDiscovery } from "@/features/competitors/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok } from "@/lib/api/handler";
import { getEnqueue } from "@/lib/queue";

type Ctx =
  RouteContext<"/api/v1/workspaces/[workspaceId]/businesses/[businessId]/competitor-discovery">;

export const POST = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId, businessId } = await params;
  const result = await startCompetitorDiscovery(
    await requireContext(),
    getEnqueue(),
    workspaceId,
    businessId,
  );
  return ok(result, { status: 202 });
});
