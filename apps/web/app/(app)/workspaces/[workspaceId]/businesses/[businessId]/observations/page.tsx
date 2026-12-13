import type { Metadata } from "next";
import { ObservationsPage } from "@/features/observations/observations-page";

export const metadata: Metadata = { title: "Observations" };

export default async function Page({
  params,
}: PageProps<"/workspaces/[workspaceId]/businesses/[businessId]/observations">) {
  const { workspaceId, businessId } = await params;
  return <ObservationsPage workspaceId={workspaceId} businessId={businessId} />;
}
