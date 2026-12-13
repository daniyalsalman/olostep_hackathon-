"use client";

import { Check, CircleHelp, Play, Sparkles, X } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import type { BadgeTone } from "@/components/ui/badge";
import { Badge, StatusPill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/card";
import { Disclosure } from "@/components/ui/collapsible";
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

const STATUS_TONE: Record<RecommendationStatus, BadgeTone> = {
  suggested: "neutral",
  approved: "brand",
  in_progress: "warning",
  completed: "positive",
  dismissed: "neutral",
};

const PRIORITY_LABEL: Record<RecommendationDto["priority"], string> = {
  low: "Low priority",
  medium: "Medium priority",
  high: "High priority",
  critical: "Critical priority",
};

const PRIORITY_TONE: Record<RecommendationDto["priority"], BadgeTone> = {
  low: "neutral",
  medium: "outline",
  high: "warning",
  critical: "critical",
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
    <Card>
      <CardHeader>
        <div className="flex min-w-0 flex-col gap-1">
          <CardTitle>{recommendation.title}</CardTitle>
          <p className="text-ui leading-relaxed text-ink-muted">{recommendation.description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusPill tone={STATUS_TONE[recommendation.status]}>
            {STATUS_LABEL[recommendation.status]}
          </StatusPill>
          <Badge tone={PRIORITY_TONE[recommendation.priority]}>
            {PRIORITY_LABEL[recommendation.priority]}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="text-micro font-bold tracking-[0.08em] text-ink-muted uppercase">
              Observed
            </dt>
            <dd className="mt-1 text-ui leading-relaxed text-ink-variant">
              {recommendation.observedFact}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-micro font-bold tracking-[0.08em] text-ink-muted uppercase">
              What it may mean
            </dt>
            <dd className="mt-1 text-ui leading-relaxed text-ink-variant">
              {recommendation.inference}
            </dd>
          </div>
          <div className="min-w-0 sm:col-span-2">
            <dt className="text-micro font-bold tracking-[0.08em] text-ink-muted uppercase">
              Suggested actions
            </dt>
            <dd className="mt-1">
              <ul className="flex list-disc flex-col gap-1 pl-4 text-ui leading-relaxed text-ink-variant">
                {recommendation.suggestedActions.map((action) => (
                  <li key={action}>{action}</li>
                ))}
              </ul>
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-micro font-bold tracking-[0.08em] text-ink-muted uppercase">
              Confidence and effort
            </dt>
            <dd className="mt-1 text-ui leading-relaxed text-ink-variant">
              <span className="tabular font-semibold text-ink">
                {Math.round(recommendation.confidence * 100)}%
              </span>{" "}
              · {recommendation.effort} effort
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-micro font-bold tracking-[0.08em] text-ink-muted uppercase">
              Limitations
            </dt>
            <dd className="mt-1 text-ui leading-relaxed text-ink-muted">
              {recommendation.uncertainty}
            </dd>
          </div>
        </dl>

        <Disclosure
          className="border-t border-line pt-2"
          summary={
            <span className="text-caption font-semibold text-ink-muted">
              Supporting observations ({recommendation.evidence.length})
            </span>
          }
        >
          <ul className="flex flex-col gap-3">
            {recommendation.evidence.map((evidence) => (
              <li
                key={evidence.id}
                className="flex flex-col gap-2 rounded-sm border border-line bg-canvas/60 p-3"
              >
                <p className="text-caption text-ink-muted">
                  {`${evidence.provider} · ${evidence.model} · ${evidence.mode.replaceAll("_", " ")} · ${new Date(evidence.observedAt).toLocaleString()}`}
                </p>
                <p className="text-ui font-semibold text-ink">Prompt: {evidence.promptText}</p>
                <p className="text-caption leading-relaxed text-ink-variant">
                  {evidence.explanation}
                </p>
                <blockquote className="max-h-40 overflow-auto border-l-2 border-line-strong pl-3 text-caption leading-relaxed whitespace-pre-wrap text-ink-variant">
                  {evidence.answerText}
                </blockquote>
              </li>
            ))}
          </ul>
        </Disclosure>
      </CardContent>

      {canManage && actions[recommendation.status] && (
        <CardFooter className="justify-start gap-2">
          {actions[recommendation.status]?.map(({ label, status, icon: Icon }) => (
            <Button
              key={status}
              size="sm"
              variant={status === "dismissed" ? "ghost" : "secondary"}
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
        </CardFooter>
      )}
    </Card>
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
    <section className="flex flex-col gap-4">
      <SectionHeading
        title="AI visibility strategist"
        description="Evidence-backed opportunities for review"
        actions={
          canManage && (
            <Button
              size="sm"
              variant="secondary"
              disabled={generate.isPending || active}
              onClick={() => generate.mutate()}
            >
              <Sparkles aria-hidden /> {active ? "Analyzing…" : "Find opportunities"}
            </Button>
          )
        }
      />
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
        <div className="flex items-start gap-3 rounded-lg border border-dashed border-line-strong bg-white/60 px-5 py-6 shadow-soft">
          <CircleHelp aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-muted" />
          <p className="text-ui leading-relaxed text-ink-muted">
            No opportunities yet. The first analysis needs the same approved non-branded prompt
            observed in separate jobs, with a tracked competitor named in the answers. Results are
            limited to evidence the platform can verify.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {query.data.jobs[0]?.status === "completed" && query.data.jobs[0].outputMetadata && (
            <p className="text-caption text-ink-muted">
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
    </section>
  );
}
