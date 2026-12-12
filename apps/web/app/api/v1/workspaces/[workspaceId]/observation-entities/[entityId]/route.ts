import { correctEntity } from "@/features/monitoring/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok, readJson } from "@/lib/api/handler";
import { entityCorrectionSchema, parseInput } from "@avp/validation";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/observation-entities/[entityId]">;

/** Human correction of a recommendation / sentiment classification. */
export const PATCH = apiRoute(async (request: Request, { params }: Ctx) => {
  const { workspaceId, entityId } = await params;
  const input = parseInput(entityCorrectionSchema, await readJson(request));
  return ok(await correctEntity(await requireContext(), workspaceId, entityId, input));
});
