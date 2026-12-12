import { getVisibility } from "@/features/visibility/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok } from "@/lib/api/handler";
import { parseInput, visibilityQuerySchema } from "@avp/validation";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/businesses/[businessId]/visibility">;

export const GET = apiRoute(async (request: Request, { params }: Ctx) => {
  const { workspaceId, businessId } = await params;
  const query = parseInput(
    visibilityQuerySchema,
    Object.fromEntries(new URL(request.url).searchParams),
  );
  return ok(await getVisibility(await requireContext(), workspaceId, businessId, query));
});
