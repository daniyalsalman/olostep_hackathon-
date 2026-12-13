import type { Metadata } from "next";
import { PlatformsPage } from "@/features/platforms/platforms-page";

export const metadata: Metadata = { title: "AI platforms" };

export default async function Page({
  params,
}: PageProps<"/workspaces/[workspaceId]/businesses/[businessId]/platforms">) {
  const { workspaceId, businessId } = await params;
  return <PlatformsPage workspaceId={workspaceId} businessId={businessId} />;
}
