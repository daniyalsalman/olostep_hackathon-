import { createBusinessSchema, parseInput } from "@avp/validation";
import { createWorkspaceBusiness, listWorkspaceBusinesses } from "@/features/businesses/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok, readJson } from "@/lib/api/handler";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/businesses">;

export const GET = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId } = await params;
  return ok(await listWorkspaceBusinesses(await requireContext(), workspaceId));
});

export const POST = apiRoute(async (request: Request, { params }: Ctx) => {
  const { workspaceId } = await params;
  const ctx = await requireContext();
  const input = parseInput(createBusinessSchema, await readJson(request));
  return ok(await createWorkspaceBusiness(ctx, workspaceId, input), { status: 201 });
});
