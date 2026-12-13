import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Faq } from "@/components/marketing/faq";
import { FinalCta } from "@/components/marketing/final-cta";
import { PageHero } from "@/components/marketing/page-shell";
import { Container, Section, SectionHead } from "@/components/marketing/section";

export const metadata: Metadata = {
  title: "Resources",
  description: "Plain guides to AEO, GEO, AI citations and the evidence behind AI visibility.",
};

const GUIDES = [
  {
    id: "aeo",
    title: "What is AEO?",
    body: "Answer Engine Optimization in plain terms: what changes when a machine writes the answer, and what stays the same.",
    read: "6 min",
  },
  {
    id: "geo",
    title: "GEO, measured",
    body: "How to track generative engine visibility without pretending a single prompt speaks for every buyer.",
    read: "8 min",
  },
  {
    id: "chatgpt",
    title: "Getting cited by ChatGPT",
    body: "Crawler access, structure, and third-party sources: the three levers you can actually control.",
    read: "7 min",
  },
  {
    id: "sample",
    title: "Sample size, honestly",
    body: "Why a 48-answer readout and a 4,800-answer readout should never be presented the same way.",
    read: "5 min",
  },
  {
    id: "citations",
    title: "Reading a citation graph",
    body: "Find the pages AI trusts in your category, then work out which of them you can earn.",
    read: "9 min",
  },
  {
    id: "brief",
    title: "The AEO content brief",
    body: "A template that starts from an observed gap instead of a keyword list.",
    read: "6 min",
  },
] as const;

export default function ResourcesPage() {
  return (
    <>
      <PageHero
        eyebrow="Resources"
        title="Everything we know, written down"
        description="No gated PDFs. These guides explain the method, the limits and the work that moves a number."
      />

      <Section>
        <Container>
          <SectionHead
            align="left"
            eyebrow="Guides"
            title="Start with the question you have"
            description="Each guide is a single idea, kept short."
          />
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {GUIDES.map((guide) => (
              <article
                key={guide.id}
                id={guide.id}
                className="glass flex flex-col gap-3 rounded-xl p-5 transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full border border-line bg-white/70 px-2.5 py-0.5 text-micro font-bold tracking-[0.08em] text-ink-muted uppercase">
                    Guide
                  </span>
                  <span className="font-body text-micro text-ink-muted">{guide.read}</span>
                </div>
                <h3 className="text-lead font-semibold text-ink">{guide.title}</h3>
                <p className="font-body text-caption leading-relaxed text-ink-variant">
                  {guide.body}
                </p>
                <Link
                  href="/resources"
                  className="mt-auto inline-flex items-center gap-1.5 text-caption font-semibold text-brand underline-offset-4 hover:underline"
                >
                  Read the guide
                  <ArrowUpRight aria-hidden className="size-3.5" />
                </Link>
              </article>
            ))}
          </div>
          <p className="mt-5 font-body text-micro text-ink-muted">
            These titles are placeholders. The article pages are not built yet.
          </p>
        </Container>
      </Section>

      <Faq />
      <FinalCta />
    </>
  );
}
