import type { Metadata } from "next";
import { MonitoringPage } from "@/features/monitoring/monitoring-page";

export const metadata: Metadata = { title: "Monitoring" };

export default async function Page({
  params,
}: PageProps<"/workspaces/[workspaceId]/businesses/[businessId]/monitoring">) {
  const { workspaceId, businessId } = await params;
  return <MonitoringPage workspaceId={workspaceId} businessId={businessId} />;
}
