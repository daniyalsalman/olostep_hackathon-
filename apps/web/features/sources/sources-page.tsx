"use client";

import { ExternalLink, Link2, SearchX } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Stat } from "@/components/ui/stat";
import { useBusiness } from "@/features/businesses/hooks";
import { useObservations } from "@/features/observations/hooks";

function stringField(record: Record<string, unknown>, key: string): string | null {
  const value = record[key];
  return typeof value === "string" ? value : null;
}

/** Citations grouped by host. Answers stay the unit of evidence; this is a view. */
export function SourcesPage({
  workspaceId,
  businessId,
}: {
  workspaceId: string;
  businessId: string;
}) {
  const business = useBusiness(workspaceId, businessId);
  const observations = useObservations(workspaceId, businessId);
  const [term, setTerm] = useState("");

  const sources = useMemo(() => {
    const map = new Map<
      string,
      { host: string; count: number; titles: Set<string>; providers: Set<string>; example: string }
    >();

    for (const observation of observations.data?.observations ?? []) {
      for (const citation of observation.citations) {
        const url = stringField(citation, "url");
        if (!url) continue;
        let host: string;
        try {
          host = new URL(url).hostname.replace(/^www\./, "");
        } catch {
          continue;
        }
        const row = map.get(host) ?? {
          host,
          count: 0,
          titles: new Set<string>(),
          providers: new Set<string>(),
          example: url,
        };
        row.count += 1;
        const title = stringField(citation, "title");
        if (title) row.titles.add(title);
        row.providers.add(observation.provider);
        map.set(host, row);
      }
    }

    return [...map.values()].sort((a, b) => b.count - a.count);
  }, [observations.data]);

  const filtered = sources.filter((source) =>
    source.host.toLowerCase().includes(term.toLowerCase()),
  );
  const totalCitations = sources.reduce((sum, source) => sum + source.count, 0);
  const back = `/workspaces/${workspaceId}/businesses/${businessId}`;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Sources & citations"
        eyebrow="Evidence"
        description="Which pages AI cites when it answers your prompts. Grouped by host, counted from recorded answers, never inferred."
        back={{ href: back, label: business.data?.name ?? "Business" }}
        actions={
          <Button asChild variant="secondary">
            <Link href={`${back}/observations`}>Open evidence</Link>
          </Button>
        }
      />

      {observations.isPending ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-64" />
        </div>
      ) : observations.isError ? (
        <ErrorState
          message={observations.error.message}
          onRetry={() => void observations.refetch()}
        />
      ) : sources.length === 0 ? (
        <EmptyState title="No citations recorded yet" icon={<Link2 aria-hidden />}>
          <p>
            Web-grounded answers carry their sources. Run monitoring with grounding enabled to see
            which pages AI quotes in your category.
          </p>
          <div className="mt-4">
            <Button asChild size="sm">
              <Link href={`${back}/monitoring`}>Open monitoring</Link>
            </Button>
          </div>
        </EmptyState>
      ) : (
        <>
          <section aria-label="Citation summary" className="grid gap-3 sm:grid-cols-3">
            <Stat
              label="Citations loaded"
              value={totalCitations.toString()}
              hint="Across the newest 100 answers"
            />
            <Stat
              label="Unique hosts"
              value={sources.length.toString()}
              hint="Domains that earned a citation"
            />
            <Stat
              label="Top host"
              value={sources[0]?.count.toString() ?? "-"}
              hint={sources[0] ? `${sources[0].host} citations` : undefined}
            />
          </section>

          <Card className="flex flex-col gap-3 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Input
                type="search"
                aria-label="Filter sources"
                placeholder="Filter by domain"
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                className="sm:max-w-xs"
              />
              <p className="text-caption text-ink-muted">
                {filtered.length} of {sources.length} hosts
              </p>
            </div>

            {filtered.length === 0 ? (
              <EmptyState title="No host matches that filter" icon={<SearchX aria-hidden />}>
                <p>Clear the filter to see every cited host again.</p>
              </EmptyState>
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {filtered.slice(0, 50).map((source) => (
                  <li key={source.host} className="flex flex-col gap-1.5 py-3 first:pt-1 last:pb-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={source.example}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex items-center gap-1 text-ui font-semibold text-ink underline-offset-4 hover:text-brand hover:underline"
                      >
                        {source.host}
                        <ExternalLink aria-hidden className="size-3" />
                      </a>
                      <span className="tabular rounded-full bg-canvas px-2 py-0.5 text-micro font-bold text-ink-variant">
                        {source.count}×
                      </span>
                      {[...source.providers].slice(0, 3).map((provider) => (
                        <Badge key={provider} tone="outline">
                          {provider}
                        </Badge>
                      ))}
                    </div>
                    {source.titles.size > 0 && (
                      <p className="line-clamp-1 text-caption text-ink-muted">
                        {[...source.titles].slice(0, 3).join(" · ")}
                      </p>
                    )}
                    <div className="mt-1 h-1 overflow-hidden rounded-full bg-raised">
                      <div
                        className="h-full rounded-full bg-brand"
                        style={{
                          width: `${Math.round((source.count / (sources[0]?.count || 1)) * 100)}%`,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <p className="text-caption text-ink-muted">
            A citation records that an answer referenced a page. It does not prove the page caused a
            recommendation.
          </p>
        </>
      )}
    </div>
  );
}
