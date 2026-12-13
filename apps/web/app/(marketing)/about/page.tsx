import type { Metadata } from "next";
import { Advisory } from "@/components/marketing/advisory";
import { FinalCta } from "@/components/marketing/final-cta";
import { PageHero } from "@/components/marketing/page-shell";
import { Container, Section, SectionHead } from "@/components/marketing/section";

export const metadata: Metadata = {
  title: "About",
  description:
    "Why promptRank measures AI visibility with evidence, sample sizes and the limits stated up front.",
};

const PRINCIPLES = [
  {
    title: "Evidence over decoration",
    body: "Every number carries its sample size. If we cannot show the answer behind a figure, we do not show the figure.",
  },
  {
    title: "One accent, four ink levels",
    body: "A calm interface is easier to audit. Colour marks action and status, never decoration.",
  },
  {
    title: "State the limit",
    body: "API answers are not every consumer's screen. Personalisation, logins and silent model updates stay out of the data.",
  },
  {
    title: "Build in phases",
    body: "A reliable product grows one measured capability at a time. We do not ship a screen for a feature that does not work.",
  },
] as const;

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="About"
        title="A measuring instrument, not a hype machine"
        description="promptRank exists because brands are now described by machines, and most teams have no record of what those machines said."
        primary={{ href: "/contact", label: "Talk to us" }}
        secondary={{ href: "/platform", label: "See the platform" }}
      />

      <Section>
        <Container>
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <SectionHead
                align="left"
                eyebrow="Why we built it"
                title="The answer became the front page"
                description="Search gave you a rank and a click. AI gives you a sentence with no click, and no report."
              />
            </div>
            <div className="flex flex-col gap-4 font-body text-lead leading-relaxed text-ink-variant">
              <p>
                A marketing team can see its rankings, its traffic and its ad spend. It cannot see
                the sentence ChatGPT wrote about it this morning, or the source Gemini used instead
                of its own pricing page.
              </p>
              <p>
                promptRank records those answers on a schedule, keeps the raw text and citations,
                and turns them into figures a team can defend. The method is deliberately dull: ask
                an approved question, record the answer, classify it, keep the evidence.
              </p>
              <p>
                Everything else, the dashboard, the reports, the recommendations, is a view over
                that record.
              </p>
            </div>
          </div>

          <div className="mt-12 grid gap-3 sm:grid-cols-2">
            {PRINCIPLES.map((item) => (
              <article key={item.title} className="rounded-xl border border-line bg-white p-5">
                <h3 className="text-lead font-semibold text-ink">{item.title}</h3>
                <p className="mt-2 font-body text-caption leading-relaxed text-ink-variant">
                  {item.body}
                </p>
              </article>
            ))}
          </div>
        </Container>
      </Section>

      <Advisory />
      <FinalCta />
    </>
  );
}
