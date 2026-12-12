import { parseInput, updateWorkspaceSchema } from "@avp/validation";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok, readJson } from "@/lib/api/handler";
import { getWorkspaceDetail, updateWorkspaceForUser } from "@/features/workspaces/service";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]">;

export const GET = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId } = await params;
  return ok(await getWorkspaceDetail(await requireContext(), workspaceId));
});

export const PATCH = apiRoute(async (request: Request, { params }: Ctx) => {
  const { workspaceId } = await params;
  const ctx = await requireContext();
  const patch = parseInput(updateWorkspaceSchema, await readJson(request));
  return ok(await updateWorkspaceForUser(ctx, workspaceId, patch));
});
