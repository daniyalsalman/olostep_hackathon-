import type { Metadata } from "next";
import { FinalCta } from "@/components/marketing/final-cta";
import { PageHero, Prose } from "@/components/marketing/page-shell";
import { Container, Section } from "@/components/marketing/section";

export const metadata: Metadata = {
  title: "Security",
  description:
    "How promptRank isolates workspaces, stores provider answers and keeps keys server-side.",
};

const SECTIONS = [
  {
    heading: "Tenant isolation",
    paragraphs: [
      "Every business record belongs to a workspace. Row Level Security policies in PostgreSQL enforce that boundary, and every server action checks workspace membership again before it reads or writes.",
    ],
    points: [
      "Workspace ownership on all business data",
      "RLS as the last line, not the only line",
      "Role-based access for owners, admins and members",
    ],
  },
  {
    heading: "Secrets and provider keys",
    paragraphs: [
      "Olostep and model-provider keys are server-side only. No secret is exposed through a NEXT_PUBLIC_ variable, and no key or customer answer is written to application logs.",
    ],
    points: [
      "Secrets held in the hosting environment",
      "Provider calls made by the worker, never the browser",
      "Structured logs with identifiers, not payloads",
    ],
  },
  {
    heading: "Data you can trace",
    paragraphs: [
      "Raw answers, citations, model identifiers and timestamps are stored before classification. A figure in the dashboard can always be traced back to the answer that produced it.",
    ],
  },
  {
    heading: "What we do not claim",
    paragraphs: [
      "promptRank records API responses under documented conditions. It does not reproduce a logged-in consumer session, and it does not claim that one observation represents every user. Reports state the sample size and the testing mode.",
    ],
  },
] as const;

export default function SecurityPage() {
  return (
    <>
      <PageHero
        eyebrow="Security"
        title="Evidence needs a safe place to live"
        description="How workspaces are isolated, how provider data is stored, and what the platform deliberately does not do."
      />
      <Section>
        <Container>
          <Prose sections={SECTIONS} />
          <p className="mx-auto mt-10 max-w-3xl font-body text-micro text-ink-muted">
            This page describes the implemented architecture, not a certification. Add your own
            audit status before claiming compliance.
          </p>
        </Container>
      </Section>
      <FinalCta />
    </>
  );
}
