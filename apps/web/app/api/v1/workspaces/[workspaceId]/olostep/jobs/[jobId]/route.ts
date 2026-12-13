import { getOlostepJob } from "@/features/olostep/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok } from "@/lib/api/handler";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/olostep/jobs/[jobId]">;

export const GET = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId, jobId } = await params;
  return ok(await getOlostepJob(await requireContext(), workspaceId, jobId));
});
