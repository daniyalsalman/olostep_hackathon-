"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Container, Section, SectionHead } from "./section";

const METRICS = [
  {
    id: "mention",
    label: "Mention rate",
    stat: "mention rate",
    definition: "Answers that mention the business, divided by valid answers.",
    note: "A pass is a mention, not a recommendation.",
  },
  {
    id: "recommendation",
    label: "Recommendation",
    stat: "recommendation rate",
    definition: "Answers where the business is explicitly recommended.",
    note: "Shortlists are shown beside this figure, never added to it.",
  },
  {
    id: "sov",
    label: "Share of voice",
    stat: "share of voice",
    definition: "Target mentions over all tracked entity mentions in the same answers.",
    note: "Each entity counts at most once per answer.",
  },
  {
    id: "top3",
    label: "Top-three",
    stat: "top-three presence",
    definition: "Answers with the business at position three or better in an ordered list.",
    note: "A position exists only when the answer states an order.",
  },
  {
    id: "citations",
    label: "Citations",
    stat: "citation coverage",
    definition: "Grounded answers that cite your domain.",
    note: "Third-party coverage is reported separately.",
  },
  {
    id: "sentiment",
    label: "Sentiment",
    stat: "sentiment mix",
    definition: "Positive, neutral, negative and mixed, among confirmed mentions.",
    note: "Sentiment is stored apart from recommendation status.",
  },
] as const;

/**
 * Metrics section. Definitions follow docs/MEASUREMENT_METHODOLOGY.md; no
 * invented industry numbers appear here.
 */
export function Industries() {
  const [active, setActive] = useState<string>(METRICS[0].id);
  const selected = METRICS.find((item) => item.id === active) ?? METRICS[0];

  return (
    <Section id="industries">
      <Container>
        <SectionHead
          eyebrow="Metrics you can defend"
          title={
            <>
              What the dashboard
              <br className="hidden sm:block" /> actually measures
            </>
          }
          description="Six figures cover most reviews. Each one names its denominator, its cohort and its sample size in the app."
        />

        <div className="mt-8 flex flex-wrap justify-center gap-1.5">
          {METRICS.map((item) => {
            const isActive = item.id === selected.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActive(item.id)}
                aria-pressed={isActive}
                className={cn(
                  "rounded-full border px-3 py-1.5 font-body text-caption transition-colors duration-200",
                  isActive
                    ? "border-ink bg-ink text-canvas"
                    : "border-line bg-white/70 text-ink-variant hover:border-line-strong hover:text-ink",
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="mt-8 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="glass flex flex-col gap-3 rounded-xl p-5 sm:p-6">
            <span className="text-micro font-bold tracking-[0.1em] text-ink-muted uppercase">
              Definition
            </span>
            <h3 className="text-h3 font-bold tracking-[-0.02em] text-ink">
              {selected.label}
            </h3>
            <p className="font-body text-lead leading-relaxed text-ink-variant">
              {selected.definition}
            </p>
            <p className="font-body text-caption leading-relaxed text-ink-muted">{selected.note}</p>
          </div>

          <div className="flex flex-col gap-3">
            {[
              {
                title: "The denominator is valid answers",
                body: "Failed calls are excluded and still stored. Partial answers are tracked apart.",
              },
              {
                title: "Cohorts never merge",
                body: "Branded and non-branded prompts, model only and grounded modes, stay separate.",
              },
              {
                title: "Sample size is visible",
                body: "A readout built on 48 answers never looks like one built on 4,800.",
              },
            ].map((item) => (
              <div key={item.title} className="rounded-xl border border-line bg-white p-4">
                <p className="text-ui font-semibold text-ink">{item.title}</p>
                <p className="mt-1 font-body text-caption leading-relaxed text-ink-muted">
                  {item.body}
                </p>
              </div>
            ))}
            <Link
              href="/resources#sample"
              className="inline-flex items-center gap-1.5 px-1 text-ui font-semibold text-brand underline-offset-4 hover:underline"
            >
              Read the measurement rules
              <ArrowUpRight aria-hidden className="size-3.5" />
            </Link>
          </div>
        </div>

        <p className="mt-5 text-center font-body text-micro text-ink-muted">
          Definitions match `docs/MEASUREMENT_METHODOLOGY.md` and `packages/shared/src/enums.ts`.
        </p>
      </Container>
    </Section>
  );
}
