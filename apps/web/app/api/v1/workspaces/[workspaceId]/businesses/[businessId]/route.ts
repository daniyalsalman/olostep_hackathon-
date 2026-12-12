import { parseInput, updateBusinessSchema, type UpdateBusinessInput } from "@avp/validation";
import {
  deleteWorkspaceBusiness,
  getWorkspaceBusiness,
  updateWorkspaceBusiness,
} from "@/features/businesses/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok, readJson } from "@/lib/api/handler";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/businesses/[businessId]">;

export const GET = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId, businessId } = await params;
  return ok(await getWorkspaceBusiness(await requireContext(), workspaceId, businessId));
});

export const PATCH = apiRoute(async (request: Request, { params }: Ctx) => {
  const { workspaceId, businessId } = await params;
  const ctx = await requireContext();
  const input = parseInput(updateBusinessSchema, await readJson(request)) as UpdateBusinessInput;
  return ok(await updateWorkspaceBusiness(ctx, workspaceId, businessId, input));
});

export const DELETE = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId, businessId } = await params;
  return ok(await deleteWorkspaceBusiness(await requireContext(), workspaceId, businessId));
});
