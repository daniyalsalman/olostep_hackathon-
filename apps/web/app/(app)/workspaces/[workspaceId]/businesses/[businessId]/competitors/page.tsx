import type { Metadata } from "next";
import { CompetitorsPageView } from "@/features/competitors/competitors-page";

export const metadata: Metadata = { title: "Competitors" };

export default async function Page({
  params,
}: PageProps<"/workspaces/[workspaceId]/businesses/[businessId]/competitors">) {
  const { workspaceId, businessId } = await params;
  return <CompetitorsPageView workspaceId={workspaceId} businessId={businessId} />;
}
