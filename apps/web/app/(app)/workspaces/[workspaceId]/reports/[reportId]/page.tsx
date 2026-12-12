import type { Metadata } from "next";
import { ReportView } from "@/features/reports/report-view";

export const metadata: Metadata = { title: "Report" };

export default async function Page({
  params,
}: PageProps<"/workspaces/[workspaceId]/reports/[reportId]">) {
  const { workspaceId, reportId } = await params;
  return <ReportView workspaceId={workspaceId} reportId={reportId} />;
}
