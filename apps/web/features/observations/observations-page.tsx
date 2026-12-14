"use client";

import { ArrowUpRight, MessagesSquare, SearchX } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback/states";
import { Badge, StatusPill, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Stat } from "@/components/ui/stat";
import { useBusiness } from "@/features/businesses/hooks";
import { usePrompts } from "@/features/prompts/hooks";
import { useObservations, type ObservationDto } from "./hooks";

const PROVIDER_LABELS: Record<string, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  gemini: "Gemini",
  perplexity: "Perplexity",
};

const MODE_LABELS: Record<string, string> = {
  model_only: "Model only",
  web_grounded: "Web grounded",
};

const STATUS_LABELS: Record<string, string> = {
  success: "Success",
  partial: "Partial",
  failed: "Failed",
};

const STATUS_TONES: Record<string, BadgeTone> = {
  success: "positive",
  partial: "warning",
  failed: "critical",
};

function providerLabel(provider: string) {
  return PROVIDER_LABELS[provider] ?? provider;
}

function modeLabel(mode: string) {
  return MODE_LABELS[mode] ?? mode.replace("_", " ");
}

function formatDate(value: string) {
  return new Date(value).toLocaleString();
}

function safeUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    return new URL(value).toString();
  } catch {
    return null;
  }
}

function stringField(record: Record<string, unknown>, key: string): string | null {
  const value = record[key];
  return typeof value === "string" ? value : null;
}

function numberField(record: Record<string, unknown>, key: string): number | null {
  const value = record[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function ObservationsPage({
  workspaceId,
  businessId,
}: {
  workspaceId: string;
  businessId: string;
}) {
  const business = useBusiness(workspaceId, businessId);
  const prompts = usePrompts(workspaceId, businessId);
  const observations = useObservations(workspaceId, businessId);

  const [provider, setProvider] = useState("all");
  const [mode, setMode] = useState("all");
  const [status, setStatus] = useState("all");
  const [term, setTerm] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const promptText = useMemo(() => {
    const map = new Map<string, string>();
    for (const prompt of prompts.data?.prompts ?? []) map.set(prompt.id, prompt.text);
    return map;
  }, [prompts.data]);

  const all = observations.data?.observations ?? [];
  const activeJob = observations.data?.jobs.find((job) =>
    ["queued", "delayed", "running"].includes(job.status),
  );

  const filtered = useMemo(() => {
    const needle = term.trim().toLowerCase();
    return all.filter((observation) => {
      if (provider !== "all" && observation.provider !== provider) return false;
      if (mode !== "all" && observation.mode !== mode) return false;
      if (status !== "all" && observation.status !== status) return false;
      if (!needle) return true;
      const prompt = promptText.get(observation.promptId) ?? "";
      return (
        observation.answerText.toLowerCase().includes(needle) ||
        prompt.toLowerCase().includes(needle) ||
        observation.model.toLowerCase().includes(needle)
      );
    });
  }, [all, mode, promptText, provider, status, term]);

  const succeeded = all.filter((observation) => observation.status === "success");
  const averageLatency =
    succeeded.length > 0
      ? Math.round(
          succeeded.reduce((total, observation) => total + observation.latencyMs, 0) /
            succeeded.length,
        )
      : null;
  const grounded = all.filter((observation) => observation.mode === "web_grounded").length;
  const failed = all.filter((observation) => observation.status === "failed").length;

  const clearFilters = () => {
    setProvider("all");
    setMode("all");
    setStatus("all");
    setTerm("");
  };

  const back = `/workspaces/${workspaceId}/businesses/${businessId}`;
  const monitoring = `${back}/monitoring`;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Observations"
        eyebrow="Evidence"
        description="Every raw answer behind your visibility figures. These are recorded provider responses, kept exactly as returned, not summaries."
        back={{ href: back, label: business.data?.name ?? "Business" }}
        actions={
          <Button asChild variant="secondary">
            <Link href={monitoring}>
              Open monitoring
              <ArrowUpRight aria-hidden />
            </Link>
          </Button>
        }
      />

      {observations.isPending ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : observations.isError ? (
        <ErrorState
          message={observations.error.message}
          onRetry={() => void observations.refetch()}
        />
      ) : all.length === 0 ? (
        <EmptyState title="No observations recorded yet" icon={<MessagesSquare aria-hidden />}>
          <p>
            A monitoring run asks your approved prompts across the configured providers and stores
            each answer here. Nothing is synthesised in advance.
          </p>
          <p className="mt-3">
            <Link
              href={monitoring}
              className="font-semibold text-brand underline-offset-4 hover:underline"
            >
              Start a monitoring run
            </Link>{" "}
            to record your first answers.
          </p>
        </EmptyState>
      ) : (
        <>
          <section
            aria-label="Observation summary"
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
          >
            <Stat
              label="Answers loaded"
              value={all.length.toString()}
              hint="Newest 100 recorded answers"
            />
            <Stat
              label="Web grounded"
              value={grounded.toString()}
              hint={`${all.length - grounded} model-only`}
            />
            <Stat label="Failed" value={failed.toString()} hint="Kept, never discarded" />
            <Stat
              label="Average latency"
              value={averageLatency === null ? "-" : `${(averageLatency / 1000).toFixed(1)}s`}
              hint={
                succeeded.length
                  ? `Across ${succeeded.length} successful answers`
                  : "No successes yet"
              }
            />
          </section>

          {activeJob && (
            <Card variant="flush" className="flex flex-wrap items-center gap-2 px-4 py-3">
              <StatusPill tone="brand" pulse>
                Recording
              </StatusPill>
              <span className="text-caption text-ink-variant">
                An observation job is running ({activeJob.progress}% complete). Answers appear here
                as they finish.
              </span>
            </Card>
          )}

          <Card className="flex flex-col gap-3 p-4">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_repeat(3,minmax(0,10rem))]">
              <Input
                type="search"
                aria-label="Search answers"
                placeholder="Search answer text, prompt or model"
                value={term}
                onChange={(event) => setTerm(event.target.value)}
              />
              <Select
                aria-label="Provider"
                value={provider}
                onChange={(event) => setProvider(event.target.value)}
              >
                <option value="all">All providers</option>
                <option value="openai">OpenAI</option>
                <option value="anthropic">Anthropic</option>
                <option value="gemini">Gemini</option>
                <option value="perplexity">Perplexity</option>
              </Select>
              <Select
                aria-label="Testing mode"
                value={mode}
                onChange={(event) => setMode(event.target.value)}
              >
                <option value="all">All modes</option>
                <option value="model_only">Model only</option>
                <option value="web_grounded">Web grounded</option>
              </Select>
              <Select
                aria-label="Status"
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              >
                <option value="all">All statuses</option>
                <option value="success">Success</option>
                <option value="partial">Partial</option>
                <option value="failed">Failed</option>
              </Select>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-caption text-ink-muted">
                Showing {filtered.length} of {all.length} recorded answers. Modes and providers are
                never blended here.
              </p>
              {(provider !== "all" || mode !== "all" || status !== "all" || term) && (
                <Button size="sm" variant="ghost" onClick={clearFilters}>
                  Clear filters
                </Button>
              )}
            </div>
          </Card>

          {filtered.length === 0 ? (
            <EmptyState title="No answers match these filters" icon={<SearchX aria-hidden />}>
              <p>Widen the provider, mode or status filter to see the recorded answers again.</p>
              <div className="mt-4">
                <Button size="sm" variant="secondary" onClick={clearFilters}>
                  Clear filters
                </Button>
              </div>
            </EmptyState>
          ) : (
            <Card variant="flush" className="overflow-hidden">
              <ul className="divide-y divide-line">
                {filtered.map((observation) => (
                  <li key={observation.id}>
                    <ObservationRow
                      observation={observation}
                      promptText={
                        promptText.get(observation.promptId) ??
                        `Prompt ${observation.promptId.slice(0, 8)}`
                      }
                      open={openId === observation.id}
                      onToggle={() =>
                        setOpenId((current) => (current === observation.id ? null : observation.id))
                      }
                    />
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <p className="text-caption text-ink-muted">
            This browser lists the newest 100 recorded answers. Visibility totals also include older
            answers that are not shown here.
          </p>
        </>
      )}
    </div>
  );
}

function ObservationRow({
  observation,
  promptText,
  open,
  onToggle,
}: {
  observation: ObservationDto;
  promptText: string;
  open: boolean;
  onToggle: () => void;
}) {
  const panelId = `observation-${observation.id}`;
  const tone = STATUS_TONES[observation.status] ?? "neutral";
  const citations = observation.citations;
  const inputTokens = numberField(observation.usage, "inputTokens");
  const outputTokens = numberField(observation.usage, "outputTokens");

  return (
    <div className={open ? "bg-white" : "bg-white/60"}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full flex-col gap-2 px-4 py-3.5 text-left transition-colors hover:bg-canvas/70 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand"
      >
        <span className="flex flex-wrap items-center gap-2">
          <StatusPill tone={tone}>
            {STATUS_LABELS[observation.status] ?? observation.status}
          </StatusPill>
          <Badge tone="outline">{providerLabel(observation.provider)}</Badge>
          <span className="text-caption text-ink-variant">{observation.model}</span>
          <span aria-hidden className="text-ink-muted">
            ·
          </span>
          <span className="text-caption text-ink-muted">{modeLabel(observation.mode)}</span>
          {observation.groundingUsed && <Badge tone="brand">Grounded</Badge>}
          <span className="ml-auto text-caption text-ink-muted">
            {formatDate(observation.observedAt)}
          </span>
        </span>
        <span className="text-ui font-medium text-ink">{promptText}</span>
        <span className="line-clamp-1 text-caption leading-relaxed text-ink-muted">
          {observation.status === "failed"
            ? (observation.error?.message ?? "This request failed before an answer was produced.")
            : observation.answerText || "The provider returned an empty answer."}
        </span>
      </button>

      {open && (
        <div id={panelId} className="border-t border-line bg-canvas/60 px-4 py-4">
          <dl className="mb-4 grid gap-3 text-caption sm:grid-cols-3">
            <div>
              <dt className="font-semibold text-ink-muted">Prompt version</dt>
              <dd className="tabular text-ink">{observation.promptVersion}</dd>
            </div>
            <div>
              <dt className="font-semibold text-ink-muted">Latency</dt>
              <dd className="tabular text-ink">{(observation.latencyMs / 1000).toFixed(2)}s</dd>
            </div>
            <div>
              <dt className="font-semibold text-ink-muted">Search used</dt>
              <dd className="text-ink">{observation.searchUsed ? "Yes" : "No"}</dd>
            </div>
          </dl>

          {observation.status === "failed" ? (
            <p className="rounded-md border border-critical/25 bg-critical-wash px-3 py-2 text-caption text-critical-ink">
              {observation.error?.message ?? "No answer was recorded for this request."}
              {observation.error?.code ? ` (${observation.error.code})` : ""}
            </p>
          ) : (
            <blockquote className="border-l-2 border-brand/40 pl-4 text-ui leading-relaxed whitespace-pre-line text-ink-variant">
              {observation.answerText || "The provider returned an empty answer."}
            </blockquote>
          )}

          {citations.length > 0 && (
            <div className="mt-4">
              <p className="text-caption font-semibold text-ink">
                Cited sources ({citations.length})
              </p>
              <ul className="mt-2 flex flex-col gap-1.5">
                {citations.map((citation, index) => {
                  const href = safeUrl(citation.url);
                  const title = stringField(citation, "title");
                  const snippet = stringField(citation, "snippet");
                  return (
                    <li key={`${href ?? "citation"}-${index}`} className="text-caption">
                      {href ? (
                        <a
                          href={href}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="font-medium text-brand underline-offset-4 hover:underline"
                        >
                          {title || href}
                        </a>
                      ) : (
                        <span className="text-ink-muted">{title ?? "Unreadable citation"}</span>
                      )}
                      {snippet && (
                        <span className="mt-0.5 block line-clamp-2 text-ink-muted">{snippet}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {(inputTokens !== null || outputTokens !== null) && (
            <p className="tabular mt-4 text-caption text-ink-muted">
              Tokens: {inputTokens ?? "-"} in / {outputTokens ?? "-"} out
            </p>
          )}
        </div>
      )}
    </div>
  );
}
