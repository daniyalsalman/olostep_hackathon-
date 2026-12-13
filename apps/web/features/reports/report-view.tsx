"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Download, Printer } from "lucide-react";
import type { Rate, ReportSegment, VisibilityMetrics } from "@avp/shared";
import { ErrorState, Skeleton } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { Table, TableShell, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { reportExportUrl, useReport } from "./hooks";

const pct = (r: Rate) => (r.value === null ? "-" : `${Math.round(r.value * 100)}%`);
const label = (s: string) => s.replaceAll("_", " ");
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString();

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="break-inside-avoid border-t border-line pt-6">
      <h2 className="text-title font-semibold tracking-[-0.01em] text-ink">{title}</h2>
      <div className="mt-3 space-y-4">{children}</div>
    </section>
  );
}

function ReportTable({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <TableShell className="break-inside-avoid">
      <Table className="min-w-[34rem] print:min-w-0">
        <THead>
          <TR className="hover:bg-transparent">
            {head.map((h, i) => (
              <TH key={h} className={i > 0 ? "text-right" : undefined}>
                {h}
              </TH>
            ))}
          </TR>
        </THead>
        <TBody>
          {rows.map((cells, r) => (
            <TR key={r} className="hover:bg-transparent">
              {cells.map((c, i) => (
                <TD key={i} className={i > 0 ? "tabular text-right" : undefined}>
                  {c}
                </TD>
              ))}
            </TR>
          ))}
        </TBody>
      </Table>
    </TableShell>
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
      <ReportTable
        head={metricHead}
        rows={[
          metricCells(businessName, seg.overview),
          ...(seg.platforms ?? []).map((p) => metricCells(p.provider, p.metrics)),
        ]}
      />
      {seg.competitors && seg.competitors.length > 0 && (
        <ReportTable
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
        <ReportTable
          head={["Query", "Mentioned", "Recommended", "Competitors appearing"]}
          rows={seg.prompts.map((p) => [
            p.promptText,
            `${pct(p.mentionRate)} of ${p.mentionRate.sample}`,
            pct(p.recommendationRate),
            p.competitorsMentioned.map((c) => `${c.name} (${c.count})`).join(", ") || "-",
          ])}
        />
      )}
      {seg.citations && seg.citations.length > 0 && (
        <ReportTable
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
      <p className="text-ui text-ink-muted">
        {r.status === "failed"
          ? `Report failed: ${r.error?.message ?? "unknown error"}`
          : "Generating report…"}
      </p>
    );
  }
  return (
    <article className="mx-auto w-full max-w-4xl space-y-6 rounded-lg border border-line bg-white p-5 shadow-soft sm:p-8 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
      <header className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
          <Button asChild variant="secondary" size="sm">
            <Link href={`/workspaces/${workspaceId}/businesses/${r.businessId}/reports`}>
              All reports
            </Link>
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => window.print()}>
              <Printer aria-hidden /> Print
            </Button>
            <Button asChild size="sm" variant="secondary">
              <a href={reportExportUrl(workspaceId, reportId, "pdf")}>
                <Download aria-hidden /> PDF
              </a>
            </Button>
            <Button asChild size="sm" variant="secondary">
              <a href={reportExportUrl(workspaceId, reportId, "csv")}>
                <Download aria-hidden /> CSV
              </a>
            </Button>
            <Button asChild size="sm" variant="secondary">
              <a href={reportExportUrl(workspaceId, reportId, "json")}>
                <Download aria-hidden /> JSON
              </a>
            </Button>
          </div>
        </div>
        <div className="space-y-2 border-b border-line pb-6">
          <h1 className="text-h3 font-bold tracking-[-0.02em] text-ink sm:text-h2-sm">{s.title}</h1>
          <p className="text-caption leading-relaxed text-ink-muted">
            Monitoring period {fmtDate(s.period.start)} – {fmtDate(s.period.end)} · generated{" "}
            {new Date(s.generatedAt).toLocaleString()} · {s.version} / {s.metricsVersion}
          </p>
        </div>
      </header>

      <Section title="Executive summary">
        <ul className="list-disc space-y-1.5 pl-5 text-ui leading-relaxed text-ink-variant">
          {s.executiveSummary.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Section>

      <Section title="Business and methodology">
        <dl className="grid gap-x-6 gap-y-2 text-ui sm:grid-cols-[max-content_1fr]">
          <dt className="text-ink-muted">Business</dt>
          <dd className="text-ink-variant">
            {s.business.name}
            {s.business.website && ` · ${s.business.website}`}
          </dd>
          <dt className="text-ink-muted">Providers tested</dt>
          <dd className="text-ink-variant">{s.methodology.providers.join(", ") || "-"}</dd>
          <dt className="text-ink-muted">Modes</dt>
          <dd className="text-ink-variant">{s.methodology.modes.map(label).join(", ") || "-"}</dd>
          <dt className="text-ink-muted">Prompts</dt>
          <dd className="tabular text-ink-variant">{s.methodology.prompts}</dd>
          <dt className="text-ink-muted">Responses</dt>
          <dd className="text-ink-variant">
            {s.methodology.observations.total} total · {s.methodology.observations.valid} valid ·{" "}
            {s.methodology.observations.failed} failed ·{" "}
            {s.methodology.observations.unclassified} unclassified
          </dd>
        </dl>
        <ul className="list-disc space-y-1 pl-5 text-caption leading-relaxed text-ink-muted">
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
            <p className="text-ui text-ink-muted">No recommendations at generation time.</p>
          ) : (
            <ol className="space-y-4">
              {s.recommendations.map((rec) => (
                <li
                  key={rec.id}
                  className="break-inside-avoid rounded-lg border border-line bg-canvas/40 p-4 print:bg-transparent"
                >
                  <p className="text-ui font-semibold text-ink">{rec.title}</p>
                  <p className="mt-1 text-caption text-ink-muted">
                    {label(rec.category)} · {rec.priority} priority · {rec.effort} effort ·{" "}
                    {label(rec.status)} · confidence {Math.round(rec.confidence * 100)}%
                  </p>
                  <div className="mt-3 space-y-3 border-t border-line pt-3">
                    <p className="text-ui leading-relaxed text-ink-variant">
                      <span className="font-semibold text-ink">Observed: </span>
                      {rec.observedFact}
                    </p>
                    <ul className="list-disc space-y-1 pl-5 text-ui leading-relaxed text-ink-variant">
                      {rec.suggestedActions.map((a) => (
                        <li key={a}>{a}</li>
                      ))}
                    </ul>
                    <p className="rounded-md bg-white px-3 py-2 text-caption leading-relaxed text-ink-muted">
                      <span className="font-semibold text-ink-variant">Uncertainty: </span>
                      {rec.uncertainty}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Section>
      )}

      <Section title="Limitations">
        <ul className="list-disc space-y-1.5 pl-5 text-ui leading-relaxed text-ink-muted">
          {s.limitations.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </Section>
    </article>
  );
}
