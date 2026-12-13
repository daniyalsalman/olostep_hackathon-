"use client";

import { can } from "@avp/auth";
import { Building2, Gauge, Plus, Settings } from "lucide-react";
import Link from "next/link";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback/states";
import { StatusPill, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { useWorkspace } from "../workspaces/hooks";
import { useBusinesses } from "./hooks";

/**
 * Status vocabulary for a business profile. `active` is the terminal state in the
 * current schema; the extra keys keep older/newer API values rendering sensibly.
 */
const STATUS_TONES: Record<string, BadgeTone> = {
  complete: "positive",
  verified: "positive",
  active: "positive",
  partial: "warning",
  draft: "warning",
  archived: "neutral",
};

const statusTone = (status: string): BadgeTone => STATUS_TONES[status] ?? "neutral";

export function BusinessList({ workspaceId }: { workspaceId: string }) {
  const workspace = useWorkspace(workspaceId);
  const list = useBusinesses(workspaceId);
  const canManage = workspace.data ? can(workspace.data.role, "businesses:manage") : false;

  return (
    <section className="flex flex-col gap-6">
      <PageHeader
        title={workspace.data?.name ?? "Businesses"}
        description="Businesses tracked in this workspace."
        actions={
          <>
            <Button asChild size="sm" variant="secondary">
              <Link href={`/workspaces/${workspaceId}/usage`}>
                <Gauge aria-hidden /> Usage
              </Link>
            </Button>
            <Button asChild size="sm" variant="secondary">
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
          </>
        }
      />

      {list.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-36 rounded-lg" />
          ))}
        </div>
      ) : list.isError ? (
        <ErrorState message={list.error.message} onRetry={() => void list.refetch()} />
      ) : list.data.length === 0 ? (
        <EmptyState
          title="No businesses yet"
          icon={<Building2 aria-hidden className="size-5" />}
          action={
            canManage ? (
              <Button asChild size="sm">
                <Link href={`/workspaces/${workspaceId}/businesses/new`}>
                  <Plus aria-hidden /> Add business
                </Link>
              </Button>
            ) : undefined
          }
        >
          {canManage
            ? "Add the business you want to measure in AI answers."
            : "An admin can add businesses to this workspace."}
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.data.map((b) => {
            const domain = b.website?.replace(/^https?:\/\//, "");
            const meta =
              [b.industry, b.country, domain].filter(Boolean).join(" · ") || "No details yet";
            return (
              <li key={b.id}>
                <Link
                  href={`/workspaces/${workspaceId}/businesses/${b.id}`}
                  className="group block h-full rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  <Card className="h-full transition-[transform,border-color,box-shadow] duration-200 ease-brand hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lift motion-reduce:transition-none motion-reduce:hover:translate-y-0">
                    <CardContent className="flex h-full flex-col gap-4 p-5">
                      <div className="flex items-start justify-between gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-md bg-brand-wash text-brand">
                          <Building2 aria-hidden className="size-5" />
                        </span>
                        <StatusPill tone={statusTone(b.profileStatus)}>
                          {b.profileStatus}
                        </StatusPill>
                      </div>
                      <div className="flex min-w-0 flex-col gap-1">
                        <p className="line-clamp-2 text-lead font-semibold text-ink transition-colors group-hover:text-brand">
                          {b.name}
                        </p>
                        <p className="truncate text-caption text-ink-muted" title={meta}>
                          {meta}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
