"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Container, Panel, Section, SectionHead } from "./section";

const SURFACES = [
  {
    id: "visibility",
    tab: "Visibility",
    title: "AI visibility dashboard",
    lead: "The figures a leadership review asks for.",
    body: "Mention rate, recommendation rate, share of voice, top-three presence, average position and sentiment, each with the cohort and sample size attached.",
    points: [
      "Branded and non-branded prompts kept in separate cohorts",
      "Model only and web grounded results never merged",
      "Failed answers excluded from the denominator and still stored",
    ],
    note: "Every metric traces back to stored observations.",
    href: "/platform",
  },
  {
    id: "prompts",
    tab: "Prompts",
    title: "Prompt library",
    lead: "The buyer questions you actually measure.",
    body: "Generate prompts by category, review them, then approve the ones that go into a run. Each prompt keeps its version history.",
    points: [
      "12 prompt categories, from discovery to reputation",
      "Draft, approved and archived states",
      "Generated prompts carry their source and confidence",
    ],
    note: "A change in answers is never confused with a change in the question.",
    href: "/platform#prompts",
  },
  {
    id: "monitoring",
    tab: "Monitoring",
    title: "Monitoring runs",
    lead: "Repeated measurement on a schedule.",
    body: "A run calls each provider, stores the raw answer, then classifies it. Queued, running, failed and cancelled runs all appear in the app.",
    points: [
      "One job per run, executed by the worker through BullMQ",
      "Retries with backoff and idempotency keys",
      "Progress, attempts and errors visible while it runs",
    ],
    note: "The browser never waits on a provider call.",
    href: "/platform#runs",
  },
  {
    id: "sources",
    tab: "Sources",
    title: "Sources and citations",
    lead: "Who AI quotes when it answers.",
    body: "Every grounded answer keeps its citations. Sources are classified as your site, a competitor or a third party, so you can see which pages earn the mention.",
    points: [
      "Citation coverage for your domain",
      "Third-party coverage reported separately",
      "Citation analysis powered by Olostep",
    ],
    note: "A citation explains a source. It does not prove causation.",
    href: "/platform#sources",
  },
  {
    id: "competitors",
    tab: "Competitors",
    title: "Competitor intelligence",
    lead: "The same prompts, for everyone you track.",
    body: "Competitors are measured with the same prompts, providers and settings as your business. Discovery suggests names with the search signals behind each one.",
    points: [
      "Review suggested competitors before tracking them",
      "Share of voice across tracked entities in one answer",
      "Competitor overlap and co-occurrence",
    ],
    note: "A suggested competitor cannot enter a report until you approve it.",
    href: "/platform#competitors",
  },
  {
    id: "recommendations",
    tab: "Recommendations",
    title: "Evidence-backed recommendations",
    lead: "The next action, with its evidence.",
    body: "The strategist states the observed fact, the inference, the suggested action, the priority, the effort and the confidence. You approve, dismiss or complete each one.",
    points: [
      "Every recommendation links the observations behind it",
      "Status history kept for review",
      "No advice without a recorded answer",
    ],
    note: "Nothing is published to your site automatically.",
    href: "/platform#agents",
  },
] as const;

export function HowItWorks() {
  const [active, setActive] = useState<string>(SURFACES[0].id);
  const surface = SURFACES.find((item) => item.id === active) ?? SURFACES[0];

  return (
    <Section id="how" className="scroll-mt-24">
      <Container>
        <SectionHead
          eyebrow="Inside the platform"
          title={
            <>
              How Teams Use promptRank
              <br className="hidden sm:block" /> for AI Search
            </>
          }
          description="Six surfaces over one record. Each one answers a question your team is measured on."
        />

        <div
          role="tablist"
          aria-label="Platform surfaces"
          className="mx-auto mt-9 flex max-w-4xl flex-wrap items-center justify-center gap-1.5 rounded-xl border border-line bg-white/70 p-1.5"
        >
          {SURFACES.map((item) => {
            const selected = item.id === surface.id;
            return (
              <button
                key={item.id}
                role="tab"
                type="button"
                id={`surface-tab-${item.id}`}
                aria-selected={selected}
                aria-controls={`surface-panel-${item.id}`}
                onClick={() => setActive(item.id)}
                className={cn(
                  "rounded-lg px-3.5 py-2 text-ui font-medium transition-colors duration-200",
                  selected
                    ? "bg-ink text-canvas shadow-soft"
                    : "text-ink-variant hover:bg-ink/[0.05] hover:text-ink",
                )}
              >
                {item.tab}
              </button>
            );
          })}
        </div>

        <div
          key={surface.id}
          role="tabpanel"
          id={`surface-panel-${surface.id}`}
          aria-labelledby={`surface-tab-${surface.id}`}
          className="mt-8 animate-[industryFadeIn_240ms_ease-out]"
        >
          <Panel className="grid gap-6 p-4 sm:p-6 lg:grid-cols-[1.25fr_1fr] lg:gap-10">
            <div className="flex flex-col gap-4 rounded-xl border border-line bg-white/75 p-5 sm:p-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-brand-wash px-2.5 py-1 text-micro font-bold tracking-[0.1em] text-brand uppercase">
                  {surface.tab}
                </span>
                <span className="font-body text-caption text-ink-muted">
                  {SURFACES.findIndex((item) => item.id === surface.id) + 1} of {SURFACES.length}
                </span>
              </div>
              <h3 className="text-h2-sm font-bold tracking-[-0.02em] text-ink">{surface.title}</h3>
              <p className="font-body text-lead leading-relaxed text-ink">{surface.lead}</p>
              <p className="font-body text-ui leading-relaxed text-ink-variant">{surface.body}</p>

              <ul className="mt-1 flex flex-col gap-2.5">
                {surface.points.map((point) => (
                  <li key={point} className="flex items-start gap-2.5">
                    <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-brand/12 text-brand">
                      <Check aria-hidden className="size-2.5" strokeWidth={3} />
                    </span>
                    <span className="font-body text-ui leading-relaxed text-ink-variant">
                      {point}
                    </span>
                  </li>
                ))}
              </ul>

              <Link
                href={surface.href}
                className="mt-1 inline-flex w-fit items-center gap-1.5 text-ui font-semibold text-brand underline-offset-4 hover:underline"
              >
                See how it works
              </Link>
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-3 rounded-xl border border-line bg-canvas/70 p-5">
                <span className="text-micro font-bold tracking-[0.1em] text-ink-muted uppercase">
                  Why this matters
                </span>
                <p className="font-body text-ui leading-relaxed text-ink">{surface.note}</p>
              </div>

              <div className="flex flex-1 flex-col gap-3 rounded-xl border border-line bg-canvas/70 p-5">
                <span className="text-micro font-bold tracking-[0.1em] text-ink-muted uppercase">
                  Recorded for each answer
                </span>
                <ul className="flex flex-col divide-y divide-line/70">
                  {[
                    "Provider, model and testing mode",
                    "Prompt text and its version",
                    "Raw answer and its citations",
                    "Token usage, latency and status",
                    "Timestamp and configuration",
                  ].map((field) => (
                    <li
                      key={field}
                      className="flex items-center gap-2 py-2 first:pt-0 last:pb-0 font-body text-caption text-ink-variant"
                    >
                      <span className="size-1 shrink-0 rounded-full bg-brand" aria-hidden />
                      {field}
                    </li>
                  ))}
                </ul>
                <p className="mt-auto border-t border-line pt-3 font-body text-micro leading-relaxed text-ink-muted">
                  Stored before any figure is calculated.
                </p>
              </div>
            </div>
          </Panel>
        </div>
      </Container>
    </Section>
  );
}
