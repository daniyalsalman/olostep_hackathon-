import { retryRun } from "@/features/monitoring/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok } from "@/lib/api/handler";
import { getEnqueue } from "@/lib/queue";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/monitoring-runs/[runId]/retry">;

export const POST = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId, runId } = await params;
  return ok(await retryRun(await requireContext(), getEnqueue(), workspaceId, runId), {
    status: 202,
  });
});
