import { revokeInvite } from "@/features/workspaces/invitations";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok } from "@/lib/api/handler";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/invitations/[invitationId]">;

export const DELETE = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId, invitationId } = await params;
  return ok(await revokeInvite(await requireContext(), workspaceId, invitationId));
});
