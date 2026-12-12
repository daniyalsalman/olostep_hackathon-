import { parseInput } from "@avp/validation";
import { z } from "zod";
import { acceptInvite } from "@/features/workspaces/invitations";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok, readJson } from "@/lib/api/handler";

// Token travels in the body, not the URL, so it does not end up in access logs.
export const POST = apiRoute(async (request: Request) => {
  const ctx = await requireContext();
  const { token } = parseInput(z.object({ token: z.string().max(100) }), await readJson(request));
  return ok(await acceptInvite(ctx, token));
});
