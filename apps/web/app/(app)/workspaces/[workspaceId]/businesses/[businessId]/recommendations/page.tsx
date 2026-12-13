import type { Metadata } from "next";
import { RecommendationsPageView } from "@/features/recommendations/recommendations-page";

export const metadata: Metadata = { title: "Recommendations" };

export default async function Page({
  params,
}: PageProps<"/workspaces/[workspaceId]/businesses/[businessId]/recommendations">) {
  const { workspaceId, businessId } = await params;
  return <RecommendationsPageView workspaceId={workspaceId} businessId={businessId} />;
}
