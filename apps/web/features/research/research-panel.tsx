"use client";

import { Globe, RefreshCw } from "lucide-react";
import { ErrorState, Skeleton } from "@/components/feedback/states";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { isActiveJob, useBusinessResearch, useStartResearch, type ResearchJobDto } from "./hooks";

const STATUS_LABEL: Record<string, string> = {
  queued: "Queued",
  delayed: "Waiting to retry",
  running: "Researching",
  completed: "Completed",
  failed: "Failed",
  cancelled: "Cancelled",
};

function JobSummary({ job }: { job: ResearchJobDto }) {
  const out = job.outputMetadata;
  const when = new Date(job.completedAt ?? job.createdAt).toLocaleString();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{STATUS_LABEL[job.status] ?? job.status}</span>
        <span className="text-xs text-muted-foreground">{when}</span>
      </div>
      {isActiveJob(job) && (
        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuenow={job.progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Research progress"
        >
          <div className="h-full bg-accent transition-all" style={{ width: `${job.progress}%` }} />
        </div>
      )}
      {job.status === "completed" && out && (
        <p className="text-muted-foreground">
          {out.urlsDiscovered ?? 0} pages found, {out.pagesScraped ?? 0} read
          {out.pagesFailed ? ` (${out.pagesFailed} failed)` : ""}, {out.identifiersAdded ?? 0} new
          profile links inferred.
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
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium">Website research</h2>
        {canRun && hasWebsite && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => start.mutate()}
            disabled={start.isPending || active}
          >
            {latest ? <RefreshCw aria-hidden /> : <Globe aria-hidden />}
            {active ? "Running…" : latest ? "Run again" : "Research website"}
          </Button>
        )}
      </div>
      <div className="flex flex-col gap-3 rounded-lg border border-border p-4 text-sm">
        {start.isError && <Alert>{start.error.message}</Alert>}
        {q.isPending ? (
          <Skeleton className="h-16" />
        ) : q.isError ? (
          <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />
        ) : !latest ? (
          <p className="text-muted-foreground">
            {hasWebsite
              ? "Not researched yet. Research reads the website to find key pages and profile links; it never changes what you entered."
              : "Add a website to this business to enable research."}
          </p>
        ) : (
          <>
            <JobSummary job={latest} />
            {q.data.pages.length > 0 && (
              <details>
                <summary className="cursor-pointer text-muted-foreground">
                  Pages read ({q.data.pages.length})
                </summary>
                <ul className="mt-2 flex flex-col gap-1">
                  {q.data.pages.map((p) => (
                    <li key={p.id} className="truncate">
                      <a
                        href={p.url}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="text-accent hover:underline"
                      >
                        {p.title || p.url}
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </>
        )}
      </div>
    </section>
  );
}
