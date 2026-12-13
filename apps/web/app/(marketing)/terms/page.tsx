import type { Metadata } from "next";
import { PageHero, Prose } from "@/components/marketing/page-shell";
import { Container, Section } from "@/components/marketing/section";

export const metadata: Metadata = { title: "Terms" };

const SECTIONS = [
  {
    heading: "The service",
    paragraphs: [
      "promptRank records responses from third-party AI providers and reports what it observed. It does not control what those providers answer, and it does not guarantee a ranking, mention or citation.",
    ],
  },
  {
    heading: "Your account",
    paragraphs: [
      "You are responsible for the accuracy of the business information you enter, for the prompts you approve, and for keeping your sign-in credentials secure.",
    ],
  },
  {
    heading: "Acceptable use",
    points: [
      "Do not use the service to attack, overload or scrape a third-party provider",
      "Do not attempt to access another workspace's data",
      "Do not resell provider output as your own model",
    ],
  },
  {
    heading: "Measurement limits",
    paragraphs: [
      "Results reflect API observations under documented test conditions. Consumer-facing applications may differ because of personalisation, account state and silent model updates. Figures always carry their sample size.",
    ],
  },
  {
    heading: "Placeholder notice",
    paragraphs: [
      "This page is template text for the interface design. Replace it with terms reviewed by your own counsel before launch.",
    ],
  },
] as const;

export default function TermsPage() {
  return (
    <>
      <PageHero
        eyebrow="Legal"
        title="Terms"
        description="The short version: we measure what a provider answered, and we do not promise what it will answer next."
      />
      <Section>
        <Container>
          <Prose sections={SECTIONS} />
        </Container>
      </Section>
    </>
  );
}
