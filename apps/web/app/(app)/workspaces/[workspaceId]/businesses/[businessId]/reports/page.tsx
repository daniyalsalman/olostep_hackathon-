import type { Metadata } from "next";
import { ReportsPage } from "@/features/reports/reports-page";

export const metadata: Metadata = { title: "Reports" };

export default async function Page({
  params,
}: PageProps<"/workspaces/[workspaceId]/businesses/[businessId]/reports">) {
  const { workspaceId, businessId } = await params;
  return <ReportsPage workspaceId={workspaceId} businessId={businessId} />;
}
