"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback/states";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, SectionHeading } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Meter } from "@/components/ui/meter";
import { PageHeader } from "@/components/ui/page-header";
import { Stat } from "@/components/ui/stat";
import { Table, TableShell, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { InfoTip } from "@/components/ui/tooltip";
import { useBusiness } from "../businesses/hooks";
import { useVisibility, type Rate, type VisibilityFilters } from "./hooks";
import { TrendChart } from "./trend-chart";

const pct = (r: Rate) => (r.value === null ? "-" : `${Math.round(r.value * 100)}%`);
const label = (s: string) => s.replace(/_/g, " ");
const formatDate = (iso: string) => new Date(iso).toLocaleDateString();
const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const sourceTone = (sourceType: string) =>
  sourceType === "business" ? "brand" : sourceType === "third_party" ? "outline" : "neutral";
const mentionedInstead = (list: { name: string; count: number }[]) =>
  list
    .slice(0, 3)
    .map((c) => `${c.name} (${c.count})`)
    .join(", ") || "-";

const DEFINITIONS = {
  mention: "Answers that mention the business ÷ valid answers in this segment.",
  recommendation:
    "Answers that explicitly recommend the business ÷ valid answers. Shortlists are counted separately.",
  sov: "The business's share of all tracked-business mentions in the same answers (each business counted once per answer).",
  top3: "Answers where the business is in the top 3 of an explicitly numbered list ÷ valid answers.",
  citation:
    "Web-grounded answers that cite the business's own domain ÷ valid web-grounded answers.",
};

function InfoLabel({ title, definition }: { title: string; definition: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {title}
      <InfoTip label={`About ${title.toLowerCase()}`}>{definition}</InfoTip>
    </span>
  );
}

function MetricTile({
  title,
  definition,
  value,
  hint,
}: {
  title: string;
  definition: string;
  value: string;
  hint: string;
}) {
  return (
    <Stat
      label={<InfoLabel title={title} definition={definition} />}
      value={value}
      hint={hint}
      className="h-full"
    />
  );
}

function DataSection({
  title,
  note,
  children,
}: {
  title: string;
  note: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <SectionHeading title={title} description={note} />
      {children}
    </section>
  );
}

function FilterField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 lg:w-44">
      <span className="text-micro font-bold tracking-[0.08em] text-ink-muted uppercase">
        {label}
      </span>
      {children}
    </label>
  );
}

/** Desktop cell: value + per-metric sample above a proportional bar. */
function MetricCell({ label, rate }: { label: string; rate: Rate }) {
  return (
    <div className="flex w-32 flex-col gap-1.5" title={`${rate.count} of ${rate.sample}`}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="tabular text-ui font-semibold text-ink">{pct(rate)}</span>
        <span className="tabular text-micro text-ink-muted">n={rate.sample}</span>
      </div>
      <Meter value={rate.value} label={`${label}: ${pct(rate)} of ${rate.sample}`} />
    </div>
  );
}

/** Stacked layout used below `md`: label, sample and bar on one row. */
function MetricRow({ label, rate }: { label: string; rate: Rate }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2 text-caption">
        <span className="font-semibold text-ink-variant">{label}</span>
        <span className="tabular text-ink">
          <span className="font-semibold">{pct(rate)}</span>
          <span className="ml-1.5 font-normal text-ink-muted">n={rate.sample}</span>
        </span>
      </div>
      <Meter value={rate.value} label={`${label}: ${pct(rate)} of ${rate.sample}`} />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Loading AI visibility" className="flex flex-col gap-6">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.5fr)]">
        <Skeleton className="h-48 rounded-xl" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-28 rounded-lg" />
          <Skeleton className="h-28 rounded-lg" />
          <Skeleton className="h-28 rounded-lg" />
          <Skeleton className="h-28 rounded-lg" />
        </div>
      </div>
      <Skeleton className="h-80 rounded-lg" />
    </div>
  );
}

export function VisibilityDashboard({
  workspaceId,
  businessId,
}: {
  workspaceId: string;
  businessId: string;
}) {
  const business = useBusiness(workspaceId, businessId);
  const [filters, setFilters] = useState<VisibilityFilters>({ days: 90 });
  const q = useVisibility(workspaceId, businessId, filters);
  const set = (k: keyof VisibilityFilters, v: string) =>
    setFilters((f) => ({ ...f, [k]: k === "days" ? Number(v) : v || undefined }));
  const d = q.data;
  const m = d?.overview;
  const trendPoints = d?.trend.filter((p) => p.mentionRate.value !== null) ?? [];
  const latestPoint = trendPoints.at(-1);
  const previousPoint = trendPoints.at(-2);
  const delta =
    latestPoint &&
    previousPoint &&
    latestPoint.mentionRate.value !== null &&
    previousPoint.mentionRate.value !== null
      ? (latestPoint.mentionRate.value - previousPoint.mentionRate.value) * 100
      : null;
  const deltaLabel =
    delta !== null && previousPoint
      ? `Mention rate change vs the previous monitoring run (${formatDate(previousPoint.observedAt)}), in percentage points.`
      : undefined;
  const businessName = business.data?.name ?? "You";
  const hasBusinessName = Boolean(business.data?.name);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={{
          href: `/workspaces/${workspaceId}/businesses/${businessId}`,
          label: business.data?.name ?? "Business",
        }}
        title="AI visibility"
        description={
          <>
            Measured from recorded AI answers under the monitoring settings shown. These are API
            observations, not what every user sees.
            {d?.lastObservedAt
              ? ` Last answer: ${new Date(d.lastObservedAt).toLocaleString()}.`
              : ""}
          </>
        }
      />

      {d && (
        <Card
          variant="flush"
          role="group"
          aria-label="Segment filters"
          className="grid grid-cols-1 gap-3 px-3 py-3 xs:grid-cols-2 sm:px-4 lg:flex lg:flex-row lg:flex-wrap lg:items-end"
        >
          <FilterField label="Period">
            <Select
              aria-label="Period"
              value={filters.days}
              onChange={(e) => set("days", e.target.value)}
            >
              {[7, 30, 90, 365].map((n) => (
                <option key={n} value={n}>
                  Last {n} days
                </option>
              ))}
            </Select>
          </FilterField>
          <FilterField label="Testing mode">
            <Select
              aria-label="Testing mode"
              value={d.segment.mode ?? ""}
              onChange={(e) => set("mode", e.target.value)}
            >
              {d.available.modes.map((v) => (
                <option key={v} value={v}>
                  {label(v)}
                </option>
              ))}
            </Select>
          </FilterField>
          <FilterField label="Prompt type">
            <Select
              aria-label="Prompt type"
              value={d.segment.cohort ?? ""}
              onChange={(e) => set("cohort", e.target.value)}
            >
              {d.available.cohorts.map((v) => (
                <option key={v} value={v}>
                  {v === "branded" ? "Branded prompts" : "Non-branded prompts"}
                </option>
              ))}
            </Select>
          </FilterField>
          <FilterField label="AI provider">
            <Select
              aria-label="AI provider"
              value={filters.provider ?? ""}
              onChange={(e) => set("provider", e.target.value)}
            >
              <option value="">All providers</option>
              {d.available.providers.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </Select>
          </FilterField>
        </Card>
      )}

      {q.isPending ? (
        <DashboardSkeleton />
      ) : q.isError ? (
        <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />
      ) : !m || m.sample.valid === 0 ? (
        <EmptyState title="No measured answers yet">
          <p className="text-sm text-muted-foreground">
            Approve prompts and start a{" "}
            <Link
              className="text-accent hover:underline"
              href={`/workspaces/${workspaceId}/businesses/${businessId}/monitoring`}
            >
              monitoring run
            </Link>{" "}
            to see visibility metrics.
          </p>
        </EmptyState>
      ) : (
        <div
          aria-busy={q.isFetching}
          className={
            q.isFetching
              ? "flex flex-col gap-6 opacity-60 transition-opacity"
              : "flex flex-col gap-6 transition-opacity"
          }
        >
          {m.sample.small && (
            <Alert tone="info">
              <span className="font-semibold">Small sample:</span> {m.sample.valid} valid answers.
              Treat these figures as indicative, not representative.
            </Alert>
          )}

          <div className="grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.5fr)]">
            <Card className="flex h-full flex-col overflow-hidden rounded-xl border-brand/20 bg-brand-wash/60 p-5 shadow-soft sm:p-6">
              <Stat
                emphasis
                label={<InfoLabel title="Mention rate" definition={DEFINITIONS.mention} />}
                value={pct(m.mentionRate)}
                delta={delta}
                deltaLabel={deltaLabel}
                hint={`${m.mentionRate.count} of ${m.sample.valid} answers`}
                className="h-full gap-3 border-0 bg-transparent p-0 shadow-none"
                footer={
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-brand/15 pt-3 text-caption text-ink-muted">
                    <span>
                      {trendPoints.length} monitoring{" "}
                      {trendPoints.length === 1 ? "run" : "runs"}
                    </span>
                    {delta !== null && previousPoint ? (
                      <span>
                        percentage points vs previous run ({shortDate(previousPoint.observedAt)})
                      </span>
                    ) : null}
                  </div>
                }
              />
            </Card>

            <div className="grid gap-4 sm:grid-cols-2">
              <MetricTile
                title="Recommendation rate"
                definition={DEFINITIONS.recommendation}
                value={pct(m.recommendationRate)}
                hint={`+${pct(m.shortlistRate)} shortlisted`}
              />
              <MetricTile
                title="Share of voice"
                definition={DEFINITIONS.sov}
                value={pct(m.shareOfVoice)}
                hint={`${m.shareOfVoice.count} of ${m.shareOfVoice.sample} mentions`}
              />
              <MetricTile
                title="Top-3 presence"
                definition={DEFINITIONS.top3}
                value={pct(m.topThreePresence)}
                hint={
                  m.averagePosition.value !== null
                    ? `avg position ${m.averagePosition.value.toFixed(1)} (n=${m.averagePosition.sample})`
                    : "no ranked lists"
                }
              />
              <MetricTile
                title="Own-site citations"
                definition={DEFINITIONS.citation}
                value={pct(m.citationCoverage.targetDomain)}
                hint={
                  m.citationCoverage.targetDomain.sample
                    ? `${m.citationCoverage.targetDomain.sample} web-grounded answers`
                    : "web-grounded only"
                }
              />
            </div>
          </div>

          <Card className="flex flex-col gap-4 p-4 sm:p-5">
            <SectionHeading
              title="Mention rate over time"
              description="one point per monitoring run"
              actions={<Badge tone="outline">{trendPoints.length} runs</Badge>}
            />
            <TrendChart points={d.trend} />
          </Card>

          <DataSection title="By AI platform" note="each provider measured separately">
            <div className="flex flex-col gap-3 md:hidden">
              {d.byProvider.map((p) => (
                <Card key={p.provider} className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="text-ui font-semibold text-ink">{p.provider}</span>
                      <span className="text-caption text-ink-muted">
                        Last answer{" "}
                        {p.lastObservedAt ? formatDate(p.lastObservedAt) : "-"}
                      </span>
                    </div>
                    <span className="text-caption text-ink-muted">
                      n = {p.metrics.sample.valid} answers
                    </span>
                  </div>
                  <div className="mt-3 grid gap-2.5">
                    <MetricRow label="Mention" rate={p.metrics.mentionRate} />
                    <MetricRow label="Recommended" rate={p.metrics.recommendationRate} />
                    <MetricRow label="Share of voice" rate={p.metrics.shareOfVoice} />
                  </div>
                </Card>
              ))}
            </div>

            <div className="hidden md:block">
              <TableShell>
                <Table>
                  <THead>
                    <TR className="hover:bg-transparent">
                      <TH>Provider</TH>
                      <TH>Mention</TH>
                      <TH>Recommended</TH>
                      <TH>Share of voice</TH>
                      <TH>Answers</TH>
                      <TH>Last answer</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {d.byProvider.map((p) => (
                      <TR key={p.provider}>
                        <TD className="font-medium text-ink">{p.provider}</TD>
                        <TD>
                          <MetricCell
                            label={`${p.provider} mention rate`}
                            rate={p.metrics.mentionRate}
                          />
                        </TD>
                        <TD>
                          <MetricCell
                            label={`${p.provider} recommendation rate`}
                            rate={p.metrics.recommendationRate}
                          />
                        </TD>
                        <TD>
                          <MetricCell
                            label={`${p.provider} share of voice`}
                            rate={p.metrics.shareOfVoice}
                          />
                        </TD>
                        <TD className="tabular text-ink">{p.metrics.sample.valid}</TD>
                        <TD className="whitespace-nowrap text-ink-muted">
                          {p.lastObservedAt ? formatDate(p.lastObservedAt) : "-"}
                        </TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              </TableShell>
            </div>
          </DataSection>

          <DataSection title="Competitors" note="same prompts, providers and settings">
            {d.competitors.length === 0 ? (
              <div className="rounded-lg border border-dashed border-line-strong bg-white/50 px-4 py-8 text-center">
                <p className="text-ui text-ink-muted">
                  Track competitors on the business profile to compare.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-col gap-3 md:hidden">
                  <Card className="border-brand/20 bg-brand-wash/50 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-ui font-semibold text-ink">{businessName}</span>
                      {hasBusinessName && <Badge tone="brand">You</Badge>}
                    </div>
                    <div className="mt-3 grid gap-2.5">
                      <MetricRow label="Mention" rate={m.mentionRate} />
                      <MetricRow label="Recommended" rate={m.recommendationRate} />
                      <MetricRow label="Share of voice" rate={m.shareOfVoice} />
                      <div className="flex items-baseline justify-between border-t border-brand/15 pt-2.5 text-caption">
                        <span className="font-semibold text-ink-variant">Appears with you</span>
                        <span className="text-ink-muted">-</span>
                      </div>
                    </div>
                  </Card>
                  {d.competitors.map((c) => (
                    <Card key={c.key} className="p-4">
                      <span className="text-ui font-semibold text-ink">{c.name}</span>
                      <div className="mt-3 grid gap-2.5">
                        <MetricRow label="Mention" rate={c.mentionRate} />
                        <MetricRow label="Recommended" rate={c.recommendationRate} />
                        <MetricRow label="Share of voice" rate={c.shareOfVoice} />
                        <MetricRow label="Appears with you" rate={c.overlap} />
                      </div>
                    </Card>
                  ))}
                </div>

                <div className="hidden md:block">
                  <TableShell>
                    <Table>
                      <THead>
                        <TR className="hover:bg-transparent">
                          <TH>Business</TH>
                          <TH>Mention</TH>
                          <TH>Recommended</TH>
                          <TH>Share of voice</TH>
                          <TH>Appears with you</TH>
                        </TR>
                      </THead>
                      <TBody>
                        <TR className="bg-brand-wash/50 hover:bg-brand-wash/70">
                          <TD className="font-semibold text-ink">
                            <span className="flex flex-wrap items-center gap-2">
                              {businessName}
                              {hasBusinessName && <Badge tone="brand">You</Badge>}
                            </span>
                          </TD>
                          <TD>
                            <MetricCell label="Your mention rate" rate={m.mentionRate} />
                          </TD>
                          <TD>
                            <MetricCell
                              label="Your recommendation rate"
                              rate={m.recommendationRate}
                            />
                          </TD>
                          <TD>
                            <MetricCell label="Your share of voice" rate={m.shareOfVoice} />
                          </TD>
                          <TD className="text-ink-muted">-</TD>
                        </TR>
                        {d.competitors.map((c) => (
                          <TR key={c.key}>
                            <TD className="font-medium text-ink">{c.name}</TD>
                            <TD>
                              <MetricCell
                                label={`${c.name} mention rate`}
                                rate={c.mentionRate}
                              />
                            </TD>
                            <TD>
                              <MetricCell
                                label={`${c.name} recommendation rate`}
                                rate={c.recommendationRate}
                              />
                            </TD>
                            <TD>
                              <MetricCell
                                label={`${c.name} share of voice`}
                                rate={c.shareOfVoice}
                              />
                            </TD>
                            <TD>
                              <MetricCell
                                label={`${c.name} appears with you`}
                                rate={c.overlap}
                              />
                            </TD>
                          </TR>
                        ))}
                      </TBody>
                    </Table>
                  </TableShell>
                </div>
              </>
            )}
          </DataSection>

          <DataSection title="Prompts" note="weakest visibility first">
            <div className="flex flex-col gap-3 md:hidden">
              {d.prompts.map((p) => (
                <Card key={p.promptId} className="p-4">
                  <p className="text-ui font-medium text-ink">{p.promptText}</p>
                  <p className="mt-0.5 text-caption text-ink-muted">{label(p.category)}</p>
                  <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                    <MetricRow label="Mention" rate={p.mentionRate} />
                    <MetricRow label="Recommended" rate={p.recommendationRate} />
                  </div>
                  <p className="mt-3 text-caption text-ink-muted">
                    <span className="font-semibold text-ink-variant">Mentioned instead:</span>{" "}
                    {mentionedInstead(p.competitorsMentioned)}
                  </p>
                </Card>
              ))}
            </div>

            <div className="hidden md:block">
              <TableShell>
                <Table>
                  <THead>
                    <TR className="hover:bg-transparent">
                      <TH>Prompt</TH>
                      <TH>Mention</TH>
                      <TH>Recommended</TH>
                      <TH>Mentioned instead</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {d.prompts.map((p) => (
                      <TR key={p.promptId}>
                        <TD className="max-w-md text-ink">
                          <p className="font-medium">{p.promptText}</p>
                          <p className="mt-0.5 text-caption text-ink-muted">
                            {label(p.category)}
                          </p>
                        </TD>
                        <TD>
                          <MetricCell
                            label={`${p.promptText} mention rate`}
                            rate={p.mentionRate}
                          />
                        </TD>
                        <TD>
                          <MetricCell
                            label={`${p.promptText} recommendation rate`}
                            rate={p.recommendationRate}
                          />
                        </TD>
                        <TD className="text-caption text-ink-muted">
                          {mentionedInstead(p.competitorsMentioned)}
                        </TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              </TableShell>
            </div>
          </DataSection>

          <DataSection title="Most-cited sources" note="citations show sources, not causes">
            {d.citations.length === 0 ? (
              <div className="rounded-lg border border-dashed border-line-strong bg-white/50 px-4 py-8 text-center">
                <p className="text-ui text-ink-muted">
                  No citations in this segment. Web-grounded mode produces citations.
                </p>
              </div>
            ) : (
              <Card className="overflow-hidden">
                <ol className="divide-y divide-line">
                  {d.citations.map((c, index) => (
                    <li
                      key={c.domain}
                      className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:gap-4 sm:px-5"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-canvas text-micro font-bold tabular text-ink-muted ring-1 ring-line">
                          {index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex min-w-0 flex-wrap items-center gap-2">
                            <span className="truncate text-ui font-medium text-ink">
                              {c.domain}
                            </span>
                            <Badge tone={sourceTone(c.sourceType)}>
                              {label(c.sourceType)}
                            </Badge>
                          </div>
                          <Meter
                            className="mt-2"
                            value={c.responses}
                            max={Math.max(1, d.citations[0]?.responses ?? 1)}
                            label={`${c.responses} answers cited ${c.domain}`}
                          />
                        </div>
                      </div>
                      <div className="flex items-baseline justify-between gap-2 pl-9 sm:w-20 sm:flex-col sm:items-end sm:gap-0 sm:pl-0">
                        <span className="tabular text-ui font-semibold text-ink">
                          {c.responses}
                        </span>
                        <span className="text-micro text-ink-muted">answers</span>
                      </div>
                    </li>
                  ))}
                </ol>
              </Card>
            )}
          </DataSection>

          <Card variant="flush" className="px-4 py-3.5 sm:px-5">
            <dl className="grid gap-3 text-caption sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1.5fr)_auto] sm:gap-6">
              <div className="flex flex-col gap-1">
                <dt className="text-micro font-bold tracking-[0.08em] text-ink-muted uppercase">
                  Sample
                </dt>
                <dd className="text-ink-variant">
                  {m.sample.valid} valid · {m.sample.partial} partial · {m.sample.failed} failed
                  requests excluded · {m.sample.unclassified} awaiting classification
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-micro font-bold tracking-[0.08em] text-ink-muted uppercase">
                  Sentiment when mentioned
                </dt>
                <dd className="text-ink-variant">
                  {m.sentiment.positive} positive · {m.sentiment.neutral} neutral ·{" "}
                  {m.sentiment.mixed} mixed · {m.sentiment.negative} negative
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-micro font-bold tracking-[0.08em] text-ink-muted uppercase">
                  Metrics version
                </dt>
                <dd className="tabular font-semibold text-ink-variant">{m.version}</dd>
              </div>
            </dl>
          </Card>
        </div>
      )}
    </div>
  );
}
