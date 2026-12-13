"use client";

import { can } from "@avp/auth";
import { PROMPT_CATEGORIES } from "@avp/shared";
import { Check, Pause, Play, Plus, Sparkles, Trash2, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback/states";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
    <li className="flex flex-col gap-2.5 px-4 py-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:px-5">
      <div className="min-w-0 flex-1">
        <p className="text-ui font-medium text-ink">{p.text}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-caption text-ink-muted">
          <span>{label(p.category)}</span>
          <span aria-hidden>·</span>
          <span>{p.cohort === "branded" ? "Branded" : "Non-branded"}</span>
          {p.location && (
            <>
              <span aria-hidden>·</span>
              <span>{p.location}</span>
            </>
          )}
          <span aria-hidden>·</span>
          <span>{p.language}</span>
          {p.generationMethod !== "manual" && (
            <>
              <span aria-hidden>·</span>
              <span>generated</span>
            </>
          )}
          {p.promptVersion > 1 && (
            <>
              <span aria-hidden>·</span>
              <span className="tabular">v{p.promptVersion}</span>
            </>
          )}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
        <Badge
          tone="outline"
          title={priorityTitle(p)}
          className="tabular px-2 py-0.5"
        >
          {p.priority}
        </Badge>
        {canManage && (
          <>
            {p.status === "draft" && (
              <>
                <Button
                  size="icon-sm"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => onStatus("approved")}
                  aria-label={`Approve: ${p.text}`}
                >
                  <Check aria-hidden />
                </Button>
                <Button
                  size="icon-sm"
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
                size="icon-sm"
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
                size="icon-sm"
                variant="ghost"
                disabled={busy}
                onClick={() => onStatus("approved")}
                aria-label={`Monitor: ${p.text}`}
              >
                <Play aria-hidden />
              </Button>
            )}
            <Button
              size="icon-sm"
              variant="ghost"
              disabled={busy}
              onClick={onDelete}
              aria-label={`Delete: ${p.text}`}
              className="text-ink-muted hover:bg-critical-wash hover:text-critical-ink"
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

  const addPromptForm = canManage ? (
    <CardFooter className="px-4 py-3 sm:px-5">
      <form
        onSubmit={onAdd}
        className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center"
      >
        <Input
          aria-label="Prompt text"
          placeholder="Add your own prompt, e.g. Best dental clinic in Islamabad"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={500}
          className="sm:min-w-48 sm:flex-1"
        />
        <div className="grid grid-cols-2 gap-2 sm:flex sm:w-auto">
          <div className="sm:w-40">
            <Select
              aria-label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {PROMPT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {label(c)}
                </option>
              ))}
            </Select>
          </div>
          <div className="sm:w-36">
            <Select
              aria-label="Brand type"
              value={cohort}
              onChange={(e) => setCohort(e.target.value as "branded" | "non_branded")}
            >
              <option value="non_branded">Non-branded</option>
              <option value="branded">Branded</option>
            </Select>
          </div>
        </div>
        <Button
          type="submit"
          size="sm"
          disabled={add.isPending || text.trim().length < 3}
          className="sm:h-10 sm:px-4 sm:text-ui"
        >
          <Plus aria-hidden /> Add
        </Button>
      </form>
    </CardFooter>
  ) : null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={{
          href: `/workspaces/${workspaceId}/businesses/${businessId}`,
          label: business.data?.name ?? "Business",
        }}
        title="Prompt library"
        description="Questions customers ask AI assistants. Approved prompts are monitored; priority is an explainable relevance score, not search volume."
        actions={
          canManage && (
            <Button
              size="sm"
              onClick={() => generate.mutate()}
              disabled={generate.isPending || generating}
            >
              <Sparkles aria-hidden /> {generating ? "Generating…" : "Generate prompts"}
            </Button>
          )
        }
      />

      {error && <Alert>{error.message}</Alert>}
      {latest?.status === "failed" && latest.error && (
        <Alert>Generation failed: {latest.error.message}</Alert>
      )}
      {latest?.status === "completed" && latest.outputMetadata && (
        <p className="text-caption text-ink-muted">
          Last generation added {latest.outputMetadata.added ?? 0} prompts
          {latest.outputMetadata.duplicates
            ? ` (${latest.outputMetadata.duplicates} already existed)`
            : ""}
          .
        </p>
      )}

      <Tabs
        value={tab}
        onValueChange={(value) => setTab(value as PromptStatus)}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList aria-label="Prompt status">
            {TABS.map((t) => (
              <TabsTrigger key={t.status} value={t.status}>
                {t.label} ({counts[t.status] ?? 0})
              </TabsTrigger>
            ))}
          </TabsList>
          {tab === "draft" && canManage && visible.length > 0 && (
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() =>
                setStatus.mutate({ promptIds: visible.map((p) => p.id), status: "approved" })
              }
            >
              <Check aria-hidden /> Approve all ({visible.length})
            </Button>
          )}
        </div>

        {TABS.map((t) => {
          const list = all.filter((p) => p.status === t.status);
          return (
            <TabsContent key={t.status} value={t.status} className="mt-0">
              <Card className="overflow-hidden">
                {q.isPending ? (
                  <CardContent>
                    <Skeleton className="h-32" />
                  </CardContent>
                ) : q.isError ? (
                  <CardContent>
                    <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />
                  </CardContent>
                ) : list.length === 0 ? (
                  <CardContent>
                    <EmptyState
                      title={t.status === "draft" ? "Nothing to review" : "No prompts here"}
                    >
                      {t.status === "draft" && (
                        <p>
                          Generate prompts from the business profile, or add your own below.
                        </p>
                      )}
                    </EmptyState>
                  </CardContent>
                ) : (
                  <ul className="divide-y divide-line">
                    {list.map((p) => (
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
                )}
                {addPromptForm}
              </Card>
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}
