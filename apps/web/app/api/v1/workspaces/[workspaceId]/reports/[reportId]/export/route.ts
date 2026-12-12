import { exportReport } from "@/features/reports/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute } from "@/lib/api/handler";
import { parseInput, reportExportQuerySchema } from "@avp/validation";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/reports/[reportId]/export">;

/** Downloads a ready report as JSON or CSV. PDF is produced client-side via the print view. */
export const GET = apiRoute(async (request: Request, { params }: Ctx) => {
  const { workspaceId, reportId } = await params;
  const query = parseInput(reportExportQuerySchema, {
    format: new URL(request.url).searchParams.get("format"),
  });
  const file = await exportReport(await requireContext(), workspaceId, reportId, query);
  return new Response(file.body, {
    headers: {
      "content-type": file.contentType,
      "content-disposition": `attachment; filename="${file.filename}"`,
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
});
