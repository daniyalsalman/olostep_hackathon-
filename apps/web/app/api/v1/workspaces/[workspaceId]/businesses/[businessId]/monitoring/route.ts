import { getBusinessMonitoring, saveMonitoringConfig } from "@/features/monitoring/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok, readJson } from "@/lib/api/handler";
import { monitoringConfigSchema, parseInput } from "@avp/validation";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/businesses/[businessId]/monitoring">;

export const GET = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId, businessId } = await params;
  return ok(await getBusinessMonitoring(await requireContext(), workspaceId, businessId));
});

export const PUT = apiRoute(async (request: Request, { params }: Ctx) => {
  const { workspaceId, businessId } = await params;
  const input = parseInput(monitoringConfigSchema, await readJson(request));
  return ok(await saveMonitoringConfig(await requireContext(), workspaceId, businessId, input));
});
