import { editCompetitor, removeCompetitor } from "@/features/competitors/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok, readJson } from "@/lib/api/handler";
import { parseInput, updateCompetitorSchema } from "@avp/validation";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/competitors/[competitorId]">;

export const PATCH = apiRoute(async (request: Request, { params }: Ctx) => {
  const { workspaceId, competitorId } = await params;
  const input = parseInput(updateCompetitorSchema, await readJson(request));
  return ok(await editCompetitor(await requireContext(), workspaceId, competitorId, input));
});

export const DELETE = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId, competitorId } = await params;
  await removeCompetitor(await requireContext(), workspaceId, competitorId);
  return ok({ deleted: true });
});
