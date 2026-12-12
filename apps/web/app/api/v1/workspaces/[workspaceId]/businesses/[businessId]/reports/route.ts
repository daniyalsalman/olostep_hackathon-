import { getBusinessReports, startReport } from "@/features/reports/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok, readJson } from "@/lib/api/handler";
import { getEnqueue } from "@/lib/queue";
import { createReportSchema, parseInput } from "@avp/validation";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/businesses/[businessId]/reports">;

export const GET = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId, businessId } = await params;
  return ok(await getBusinessReports(await requireContext(), workspaceId, businessId));
});

export const POST = apiRoute(async (request: Request, { params }: Ctx) => {
  const { workspaceId, businessId } = await params;
  const input = parseInput(createReportSchema, await readJson(request));
  const result = await startReport(
    await requireContext(),
    getEnqueue(),
    workspaceId,
    businessId,
    input,
  );
  return ok(result, { status: 202 });
});
