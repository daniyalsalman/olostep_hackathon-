"use client";

import { EmptyState, ErrorState, Skeleton } from "@/components/feedback/states";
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
  if (q.isPending) return <Skeleton className="h-64" />;
  if (q.isError)
    return q.error instanceof ApiClientError && q.error.code === "RESOURCE_NOT_FOUND" ? (
      <EmptyState title="Business not found" />
    ) : (
      <ErrorState message={q.error.message} />
    );
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Edit {q.data.name}</h1>
        <p className="text-sm text-muted-foreground">
          Values found by research are kept separately and are not changed here.
        </p>
      </div>
      <BusinessWizard workspaceId={workspaceId} profile={q.data} />
    </div>
  );
}
