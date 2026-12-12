"use client";

import { AlertSettingsCard } from "../notifications/alert-settings-card";
import { can } from "@avp/auth";
import { ArrowLeft, Play, RotateCcw, Square } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback/states";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useBusiness } from "../businesses/hooks";
import { useWorkspace } from "../workspaces/hooks";
import {
  isActiveRun,
  useMonitoring,
  useRunAction,
  useRunDetail,
  useSaveConfig,
  useStartRun,
  type MonitoringConfigDto,
  type MonitoringRunDto,
} from "./hooks";

const PROVIDERS = [
  ["openai", "OpenAI"],
  ["anthropic", "Anthropic"],
  ["gemini", "Gemini"],
] as const;
const MODES = [
  ["model_only", "Model only"],
  ["web_grounded", "Web grounded"],
] as const;
const STATUS: Record<string, string> = {
  queued: "Queued",
  preparing: "Preparing",
  running: "Running",
  partially_completed: "Partially completed",
  processing_results: "Processing results",
  completed: "Completed",
  failed: "Failed",
  cancelled: "Cancelled",
};
const selectClass = "h-9 rounded-md border border-border bg-background px-2 text-sm";
const DEFAULTS: Omit<MonitoringConfigDto, "nextRunAt"> = {
  providers: ["openai"],
  modes: ["model_only"],
  repetitionCount: 1,
  maxPrompts: 25,
  frequency: "manual",
  enabled: true,
  geoCountry: null,
  geoCity: null,
};

function toggle(list: string[], value: string) {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

function ConfigForm({
  initial,
  canManage,
  onSave,
  saving,
}: {
  initial: MonitoringConfigDto | null;
  canManage: boolean;
  onSave: (c: Omit<MonitoringConfigDto, "nextRunAt">) => void;
  saving: boolean;
}) {
  const [c, setC] = useState<Omit<MonitoringConfigDto, "nextRunAt">>(initial ?? DEFAULTS);
  const set = <K extends keyof typeof c>(k: K, v: (typeof c)[K]) => setC((p) => ({ ...p, [k]: v }));
  const tasks = c.providers.length * c.modes.length * c.repetitionCount;

  function submit(e: FormEvent) {
    e.preventDefault();
    onSave(c);
  }

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-4 rounded-lg border border-border p-4 text-sm"
    >
      <fieldset disabled={!canManage} className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-muted-foreground">AI providers</span>
          {PROVIDERS.map(([v, label]) => (
            <label key={v} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={c.providers.includes(v)}
                onChange={() => set("providers", toggle(c.providers, v))}
              />
              {label}
            </label>
          ))}
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-muted-foreground">Testing modes</span>
          {MODES.map(([v, label]) => (
            <label key={v} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={c.modes.includes(v)}
                onChange={() => set("modes", toggle(c.modes, v))}
              />
              {label}
            </label>
          ))}
        </div>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-muted-foreground">Repetitions per prompt</span>
          <Input
            type="number"
            min={1}
            max={5}
            value={c.repetitionCount}
            onChange={(e) => set("repetitionCount", Number(e.target.value))}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-muted-foreground">
            Max prompts per run (highest priority first)
          </span>
          <Input
            type="number"
            min={1}
            max={100}
            value={c.maxPrompts}
            onChange={(e) => set("maxPrompts", Number(e.target.value))}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-muted-foreground">Schedule</span>
          <select
            className={selectClass}
            value={c.frequency}
            onChange={(e) => set("frequency", e.target.value as MonitoringConfigDto["frequency"])}
          >
            <option value="manual">Manual only</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
        </label>
        <label className="flex items-center gap-2 self-end">
          <input
            type="checkbox"
            checked={c.enabled}
            onChange={(e) => set("enabled", e.target.checked)}
          />
          Scheduled monitoring enabled
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-muted-foreground">
            Country context (optional)
          </span>
          <Input
            maxLength={2}
            placeholder="US"
            value={c.geoCountry ?? ""}
            onChange={(e) => set("geoCountry", e.target.value.toUpperCase() || null)}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-muted-foreground">City context (optional)</span>
          <Input
            maxLength={120}
            value={c.geoCity ?? ""}
            onChange={(e) => set("geoCity", e.target.value || null)}
          />
        </label>
      </fieldset>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {tasks} provider requests per prompt per run.
          {initial?.nextRunAt
            ? ` Next scheduled run: ${new Date(initial.nextRunAt).toLocaleString()}.`
            : ""}
        </p>
        {canManage && (
          <Button
            type="submit"
            size="sm"
            disabled={saving || !c.providers.length || !c.modes.length}
          >
            Save configuration
          </Button>
        )}
      </div>
    </form>
  );
}

function RunDetail({ workspaceId, run }: { workspaceId: string; run: MonitoringRunDto }) {
  const q = useRunDetail(workspaceId, run.id, isActiveRun(run));
  if (q.isPending) return <Skeleton className="h-20" />;
  if (q.isError) return <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />;
  if (!q.data.observations.length)
    return <p className="text-muted-foreground">No answers recorded yet.</p>;
  return (
    <ul className="flex flex-col gap-2">
      {q.data.observations.map((o) => (
        <li key={o.id} className="rounded-md border border-border p-3">
          <p className="text-xs text-muted-foreground">
            {o.provider} · {o.model} · {o.mode.replace("_", " ")} · #{o.repetition} ·{" "}
            <span className={o.status === "failed" ? "text-red-700 dark:text-red-300" : ""}>
              {o.status}
            </span>
          </p>
          <p className="font-medium">{o.promptText}</p>
          {o.entities.length > 0 && (
            <ul className="my-1 flex flex-wrap gap-1 text-xs">
              {o.entities
                .filter((e) => e.entityType === "target" || e.mentioned)
                .map((e) => (
                  <li
                    key={e.id}
                    title={`${e.reason}${e.excerpt ? ` — "${e.excerpt}"` : ""} (confidence ${Math.round(e.confidence * 100)}%, ${e.extractionMethod})`}
                    className={`rounded px-1.5 py-0.5 ${e.entityType === "target" ? "bg-accent/15" : "bg-muted"}`}
                  >
                    {e.entityName}: {e.recommendationStatus.replace("_", " ")}
                    {e.listPosition ? ` #${e.listPosition}` : ""} · {e.sentiment}
                  </li>
                ))}
            </ul>
          )}
          {o.status === "failed" ? (
            <p className="text-red-700 dark:text-red-300">{o.error?.message}</p>
          ) : (
            <details>
              <summary className="cursor-pointer text-muted-foreground">
                {o.answerText.slice(0, 160)}
                {o.answerText.length > 160 ? "…" : ""}
              </summary>
              <p className="mt-2 whitespace-pre-line">{o.answerText}</p>
              {o.sources.length > 0 && (
                <ul className="mt-2 text-xs">
                  {o.sources.map((c, i) => (
                    <li key={i} className="truncate">
                      <span className="mr-1 rounded bg-muted px-1">
                        {c.sourceType.replace("_", " ")}
                      </span>
                      <a
                        href={c.url}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="text-accent hover:underline"
                      >
                        {c.title || c.domain}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </details>
          )}
        </li>
      ))}
    </ul>
  );
}

export function MonitoringPage({
  workspaceId,
  businessId,
}: {
  workspaceId: string;
  businessId: string;
}) {
  const workspace = useWorkspace(workspaceId);
  const business = useBusiness(workspaceId, businessId);
  const q = useMonitoring(workspaceId, businessId);
  const save = useSaveConfig(workspaceId, businessId);
  const start = useStartRun(workspaceId, businessId);
  const action = useRunAction(workspaceId, businessId);
  const [open, setOpen] = useState<string | null>(null);
  const requestKey = useRef<string>(crypto.randomUUID());
  const canManage = workspace.data ? can(workspace.data.role, "monitoring:manage") : false;
  const error = save.error ?? start.error ?? action.error;
  const active = q.data?.runs.some(isActiveRun) ?? false;

  const runNow = () =>
    start.mutate(requestKey.current, {
      onSuccess: () => {
        requestKey.current = crypto.randomUUID();
      },
    });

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
          <h1 className="text-xl font-semibold">AI visibility monitoring</h1>
          <p className="text-sm text-muted-foreground">
            Asks the selected AI assistants your approved prompts and records every answer.
          </p>
        </div>
        {canManage && (
          <Button
            size="sm"
            onClick={runNow}
            disabled={start.isPending || active || !q.data?.config}
          >
            <Play aria-hidden /> {active ? "Run in progress" : "Run now"}
          </Button>
        )}
      </div>
      {error && <Alert>{error.message}</Alert>}
      {q.isPending ? (
        <Skeleton className="h-64" />
      ) : q.isError ? (
        <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />
      ) : (
        <>
          <ConfigForm
            key={q.data.config?.updatedAt ?? "new"}
            initial={q.data.config}
            canManage={canManage}
            saving={save.isPending}
            onSave={(c) => save.mutate(c)}
          />
          <section className="flex flex-col gap-2">
            <h2 className="text-sm font-medium">Runs</h2>
            {q.data.runs.length === 0 ? (
              <EmptyState title="No monitoring runs yet" />
            ) : (
              <ul className="flex flex-col gap-2">
                {q.data.runs.map((r) => {
                  const done = r.succeededTasks + r.failedTasks;
                  return (
                    <li key={r.id} className="rounded-lg border border-border p-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          className="text-left"
                          onClick={() => setOpen(open === r.id ? null : r.id)}
                          aria-expanded={open === r.id}
                        >
                          <span className="font-medium">{STATUS[r.status] ?? r.status}</span>
                          <span className="ml-2 text-xs text-muted-foreground">
                            {new Date(r.createdAt).toLocaleString()} · {r.trigger} · {r.promptCount}{" "}
                            prompts · {r.providers.join(", ")} ·{" "}
                            {isActiveRun(r) ? r.succeededTasks : done}/{r.totalTasks} answers
                            {r.failedTasks ? ` (${r.failedTasks} failed)` : ""}
                          </span>
                        </button>
                        {canManage && (
                          <div className="flex gap-1">
                            {isActiveRun(r) && (
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={action.isPending}
                                onClick={() => action.mutate({ runId: r.id, action: "cancel" })}
                              >
                                <Square aria-hidden /> Cancel
                              </Button>
                            )}
                            {(r.status === "failed" || r.status === "partially_completed") && (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={action.isPending}
                                onClick={() => action.mutate({ runId: r.id, action: "retry" })}
                              >
                                <RotateCcw aria-hidden /> Retry failed
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                      {isActiveRun(r) && r.totalTasks > 0 && (
                        <div
                          className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted"
                          role="progressbar"
                          aria-valuenow={r.succeededTasks}
                          aria-valuemin={0}
                          aria-valuemax={r.totalTasks}
                          aria-label="Run progress"
                        >
                          <div
                            className="h-full bg-accent transition-all"
                            style={{ width: `${(r.succeededTasks / r.totalTasks) * 100}%` }}
                          />
                        </div>
                      )}
                      {r.error && (
                        <p className="mt-1 text-red-700 dark:text-red-300">{r.error.message}</p>
                      )}
                      {open === r.id && (
                        <div className="mt-3">
                          <RunDetail workspaceId={workspaceId} run={r} />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
      <AlertSettingsCard
        workspaceId={workspaceId}
        businessId={businessId}
        canManage={workspace.data ? can(workspace.data.role, "businesses:manage") : false}
      />
    </div>
  );
}
