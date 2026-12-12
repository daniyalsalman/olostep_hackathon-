"use client";

import { can } from "@avp/auth";
import { Activity, ArrowLeft, BarChart3, FileText, MessageSquareText, Pencil } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback/states";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ApiClientError } from "@/lib/api/client";
import { CompetitorsPanel } from "../competitors/competitors-panel";
import { RecommendationsPanel } from "../recommendations/recommendations-panel";
import { ResearchPanel } from "../research/research-panel";
import { useWorkspace } from "../workspaces/hooks";
import { useBusiness, useBusinessVersions, useDeleteBusiness } from "./hooks";
import type { Source } from "./types";

function SourceBadge({ source, confidence }: { source: Source; confidence: number | null }) {
  if (source === "user") return null;
  return (
    <span
      className="ml-2 rounded-full bg-accent/10 px-2 py-0.5 text-[11px] text-accent"
      title="Found by automated research"
    >
      inferred{confidence != null ? ` · ${Math.round(confidence * 100)}%` : ""}
    </span>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm font-medium">{title}</h2>
      <div className="rounded-lg border border-border p-4 text-sm">{children}</div>
    </section>
  );
}

const None = () => <span className="text-muted-foreground">Not provided</span>;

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
  const canManage = workspace.data ? can(workspace.data.role, "businesses:manage") : false;
  const canResearch = workspace.data ? can(workspace.data.role, "research:run") : false;
  const canManageCompetitors = workspace.data
    ? can(workspace.data.role, "competitors:manage")
    : false;
  const canManageRecommendations = workspace.data
    ? can(workspace.data.role, "recommendations:manage")
    : false;

  if (q.isPending) return <Skeleton className="h-64" />;
  if (q.isError) {
    return q.error instanceof ApiClientError && q.error.code === "RESOURCE_NOT_FOUND" ? (
      <EmptyState title="Business not found" />
    ) : (
      <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />
    );
  }
  const b = q.data;
  const onDelete = async () => {
    if (
      !window.confirm(`Delete ${b.name}? Its history is retained but it will no longer be tracked.`)
    )
      return;
    await del
      .mutateAsync(b.id)
      .then(() => router.replace(`/workspaces/${workspaceId}/businesses` as never))
      .catch(() => undefined);
  };

  return (
    <div className="flex flex-col gap-6">
      <Link
        href={`/workspaces/${workspaceId}/businesses`}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-4" /> Businesses
      </Link>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">{b.name}</h1>
          <p className="text-sm text-muted-foreground">
            {[b.industry, b.category, b.country].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm">
            <Link href={`/workspaces/${workspaceId}/businesses/${b.id}/visibility`}>
              <BarChart3 aria-hidden /> Visibility
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href={`/workspaces/${workspaceId}/businesses/${b.id}/prompts`}>
              <MessageSquareText aria-hidden /> Prompts
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href={`/workspaces/${workspaceId}/businesses/${b.id}/monitoring`}>
              <Activity aria-hidden /> Monitoring
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href={`/workspaces/${workspaceId}/businesses/${b.id}/reports`}>
              <FileText aria-hidden /> Reports
            </Link>
          </Button>
          {canManage && (
            <>
              <Button asChild size="sm" variant="outline">
                <Link href={`/workspaces/${workspaceId}/businesses/${b.id}/edit`}>
                  <Pencil aria-hidden /> Edit
                </Link>
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void onDelete()}
                disabled={del.isPending}
              >
                Delete
              </Button>
            </>
          )}
        </div>
      </div>
      {del.isError && <Alert>{del.error.message}</Alert>}

      <Section title="Overview">
        <dl className="grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted-foreground">Website</dt>
            <dd>
              {b.website ? (
                <a
                  className="text-accent hover:underline"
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
          <div>
            <dt className="text-xs text-muted-foreground">Customers</dt>
            <dd className="uppercase">{b.businessModel ?? <None />}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Operations</dt>
            <dd className="capitalize">{b.operatingScope ?? <None />}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Service areas</dt>
            <dd>{b.serviceAreas.join(", ") || <None />}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs text-muted-foreground">Description</dt>
            <dd className="whitespace-pre-line">{b.description ?? <None />}</dd>
          </div>
        </dl>
      </Section>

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
        <Section title="Services">
          {b.services.length ? (
            <ul className="flex flex-col gap-1">
              {b.services.map((s) => (
                <li key={s.id}>
                  {s.name}
                  <SourceBadge source={s.source} confidence={s.confidence} />
                </li>
              ))}
            </ul>
          ) : (
            <None />
          )}
        </Section>
        <Section title="Products">
          {b.products.length ? (
            <ul className="flex flex-col gap-1">
              {b.products.map((s) => (
                <li key={s.id}>
                  {s.name}
                  <SourceBadge source={s.source} confidence={s.confidence} />
                </li>
              ))}
            </ul>
          ) : (
            <None />
          )}
        </Section>
        <Section title="Locations">
          {b.locations.length ? (
            <ul className="flex flex-col gap-1">
              {b.locations.map((l) => (
                <li key={l.id}>
                  {[l.address, l.city, l.country].filter(Boolean).join(", ") || "Unnamed location"}
                  {l.isPrimary && (
                    <span className="ml-2 text-xs text-muted-foreground">primary</span>
                  )}
                  <SourceBadge source={l.source} confidence={l.confidence} />
                </li>
              ))}
            </ul>
          ) : (
            <None />
          )}
        </Section>
        <Section title="Brand identity">
          {b.aliases.length || b.identifiers.length ? (
            <ul className="flex flex-col gap-1">
              {b.aliases.map((a) => (
                <li key={a.id}>
                  {a.alias}{" "}
                  <span className="text-xs text-muted-foreground">
                    ({a.aliasType.replace("_", " ")})
                  </span>
                  <SourceBadge source={a.source} confidence={a.confidence} />
                </li>
              ))}
              {b.identifiers.map((i) => (
                <li key={i.id} className="break-all">
                  {i.identifierValue}{" "}
                  <span className="text-xs text-muted-foreground">
                    ({i.identifierType.replace("_", " ")})
                  </span>
                  <SourceBadge source={i.source} confidence={i.confidence} />
                </li>
              ))}
            </ul>
          ) : (
            <None />
          )}
        </Section>
      </div>

      <Section title="Profile history">
        {versions.isPending ? (
          <Skeleton className="h-8" />
        ) : versions.isError ? (
          <span className="text-muted-foreground">Unavailable</span>
        ) : (
          <ul className="flex flex-col gap-1">
            {versions.data.map((v) => (
              <li key={v.version} className="flex justify-between text-xs">
                <span>
                  Version {v.version} · {v.source === "user" ? "edited" : "research"}
                </span>
                <span className="text-muted-foreground tabular-nums">
                  {new Date(v.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
