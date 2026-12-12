import {
  getBusinessRecommendations,
  startStrategistGeneration,
} from "@/features/recommendations/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok, readJson } from "@/lib/api/handler";
import { getEnqueue } from "@/lib/queue";
import { parseInput, requestStrategistGenerationSchema } from "@avp/validation";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/businesses/[businessId]/recommendations">;

export const GET = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId, businessId } = await params;
  return ok(await getBusinessRecommendations(await requireContext(), workspaceId, businessId));
});

export const POST = apiRoute(async (request: Request, { params }: Ctx) => {
  const { workspaceId, businessId } = await params;
  const input = parseInput(requestStrategistGenerationSchema, await readJson(request));
  const result = await startStrategistGeneration(
    await requireContext(),
    getEnqueue(),
    workspaceId,
    businessId,
    input,
  );
  return ok(result, { status: 202 });
});
