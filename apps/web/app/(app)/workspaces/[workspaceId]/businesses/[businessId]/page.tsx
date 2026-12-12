import type { Metadata } from "next";
import { BusinessProfile } from "@/features/businesses/business-profile";

export const metadata: Metadata = { title: "Business profile" };

export default async function BusinessPage({
  params,
}: PageProps<"/workspaces/[workspaceId]/businesses/[businessId]">) {
  const { workspaceId, businessId } = await params;
  return <BusinessProfile workspaceId={workspaceId} businessId={businessId} />;
}
