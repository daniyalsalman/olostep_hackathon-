import { parseInput, updateProfileSchema } from "@avp/validation";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok, readJson } from "@/lib/api/handler";
import { getMe, updateMe } from "@/features/workspaces/service";

export const GET = apiRoute(async () => ok(await getMe(await requireContext())));

export const PATCH = apiRoute(async (request: Request) => {
  const ctx = await requireContext();
  const input = parseInput(updateProfileSchema, await readJson(request));
  return ok(await updateMe(ctx, input));
});
