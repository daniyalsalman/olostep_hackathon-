"use client";

import { Check, CircleHelp, Play, Sparkles, X } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ErrorState, Skeleton } from "@/components/feedback/states";
import { isActiveJob } from "../research/hooks";
import {
  useBusinessRecommendations,
  useGenerateRecommendations,
  useSetRecommendationStatus,
  type RecommendationDto,
  type RecommendationStatus,
} from "./hooks";

const STATUS_LABEL: Record<RecommendationStatus, string> = {
  suggested: "Suggested",
  approved: "Approved",
  in_progress: "In progress",
  completed: "Completed",
  dismissed: "Dismissed",
};

const PRIORITY_LABEL: Record<RecommendationDto["priority"], string> = {
  low: "Low priority",
  medium: "Medium priority",
  high: "High priority",
  critical: "Critical priority",
};

function RecommendationCard({
  recommendation,
  canManage,
  busy,
  onStatus,
}: {
  recommendation: RecommendationDto;
  canManage: boolean;
  busy: boolean;
  onStatus: (status: Exclude<RecommendationStatus, "suggested">) => void;
}) {
  const actions: Partial<
    Record<
      RecommendationStatus,
      Array<{
        label: string;
        status: Exclude<RecommendationStatus, "suggested">;
        icon: typeof Check;
      }>
    >
  > = {
    suggested: [
      { label: "Approve", status: "approved", icon: Check },
      { label: "Dismiss", status: "dismissed", icon: X },
    ],
    approved: [{ label: "Start", status: "in_progress", icon: Play }],
    in_progress: [{ label: "Mark complete", status: "completed", icon: Check }],
  };

  return (
    <article className="rounded-lg border border-border p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-medium">{recommendation.title}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{recommendation.description}</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-1 text-xs">
          <span className="rounded-full bg-muted px-2 py-1">
            {STATUS_LABEL[recommendation.status]}
          </span>
          <span className="rounded-full bg-muted px-2 py-1">
            {PRIORITY_LABEL[recommendation.priority]}
          </span>
        </div>
      </div>

      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs font-medium text-muted-foreground">Observed</dt>
          <dd className="mt-1">{recommendation.observedFact}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-muted-foreground">What it may mean</dt>
          <dd className="mt-1">{recommendation.inference}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-muted-foreground">Suggested actions</dt>
          <dd>
            <ul className="mt-1 list-inside list-disc">
              {recommendation.suggestedActions.map((action) => (
                <li key={action}>{action}</li>
              ))}
            </ul>
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-muted-foreground">Confidence and effort</dt>
          <dd className="mt-1">
            {Math.round(recommendation.confidence * 100)}% · {recommendation.effort} effort
          </dd>
          <dt className="mt-2 text-xs font-medium text-muted-foreground">Limitations</dt>
          <dd className="mt-1 text-muted-foreground">{recommendation.uncertainty}</dd>
        </div>
      </dl>

      <details className="mt-4 border-t border-border pt-3 text-sm">
        <summary className="cursor-pointer text-muted-foreground">
          Supporting observations ({recommendation.evidence.length})
        </summary>
        <ul className="mt-2 flex flex-col gap-3">
          {recommendation.evidence.map((evidence) => (
            <li key={evidence.id} className="rounded-md bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">
                {evidence.provider} · {evidence.model} · {evidence.mode.replaceAll("_", " ")} ·{" "}
                {new Date(evidence.observedAt).toLocaleString()}
              </p>
              <p className="mt-1 font-medium">Prompt: {evidence.promptText}</p>
              <p className="mt-1 text-muted-foreground">{evidence.explanation}</p>
              <blockquote className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap border-l-2 border-border pl-3 text-xs">
                {evidence.answerText}
              </blockquote>
            </li>
          ))}
        </ul>
      </details>

      {canManage && actions[recommendation.status] && (
        <div className="mt-3 flex flex-wrap gap-2">
          {actions[recommendation.status]?.map(({ label, status, icon: Icon }) => (
            <Button
              key={status}
              size="sm"
              variant={status === "dismissed" ? "ghost" : "outline"}
              disabled={busy}
              onClick={() => onStatus(status)}
            >
              <Icon aria-hidden /> {label}
            </Button>
          ))}
          {recommendation.status === "approved" && (
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => onStatus("dismissed")}>
              <X aria-hidden /> Dismiss
            </Button>
          )}
          {recommendation.status === "in_progress" && (
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => onStatus("dismissed")}>
              <X aria-hidden /> Dismiss
            </Button>
          )}
        </div>
      )}
    </article>
  );
}

export function RecommendationsPanel({
  workspaceId,
  businessId,
  canManage,
}: {
  workspaceId: string;
  businessId: string;
  canManage: boolean;
}) {
  const query = useBusinessRecommendations(workspaceId, businessId);
  const generate = useGenerateRecommendations(workspaceId, businessId);
  const update = useSetRecommendationStatus(workspaceId, businessId);
  const latestJob = query.data?.jobs[0];
  const active = isActiveJob(latestJob);

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium">AI visibility strategist</h2>
          <p className="text-xs text-muted-foreground">Evidence-backed opportunities for review</p>
        </div>
        {canManage && (
          <Button
            size="sm"
            variant="outline"
            disabled={generate.isPending || active}
            onClick={() => generate.mutate()}
          >
            <Sparkles aria-hidden /> {active ? "Analyzing…" : "Find opportunities"}
          </Button>
        )}
      </div>
      <div className="flex flex-col gap-3 rounded-lg border border-border p-4 text-sm">
        {generate.isError && <Alert>{generate.error.message}</Alert>}
        {update.isError && <Alert>{update.error.message}</Alert>}
        {latestJob?.status === "failed" && latestJob.error && (
          <Alert>Last analysis failed: {latestJob.error.message}</Alert>
        )}
        {query.isPending ? (
          <Skeleton className="h-24" />
        ) : query.isError ? (
          <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
        ) : query.data.recommendations.length === 0 ? (
          <div className="flex items-start gap-2 text-muted-foreground">
            <CircleHelp aria-hidden className="mt-0.5 size-4 shrink-0" />
            <p>
              No opportunities yet. The first analysis needs the same approved non-branded prompt
              observed in separate jobs, with a tracked competitor named in the answers. Results are
              limited to evidence the platform can verify.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {query.data.jobs[0]?.status === "completed" && query.data.jobs[0].outputMetadata && (
              <p className="text-xs text-muted-foreground">
                Latest analysis considered{" "}
                {query.data.jobs[0].outputMetadata.observationsConsidered ?? 0} observations and
                created {query.data.jobs[0].outputMetadata.recommendationsCreated ?? 0}{" "}
                recommendations.
              </p>
            )}
            {query.data.recommendations.map((recommendation) => (
              <RecommendationCard
                key={recommendation.id}
                recommendation={recommendation}
                canManage={canManage}
                busy={update.isPending}
                onStatus={(status) =>
                  update.mutate({ recommendationId: recommendation.id, status })
                }
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
