"use client";

import { can } from "@avp/auth";
import { PROMPT_CATEGORIES } from "@avp/shared";
import { ArrowLeft, Check, Pause, Play, Plus, Sparkles, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback/states";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useBusiness } from "../businesses/hooks";
import { isActiveJob } from "../research/hooks";
import { useWorkspace } from "../workspaces/hooks";
import {
  useAddPrompt,
  useDeletePrompt,
  useGeneratePrompts,
  usePrompts,
  useSetPromptStatus,
  type PromptDto,
  type PromptStatus,
} from "./hooks";

const selectClass =
  "h-9 rounded-md border border-border bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

const TABS: { status: PromptStatus; label: string }[] = [
  { status: "draft", label: "To review" },
  { status: "approved", label: "Monitored" },
  { status: "paused", label: "Paused" },
  { status: "rejected", label: "Rejected" },
  { status: "archived", label: "Archived" },
];

const label = (s: string) => s.replace(/_/g, " ");

const FACTOR_LABEL: Record<string, string> = {
  commercialIntent: "Commercial intent",
  serviceRelevance: "Service relevance",
  geographicRelevance: "Geographic relevance",
  discoveryValue: "Discovery value",
};

function priorityTitle(p: PromptDto) {
  if (!p.priorityFactors) return "Priority set manually";
  const parts = Object.entries(p.priorityFactors).map(
    ([k, v]) => `${FACTOR_LABEL[k] ?? k}: ${Math.round(v * 100)}%`,
  );
  return `Priority score (not search volume). ${parts.join(", ")}`;
}

function PromptRow({
  p,
  canManage,
  busy,
  onStatus,
  onDelete,
}: {
  p: PromptDto;
  canManage: boolean;
  busy: boolean;
  onStatus: (status: Exclude<PromptStatus, "draft">) => void;
  onDelete: () => void;
}) {
  return (
    <li className="flex items-start justify-between gap-3 border-b border-border py-2 last:border-0">
      <div className="min-w-0">
        <p className="font-medium">{p.text}</p>
        <p className="text-xs text-muted-foreground">
          {label(p.category)} · {p.cohort === "branded" ? "Branded" : "Non-branded"}
          {p.location ? ` · ${p.location}` : ""} · {p.language}
          {p.generationMethod !== "manual" ? " · generated" : ""}
          {p.promptVersion > 1 ? ` · v${p.promptVersion}` : ""}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <span
          className="rounded bg-muted px-1.5 py-0.5 text-xs tabular-nums"
          title={priorityTitle(p)}
        >
          {p.priority}
        </span>
        {canManage && (
          <>
            {p.status === "draft" && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => onStatus("approved")}
                  aria-label={`Approve: ${p.text}`}
                >
                  <Check aria-hidden />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => onStatus("rejected")}
                  aria-label={`Reject: ${p.text}`}
                >
                  <X aria-hidden />
                </Button>
              </>
            )}
            {p.status === "approved" && (
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => onStatus("paused")}
                aria-label={`Pause: ${p.text}`}
              >
                <Pause aria-hidden />
              </Button>
            )}
            {(p.status === "paused" || p.status === "rejected" || p.status === "archived") && (
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => onStatus("approved")}
                aria-label={`Monitor: ${p.text}`}
              >
                <Play aria-hidden />
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={onDelete}
              aria-label={`Delete: ${p.text}`}
            >
              <Trash2 aria-hidden />
            </Button>
          </>
        )}
      </div>
    </li>
  );
}

export function PromptLibrary({
  workspaceId,
  businessId,
}: {
  workspaceId: string;
  businessId: string;
}) {
  const workspace = useWorkspace(workspaceId);
  const business = useBusiness(workspaceId, businessId);
  const q = usePrompts(workspaceId, businessId);
  const generate = useGeneratePrompts(workspaceId, businessId);
  const setStatus = useSetPromptStatus(workspaceId, businessId);
  const del = useDeletePrompt(workspaceId, businessId);
  const add = useAddPrompt(workspaceId, businessId);
  const [tab, setTab] = useState<PromptStatus>("draft");
  const [text, setText] = useState("");
  const [category, setCategory] = useState<string>("discovery");
  const [cohort, setCohort] = useState<"non_branded" | "branded">("non_branded");
  const canManage = workspace.data ? can(workspace.data.role, "prompts:manage") : false;

  const all = q.data?.prompts ?? [];
  const counts = Object.fromEntries(
    TABS.map((t) => [t.status, all.filter((p) => p.status === t.status).length]),
  );
  const visible = all.filter((p) => p.status === tab);
  const latest = q.data?.jobs[0];
  const generating = isActiveJob(latest);
  const busy = setStatus.isPending || del.isPending;
  const error = generate.error ?? setStatus.error ?? del.error ?? add.error;

  function onAdd(e: FormEvent) {
    e.preventDefault();
    if (text.trim().length < 3) return;
    add.mutate({ text: text.trim(), category, cohort }, { onSuccess: () => setText("") });
  }

  return (
    <div className="flex flex-col gap-6">
      <Link
        href={`/workspaces/${workspaceId}/businesses/${businessId}`}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-4" /> {business.data?.name ?? "Business"}
      </Link>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Prompt library</h1>
          <p className="text-sm text-muted-foreground">
            Questions customers ask AI assistants. Approved prompts are monitored; priority is an
            explainable relevance score, not search volume.
          </p>
        </div>
        {canManage && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => generate.mutate()}
            disabled={generate.isPending || generating}
          >
            <Sparkles aria-hidden /> {generating ? "Generating…" : "Generate prompts"}
          </Button>
        )}
      </div>

      {error && <Alert>{error.message}</Alert>}
      {latest?.status === "failed" && latest.error && (
        <Alert>Generation failed: {latest.error.message}</Alert>
      )}
      {latest?.status === "completed" && latest.outputMetadata && (
        <p className="text-xs text-muted-foreground">
          Last generation added {latest.outputMetadata.added ?? 0} prompts
          {latest.outputMetadata.duplicates
            ? ` (${latest.outputMetadata.duplicates} already existed)`
            : ""}
          .
        </p>
      )}

      <div className="flex flex-wrap gap-1" role="tablist" aria-label="Prompt status">
        {TABS.map((t) => (
          <Button
            key={t.status}
            size="sm"
            role="tab"
            aria-selected={tab === t.status}
            variant={tab === t.status ? "default" : "ghost"}
            onClick={() => setTab(t.status)}
          >
            {t.label} ({counts[t.status] ?? 0})
          </Button>
        ))}
      </div>

      <section className="rounded-lg border border-border p-4 text-sm">
        {q.isPending ? (
          <Skeleton className="h-32" />
        ) : q.isError ? (
          <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />
        ) : visible.length === 0 ? (
          <EmptyState title={tab === "draft" ? "Nothing to review" : "No prompts here"}>
            {tab === "draft" && (
              <p className="text-sm text-muted-foreground">
                Generate prompts from the business profile, or add your own below.
              </p>
            )}
          </EmptyState>
        ) : (
          <>
            {tab === "draft" && canManage && (
              <div className="mb-2 flex justify-end">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    setStatus.mutate({ promptIds: visible.map((p) => p.id), status: "approved" })
                  }
                >
                  <Check aria-hidden /> Approve all ({visible.length})
                </Button>
              </div>
            )}
            <ul>
              {visible.map((p) => (
                <PromptRow
                  key={p.id}
                  p={p}
                  canManage={canManage}
                  busy={busy}
                  onStatus={(status) => setStatus.mutate({ promptIds: [p.id], status })}
                  onDelete={() => del.mutate(p.id)}
                />
              ))}
            </ul>
          </>
        )}
      </section>

      {canManage && (
        <form
          onSubmit={onAdd}
          className="flex flex-col gap-2 rounded-lg border border-border p-4 sm:flex-row"
        >
          <Input
            aria-label="Prompt text"
            placeholder="Add your own prompt, e.g. Best dental clinic in Islamabad"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={500}
          />
          <select
            aria-label="Category"
            className={selectClass}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {PROMPT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {label(c)}
              </option>
            ))}
          </select>
          <select
            aria-label="Brand type"
            className={selectClass}
            value={cohort}
            onChange={(e) => setCohort(e.target.value as "branded" | "non_branded")}
          >
            <option value="non_branded">Non-branded</option>
            <option value="branded">Branded</option>
          </select>
          <Button type="submit" size="sm" disabled={add.isPending || text.trim().length < 3}>
            <Plus aria-hidden /> Add
          </Button>
        </form>
      )}
    </div>
  );
}
