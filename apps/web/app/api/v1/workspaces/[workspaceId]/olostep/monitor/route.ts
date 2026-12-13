import { getEnqueue } from "@/lib/queue";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok, readJson } from "@/lib/api/handler";
import { startOlostepJob } from "@/features/olostep/service";
import { olostepMonitorSchema, parseInput } from "@avp/validation";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/olostep/monitor">;

export const POST = apiRoute(async (request: Request, { params }: Ctx) => {
  const { workspaceId } = await params;
  const input = parseInput(olostepMonitorSchema, await readJson(request));
  const ctx = await requireContext();
  const result = await startOlostepJob(
    ctx,
    getEnqueue(),
    workspaceId,
    "olostep_monitor",
    input,
  );
  return ok(result, { status: 202 });
});
