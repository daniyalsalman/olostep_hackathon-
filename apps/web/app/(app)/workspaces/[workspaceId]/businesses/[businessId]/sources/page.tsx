import type { Metadata } from "next";
import { SourcesPage } from "@/features/sources/sources-page";

export const metadata: Metadata = { title: "Sources & citations" };

export default async function Page({
  params,
}: PageProps<"/workspaces/[workspaceId]/businesses/[businessId]/sources">) {
  const { workspaceId, businessId } = await params;
  return <SourcesPage workspaceId={workspaceId} businessId={businessId} />;
}
