import { changePromptStatus } from "@/features/prompts/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok, readJson } from "@/lib/api/handler";
import { parseInput, promptStatusBatchSchema } from "@avp/validation";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/businesses/[businessId]/prompts/status">;

/** Bulk approve / reject / pause / archive (spec 8.5 `prompts/approve`, generalized). */
export const POST = apiRoute(async (request: Request, { params }: Ctx) => {
  const { workspaceId, businessId } = await params;
  const input = parseInput(promptStatusBatchSchema, await readJson(request));
  return ok(await changePromptStatus(await requireContext(), workspaceId, businessId, input));
});
