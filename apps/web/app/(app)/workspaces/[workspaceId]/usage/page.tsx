import type { Metadata } from "next";
import { UsagePage } from "@/features/usage/usage-page";

export const metadata: Metadata = { title: "Usage and costs" };

export default async function Page({ params }: PageProps<"/workspaces/[workspaceId]/usage">) {
  const { workspaceId } = await params;
  return <UsagePage workspaceId={workspaceId} />;
}
