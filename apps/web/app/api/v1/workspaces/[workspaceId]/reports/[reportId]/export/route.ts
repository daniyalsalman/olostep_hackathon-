import { exportReport } from "@/features/reports/service";
import { requireContext } from "@/lib/api/context";
import { apiRoute } from "@/lib/api/handler";
import { parseInput, reportExportQuerySchema } from "@avp/validation";

type Ctx = RouteContext<"/api/v1/workspaces/[workspaceId]/reports/[reportId]/export">;

/** Downloads a ready report as JSON, CSV, or a server-rendered PDF from its frozen snapshot. */
export const GET = apiRoute(async (request: Request, { params }: Ctx) => {
  const { workspaceId, reportId } = await params;
  const query = parseInput(reportExportQuerySchema, {
    format: new URL(request.url).searchParams.get("format"),
  });
  const file = await exportReport(await requireContext(), workspaceId, reportId, query);
  let body: BodyInit;
  if (typeof file.body === "string") {
    body = file.body;
  } else {
    const bytes = file.body;
    body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(Uint8Array.from(bytes));
        controller.close();
      },
    });
  }
  return new Response(body, {
    headers: {
      "content-type": file.contentType,
      "content-disposition": `attachment; filename="${file.filename}"`,
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
});
