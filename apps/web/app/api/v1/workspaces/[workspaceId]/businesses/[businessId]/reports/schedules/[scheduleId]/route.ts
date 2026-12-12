import { removeReportSchedule, updateReportSchedule } from "@/features/reports/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute, ok, readJson } from "@/lib/api/handler";
import { parseInput, updateReportScheduleSchema } from "@avp/validation";

type Ctx =
  RouteContext<"/api/v1/workspaces/[workspaceId]/businesses/[businessId]/reports/schedules/[scheduleId]">;

export const PATCH = apiRoute(async (request: Request, { params }: Ctx) => {
  const { workspaceId, scheduleId } = await params;
  const input = parseInput(updateReportScheduleSchema, await readJson(request));
  return ok(await updateReportSchedule(await requireContext(), workspaceId, scheduleId, input));
});

export const DELETE = apiRoute(async (_request: Request, { params }: Ctx) => {
  const { workspaceId, scheduleId } = await params;
  return ok(await removeReportSchedule(await requireContext(), workspaceId, scheduleId));
});
