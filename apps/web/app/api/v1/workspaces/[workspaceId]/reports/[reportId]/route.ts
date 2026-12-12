import { getReportDetail } from "@/features/reports/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok } from "@/lib/api/handler";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/reports/[reportId]">;

export const GET = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId, reportId } = await params;
  return ok(await getReportDetail(await requireContext(), workspaceId, reportId));
});
