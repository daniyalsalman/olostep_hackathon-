"use client";

import { ExternalLink, Globe, RefreshCw } from "lucide-react";
import { ErrorState, Skeleton } from "@/components/feedback/states";
import { Alert } from "@/components/ui/alert";
import type { BadgeTone } from "@/components/ui/badge";
import { StatusPill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Disclosure } from "@/components/ui/collapsible";
import { Progress } from "@/components/ui/progress";
import { isActiveJob, useBusinessResearch, useStartResearch, type ResearchJobDto } from "./hooks";

const STATUS_LABEL: Record<string, string> = {
  queued: "Queued",
  delayed: "Waiting to retry",
  running: "Researching",
  completed: "Completed",
  failed: "Failed",
  cancelled: "Cancelled",
};

const STATUS_TONE: Record<string, BadgeTone> = {
  queued: "neutral",
  delayed: "warning",
  running: "brand",
  completed: "positive",
  failed: "critical",
  cancelled: "neutral",
};

function JobSummary({ job }: { job: ResearchJobDto }) {
  const out = job.outputMetadata;
  const when = new Date(job.completedAt ?? job.createdAt).toLocaleString();
  const active = isActiveJob(job);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill tone={STATUS_TONE[job.status] ?? "neutral"} pulse={active}>
            {STATUS_LABEL[job.status] ?? job.status}
          </StatusPill>
          <span className="text-caption text-ink-muted">{when}</span>
        </div>
        {active && (
          <span className="tabular text-caption font-semibold text-ink-variant">
            {job.progress}%
          </span>
        )}
      </div>
      {active && <Progress aria-label="Research progress" value={job.progress} />}
      {job.status === "completed" && out && (
        <p className="text-ui leading-relaxed text-ink-variant">
          {`${out.urlsDiscovered ?? 0} pages found, ${out.pagesScraped ?? 0} read${
            out.pagesFailed ? ` (${out.pagesFailed} failed)` : ""
          }, ${out.identifiersAdded ?? 0} new profile links inferred.`}
        </p>
      )}
      {job.status === "failed" && job.error && <Alert>{job.error.message}</Alert>}
    </div>
  );
}

export function ResearchPanel({
  workspaceId,
  businessId,
  hasWebsite,
  canRun,
}: {
  workspaceId: string;
  businessId: string;
  hasWebsite: boolean;
  canRun: boolean;
}) {
  const q = useBusinessResearch(workspaceId, businessId);
  const start = useStartResearch(workspaceId, businessId);
  const latest = q.data?.jobs[0];
  const active = isActiveJob(latest);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Website research</CardTitle>
        {canRun && hasWebsite && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => start.mutate()}
            disabled={start.isPending || active}
          >
            {latest ? <RefreshCw aria-hidden /> : <Globe aria-hidden />}
            {active ? "Running…" : latest ? "Run again" : "Research website"}
          </Button>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {start.isError && <Alert>{start.error.message}</Alert>}
        {q.isPending ? (
          <Skeleton className="h-16" />
        ) : q.isError ? (
          <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />
        ) : !latest ? (
          <div className="flex items-start gap-3 rounded-md border border-dashed border-line-strong bg-canvas/60 px-4 py-3">
            <Globe aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-muted" />
            <p className="text-ui leading-relaxed text-ink-muted">
              {hasWebsite
                ? "Not researched yet. Research reads the website to find key pages and profile links; it never changes what you entered."
                : "Add a website to this business to enable research."}
            </p>
          </div>
        ) : (
          <>
            <JobSummary job={latest} />
            {q.data.pages.length > 0 && (
              <Disclosure
                className="border-t border-line pt-2"
                summary={
                  <span className="text-caption font-semibold text-ink-muted">
                    Pages read ({q.data.pages.length})
                  </span>
                }
              >
                <ul className="flex flex-col gap-1.5">
                  {q.data.pages.map((p) => (
                    <li key={p.id} className="min-w-0">
                      <a
                        href={p.url}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex max-w-full items-center gap-1.5 text-caption font-medium text-brand transition-colors hover:text-brand-hover hover:underline"
                      >
                        <ExternalLink aria-hidden className="size-3 shrink-0" />
                        <span className="truncate">{p.title || p.url}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </Disclosure>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
