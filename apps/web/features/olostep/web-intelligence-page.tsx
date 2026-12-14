"use client";

import { can } from "@avp/auth";
import { ChevronDown, Globe, Layers, MessageCircleQuestion, Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback/states";
import { Alert } from "@/components/ui/alert";
import { Badge, StatusPill, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { useWorkspace } from "@/features/workspaces/hooks";
import {
  useOlostepJob,
  useOlostepJobs,
  useStartOlostepJob,
  type OlostepJobDto,
  type OlostepJobKind,
} from "./hooks";

const TYPE_LABELS: Record<string, string> = {
  olostep_crawl: "Crawl",
  olostep_batch: "Batch",
  olostep_answer: "Answer",
  olostep_monitor: "Monitor",
};

const STATUS_TONES: Record<string, BadgeTone> = {
  queued: "neutral",
  delayed: "neutral",
  running: "brand",
  completed: "positive",
  failed: "critical",
  cancelled: "neutral",
};

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleString() : "-";
}

function JobRow({ workspaceId, job }: { workspaceId: string; job: OlostepJobDto }) {
  const [open, setOpen] = useState(false);
  const detail = useOlostepJob(workspaceId, open ? job.id : null);
  const data = detail.data ?? job;

  return (
    <li className="flex flex-col">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex flex-wrap items-center gap-2 px-4 py-3 text-left transition-colors hover:bg-canvas/70"
      >
        <StatusPill tone={STATUS_TONES[job.status] ?? "neutral"}>
          {job.status.replaceAll("_", " ")}
        </StatusPill>
        <Badge tone="outline">{TYPE_LABELS[job.jobType] ?? job.jobType}</Badge>
        <span className="text-caption text-ink-muted">{formatDate(job.createdAt)}</span>
        {job.progress > 0 && job.progress < 100 && (
          <span className="tabular text-caption text-ink-muted">{job.progress}%</span>
        )}
        <ChevronDown
          aria-hidden
          className={`ml-auto size-4 text-ink-muted transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="border-t border-line bg-canvas/60 px-4 py-3">
          {detail.isPending ? (
            <Skeleton className="h-16" />
          ) : detail.isError ? (
            <ErrorState message={detail.error.message} onRetry={() => void detail.refetch()} />
          ) : (
            <div className="flex flex-col gap-2 text-caption text-ink-variant">
              <p>
                Job {data.id.slice(0, 8)} · external id {data.externalJobId ?? "not assigned"}
              </p>
              {data.error && <Alert>{data.error.message}</Alert>}
              <pre className="max-h-64 overflow-auto rounded-md border border-line bg-white p-3 text-micro text-ink-variant">
                {JSON.stringify(data.outputMetadata ?? data.inputMetadata ?? {}, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

/**
 * Web intelligence. This is the page for the five Olostep endpoints: the four
 * job starters (crawl, batch, answer, monitor) and the job list.
 */
export function WebIntelligencePage({ workspaceId }: { workspaceId: string }) {
  const workspace = useWorkspace(workspaceId);
  const jobs = useOlostepJobs(workspaceId);
  const start = useStartOlostepJob(workspaceId);
  const canRun = workspace.data ? can(workspace.data.role, "research:run") : false;

  const [crawlUrl, setCrawlUrl] = useState("");
  const [crawlPages, setCrawlPages] = useState("10");
  const [batchUrls, setBatchUrls] = useState("");
  const [task, setTask] = useState("");
  const [monitorQuery, setMonitorQuery] = useState("");

  const submit = (
    kind: OlostepJobKind,
    body: Parameters<typeof start.mutate>[0]["body"],
    reset: () => void,
  ) => {
    start.mutate({ kind, body } as Parameters<typeof start.mutate>[0], {
      onSuccess: reset,
    });
  };

  const onCrawl = (event: FormEvent) => {
    event.preventDefault();
    const maxPages = Number(crawlPages);
    if (!crawlUrl.trim() || !Number.isFinite(maxPages) || maxPages < 1) return;
    submit("crawl", { startUrl: crawlUrl.trim(), maxPages }, () => {
      setCrawlUrl("");
      setCrawlPages("10");
    });
  };

  const onBatch = (event: FormEvent) => {
    event.preventDefault();
    const urls = batchUrls
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    if (urls.length === 0) return;
    submit(
      "batch",
      {
        items: urls.map((url, index) => ({ customId: `page-${index + 1}`, url })),
        idempotencyKey: crypto.randomUUID(),
      },
      () => setBatchUrls(""),
    );
  };

  const onAnswer = (event: FormEvent) => {
    event.preventDefault();
    if (!task.trim()) return;
    submit("answer", { task: task.trim() }, () => setTask(""));
  };

  const onMonitor = (event: FormEvent) => {
    event.preventDefault();
    if (!monitorQuery.trim()) return;
    submit("monitor", { query: monitorQuery.trim(), frequency: "daily" }, () =>
      setMonitorQuery(""),
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Web intelligence"
        eyebrow="Olostep"
        description="Olostep is the web layer of promptRank. Start a crawl, read a batch of pages, ask a research question or watch a query. Every job runs in the worker."
        actions={
          <Badge tone={canRun ? "brand" : "neutral"}>
            {canRun ? "You can start jobs" : "Read only"}
          </Badge>
        }
      />

      {start.isError && <Alert>{start.error.message}</Alert>}

      <div className="grid gap-3 lg:grid-cols-2">
        <Card className="flex flex-col gap-3 p-4">
          <div className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-lg bg-ink text-canvas">
              <Globe aria-hidden className="size-4" />
            </span>
            <div>
              <p className="text-ui font-semibold text-ink">Crawl a site</p>
              <p className="text-caption text-ink-muted">Find and read the pages of one domain.</p>
            </div>
          </div>
          <form onSubmit={onCrawl} className="flex flex-col gap-2 sm:flex-row">
            <Input
              aria-label="Start URL"
              type="url"
              required
              placeholder="https://example.com"
              value={crawlUrl}
              onChange={(event) => setCrawlUrl(event.target.value)}
              className="flex-1"
              disabled={!canRun}
            />
            <Input
              aria-label="Maximum pages"
              type="number"
              min={1}
              max={1000}
              value={crawlPages}
              onChange={(event) => setCrawlPages(event.target.value)}
              className="sm:w-24"
              disabled={!canRun}
            />
            <Button type="submit" disabled={!canRun || start.isPending}>
              Start crawl
            </Button>
          </form>
        </Card>

        <Card className="flex flex-col gap-3 p-4">
          <div className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-lg bg-ink text-canvas">
              <Layers aria-hidden className="size-4" />
            </span>
            <div>
              <p className="text-ui font-semibold text-ink">Scrape a batch</p>
              <p className="text-caption text-ink-muted">One URL per line, up to 100.</p>
            </div>
          </div>
          <form onSubmit={onBatch} className="flex flex-col gap-2">
            <Textarea
              aria-label="URLs to scrape"
              placeholder={"https://example.com/pricing\nhttps://example.com/about"}
              value={batchUrls}
              onChange={(event) => setBatchUrls(event.target.value)}
              className="min-h-20"
              disabled={!canRun}
            />
            <Button type="submit" className="w-fit" disabled={!canRun || start.isPending}>
              Start batch
            </Button>
          </form>
        </Card>

        <Card className="flex flex-col gap-3 p-4">
          <div className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-lg bg-ink text-canvas">
              <MessageCircleQuestion aria-hidden className="size-4" />
            </span>
            <div>
              <p className="text-ui font-semibold text-ink">Ask a research question</p>
              <p className="text-caption text-ink-muted">A source backed answer from Olostep.</p>
            </div>
          </div>
          <form onSubmit={onAnswer} className="flex flex-col gap-2">
            <Textarea
              aria-label="Research question"
              placeholder="Which review sites compare CRM tools for small teams?"
              value={task}
              onChange={(event) => setTask(event.target.value)}
              className="min-h-20"
              disabled={!canRun}
            />
            <Button type="submit" className="w-fit" disabled={!canRun || start.isPending}>
              Ask Olostep
            </Button>
          </form>
        </Card>

        <Card className="flex flex-col gap-3 p-4">
          <div className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-lg bg-ink text-canvas">
              <Search aria-hidden className="size-4" />
            </span>
            <div>
              <p className="text-ui font-semibold text-ink">Monitor a query</p>
              <p className="text-caption text-ink-muted">
                Watch the sources for a search over time.
              </p>
            </div>
          </div>
          <form onSubmit={onMonitor} className="flex flex-col gap-2 sm:flex-row">
            <Input
              aria-label="Query to monitor"
              placeholder="best AI visibility tools"
              value={monitorQuery}
              onChange={(event) => setMonitorQuery(event.target.value)}
              className="flex-1"
              disabled={!canRun}
            />
            <Button type="submit" disabled={!canRun || start.isPending}>
              Start monitor
            </Button>
          </form>
        </Card>
      </div>

      <Card variant="flush" className="overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
          <p className="text-ui font-semibold text-ink">Recent Olostep jobs</p>
          <p className="text-caption text-ink-muted">Newest 20</p>
        </div>

        {jobs.isPending ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-10" />
            ))}
          </div>
        ) : jobs.isError ? (
          <div className="p-4">
            <ErrorState message={jobs.error.message} onRetry={() => void jobs.refetch()} />
          </div>
        ) : jobs.data.length === 0 ? (
          <div className="p-4">
            <EmptyState title="No Olostep jobs yet" icon={<Globe aria-hidden />}>
              <p>Start a crawl, batch, answer or monitor job above. Results appear here.</p>
            </EmptyState>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {jobs.data.map((job) => (
              <JobRow key={job.id} workspaceId={workspaceId} job={job} />
            ))}
          </ul>
        )}
      </Card>

      <p className="text-caption text-ink-muted">
        Jobs run in the worker. The browser polls the job list; a failed provider call is stored
        with its error code.
      </p>
    </div>
  );
}
