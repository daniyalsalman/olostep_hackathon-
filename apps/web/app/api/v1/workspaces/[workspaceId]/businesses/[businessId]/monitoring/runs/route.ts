import { startMonitoringRun } from "@/features/monitoring/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok, readJson } from "@/lib/api/handler";
import { getEnqueue } from "@/lib/queue";
import { parseInput, startMonitoringRunSchema } from "@avp/validation";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/businesses/[businessId]/monitoring/runs">;

export const POST = apiRoute(async (request: Request, { params }: Ctx) => {
  const { workspaceId, businessId } = await params;
  const { requestKey } = parseInput(startMonitoringRunSchema, await readJson(request));
  const result = await startMonitoringRun(
    await requireContext(),
    getEnqueue(),
    workspaceId,
    businessId,
    requestKey,
  );
  return ok(result, { status: 202 });
});
