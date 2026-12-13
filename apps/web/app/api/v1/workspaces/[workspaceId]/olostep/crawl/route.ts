import { getEnqueue } from "@/lib/queue";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok, readJson } from "@/lib/api/handler";
import { startOlostepJob } from "@/features/olostep/service";
import { olostepCrawlSchema, parseInput } from "@avp/validation";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/olostep/crawl">;

export const POST = apiRoute(async (request: Request, { params }: Ctx) => {
  const { workspaceId } = await params;
  const input = parseInput(olostepCrawlSchema, await readJson(request));
  const ctx = await requireContext();
  const result = await startOlostepJob(
    ctx,
    getEnqueue(),
    workspaceId,
    "olostep_crawl",
    input,
  );
  return ok(result, { status: 202 });
});
