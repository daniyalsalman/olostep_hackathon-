import type { Metadata } from "next";
import { WebIntelligencePage } from "@/features/olostep/web-intelligence-page";

export const metadata: Metadata = { title: "Web intelligence" };

export default async function Page({
  params,
}: PageProps<"/workspaces/[workspaceId]/web-intelligence">) {
  const { workspaceId } = await params;
  return <WebIntelligencePage workspaceId={workspaceId} />;
}
