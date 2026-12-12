import type { Metadata } from "next";
import { BusinessWizard } from "@/features/businesses/business-wizard";

export const metadata: Metadata = { title: "Add business" };

export default async function NewBusinessPage({
  params,
}: PageProps<"/workspaces/[workspaceId]/businesses/new">) {
  const { workspaceId } = await params;
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Add a business</h1>
        <p className="text-sm text-muted-foreground">
          Only the name is required. You can complete the rest later.
        </p>
      </div>
      <BusinessWizard workspaceId={workspaceId} />
    </div>
  );
}
