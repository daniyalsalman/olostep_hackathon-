import { listBusinessVersions } from "@/features/businesses/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok } from "@/lib/api/handler";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/businesses/[businessId]/versions">;

export const GET = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId, businessId } = await params;
  return ok(await listBusinessVersions(await requireContext(), workspaceId, businessId));
});
