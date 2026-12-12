import { getLimits, updateLimits } from "@/features/usage/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok, readJson } from "@/lib/api/handler";
import { parseInput, workspaceLimitsSchema } from "@avp/validation";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/limits">;

export const GET = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId } = await params;
  return ok(await getLimits(await requireContext(), workspaceId));
});

export const PUT = apiRoute(async (request: Request, { params }: Ctx) => {
  const { workspaceId } = await params;
  const input = parseInput(workspaceLimitsSchema, await readJson(request));
  return ok(await updateLimits(await requireContext(), workspaceId, input));
});
