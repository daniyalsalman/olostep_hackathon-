import { setBusinessRecommendationStatus } from "@/features/recommendations/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok, readJson } from "@/lib/api/handler";
import { parseInput, updateStrategistStatusSchema } from "@avp/validation";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/recommendations/[recommendationId]">;

export const PATCH = apiRoute(async (request: Request, { params }: Ctx) => {
  const { workspaceId, recommendationId } = await params;
  const input = parseInput(updateStrategistStatusSchema, await readJson(request));
  return ok(
    await setBusinessRecommendationStatus(
      await requireContext(),
      workspaceId,
      recommendationId,
      input,
    ),
  );
});
