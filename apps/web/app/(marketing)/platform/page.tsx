import type { Metadata } from "next";
import { Capabilities } from "@/components/marketing/capabilities";
import { FinalCta } from "@/components/marketing/final-cta";
import { HowItWorks } from "@/components/marketing/how-it-works";
import { FeatureGrid, PageHero } from "@/components/marketing/page-shell";
import { ProductPreview } from "@/components/marketing/product-preview";
import { Container, Section, SectionHead } from "@/components/marketing/section";

export const metadata: Metadata = {
  title: "Platform",
  description:
    "Monitoring, prompt intelligence, citation analysis and evidence-backed recommendations in one workspace.",
};

const PILLARS = [
  {
    title: "AI visibility monitoring",
    body: "Run approved prompts across every model, separately, on a schedule. Raw answers, citations, modes and timestamps are stored before any number is calculated.",
  },
  {
    title: "Prompt intelligence",
    body: "Generate, review and version the buyer questions that matter. Each prompt keeps its own history, so a change in answers is never confused with a change in the question.",
  },
  {
    title: "Citation and source analysis",
    body: "See which pages earn the mention, which competitor pages take it, and where your own content is missing from the sources AI trusts.",
  },
  {
    title: "Competitor intelligence",
    body: "Track named competitors in the same answers. Share of voice, recommendation rate and sentiment stay separate so none of them can hide behind the others.",
  },
  {
    title: "Recommendation engine",
    body: "Every recommendation states the observed fact, the inference, the suggested action, the confidence and the evidence attached to it.",
  },
  {
    title: "Reports that freeze",
    body: "A report keeps the numbers it had when it was generated. New monitoring never rewrites a report you already sent.",
  },
] as const;

export default function PlatformPage() {
  return (
    <>
      <PageHero
        eyebrow="Platform"
        title="See it. Prove it. Fix it."
        description="One workspace for AI visibility, prompt intelligence, citations and the next action, with the evidence kept beside every figure."
        primary={{ href: "/sign-up", label: "Get Free Audit (10m)" }}
        secondary={{ href: "/contact", label: "Book a Demo" }}
      />

      <Section id="platform">
        <Container>
          <SectionHead
            eyebrow="What is inside"
            title="Six surfaces, one dataset"
            description="Nothing here is a separate product. Every view reads the same recorded answers."
          />
          <div className="mt-8">
            <FeatureGrid items={PILLARS} />
          </div>
        </Container>
      </Section>

      <Capabilities />

      <Section id="prompts">
        <Container>
          <div className="grid gap-8 lg:grid-cols-2">
            <div className="rounded-xl border border-line bg-white p-6 shadow-soft">
              <h2 className="text-h3 font-bold tracking-[-0.02em] text-ink">Prompt library</h2>
              <p className="mt-3 font-body text-ui leading-relaxed text-ink-variant">
                Prompts are grouped by buyer stage: discovery, comparison, pricing and location.
                Each one carries its version, its category and the runs it has produced.
              </p>
              <ul className="mt-4 flex flex-col gap-2">
                {["Discovery", "Comparison", "Pricing", "Location", "Brand reassurance"].map(
                  (stage) => (
                    <li
                      key={stage}
                      className="flex items-center justify-between rounded-lg border border-line bg-canvas/60 px-3 py-2 font-body text-caption text-ink-variant"
                    >
                      {stage}
                      <span className="text-micro text-ink-muted">versioned</span>
                    </li>
                  ),
                )}
              </ul>
            </div>
            <div id="agents" className="rounded-xl border border-line bg-white p-6 shadow-soft">
              <h2 className="text-h3 font-bold tracking-[-0.02em] text-ink">AI Strategist</h2>
              <p className="mt-3 font-body text-ui leading-relaxed text-ink-variant">
                Ask a plain-language question about your own data and get an answer that names the
                answers it used. No black-box score, no invented ranking.
              </p>
              <div className="mt-4 flex flex-col gap-2">
                <p className="w-fit rounded-lg bg-canvas px-3 py-2 font-body text-caption text-ink">
                  Why is the competitor cited on the pricing prompt?
                </p>
                <p className="ml-auto w-fit max-w-[92%] rounded-lg bg-brand-wash px-3 py-2 font-body text-caption text-ink">
                  They appear in 7 of 9 grounded answers. Their comparison page is the source in 5 of
                  them. Your pricing page is cited once.
                </p>
              </div>
            </div>
          </div>
        </Container>
      </Section>

      <div id="sources" className="scroll-mt-24" />
      <div id="runs" className="scroll-mt-24" />
      <div id="competitors" className="scroll-mt-24" />
      <ProductPreview />
      <HowItWorks />
      <FinalCta />
    </>
  );
}
