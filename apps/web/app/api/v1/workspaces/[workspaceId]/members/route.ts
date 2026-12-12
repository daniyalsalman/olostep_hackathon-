import { requireContext } from "@/lib/api/context";
import { apiRoute, ok } from "@/lib/api/handler";
import { listMembers } from "@/features/workspaces/service";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/members">;

export const GET = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId } = await params;
  return ok(await listMembers(await requireContext(), workspaceId));
});
