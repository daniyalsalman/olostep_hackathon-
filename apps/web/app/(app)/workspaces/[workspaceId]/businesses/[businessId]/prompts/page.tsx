import type { Metadata } from "next";
import { PromptLibrary } from "@/features/prompts/prompt-library";

export const metadata: Metadata = { title: "Prompts" };

export default async function PromptsPage({
  params,
}: PageProps<"/workspaces/[workspaceId]/businesses/[businessId]/prompts">) {
  const { workspaceId, businessId } = await params;
  return <PromptLibrary workspaceId={workspaceId} businessId={businessId} />;
}
