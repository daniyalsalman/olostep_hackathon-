import { getReportSchedules, saveReportScheduleForBusiness } from "@/features/reports/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok, readJson } from "@/lib/api/handler";
import { createReportScheduleSchema, parseInput } from "@avp/validation";

type Ctx =
  RouteContext<"/api/v1/workspaces/[workspaceId]/businesses/[businessId]/reports/schedules">;

export const GET = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId, businessId } = await params;
  return ok(await getReportSchedules(await requireContext(), workspaceId, businessId));
});

export const POST = apiRoute(async (request: Request, { params }: Ctx) => {
  const { workspaceId, businessId } = await params;
  const input = parseInput(createReportScheduleSchema, await readJson(request));
  return ok(
    await saveReportScheduleForBusiness(await requireContext(), workspaceId, businessId, input),
    { status: 201 },
  );
});
