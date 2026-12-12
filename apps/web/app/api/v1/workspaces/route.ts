import { createWorkspaceSchema, parseInput } from "@avp/validation";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok, readJson } from "@/lib/api/handler";
import { createWorkspaceForUser, listWorkspaces } from "@/features/workspaces/service";

export const GET = apiRoute(async () => ok(await listWorkspaces(await requireContext())));

export const POST = apiRoute(async (request: Request) => {
  const ctx = await requireContext();
  const input = parseInput(createWorkspaceSchema, await readJson(request));
  return ok(await createWorkspaceForUser(ctx, input), { status: 201 });
});
