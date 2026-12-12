"use client";

import { Building2, Gauge, Plus, Settings } from "lucide-react";
import Link from "next/link";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "../workspaces/hooks";
import { useBusinesses } from "./hooks";
import { can } from "@avp/auth";

export function BusinessList({ workspaceId }: { workspaceId: string }) {
  const workspace = useWorkspace(workspaceId);
  const list = useBusinesses(workspaceId);
  const canManage = workspace.data ? can(workspace.data.role, "businesses:manage") : false;

  return (
    <section className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">{workspace.data?.name ?? "Businesses"}</h1>
          <p className="text-sm text-muted-foreground">Businesses tracked in this workspace.</p>
        </div>
        <div className="flex gap-2">
          <Button asChild size="sm" variant="outline">
            <Link href={`/workspaces/${workspaceId}/usage`}>
              <Gauge aria-hidden /> Usage
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href={`/workspaces/${workspaceId}/settings`}>
              <Settings aria-hidden /> Settings
            </Link>
          </Button>
          {canManage && (
            <Button asChild size="sm">
              <Link href={`/workspaces/${workspaceId}/businesses/new`}>
                <Plus aria-hidden /> Add business
              </Link>
            </Button>
          )}
        </div>
      </div>
      {list.isPending ? (
        <Skeleton className="h-24" />
      ) : list.isError ? (
        <ErrorState message={list.error.message} onRetry={() => void list.refetch()} />
      ) : list.data.length === 0 ? (
        <EmptyState title="No businesses yet">
          {canManage
            ? "Add the business you want to measure in AI answers."
            : "An admin can add businesses to this workspace."}
        </EmptyState>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {list.data.map((b) => (
            <li key={b.id}>
              <Link
                href={`/workspaces/${workspaceId}/businesses/${b.id}`}
                className="flex items-center gap-3 px-4 py-3 hover:bg-muted"
              >
                <Building2 aria-hidden className="size-4 text-muted-foreground" />
                <div className="flex flex-1 flex-col">
                  <span className="text-sm font-medium">{b.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {[b.industry, b.country, b.website?.replace(/^https?:\/\//, "")]
                      .filter(Boolean)
                      .join(" · ") || "No details yet"}
                  </span>
                </div>
                <span className="rounded-full border border-border px-2 py-0.5 text-xs capitalize text-muted-foreground">
                  {b.profileStatus}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
