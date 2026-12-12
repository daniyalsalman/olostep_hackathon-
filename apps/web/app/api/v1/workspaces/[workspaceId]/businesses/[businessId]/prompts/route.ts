import { addPrompt, getBusinessPrompts } from "@/features/prompts/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok, readJson } from "@/lib/api/handler";
import { createPromptSchema, parseInput, promptListQuerySchema } from "@avp/validation";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/businesses/[businessId]/prompts">;

export const GET = apiRoute(async (request: Request, { params }: Ctx) => {
  const { workspaceId, businessId } = await params;
  const query = parseInput(
    promptListQuerySchema,
    Object.fromEntries(new URL(request.url).searchParams),
  );
  return ok(
    await getBusinessPrompts(await requireContext(), workspaceId, businessId, query.status),
  );
});

export const POST = apiRoute(async (request: Request, { params }: Ctx) => {
  const { workspaceId, businessId } = await params;
  const input = parseInput(createPromptSchema, await readJson(request));
  return ok(await addPrompt(await requireContext(), workspaceId, businessId, input), {
    status: 201,
  });
});
