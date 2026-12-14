"use client";

import { can } from "@avp/auth";
import { Activity, BarChart3, FileText, MessageSquareText, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useState } from "react";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback/states";
import { Alert } from "@/components/ui/alert";
import { Badge, StatusPill, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { PageHeader } from "@/components/ui/page-header";
import { ApiClientError } from "@/lib/api/client";
import { CompetitorsPanel } from "../competitors/competitors-panel";
import { RecommendationsPanel } from "../recommendations/recommendations-panel";
import { ResearchPanel } from "../research/research-panel";
import { useWorkspace } from "../workspaces/hooks";
import { useBusiness, useBusinessVersions, useDeleteBusiness } from "./hooks";
import type { Source } from "./types";

const STATUS_TONES: Record<string, BadgeTone> = {
  complete: "positive",
  verified: "positive",
  active: "positive",
  partial: "warning",
  draft: "warning",
  archived: "neutral",
};

const statusTone = (status: string): BadgeTone => STATUS_TONES[status] ?? "neutral";

function SourceBadge({ source, confidence }: { source: Source; confidence: number | null }) {
  if (source === "user") return null;
  return (
    <Badge tone="brand" className="ml-2 align-middle" title="Found by automated research">
      inferred{confidence != null ? ` · ${Math.round(confidence * 100)}%` : ""}
    </Badge>
  );
}

function SectionCard({
  title,
  children,
  className,
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

const None = () => <span className="text-ink-muted">Not provided</span>;

export function BusinessProfile({
  workspaceId,
  businessId,
}: {
  workspaceId: string;
  businessId: string;
}) {
  const router = useRouter();
  const workspace = useWorkspace(workspaceId);
  const q = useBusiness(workspaceId, businessId);
  const versions = useBusinessVersions(workspaceId, businessId);
  const del = useDeleteBusiness(workspaceId);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const canManage = workspace.data ? can(workspace.data.role, "businesses:manage") : false;
  const canResearch = workspace.data ? can(workspace.data.role, "research:run") : false;
  const canManageCompetitors = workspace.data
    ? can(workspace.data.role, "competitors:manage")
    : false;
  const canManageRecommendations = workspace.data
    ? can(workspace.data.role, "recommendations:manage")
    : false;

  if (q.isPending)
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 rounded-lg" />
      </div>
    );
  if (q.isError) {
    return q.error instanceof ApiClientError && q.error.code === "RESOURCE_NOT_FOUND" ? (
      <EmptyState title="Business not found" />
    ) : (
      <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />
    );
  }
  const b = q.data;
  const onDelete = async () => {
    await del
      .mutateAsync(b.id)
      .then(() => {
        setConfirmOpen(false);
        router.replace(`/workspaces/${workspaceId}/businesses` as never);
      })
      .catch(() => setConfirmOpen(false));
  };
  const meta = [b.industry, b.category, b.country].filter(Boolean).join(" · ");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={{ href: `/workspaces/${workspaceId}/businesses`, label: "Businesses" }}
        title={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="min-w-0 break-words">{b.name}</span>
            <StatusPill tone={statusTone(b.profileStatus)}>{b.profileStatus}</StatusPill>
          </span>
        }
        description={meta || undefined}
        actions={
          <>
            <Button asChild size="sm">
              <Link href={`/workspaces/${workspaceId}/businesses/${b.id}/visibility`}>
                <BarChart3 aria-hidden /> Visibility
              </Link>
            </Button>
            <Button asChild size="sm" variant="secondary">
              <Link href={`/workspaces/${workspaceId}/businesses/${b.id}/prompts`}>
                <MessageSquareText aria-hidden /> Prompts
              </Link>
            </Button>
            <Button asChild size="sm" variant="secondary">
              <Link href={`/workspaces/${workspaceId}/businesses/${b.id}/monitoring`}>
                <Activity aria-hidden /> Monitoring
              </Link>
            </Button>
            <Button asChild size="sm" variant="secondary">
              <Link href={`/workspaces/${workspaceId}/businesses/${b.id}/reports`}>
                <FileText aria-hidden /> Reports
              </Link>
            </Button>
            {canManage && (
              <>
                <Button asChild size="sm" variant="secondary">
                  <Link href={`/workspaces/${workspaceId}/businesses/${b.id}/edit`}>
                    <Pencil aria-hidden /> Edit
                  </Link>
                </Button>
                <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
                  <DialogTrigger asChild>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-critical-ink hover:bg-critical-wash hover:text-critical-ink"
                      disabled={del.isPending}
                    >
                      <Trash2 aria-hidden /> Delete
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Delete business</DialogTitle>
                      <DialogDescription>
                        {`Delete ${b.name}? Its history is retained but it will no longer be tracked.`}
                      </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                      <DialogClose asChild>
                        <Button type="button" size="sm" variant="secondary">
                          Cancel
                        </Button>
                      </DialogClose>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        disabled={del.isPending}
                        onClick={() => void onDelete()}
                      >
                        {del.isPending ? "Deleting…" : "Delete"}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </>
            )}
          </>
        }
      />

      {del.isError && <Alert>{del.error.message}</Alert>}

      <SectionCard title="Overview">
        <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-1">
            <dt className="text-caption font-semibold text-ink-muted">Website</dt>
            <dd className="text-ui text-ink">
              {b.website ? (
                <a
                  className="break-all text-brand hover:underline"
                  href={b.website}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  {b.website}
                </a>
              ) : (
                <None />
              )}
            </dd>
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <dt className="text-caption font-semibold text-ink-muted">Customers</dt>
            <dd className="text-ui text-ink uppercase">{b.businessModel ?? <None />}</dd>
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <dt className="text-caption font-semibold text-ink-muted">Operations</dt>
            <dd className="text-ui text-ink capitalize">{b.operatingScope ?? <None />}</dd>
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <dt className="text-caption font-semibold text-ink-muted">Service areas</dt>
            <dd className="break-words text-ui text-ink">
              {b.serviceAreas.join(", ") || <None />}
            </dd>
          </div>
          <div className="flex min-w-0 flex-col gap-1 sm:col-span-2">
            <dt className="text-caption font-semibold text-ink-muted">Description</dt>
            <dd className="break-words text-ui whitespace-pre-line text-ink">
              {b.description ?? <None />}
            </dd>
          </div>
        </dl>
      </SectionCard>

      <ResearchPanel
        workspaceId={workspaceId}
        businessId={b.id}
        hasWebsite={!!b.website}
        canRun={canResearch}
      />

      <CompetitorsPanel
        workspaceId={workspaceId}
        businessId={b.id}
        canManage={canManageCompetitors}
      />

      <RecommendationsPanel
        workspaceId={workspaceId}
        businessId={b.id}
        canManage={canManageRecommendations}
      />

      <div className="grid gap-6 sm:grid-cols-2">
        <SectionCard title="Services" className="h-full min-w-0">
          {b.services.length ? (
            <ul className="flex flex-col gap-2">
              {b.services.map((s) => (
                <li
                  key={s.id}
                  className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-ui"
                >
                  <span className="break-words text-ink">{s.name}</span>
                  <SourceBadge source={s.source} confidence={s.confidence} />
                </li>
              ))}
            </ul>
          ) : (
            <None />
          )}
        </SectionCard>
        <SectionCard title="Products" className="h-full min-w-0">
          {b.products.length ? (
            <ul className="flex flex-col gap-2">
              {b.products.map((s) => (
                <li
                  key={s.id}
                  className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-ui"
                >
                  <span className="break-words text-ink">{s.name}</span>
                  <SourceBadge source={s.source} confidence={s.confidence} />
                </li>
              ))}
            </ul>
          ) : (
            <None />
          )}
        </SectionCard>
        <SectionCard title="Locations" className="h-full min-w-0">
          {b.locations.length ? (
            <ul className="flex flex-col gap-2">
              {b.locations.map((l) => (
                <li
                  key={l.id}
                  className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-ui"
                >
                  <span className="break-words text-ink">
                    {[l.address, l.city, l.country].filter(Boolean).join(", ") ||
                      "Unnamed location"}
                  </span>
                  {l.isPrimary && <span className="text-caption text-ink-muted">primary</span>}
                  <SourceBadge source={l.source} confidence={l.confidence} />
                </li>
              ))}
            </ul>
          ) : (
            <None />
          )}
        </SectionCard>
        <SectionCard title="Brand identity" className="h-full min-w-0">
          {b.aliases.length || b.identifiers.length ? (
            <ul className="flex flex-col gap-2">
              {b.aliases.map((a) => (
                <li
                  key={a.id}
                  className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-ui"
                >
                  <span className="break-words text-ink">{a.alias}</span>
                  <span className="text-caption text-ink-muted">
                    ({a.aliasType.replace("_", " ")})
                  </span>
                  <SourceBadge source={a.source} confidence={a.confidence} />
                </li>
              ))}
              {b.identifiers.map((i) => (
                <li
                  key={i.id}
                  className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-ui"
                >
                  <span className="break-all text-ink">{i.identifierValue}</span>
                  <span className="text-caption text-ink-muted">
                    ({i.identifierType.replace("_", " ")})
                  </span>
                  <SourceBadge source={i.source} confidence={i.confidence} />
                </li>
              ))}
            </ul>
          ) : (
            <None />
          )}
        </SectionCard>
      </div>

      <SectionCard title="Profile history">
        {versions.isPending ? (
          <Skeleton className="h-16" />
        ) : versions.isError ? (
          <span className="text-ui text-ink-muted">Unavailable</span>
        ) : versions.data.length === 0 ? (
          <span className="text-ui text-ink-muted">No changes recorded yet.</span>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {versions.data.map((v) => (
              <li
                key={v.version}
                className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2 text-caption first:pt-0 last:pb-0"
              >
                <span className="text-ink-variant">
                  Version {v.version} · {v.source === "user" ? "edited" : "research"}
                </span>
                <span className="tabular-nums text-ink-muted">
                  {new Date(v.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
