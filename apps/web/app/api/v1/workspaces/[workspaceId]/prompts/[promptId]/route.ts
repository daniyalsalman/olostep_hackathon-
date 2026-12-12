import { editPrompt, removePrompt } from "@/features/prompts/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok, readJson } from "@/lib/api/handler";
import { parseInput, updatePromptSchema } from "@avp/validation";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/prompts/[promptId]">;

export const PATCH = apiRoute(async (request: Request, { params }: Ctx) => {
  const { workspaceId, promptId } = await params;
  const input = parseInput(updatePromptSchema, await readJson(request));
  return ok(await editPrompt(await requireContext(), workspaceId, promptId, input));
});

export const DELETE = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId, promptId } = await params;
  await removePrompt(await requireContext(), workspaceId, promptId);
  return ok({ deleted: true });
});
