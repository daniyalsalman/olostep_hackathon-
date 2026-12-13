"use client";

import { EmptyState, ErrorState, Skeleton } from "@/components/feedback/states";
import { PageHeader } from "@/components/ui/page-header";
import { ApiClientError } from "@/lib/api/client";
import { BusinessWizard } from "./business-wizard";
import { useBusiness } from "./hooks";

export function EditBusiness({
  workspaceId,
  businessId,
}: {
  workspaceId: string;
  businessId: string;
}) {
  const q = useBusiness(workspaceId, businessId);
  if (q.isPending)
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 rounded-lg" />
      </div>
    );
  if (q.isError)
    return q.error instanceof ApiClientError && q.error.code === "RESOURCE_NOT_FOUND" ? (
      <EmptyState title="Business not found" />
    ) : (
      <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />
    );
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={{
          href: `/workspaces/${workspaceId}/businesses/${businessId}`,
          label: "Back",
        }}
        title={<span className="break-words">Edit {q.data.name}</span>}
        description="Values found by research are kept separately and are not changed here."
      />
      <BusinessWizard workspaceId={workspaceId} profile={q.data} />
    </div>
  );
}
