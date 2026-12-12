import { addCompetitor, getBusinessCompetitors } from "@/features/competitors/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok, readJson } from "@/lib/api/handler";
import { createCompetitorSchema, parseInput } from "@avp/validation";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/businesses/[businessId]/competitors">;

export const GET = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId, businessId } = await params;
  return ok(await getBusinessCompetitors(await requireContext(), workspaceId, businessId));
});

export const POST = apiRoute(async (request: Request, { params }: Ctx) => {
  const { workspaceId, businessId } = await params;
  const input = parseInput(createCompetitorSchema, await readJson(request));
  return ok(await addCompetitor(await requireContext(), workspaceId, businessId, input), {
    status: 201,
  });
});
