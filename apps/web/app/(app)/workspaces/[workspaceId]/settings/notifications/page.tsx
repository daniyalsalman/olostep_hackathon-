import type { Metadata } from "next";
import { NotificationPreferences } from "@/features/notifications/preferences";

export const metadata: Metadata = { title: "Notification preferences" };

export default async function Page({
  params,
}: PageProps<"/workspaces/[workspaceId]/settings/notifications">) {
  const { workspaceId } = await params;
  return <NotificationPreferences workspaceId={workspaceId} />;
}
