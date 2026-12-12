import type { Metadata } from "next";
import { VisibilityDashboard } from "@/features/visibility/dashboard";

export const metadata: Metadata = { title: "AI visibility" };

export default async function Page({
  params,
}: PageProps<"/workspaces/[workspaceId]/businesses/[businessId]/visibility">) {
  const { workspaceId, businessId } = await params;
  return <VisibilityDashboard workspaceId={workspaceId} businessId={businessId} />;
}
