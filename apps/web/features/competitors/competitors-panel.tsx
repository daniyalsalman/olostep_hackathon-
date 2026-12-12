"use client";

import { Check, Plus, Search, Trash2, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ErrorState, Skeleton } from "@/components/feedback/states";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
  return (
    <li className="flex flex-col gap-1 border-b border-border py-2 last:border-0">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="font-medium">{c.name}</span>
          {c.website && (
            <a
              href={c.website}
              target="_blank"
              rel="noreferrer noopener"
              className="ml-2 text-xs text-accent hover:underline"
            >
              {c.domain ?? c.website}
            </a>
          )}
          <span className="ml-2 text-xs text-muted-foreground">
            {RELATIONSHIP[c.relationshipType] ?? c.relationshipType}
            {c.source === "inferred" && c.confidence !== null
              ? ` · ${Math.round(c.confidence * 100)}% confidence`
              : ""}
          </span>
        </div>
        {canManage && (
          <div className="flex shrink-0 gap-1">
            {c.status === "suggested" && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => onStatus("approved")}
                  aria-label={`Approve ${c.name}`}
                >
                  <Check aria-hidden /> Track
                </Button>
                <Button
                  size="sm"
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
                size="sm"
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
      {c.evidence.length > 0 && (
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer">Why suggested ({c.evidence.length} signals)</summary>
          <ul className="mt-1 flex flex-col gap-0.5">
            {c.evidence.map((e) => (
              <li key={e.id} className="truncate">
                Search “{e.observationData.query}” →{" "}
                {e.observationData.title ?? e.observationData.url}
              </li>
            ))}
          </ul>
        </details>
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
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium">Competitors</h2>
        {canManage && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => discover.mutate()}
            disabled={discover.isPending || discovering}
          >
            <Search aria-hidden />
            {discovering ? "Discovering…" : "Find competitors"}
          </Button>
        )}
      </div>
      <div className="flex flex-col gap-3 rounded-lg border border-border p-4 text-sm">
        {mutationError && <Alert>{mutationError.message}</Alert>}
        {latest?.status === "failed" && latest.error && (
          <Alert>Discovery failed: {latest.error.message}</Alert>
        )}
        {latest?.status === "completed" && latest.outputMetadata && (
          <p className="text-xs text-muted-foreground">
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
              <div>
                <h3 className="text-xs font-medium uppercase text-muted-foreground">
                  Suggested — review before tracking
                </h3>
                <ul>{suggested.map(row)}</ul>
              </div>
            )}
            <div>
              <h3 className="text-xs font-medium uppercase text-muted-foreground">
                Tracked ({tracked.length})
              </h3>
              {tracked.length ? (
                <ul>{tracked.map(row)}</ul>
              ) : (
                <p className="text-muted-foreground">
                  No competitors tracked yet. Add them below or use “Find competitors”.
                </p>
              )}
            </div>
            {canManage && (
              <form onSubmit={onAdd} className="flex flex-col gap-2 sm:flex-row">
                <Input
                  aria-label="Competitor name"
                  placeholder="Competitor name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={200}
                />
                <Input
                  aria-label="Competitor website"
                  placeholder="Website (optional)"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
                <Button type="submit" size="sm" disabled={add.isPending || !name.trim()}>
                  <Plus aria-hidden /> Add
                </Button>
              </form>
            )}
          </>
        )}
      </div>
    </section>
  );
}
