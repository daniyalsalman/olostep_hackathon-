"use client";

import { can } from "@avp/auth";
import {
  ArrowUpRight,
  Ban,
  CircleSlash,
  ExternalLink,
  RotateCcw,
  Sparkles,
  Square,
} from "lucide-react";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { Badge, StatusPill, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Disclosure } from "@/components/ui/collapsible";
import { Meter } from "@/components/ui/meter";
import { PageHeader } from "@/components/ui/page-header";
import { SectionHeading } from "@/components/ui/card";
import { Stat } from "@/components/ui/stat";
import { ErrorState, Skeleton } from "@/components/feedback/states";
import { useWorkspace } from "@/features/workspaces/hooks";
import { isActiveRun, useRunAction, useRunDetail, type RunObservationDto } from "./hooks";

const STATUS_LABELS: Record<string, string> = {
  queued: "Queued",
  preparing: "Preparing",
  running: "Running",
  partially_completed: "Partially completed",
  processing_results: "Processing results",
  completed: "Completed",
  failed: "Failed",
  cancelled: "Cancelled",
};

const STATUS_TONES: Record<string, BadgeTone> = {
  queued: "neutral",
  preparing: "brand",
  running: "brand",
  processing_results: "brand",
  partially_completed: "warning",
  completed: "positive",
  failed: "critical",
  cancelled: "neutral",
};

const RECOMMENDATION_LABELS: Record<string, string> = {
  recommended: "Recommended",
  shortlisted: "Shortlisted",
  neutral_mention: "Neutral mention",
  negative_mention: "Negative mention",
  ambiguous: "Ambiguous",
  not_mentioned: "Not mentioned",
};

function formatDate(value: string | null | undefined) {
  return value ? new Date(value).toLocaleString() : "-";
}

function StatusPillFor({ status }: { status: string }) {
  return (
    <StatusPill
      tone={STATUS_TONES[status] ?? "neutral"}
      pulse={["queued", "preparing", "running", "processing_results"].includes(status)}
    >
      {STATUS_LABELS[status] ?? status.replace("_", " ")}
    </StatusPill>
  );
}

export function MonitoringRunPage({ workspaceId, runId }: { workspaceId: string; runId: string }) {
  const workspace = useWorkspace(workspaceId);
  const detail = useRunDetail(workspaceId, runId, isActiveRun(detailForPolling(runId)));
  const run = detail.data?.run;
  const businessId = run?.businessId;
  const action = useRunAction(workspaceId, businessId ?? "");
  const canManage = workspace.data ? can(workspace.data.role, "monitoring:manage") : false;
  const active = isActiveRun(run);

  if (detail.isPending) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-24" />
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
    );
  }

  if (detail.isError) {
    return <ErrorState message={detail.error.message} onRetry={() => void detail.refetch()} />;
  }

  if (!run) {
    return (
      <ErrorState
        message="This monitoring run could not be loaded."
        onRetry={() => void detail.refetch()}
      />
    );
  }

  const observations = detail.data?.observations ?? [];
  const base = businessId ? `/workspaces/${workspaceId}/businesses/${businessId}` : null;
  const progress =
    run.totalTasks > 0 ? ((run.succeededTasks + run.failedTasks) / run.totalTasks) * 100 : 0;
  const entityCount = observations.reduce(
    (total, observation) => total + observation.entities.length,
    0,
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={run.trigger === "scheduled" ? "Scheduled run" : "Manual run"}
        title="Monitoring run"
        description={
          <>
            Created {formatDate(run.createdAt)} · {run.promptCount} prompts ·{" "}
            {run.providers.length ? run.providers.join(", ") : "no providers"} ·{" "}
            {run.modes.length ? run.modes.join(", ").replaceAll("_", " ") : "no modes"}
          </>
        }
        back={
          base
            ? { href: `${base}/monitoring`, label: "Monitoring" }
            : { href: `/workspaces/${workspaceId}/businesses`, label: "Businesses" }
        }
        actions={
          <>
            <StatusPillFor status={run.status} />
            {canManage && active && (
              <Button
                variant="secondary"
                disabled={action.isPending}
                onClick={() => action.mutate({ runId: run.id, action: "cancel" })}
              >
                <Square aria-hidden />
                Cancel
              </Button>
            )}
            {canManage && (run.status === "failed" || run.status === "partially_completed") && (
              <Button
                variant="secondary"
                disabled={action.isPending}
                onClick={() => action.mutate({ runId: run.id, action: "retry" })}
              >
                <RotateCcw aria-hidden />
                Retry failed
              </Button>
            )}
            {base && (
              <Button asChild variant="ghost">
                <Link href={`${base}/visibility`}>
                  Visibility
                  <ArrowUpRight aria-hidden />
                </Link>
              </Button>
            )}
          </>
        }
      />

      {action.error && <Alert tone="error">{action.error.message}</Alert>}
      {run.error && (
        <Alert tone="error">
          <span className="font-semibold">{run.error.code}:</span> {run.error.message}
        </Alert>
      )}

      <section aria-label="Run summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Answers recorded"
          value={observations.length.toString()}
          hint={`${run.totalTasks} tasks planned`}
        />
        <Stat
          label="Succeeded"
          value={run.succeededTasks.toString()}
          hint="Counted from the run record"
        />
        <Stat
          label="Failed"
          value={run.failedTasks.toString()}
          hint={run.failedTasks ? "Retry keeps completed answers" : "No failed answers"}
        />
        <Stat
          label="Entities classified"
          value={entityCount.toString()}
          hint={`${run.retryCount} ${run.retryCount === 1 ? "retry" : "retries"} so far`}
        />
      </section>

      {(active || run.status === "partially_completed") && run.totalTasks > 0 && (
        <Card className="flex flex-col gap-2 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-ui font-semibold text-ink">
              {active ? "Run in progress" : "Run finished with failures"}
            </p>
            <p className="tabular text-caption text-ink-muted">
              {run.succeededTasks + run.failedTasks} of {run.totalTasks} tasks ·{" "}
              {Math.round(progress)}%
            </p>
          </div>
          <Meter
            value={progress}
            max={100}
            tone={run.failedTasks > 0 ? "warning" : "brand"}
            label="Run progress"
          />
          {active && (
            <p className="text-caption text-ink-muted">
              This page refreshes every few seconds until the run finishes.
            </p>
          )}
        </Card>
      )}

      <section className="flex flex-col gap-4">
        <SectionHeading
          title={`Recorded answers (${observations.length})`}
          description="Every answer returned in this run, with its entities, citations and status. Correct a classification by opening an entity."
        />

        {observations.length === 0 ? (
          <Card variant="flush" className="flex flex-col items-center gap-2 px-6 py-10 text-center">
            <CircleSlash aria-hidden className="size-5 text-ink-muted" />
            <p className="text-lead font-semibold text-ink">No answers recorded yet.</p>
            <p className="max-w-prose text-ui text-ink-muted">
              {active
                ? "The worker has not stored an answer for this run yet. This page will update automatically."
                : "This run produced no stored answers. Check the run error above, or retry the failed tasks."}
            </p>
          </Card>
        ) : (
          <div className="flex flex-col gap-3">
            {observations.map((observation) => (
              <ObservationCard
                key={observation.id}
                observation={observation}
                entityHref={(entityId) =>
                  `/workspaces/${workspaceId}/monitoring-runs/${runId}/entities/${entityId}`
                }
              />
            ))}
          </div>
        )}
      </section>

      <p className="text-caption text-ink-muted">
        Answers are stored as returned by the provider. Modes stay separate; a model-only answer is
        never merged with a web-grounded one.
      </p>
    </div>
  );
}

/** The refetch hook needs the active flag before data exists; use a sentinel that polls once. */
function detailForPolling(_runId: string): undefined {
  return undefined;
}

function ObservationCard({
  observation,
  entityHref,
}: {
  observation: RunObservationDto;
  entityHref: (entityId: string) => string;
}) {
  const failed = observation.status === "failed";
  const entities = observation.entities.filter(
    (entity) => entity.entityType === "target" || entity.mentioned,
  );

  return (
    <Card variant="flush" className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
        <StatusPill
          tone={
            observation.status === "success"
              ? "positive"
              : observation.status === "partial"
                ? "warning"
                : "critical"
          }
        >
          {observation.status}
        </StatusPill>
        <Badge tone="outline">{observation.provider}</Badge>
        <span className="text-caption text-ink-variant">{observation.model}</span>
        <span className="text-caption text-ink-muted">
          {observation.mode.replaceAll("_", " ")} · #{observation.repetition}
        </span>
        {observation.groundingUsed && <Badge tone="brand">Grounded</Badge>}
        <span className="ml-auto text-caption text-ink-muted">
          {formatDate(observation.observedAt)}
        </span>
      </div>

      <div className="px-4 py-4">
        <p className="text-ui font-medium text-ink">{observation.promptText}</p>

        {failed ? (
          <p className="mt-3 rounded-md border border-critical/25 bg-critical-wash px-3 py-2 text-caption text-critical-ink">
            {observation.error?.message ?? "No answer was recorded for this request."}
            {observation.error?.code ? ` (${observation.error.code})` : ""}
          </p>
        ) : (
          <Disclosure
            className="mt-2"
            summary={
              <span className="line-clamp-2 text-ui leading-relaxed text-ink-variant">
                {observation.answerText || "The provider returned an empty answer."}
              </span>
            }
          >
            <blockquote className="border-l-2 border-brand/40 pl-4 text-ui leading-relaxed whitespace-pre-line text-ink-variant">
              {observation.answerText || "The provider returned an empty answer."}
            </blockquote>

            {observation.sources.length > 0 && (
              <div className="mt-4">
                <p className="text-caption font-semibold text-ink">
                  Cited sources ({observation.sources.length})
                </p>
                <ul className="mt-2 flex flex-col gap-1.5">
                  {observation.sources.map((source) => (
                    <li key={source.url} className="flex flex-wrap items-center gap-2 text-caption">
                      <Badge tone="outline">{source.sourceType.replaceAll("_", " ")}</Badge>
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex min-w-0 items-center gap-1 font-medium text-brand underline-offset-4 hover:underline"
                      >
                        <span className="truncate">{source.title || source.domain}</span>
                        <ExternalLink aria-hidden className="size-3 shrink-0" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Disclosure>
        )}

        {entities.length > 0 && (
          <div className="mt-3 border-t border-line pt-3">
            <p className="text-micro font-bold tracking-[0.08em] text-ink-muted uppercase">
              Classified entities
            </p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {entities.map((entity) => (
                <li key={entity.id}>
                  <Link
                    href={entityHref(entity.id)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-2.5 py-1 text-caption text-ink-variant transition-colors hover:border-brand/40 hover:text-ink"
                  >
                    <span
                      aria-hidden
                      className={
                        entity.entityType === "target"
                          ? "size-1.5 rounded-full bg-brand"
                          : "size-1.5 rounded-full bg-ink-muted"
                      }
                    />
                    <span className="font-medium">{entity.entityName}</span>
                    <span className="text-ink-muted">
                      {RECOMMENDATION_LABELS[entity.recommendationStatus] ??
                        entity.recommendationStatus.replaceAll("_", " ")}
                    </span>
                    {entity.listPosition !== null && (
                      <span className="tabular text-ink-muted">#{entity.listPosition}</span>
                    )}
                    {entity.correctedAt && <Ban aria-hidden className="size-3 text-brand" />}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-2 flex items-center gap-1.5 text-caption text-ink-muted">
              <Sparkles aria-hidden className="size-3" />
              Open an entity to see why it was classified this way and correct it if needed.
            </p>
          </div>
        )}
      </div>
    </Card>
  );
}
