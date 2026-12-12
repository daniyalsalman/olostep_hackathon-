import { requireContext } from "@/lib/api/context";
import { apiRoute, ok } from "@/lib/api/handler";
import { removeMember } from "@/features/workspaces/service";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/members/[memberId]">;

export const DELETE = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId, memberId } = await params;
  return ok(await removeMember(await requireContext(), workspaceId, memberId));
});
