import type { Metadata } from "next";
import { FinalCta } from "@/components/marketing/final-cta";
import { Industries } from "@/components/marketing/industries";
import { PageHero } from "@/components/marketing/page-shell";
import { Container, Section, SectionHead } from "@/components/marketing/section";

export const metadata: Metadata = {
  title: "Industries",
  description:
    "AI visibility for software, CPG, e-commerce, finance, education, healthcare, travel, beauty, wellness and agencies.",
};

const NOTES = [
  {
    id: "software",
    title: "Software",
    body: "Buyers compare in AI before they book a demo. Evaluation prompts are where share of voice is won.",
  },
  {
    id: "finance",
    title: "Financial services",
    body: "Trust is the product. Citations from authoritative sources carry more weight than mentions.",
  },
  {
    id: "ecommerce",
    title: "E-commerce",
    body: "AI is the new shelf. Product pages need clean structure and accurate prices to be named.",
  },
  {
    id: "agencies",
    title: "Agencies",
    body: "Run each client in its own workspace, with reports that freeze and evidence that survives a review.",
  },
] as const;

export default function IndustriesPage() {
  return (
    <>
      <PageHero
        eyebrow="Industries"
        title="Wherever the decision starts with a question"
        description="Every sector asks AI something different. The method stays the same: record the answer, keep the evidence, fix the gap."
        primary={{ href: "/sign-up", label: "Get Free Audit (10m)" }}
        secondary={{ href: "/contact", label: "Talk to sales" }}
      />

      <Industries />

      <Section className="pt-0">
        <Container>
          <SectionHead
            align="left"
            eyebrow="Sector notes"
            title="What changes by industry"
            description="The measurement does not change. The prompts and the sources do."
          />
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {NOTES.map((note) => (
              <article
                key={note.id}
                id={note.id}
                className="rounded-xl border border-line bg-white p-5 shadow-soft"
              >
                <h3 className="text-lead font-semibold text-ink">{note.title}</h3>
                <p className="mt-2 font-body text-caption leading-relaxed text-ink-variant">
                  {note.body}
                </p>
              </article>
            ))}
          </div>
        </Container>
      </Section>

      <FinalCta />
    </>
  );
}
