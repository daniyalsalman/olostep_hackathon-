"use client";

import { AlertSettingsCard } from "../notifications/alert-settings-card";
import { can } from "@avp/auth";
import { ChevronDown, Play, RotateCcw, Square } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback/states";
import { Alert } from "@/components/ui/alert";
import { Badge, StatusPill, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  SectionHeading,
} from "@/components/ui/card";
import { CheckboxField } from "@/components/ui/checkbox";
import { Disclosure } from "@/components/ui/collapsible";
import { FormField } from "@/components/ui/form-field";
import { Input, Select } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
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
const STATUS_TONE: Record<string, BadgeTone> = {
  queued: "brand",
  preparing: "brand",
  running: "brand",
  partially_completed: "warning",
  processing_results: "brand",
  completed: "positive",
  failed: "critical",
  cancelled: "neutral",
};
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
    <form onSubmit={submit} className="min-w-0">
      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle>Configuration</CardTitle>
        </CardHeader>
        <CardContent>
          <fieldset disabled={!canManage} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <span className="text-caption font-semibold tracking-[0.02em] text-ink-variant">
                AI providers
              </span>
              <div className="flex flex-col gap-2">
                {PROVIDERS.map(([value, name]) => (
                  <CheckboxField
                    key={value}
                    id={`monitoring-provider-${value}`}
                    label={name}
                    checked={c.providers.includes(value)}
                    disabled={!canManage}
                    onCheckedChange={(checked) => {
                      if (checked === "indeterminate") return;
                      set("providers", toggle(c.providers, value));
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-caption font-semibold tracking-[0.02em] text-ink-variant">
                Testing modes
              </span>
              <div className="flex flex-col gap-2">
                {MODES.map(([value, name]) => (
                  <CheckboxField
                    key={value}
                    id={`monitoring-mode-${value}`}
                    label={name}
                    checked={c.modes.includes(value)}
                    disabled={!canManage}
                    onCheckedChange={(checked) => {
                      if (checked === "indeterminate") return;
                      set("modes", toggle(c.modes, value));
                    }}
                  />
                ))}
              </div>
            </div>

            <FormField id="monitoring-repetitions" label="Repetitions per prompt">
              <Input
                id="monitoring-repetitions"
                type="number"
                min={1}
                max={5}
                value={c.repetitionCount}
                onChange={(e) => set("repetitionCount", Number(e.target.value))}
              />
            </FormField>

            <FormField
              id="monitoring-max-prompts"
              label="Max prompts per run (highest priority first)"
            >
              <Input
                id="monitoring-max-prompts"
                type="number"
                min={1}
                max={100}
                value={c.maxPrompts}
                onChange={(e) => set("maxPrompts", Number(e.target.value))}
              />
            </FormField>

            <FormField id="monitoring-schedule" label="Schedule">
              <Select
                id="monitoring-schedule"
                value={c.frequency}
                onChange={(e) =>
                  set("frequency", e.target.value as MonitoringConfigDto["frequency"])
                }
              >
                <option value="manual">Manual only</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </Select>
            </FormField>

            <div className="flex items-center justify-between gap-3 rounded-md border border-line bg-canvas/60 px-3 py-2.5">
              <Label
                htmlFor="monitoring-enabled"
                className="cursor-pointer text-ui font-medium text-ink-variant"
              >
                Scheduled monitoring enabled
              </Label>
              <Switch
                id="monitoring-enabled"
                checked={c.enabled}
                onCheckedChange={(checked) => set("enabled", checked)}
                disabled={!canManage}
              />
            </div>

            <FormField id="monitoring-country" label="Country context (optional)">
              <Input
                id="monitoring-country"
                maxLength={2}
                placeholder="US"
                value={c.geoCountry ?? ""}
                onChange={(e) => set("geoCountry", e.target.value.toUpperCase() || null)}
              />
            </FormField>

            <FormField id="monitoring-city" label="City context (optional)">
              <Input
                id="monitoring-city"
                maxLength={120}
                value={c.geoCity ?? ""}
                onChange={(e) => set("geoCity", e.target.value || null)}
              />
            </FormField>
          </fieldset>
        </CardContent>
        <CardFooter className="flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="min-w-0 text-caption text-ink-muted">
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
        </CardFooter>
      </Card>
    </form>
  );
}

function RunDetail({ workspaceId, run }: { workspaceId: string; run: MonitoringRunDto }) {
  const q = useRunDetail(workspaceId, run.id, isActiveRun(run));
  if (q.isPending)
    return (
      <div className="flex flex-col gap-2">
        <Skeleton className="h-20" />
      </div>
    );
  if (q.isError) return <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />;
  if (!q.data.observations.length)
    return <p className="text-ui text-ink-muted">No answers recorded yet.</p>;
  return (
    <ul className="flex flex-col gap-2.5">
      {q.data.observations.map((o) => (
        <li key={o.id} className="rounded-md border border-line bg-white p-3">
          <p className="flex flex-wrap items-center gap-x-1.5 text-caption text-ink-muted">
            <span>
              {o.provider} · {o.model} · {o.mode.replace("_", " ")} · #{o.repetition} ·{" "}
            </span>
            <span
              className={
                o.status === "failed" ? "font-semibold text-critical-ink" : "text-ink-muted"
              }
            >
              {o.status}
            </span>
          </p>
          <p className="mt-1 text-ui font-medium text-ink">{o.promptText}</p>
          {o.entities.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {o.entities
                .filter((e) => e.entityType === "target" || e.mentioned)
                .map((e) => (
                  <li key={e.id}>
                    <Badge
                      tone={e.entityType === "target" ? "brand" : "neutral"}
                      className="normal-case tracking-normal"
                      title={`${e.reason}${e.excerpt ? `, "${e.excerpt}"` : ""} (confidence ${Math.round(e.confidence * 100)}%, ${e.extractionMethod})`}
                    >
                      {e.entityName}: {e.recommendationStatus.replace("_", " ")}
                      {e.listPosition ? ` #${e.listPosition}` : ""} · {e.sentiment}
                    </Badge>
                  </li>
                ))}
            </ul>
          )}
          {o.status === "failed" ? (
            <p className="mt-2 text-caption text-critical-ink">{o.error?.message}</p>
          ) : (
            <Disclosure
              className="mt-2"
              summary={
                <span className="line-clamp-2 text-caption text-ink-muted">
                  {o.answerText.slice(0, 160)}
                  {o.answerText.length > 160 ? "…" : ""}
                </span>
              }
            >
              <div className="flex flex-col gap-2.5">
                <p className="whitespace-pre-line text-ui leading-relaxed text-ink-variant">
                  {o.answerText}
                </p>
                {o.sources.length > 0 && (
                  <ul className="flex flex-col gap-1.5 border-t border-line pt-2.5">
                    {o.sources.map((c, i) => (
                      <li key={i} className="flex min-w-0 flex-wrap items-center gap-1.5">
                        <Badge tone="neutral" className="normal-case tracking-normal">
                          {c.sourceType.replace("_", " ")}
                        </Badge>
                        <a
                          href={c.url}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="min-w-0 break-all text-caption text-brand hover:underline"
                        >
                          {c.title || c.domain}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Disclosure>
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
      <PageHeader
        back={{
          href: `/workspaces/${workspaceId}/businesses/${businessId}`,
          label: business.data?.name ?? "Business",
        }}
        title="AI visibility monitoring"
        description="Asks the selected AI assistants your approved prompts and records every answer."
        actions={
          canManage && (
            <Button
              size="sm"
              onClick={runNow}
              disabled={start.isPending || active || !q.data?.config}
            >
              <Play aria-hidden /> {active ? "Run in progress" : "Run now"}
            </Button>
          )
        }
      />
      {error && <Alert>{error.message}</Alert>}
      {q.isPending ? (
        <Skeleton className="h-64" />
      ) : q.isError ? (
        <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />
      ) : (
        <>
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
            <div className="xl:sticky xl:top-20">
              <ConfigForm
                key={q.data.config?.updatedAt ?? "new"}
                initial={q.data.config}
                canManage={canManage}
                saving={save.isPending}
                onSave={(c) => save.mutate(c)}
              />
            </div>

            <section className="flex min-w-0 flex-col gap-3">
              <SectionHeading title="Runs" />
              {q.data.runs.length === 0 ? (
                <EmptyState title="No monitoring runs yet" />
              ) : (
                <ul className="flex flex-col gap-3">
                  {q.data.runs.map((r) => {
                    const done = r.succeededTasks + r.failedTasks;
                    return (
                      <li key={r.id}>
                        <Card className="overflow-hidden">
                          <div className="flex flex-wrap items-start justify-between gap-3 p-4">
                            <button
                              type="button"
                              className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                              onClick={() => setOpen(open === r.id ? null : r.id)}
                              aria-expanded={open === r.id}
                            >
                              <StatusPill
                                tone={STATUS_TONE[r.status] ?? "neutral"}
                                pulse={isActiveRun(r)}
                              >
                                {STATUS[r.status] ?? r.status}
                              </StatusPill>
                              <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-caption text-ink-muted">
                                <span className="tabular font-semibold text-ink-variant">
                                  {new Date(r.createdAt).toLocaleString()}
                                </span>
                                <span className="break-words">
                                  {r.trigger} · {r.promptCount} prompts ·{" "}
                                  {r.providers.join(", ")} ·{" "}
                                  {isActiveRun(r) ? r.succeededTasks : done}/{r.totalTasks} answers
                                  {r.failedTasks ? ` (${r.failedTasks} failed)` : ""}
                                </span>
                              </span>
                              <ChevronDown
                                aria-hidden
                                className={`size-4 shrink-0 text-ink-muted transition-transform duration-200 ${
                                  open === r.id ? "rotate-180" : ""
                                }`}
                              />
                            </button>
                            {canManage && (
                              <div className="flex flex-wrap gap-1.5">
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
                                    variant="secondary"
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
                            <div className="px-4 pb-3">
                              <Progress
                                value={(r.succeededTasks / r.totalTasks) * 100}
                                aria-label="Run progress"
                                aria-valuemin={0}
                                aria-valuemax={r.totalTasks}
                                aria-valuenow={r.succeededTasks}
                              />
                            </div>
                          )}
                          {r.error && (
                            <p className="px-4 pb-3 text-caption text-critical-ink">
                              {r.error.message}
                            </p>
                          )}
                          {open === r.id && (
                            <div className="border-t border-line bg-canvas/50 px-4 py-3">
                              <RunDetail workspaceId={workspaceId} run={r} />
                            </div>
                          )}
                        </Card>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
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
