import { getRunDetail } from "@/features/monitoring/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok } from "@/lib/api/handler";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/monitoring-runs/[runId]">;

export const GET = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId, runId } = await params;
  return ok(await getRunDetail(await requireContext(), workspaceId, runId));
});
