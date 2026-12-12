import type { Metadata } from "next";
import { EditBusiness } from "@/features/businesses/edit-business";

export const metadata: Metadata = { title: "Edit business" };

export default async function EditBusinessPage({
  params,
}: PageProps<"/workspaces/[workspaceId]/businesses/[businessId]/edit">) {
  const { workspaceId, businessId } = await params;
  return <EditBusiness workspaceId={workspaceId} businessId={businessId} />;
}
