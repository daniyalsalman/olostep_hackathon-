import { inviteMemberSchema, parseInput } from "@avp/validation";
import { inviteMember, listInvitations } from "@/features/workspaces/invitations";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok, readJson } from "@/lib/api/handler";
import { getEmailSender } from "@/lib/email";
import { serverEnv } from "@/lib/env";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/invitations">;

export const GET = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId } = await params;
  return ok(await listInvitations(await requireContext(), workspaceId));
});

export const POST = apiRoute(async (request: Request, { params }: Ctx) => {
  const { workspaceId } = await params;
  const ctx = await requireContext();
  const input = parseInput(inviteMemberSchema, await readJson(request));
  const result = await inviteMember(ctx, workspaceId, input, {
    sender: getEmailSender(),
    appUrl: serverEnv().NEXT_PUBLIC_APP_URL,
  });
  return ok(result, { status: 201 });
});
