import { getBusinessResearch, startBusinessResearch } from "@/features/research/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok } from "@/lib/api/handler";
import { getEnqueue } from "@/lib/queue";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/businesses/[businessId]/research">;

export const GET = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId, businessId } = await params;
  return ok(await getBusinessResearch(await requireContext(), workspaceId, businessId));
});

export const POST = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId, businessId } = await params;
  const result = await startBusinessResearch(
    await requireContext(),
    getEnqueue(),
    workspaceId,
    businessId,
  );
  return ok(result, { status: 202 });
});
