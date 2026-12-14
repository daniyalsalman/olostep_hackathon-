"use client";

import { can } from "@avp/auth";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { useBusiness } from "@/features/businesses/hooks";
import { RecommendationsPanel } from "@/features/recommendations/recommendations-panel";
import { useWorkspace } from "@/features/workspaces/hooks";

export function RecommendationsPageView({
  workspaceId,
  businessId,
}: {
  workspaceId: string;
  businessId: string;
}) {
  const business = useBusiness(workspaceId, businessId);
  const workspace = useWorkspace(workspaceId);
  const canManage = workspace.data ? can(workspace.data.role, "recommendations:manage") : false;
  const back = `/workspaces/${workspaceId}/businesses/${businessId}`;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Recommendations"
        eyebrow="AI strategist"
        description="Observed facts, the inference drawn from them, and the action suggested. Approve or dismiss each one; the evidence stays attached."
        back={{ href: back, label: business.data?.name ?? "Business" }}
        actions={
          <Button asChild variant="secondary">
            <Link href={`${back}/observations`}>Open evidence</Link>
          </Button>
        }
      />
      <RecommendationsPanel
        workspaceId={workspaceId}
        businessId={businessId}
        canManage={canManage}
      />
    </div>
  );
}
