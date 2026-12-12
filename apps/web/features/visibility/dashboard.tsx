"use client";

import { AlertTriangle, ArrowLeft, Info } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback/states";
import { Alert } from "@/components/ui/alert";
import { useBusiness } from "../businesses/hooks";
import { useVisibility, type Rate, type VisibilityFilters } from "./hooks";
import { TrendChart } from "./trend-chart";

const pct = (r: Rate) => (r.value === null ? "—" : `${Math.round(r.value * 100)}%`);
const label = (s: string) => s.replace(/_/g, " ");
const selectClass = "h-9 rounded-md border border-border bg-background px-2 text-sm";

const DEFINITIONS = {
  mention: "Answers that mention the business ÷ valid answers in this segment.",
  recommendation:
    "Answers that explicitly recommend the business ÷ valid answers. Shortlists are counted separately.",
  sov: "The business's share of all tracked-business mentions in the same answers (each business counted once per answer).",
  top3: "Answers where the business is in the top 3 of an explicitly numbered list ÷ valid answers.",
  citation:
    "Web-grounded answers that cite the business's own domain ÷ valid web-grounded answers.",
};

function Tile({
  title,
  value,
  sub,
  definition,
}: {
  title: string;
  value: string;
  sub: string;
  definition: string;
}) {
  return (
    <div
      className="flex flex-col gap-1 rounded-lg border border-border p-4"
      title={`${definition} ${sub}`}
    >
      <span className="flex items-center gap-1 text-xs text-muted-foreground">
        {title} <Info aria-hidden className="size-3" />
      </span>
      <span className="text-2xl font-semibold tabular-nums">{value}</span>
      <span className="text-xs text-muted-foreground">{sub}</span>
    </div>
  );
}

function Meter({ rate }: { rate: Rate }) {
  return (
    <div className="flex items-center gap-2" title={`${rate.count} of ${rate.sample}`}>
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-accent"
          style={{ width: `${(rate.value ?? 0) * 100}%` }}
        />
      </div>
      <span className="tabular-nums">{pct(rate)}</span>
    </div>
  );
}

function Section({ title, children, note }: { title: string; children: ReactNode; note?: string }) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-medium">{title}</h2>
        {note && <span className="text-xs text-muted-foreground">{note}</span>}
      </div>
      <div className="overflow-x-auto rounded-lg border border-border p-4 text-sm">{children}</div>
    </section>
  );
}

const th = "pb-2 pr-4 text-left text-xs font-medium text-muted-foreground";
const td = "py-1.5 pr-4 align-top";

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

  return (
    <div className="flex flex-col gap-6">
      <Link
        href={`/workspaces/${workspaceId}/businesses/${businessId}`}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-4" /> {business.data?.name ?? "Business"}
      </Link>
      <div>
        <h1 className="text-xl font-semibold">AI visibility</h1>
        <p className="text-sm text-muted-foreground">
          Measured from recorded AI answers under the monitoring settings shown. These are API
          observations, not what every user sees.
          {d?.lastObservedAt ? ` Last answer: ${new Date(d.lastObservedAt).toLocaleString()}.` : ""}
        </p>
      </div>

      {d && (
        <div className="flex flex-wrap gap-2" aria-label="Segment filters">
          <select
            aria-label="Period"
            className={selectClass}
            value={filters.days}
            onChange={(e) => set("days", e.target.value)}
          >
            {[7, 30, 90, 365].map((n) => (
              <option key={n} value={n}>
                Last {n} days
              </option>
            ))}
          </select>
          <select
            aria-label="Testing mode"
            className={selectClass}
            value={d.segment.mode ?? ""}
            onChange={(e) => set("mode", e.target.value)}
          >
            {d.available.modes.map((v) => (
              <option key={v} value={v}>
                {label(v)}
              </option>
            ))}
          </select>
          <select
            aria-label="Prompt type"
            className={selectClass}
            value={d.segment.cohort ?? ""}
            onChange={(e) => set("cohort", e.target.value)}
          >
            {d.available.cohorts.map((v) => (
              <option key={v} value={v}>
                {v === "branded" ? "Branded prompts" : "Non-branded prompts"}
              </option>
            ))}
          </select>
          <select
            aria-label="AI provider"
            className={selectClass}
            value={filters.provider ?? ""}
            onChange={(e) => set("provider", e.target.value)}
          >
            <option value="">All providers</option>
            {d.available.providers.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </div>
      )}

      {q.isPending ? (
        <Skeleton className="h-96" />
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
        <>
          {m.sample.small && (
            <Alert tone="info" className="flex items-center gap-2">
              <AlertTriangle aria-hidden className="size-4 shrink-0" />
              Small sample: {m.sample.valid} valid answers. Treat these figures as indicative, not
              representative.
            </Alert>
          )}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <Tile
              title="Mention rate"
              value={pct(m.mentionRate)}
              sub={`${m.mentionRate.count} of ${m.sample.valid} answers`}
              definition={DEFINITIONS.mention}
            />
            <Tile
              title="Recommendation rate"
              value={pct(m.recommendationRate)}
              sub={`+${pct(m.shortlistRate)} shortlisted`}
              definition={DEFINITIONS.recommendation}
            />
            <Tile
              title="Share of voice"
              value={pct(m.shareOfVoice)}
              sub={`${m.shareOfVoice.count} of ${m.shareOfVoice.sample} mentions`}
              definition={DEFINITIONS.sov}
            />
            <Tile
              title="Top-3 presence"
              value={pct(m.topThreePresence)}
              sub={
                m.averagePosition.value
                  ? `avg position ${m.averagePosition.value.toFixed(1)} (n=${m.averagePosition.sample})`
                  : "no ranked lists"
              }
              definition={DEFINITIONS.top3}
            />
            <Tile
              title="Own-site citations"
              value={pct(m.citationCoverage.targetDomain)}
              sub={
                m.citationCoverage.targetDomain.sample
                  ? `${m.citationCoverage.targetDomain.sample} web-grounded answers`
                  : "web-grounded only"
              }
              definition={DEFINITIONS.citation}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Sample: {m.sample.valid} valid answers
            {m.sample.partial ? `, ${m.sample.partial} partial` : ""}
            {m.sample.failed ? `; ${m.sample.failed} failed requests excluded` : ""}
            {m.sample.unclassified ? `; ${m.sample.unclassified} awaiting classification` : ""}.
            Sentiment when mentioned: {m.sentiment.positive} positive, {m.sentiment.neutral}{" "}
            neutral, {m.sentiment.mixed} mixed, {m.sentiment.negative} negative. Metrics {m.version}
            .
          </p>

          <Section title="Mention rate over time" note="one point per monitoring run">
            <TrendChart points={d.trend} />
          </Section>

          <Section title="By AI platform" note="each provider measured separately">
            <table className="w-full">
              <thead>
                <tr>
                  <th className={th}>Provider</th>
                  <th className={th}>Mention</th>
                  <th className={th}>Recommended</th>
                  <th className={th}>Share of voice</th>
                  <th className={th}>Answers</th>
                  <th className={th}>Last answer</th>
                </tr>
              </thead>
              <tbody>
                {d.byProvider.map((p) => (
                  <tr key={p.provider}>
                    <td className={td}>{p.provider}</td>
                    <td className={td}>
                      <Meter rate={p.metrics.mentionRate} />
                    </td>
                    <td className={td}>
                      <Meter rate={p.metrics.recommendationRate} />
                    </td>
                    <td className={td}>
                      <Meter rate={p.metrics.shareOfVoice} />
                    </td>
                    <td className={`${td} tabular-nums`}>{p.metrics.sample.valid}</td>
                    <td className={`${td} text-muted-foreground`}>
                      {p.lastObservedAt ? new Date(p.lastObservedAt).toLocaleDateString() : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>

          <Section title="Competitors" note="same prompts, providers and settings">
            {d.competitors.length === 0 ? (
              <p className="text-muted-foreground">
                Track competitors on the business profile to compare.
              </p>
            ) : (
              <table className="w-full">
                <thead>
                  <tr>
                    <th className={th}>Business</th>
                    <th className={th}>Mention</th>
                    <th className={th}>Recommended</th>
                    <th className={th}>Share of voice</th>
                    <th className={th}>Appears with you</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="font-medium">
                    <td className={td}>{business.data?.name ?? "You"}</td>
                    <td className={td}>
                      <Meter rate={m.mentionRate} />
                    </td>
                    <td className={td}>
                      <Meter rate={m.recommendationRate} />
                    </td>
                    <td className={td}>
                      <Meter rate={m.shareOfVoice} />
                    </td>
                    <td className={td}>—</td>
                  </tr>
                  {d.competitors.map((c) => (
                    <tr key={c.key}>
                      <td className={td}>{c.name}</td>
                      <td className={td}>
                        <Meter rate={c.mentionRate} />
                      </td>
                      <td className={td}>
                        <Meter rate={c.recommendationRate} />
                      </td>
                      <td className={td}>
                        <Meter rate={c.shareOfVoice} />
                      </td>
                      <td className={td}>
                        <Meter rate={c.overlap} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Section>

          <Section title="Prompts" note="weakest visibility first">
            <table className="w-full">
              <thead>
                <tr>
                  <th className={th}>Prompt</th>
                  <th className={th}>Mention</th>
                  <th className={th}>Recommended</th>
                  <th className={th}>Mentioned instead</th>
                </tr>
              </thead>
              <tbody>
                {d.prompts.map((p) => (
                  <tr key={p.promptId}>
                    <td className={td}>
                      {p.promptText}
                      <div className="text-xs text-muted-foreground">{label(p.category)}</div>
                    </td>
                    <td className={td}>
                      <Meter rate={p.mentionRate} />
                    </td>
                    <td className={td}>
                      <Meter rate={p.recommendationRate} />
                    </td>
                    <td className={`${td} text-muted-foreground`}>
                      {p.competitorsMentioned
                        .slice(0, 3)
                        .map((c) => `${c.name} (${c.count})`)
                        .join(", ") || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>

          <Section title="Most-cited sources" note="citations show sources, not causes">
            {d.citations.length === 0 ? (
              <p className="text-muted-foreground">
                No citations in this segment. Web-grounded mode produces citations.
              </p>
            ) : (
              <table className="w-full">
                <thead>
                  <tr>
                    <th className={th}>Domain</th>
                    <th className={th}>Type</th>
                    <th className={th}>Answers citing</th>
                  </tr>
                </thead>
                <tbody>
                  {d.citations.map((c) => (
                    <tr key={c.domain}>
                      <td className={td}>{c.domain}</td>
                      <td className={`${td} text-muted-foreground`}>{label(c.sourceType)}</td>
                      <td className={`${td} tabular-nums`}>{c.responses}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Section>
        </>
      )}
    </div>
  );
}
