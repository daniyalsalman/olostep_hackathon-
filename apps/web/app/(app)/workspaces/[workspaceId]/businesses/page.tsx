import type { Metadata } from "next";
import { BusinessList } from "@/features/businesses/business-list";

export const metadata: Metadata = { title: "Businesses" };

export default async function BusinessesPage({
  params,
}: PageProps<"/workspaces/[workspaceId]/businesses">) {
  const { workspaceId } = await params;
  return <BusinessList workspaceId={workspaceId} />;
}
