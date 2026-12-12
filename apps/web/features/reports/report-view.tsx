"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Download, Printer } from "lucide-react";
import type { Rate, ReportSegment, VisibilityMetrics } from "@avp/shared";
import { Button } from "@/components/ui/button";
import { ErrorState, Skeleton } from "@/components/feedback/states";
import { reportExportUrl, useReport } from "./hooks";

const pct = (r: Rate) => (r.value === null ? "—" : `${Math.round(r.value * 100)}%`);
const label = (s: string) => s.replaceAll("_", " ");
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString();

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 break-inside-avoid">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left">
          <tr>
            {head.map((h, i) => (
              <th key={h} className={`px-3 py-2 font-medium ${i > 0 ? "text-right" : ""}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((cells, r) => (
            <tr key={r}>
              {cells.map((c, i) => (
                <td key={i} className={`px-3 py-2 ${i > 0 ? "text-right tabular-nums" : ""}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const metricHead = ["", "Mentioned", "Recommended", "Share of voice", "Top 3", "Valid responses"];
const metricCells = (name: string, m: VisibilityMetrics): ReactNode[] => [
  name,
  pct(m.mentionRate),
  pct(m.recommendationRate),
  pct(m.shareOfVoice),
  pct(m.topThreePresence),
  `${m.sample.valid}${m.sample.small ? " (small)" : ""}`,
];

function SegmentView({ seg, businessName }: { seg: ReportSegment; businessName: string }) {
  return (
    <Section title={`${label(seg.mode)} · ${label(seg.cohort)} queries`}>
      <Table
        head={metricHead}
        rows={[
          metricCells(businessName, seg.overview),
          ...(seg.platforms ?? []).map((p) => metricCells(p.provider, p.metrics)),
        ]}
      />
      {seg.competitors && seg.competitors.length > 0 && (
        <Table
          head={[
            "Competitor",
            "Mentioned",
            "Recommended",
            "Share of voice",
            "Co-mentioned with you",
          ]}
          rows={seg.competitors.map((c) => [
            c.name,
            pct(c.mentionRate),
            pct(c.recommendationRate),
            pct(c.shareOfVoice),
            pct(c.overlap),
          ])}
        />
      )}
      {seg.prompts && seg.prompts.length > 0 && (
        <Table
          head={["Query", "Mentioned", "Recommended", "Competitors appearing"]}
          rows={seg.prompts.map((p) => [
            p.promptText,
            `${pct(p.mentionRate)} of ${p.mentionRate.sample}`,
            pct(p.recommendationRate),
            p.competitorsMentioned.map((c) => `${c.name} (${c.count})`).join(", ") || "—",
          ])}
        />
      )}
      {seg.citations && seg.citations.length > 0 && (
        <Table
          head={["Cited domain", "Relation", "Responses citing it"]}
          rows={seg.citations.map((c) => [c.domain, label(c.sourceType), c.responses])}
        />
      )}
    </Section>
  );
}

export function ReportView({ workspaceId, reportId }: { workspaceId: string; reportId: string }) {
  const report = useReport(workspaceId, reportId);
  if (report.isPending) return <Skeleton className="h-64" />;
  if (report.error)
    return <ErrorState message={report.error.message} onRetry={() => void report.refetch()} />;
  const r = report.data;
  const s = r.snapshot;
  if (r.status !== "ready" || !s) {
    return (
      <p className="text-muted-foreground">
        {r.status === "failed"
          ? `Report failed: ${r.error?.message ?? "unknown error"}`
          : "Generating report…"}
      </p>
    );
  }
  return (
    <article className="mx-auto max-w-5xl space-y-8 print:max-w-none">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
          <Button asChild variant="outline" size="sm">
            <Link href={`/workspaces/${workspaceId}/businesses/${r.businessId}/reports`}>
              All reports
            </Link>
          </Button>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => window.print()}>
              <Printer aria-hidden /> Print
            </Button>
            <Button asChild size="sm" variant="outline">
              <a href={reportExportUrl(workspaceId, reportId, "pdf")}>
                <Download aria-hidden /> PDF
              </a>
            </Button>
            <Button asChild size="sm" variant="outline">
              <a href={reportExportUrl(workspaceId, reportId, "csv")}>
                <Download aria-hidden /> CSV
              </a>
            </Button>
            <Button asChild size="sm" variant="outline">
              <a href={reportExportUrl(workspaceId, reportId, "json")}>
                <Download aria-hidden /> JSON
              </a>
            </Button>
          </div>
        </div>
        <h1 className="text-2xl font-semibold">{s.title}</h1>
        <p className="text-muted-foreground text-sm">
          Monitoring period {fmtDate(s.period.start)} – {fmtDate(s.period.end)} · generated{" "}
          {new Date(s.generatedAt).toLocaleString()} · {s.version} / {s.metricsVersion}
        </p>
      </header>

      <Section title="Executive summary">
        <ul className="list-disc space-y-1 pl-5">
          {s.executiveSummary.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Section>

      <Section title="Business and methodology">
        <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[max-content_1fr]">
          <dt className="text-muted-foreground">Business</dt>
          <dd>
            {s.business.name}
            {s.business.website && ` · ${s.business.website}`}
          </dd>
          <dt className="text-muted-foreground">Providers tested</dt>
          <dd>{s.methodology.providers.join(", ") || "—"}</dd>
          <dt className="text-muted-foreground">Modes</dt>
          <dd>{s.methodology.modes.map(label).join(", ") || "—"}</dd>
          <dt className="text-muted-foreground">Prompts</dt>
          <dd>{s.methodology.prompts}</dd>
          <dt className="text-muted-foreground">Responses</dt>
          <dd>
            {s.methodology.observations.total} total · {s.methodology.observations.valid} valid ·{" "}
            {s.methodology.observations.failed} failed · {s.methodology.observations.unclassified}{" "}
            unclassified
          </dd>
        </dl>
        <ul className="text-muted-foreground list-disc pl-5 text-sm">
          {s.methodology.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </Section>

      {s.segments.map((seg) => (
        <SegmentView key={`${seg.mode}-${seg.cohort}`} seg={seg} businessName={s.business.name} />
      ))}

      {s.recommendations && (
        <Section title="Identified gaps and recommended actions">
          {s.recommendations.length === 0 ? (
            <p className="text-muted-foreground text-sm">No recommendations at generation time.</p>
          ) : (
            <ol className="space-y-4">
              {s.recommendations.map((rec) => (
                <li key={rec.id} className="rounded-lg border p-4">
                  <p className="font-medium">{rec.title}</p>
                  <p className="text-muted-foreground text-xs">
                    {label(rec.category)} · {rec.priority} priority · {rec.effort} effort ·{" "}
                    {label(rec.status)} · confidence {Math.round(rec.confidence * 100)}%
                  </p>
                  <p className="mt-2 text-sm">
                    <span className="font-medium">Observed: </span>
                    {rec.observedFact}
                  </p>
                  <ul className="mt-1 list-disc pl-5 text-sm">
                    {rec.suggestedActions.map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                  </ul>
                  <p className="text-muted-foreground mt-1 text-xs">
                    Uncertainty: {rec.uncertainty}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </Section>
      )}

      <Section title="Limitations">
        <ul className="text-muted-foreground list-disc space-y-1 pl-5 text-sm">
          {s.limitations.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </Section>
    </article>
  );
}
