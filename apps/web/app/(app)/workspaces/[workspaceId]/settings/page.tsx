import type { Metadata } from "next";
import { WorkspaceSettings } from "@/features/workspaces/workspace-settings";

export const metadata: Metadata = { title: "Workspace settings" };

export default async function WorkspaceSettingsPage({
  params,
}: PageProps<"/workspaces/[workspaceId]/settings">) {
  const { workspaceId } = await params;
  return <WorkspaceSettings workspaceId={workspaceId} />;
}
