"use client";

import { can } from "@avp/auth";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { useBusiness } from "@/features/businesses/hooks";
import { CompetitorsPanel } from "@/features/competitors/competitors-panel";
import { useWorkspace } from "@/features/workspaces/hooks";

export function CompetitorsPageView({
  workspaceId,
  businessId,
}: {
  workspaceId: string;
  businessId: string;
}) {
  const business = useBusiness(workspaceId, businessId);
  const workspace = useWorkspace(workspaceId);
  const canManage = workspace.data ? can(workspace.data.role, "competitors:manage") : false;
  const back = `/workspaces/${workspaceId}/businesses/${businessId}`;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Competitors"
        eyebrow="Competitive intelligence"
        description="Who else the answer names, and the signals behind each suggestion. Nothing is tracked until you approve it."
        back={{ href: back, label: business.data?.name ?? "Business" }}
        actions={
          <Button asChild variant="secondary">
            <Link href={`${back}/sources`}>See cited sources</Link>
          </Button>
        }
      />
      <CompetitorsPanel workspaceId={workspaceId} businessId={businessId} canManage={canManage} />
    </div>
  );
}
