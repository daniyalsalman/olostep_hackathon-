"use client";

import { Activity, Bot, CircleSlash, Gauge } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Stat } from "@/components/ui/stat";
import { useBusiness } from "@/features/businesses/hooks";
import { useObservations } from "@/features/observations/hooks";

const LABELS: Record<string, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  gemini: "Gemini",
  perplexity: "Perplexity",
};

/** Per-platform read of the recorded answers. Counts only, no blended score. */
export function PlatformsPage({
  workspaceId,
  businessId,
}: {
  workspaceId: string;
  businessId: string;
}) {
  const business = useBusiness(workspaceId, businessId);
  const observations = useObservations(workspaceId, businessId);

  const rows = useMemo(() => {
    const all = observations.data?.observations ?? [];
    const map = new Map<
      string,
      {
        provider: string;
        total: number;
        success: number;
        failed: number;
        grounded: number;
        latency: number;
        last: string | null;
      }
    >();

    for (const observation of all) {
      const row = map.get(observation.provider) ?? {
        provider: observation.provider,
        total: 0,
        success: 0,
        failed: 0,
        grounded: 0,
        latency: 0,
        last: null,
      };
      row.total += 1;
      if (observation.status === "success") row.success += 1;
      if (observation.status === "failed") row.failed += 1;
      if (observation.mode === "web_grounded") row.grounded += 1;
      row.latency += observation.latencyMs;
      if (!row.last || observation.observedAt > row.last) row.last = observation.observedAt;
      map.set(observation.provider, row);
    }

    return [...map.values()].sort((a, b) => b.total - a.total);
  }, [observations.data]);

  const total = observations.data?.observations.length ?? 0;
  const back = `/workspaces/${workspaceId}/businesses/${businessId}`;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="AI platforms"
        eyebrow="Engines"
        description="Each platform is measured, stored and reported separately. A weak result on one engine never hides behind a strong result on another."
        back={{ href: back, label: business.data?.name ?? "Business" }}
        actions={
          <Button asChild variant="secondary">
            <Link href={`${back}/observations`}>Open evidence</Link>
          </Button>
        }
      />

      {observations.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-28" />
          ))}
        </div>
      ) : observations.isError ? (
        <ErrorState
          message={observations.error.message}
          onRetry={() => void observations.refetch()}
        />
      ) : total === 0 ? (
        <EmptyState title="No platform data yet" icon={<Bot aria-hidden />}>
          <p>
            Start a monitoring run and each provider answer appears here with its own counts and
            latency.
          </p>
          <div className="mt-4">
            <Button asChild size="sm">
              <Link href={`${back}/monitoring`}>Start a monitoring run</Link>
            </Button>
          </div>
        </EmptyState>
      ) : (
        <>
          <section
            aria-label="Platform coverage"
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
          >
            <Stat
              label="Platforms seen"
              value={rows.length.toString()}
              hint="In the newest 100 answers"
            />
            <Stat
              label="Answers loaded"
              value={total.toString()}
              hint="Recorded, never sampled twice"
            />
            <Stat
              label="Web grounded"
              value={rows.reduce((sum, row) => sum + row.grounded, 0).toString()}
              hint="Answers that used live sources"
            />
            <Stat
              label="Failures kept"
              value={rows.reduce((sum, row) => sum + row.failed, 0).toString()}
              hint="A failed call is still evidence"
            />
          </section>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {rows.map((row) => {
              const successRate = Math.round((row.success / row.total) * 100);
              return (
                <Card key={row.provider} className="flex flex-col gap-3 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-ui font-semibold text-ink">
                      {LABELS[row.provider] ?? row.provider}
                    </span>
                    <Badge
                      tone={
                        successRate >= 90 ? "positive" : successRate >= 60 ? "warning" : "critical"
                      }
                    >
                      {successRate}% ok
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-md bg-canvas/70 px-2.5 py-2">
                      <p className="text-micro tracking-[0.06em] text-ink-muted uppercase">
                        Answers
                      </p>
                      <p className="tabular text-ui font-semibold text-ink">{row.total}</p>
                    </div>
                    <div className="rounded-md bg-canvas/70 px-2.5 py-2">
                      <p className="text-micro tracking-[0.06em] text-ink-muted uppercase">
                        Grounded
                      </p>
                      <p className="tabular text-ui font-semibold text-ink">{row.grounded}</p>
                    </div>
                    <div className="rounded-md bg-canvas/70 px-2.5 py-2">
                      <p className="text-micro tracking-[0.06em] text-ink-muted uppercase">
                        Avg latency
                      </p>
                      <p className="tabular text-ui font-semibold text-ink">
                        {(row.latency / row.total / 1000).toFixed(1)}s
                      </p>
                    </div>
                    <div className="rounded-md bg-canvas/70 px-2.5 py-2">
                      <p className="text-micro tracking-[0.06em] text-ink-muted uppercase">
                        Failed
                      </p>
                      <p className="tabular text-ui font-semibold text-ink">{row.failed}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-caption text-ink-muted">
                    <span className="inline-flex items-center gap-1">
                      <Gauge aria-hidden className="size-3" />
                      Last answer
                    </span>
                    <span>{row.last ? new Date(row.last).toLocaleDateString() : "-"}</span>
                  </div>
                </Card>
              );
            })}
          </div>

          <Card className="flex items-start gap-3 p-4">
            {total > 0 ? (
              <Activity aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-muted" />
            ) : (
              <CircleSlash aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-muted" />
            )}
            <p className="text-caption leading-relaxed text-ink-muted">
              These counts come from the newest 100 recorded answers in the browser. The visibility
              dashboard aggregates the full history.
            </p>
          </Card>
        </>
      )}
    </div>
  );
}
