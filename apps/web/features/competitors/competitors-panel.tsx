"use client";

import { Check, ExternalLink, Plus, Search, Trash2, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ErrorState, Skeleton } from "@/components/feedback/states";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Disclosure } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { isActiveJob } from "../research/hooks";
import {
  useAddCompetitor,
  useCompetitors,
  useDeleteCompetitor,
  useStartDiscovery,
  useUpdateCompetitor,
  type CompetitorDto,
} from "./hooks";

const RELATIONSHIP: Record<string, string> = {
  direct: "Direct",
  indirect: "Indirect",
  geographic: "Geographic",
  product: "Product",
  service: "Service",
  alternative: "Alternative",
};

function WebsiteLink({ competitor }: { competitor: CompetitorDto }) {
  if (!competitor.website) return null;
  return (
    <a
      href={competitor.website}
      target="_blank"
      rel="noreferrer noopener"
      className="inline-flex max-w-full items-center gap-1 text-caption font-medium text-brand transition-colors hover:text-brand-hover hover:underline"
    >
      <ExternalLink aria-hidden className="size-3 shrink-0" />
      <span className="truncate">{competitor.domain ?? competitor.website}</span>
    </a>
  );
}

function CompetitorRow({
  c,
  canManage,
  onStatus,
  onDelete,
  busy,
}: {
  c: CompetitorDto;
  canManage: boolean;
  onStatus: (status: "approved" | "rejected") => void;
  onDelete: () => void;
  busy: boolean;
}) {
  const relationship = RELATIONSHIP[c.relationshipType] ?? c.relationshipType;

  return (
    <li className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-ui font-semibold text-ink">{c.name}</span>
            <Badge tone="outline">{relationship}</Badge>
          </div>
          <WebsiteLink competitor={c} />
        </div>
        {canManage && (
          <div className="flex shrink-0 items-center gap-1">
            {c.status === "suggested" && (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => onStatus("approved")}
                  aria-label={`Approve ${c.name}`}
                >
                  <Check aria-hidden /> Track
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => onStatus("rejected")}
                  aria-label={`Reject ${c.name}`}
                >
                  <X aria-hidden />
                </Button>
              </>
            )}
            {c.status !== "suggested" && (
              <Button
                size="icon-sm"
                variant="ghost"
                disabled={busy}
                onClick={onDelete}
                aria-label={`Remove ${c.name}`}
              >
                <Trash2 aria-hidden />
              </Button>
            )}
          </div>
        )}
      </div>
      {c.status === "suggested" && (
        <Disclosure
          summary={
            <span className="text-caption font-semibold text-ink-muted">
              Why suggested ({c.evidence.length} signals)
            </span>
          }
        >
          <div className="flex flex-col gap-2 text-caption text-ink-muted">
            {c.confidence !== null && <p>{Math.round(c.confidence * 100)}% confidence</p>}
            {c.evidence.length > 0 ? (
              <ul className="flex flex-col gap-1.5">
                {c.evidence.map((e) => (
                  <li key={e.id} className="break-words">
                    Search “{e.observationData.query}” →{" "}
                    {e.observationData.title ?? e.observationData.url}
                  </li>
                ))}
              </ul>
            ) : (
              <p>No supporting signals recorded.</p>
            )}
          </div>
        </Disclosure>
      )}
    </li>
  );
}

export function CompetitorsPanel({
  workspaceId,
  businessId,
  canManage,
}: {
  workspaceId: string;
  businessId: string;
  canManage: boolean;
}) {
  const q = useCompetitors(workspaceId, businessId);
  const add = useAddCompetitor(workspaceId, businessId);
  const update = useUpdateCompetitor(workspaceId, businessId);
  const remove = useDeleteCompetitor(workspaceId, businessId);
  const discover = useStartDiscovery(workspaceId, businessId);
  const [name, setName] = useState("");
  const [website, setWebsite] = useState("");

  const latest = q.data?.jobs[0];
  const discovering = isActiveJob(latest);
  const all = q.data?.competitors ?? [];
  const tracked = all.filter((c) => c.status === "approved");
  const suggested = all.filter((c) => c.status === "suggested");
  const busy = update.isPending || remove.isPending;
  const mutationError = add.error ?? update.error ?? remove.error ?? discover.error;

  function onAdd(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    add.mutate(
      { name: name.trim(), website: website.trim() || null },
      {
        onSuccess: () => {
          setName("");
          setWebsite("");
        },
      },
    );
  }

  const row = (c: CompetitorDto) => (
    <CompetitorRow
      key={c.id}
      c={c}
      canManage={canManage}
      busy={busy}
      onStatus={(status) => update.mutate({ competitorId: c.id, status })}
      onDelete={() => remove.mutate(c.id)}
    />
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Competitors</CardTitle>
        {canManage && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => discover.mutate()}
            disabled={discover.isPending || discovering}
          >
            <Search aria-hidden />
            {discovering ? "Discovering…" : "Find competitors"}
          </Button>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {mutationError && <Alert>{mutationError.message}</Alert>}
        {latest?.status === "failed" && latest.error && (
          <Alert>Discovery failed: {latest.error.message}</Alert>
        )}
        {latest?.status === "completed" && latest.outputMetadata && (
          <p className="text-caption text-ink-muted">
            Last discovery: {latest.outputMetadata.suggestionsAdded ?? 0} new suggestions from{" "}
            {latest.outputMetadata.queries ?? 0} searches.
          </p>
        )}
        {q.isPending ? (
          <Skeleton className="h-16" />
        ) : q.isError ? (
          <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />
        ) : (
          <>
            {suggested.length > 0 && (
              <section className="flex flex-col gap-1">
                <h3 className="text-micro font-bold tracking-[0.08em] text-ink-muted uppercase">
                  Suggested, review before tracking
                </h3>
                <ul className="divide-y divide-line">{suggested.map(row)}</ul>
              </section>
            )}
            <section className="flex flex-col gap-1">
              <h3 className="text-micro font-bold tracking-[0.08em] text-ink-muted uppercase">
                Tracked ({tracked.length})
              </h3>
              {tracked.length ? (
                <ul className="divide-y divide-line">{tracked.map(row)}</ul>
              ) : (
                <p className="text-ui text-ink-muted">
                  No competitors tracked yet. Add them below or use “Find competitors”.
                </p>
              )}
            </section>
            {canManage && (
              <form
                onSubmit={onAdd}
                className="flex flex-col gap-2 border-t border-line pt-4 sm:flex-row sm:items-center"
              >
                <Input
                  aria-label="Competitor name"
                  placeholder="Competitor name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={200}
                  className="sm:max-w-64"
                />
                <Input
                  aria-label="Competitor website"
                  placeholder="Website (optional)"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  className="sm:max-w-64"
                />
                <Button type="submit" size="sm" disabled={add.isPending || !name.trim()}>
                  <Plus aria-hidden /> Add
                </Button>
              </form>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
