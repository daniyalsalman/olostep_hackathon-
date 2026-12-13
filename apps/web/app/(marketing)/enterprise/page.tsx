import type { Metadata } from "next";
import { FinalCta } from "@/components/marketing/final-cta";
import { FeatureGrid, PageHero } from "@/components/marketing/page-shell";
import { Pricing } from "@/components/marketing/pricing";
import { Container, Section, SectionHead } from "@/components/marketing/section";

export const metadata: Metadata = {
  title: "Enterprise",
  description:
    "Multi-brand AI visibility with workspace roles, Row Level Security, an audit log and per-workspace usage limits.",
};

const CAPABILITIES = [
  {
    title: "Many brands, one login",
    body: "A workspace holds many businesses. Each business has its own profile, prompts, competitors and monitoring history.",
  },
  {
    title: "Roles that mean something",
    body: "Owner, admin, analyst and viewer. Permissions are checked on the server, not only hidden in the interface.",
  },
  {
    title: "Tenant isolation in the database",
    body: "Row Level Security policies scope every business record to its workspace. A server check runs again before each write.",
  },
  {
    title: "An audit trail",
    body: "Workspace changes and job activity are recorded, so a reviewer can see who changed what and when.",
  },
  {
    title: "Usage and cost per workspace",
    body: "Token and Olostep usage are recorded per job. Budgets and per-run limits stop a run before it starts.",
  },
  {
    title: "Reports that do not move",
    body: "A report keeps the figures it had when it was generated, then exports as PDF, CSV or JSON.",
  },
] as const;

export default function EnterprisePage() {
  return (
    <>
      <PageHero
        eyebrow="Enterprise"
        title="AI visibility with the controls a review asks for"
        description="Evidence for every figure, isolation for every brand, and a record of who changed what."
        primary={{ href: "/contact", label: "Contact sales" }}
        secondary={{ href: "/security", label: "Security overview" }}
      />

      <Section>
        <Container>
          <SectionHead
            eyebrow="Built for teams"
            title="What a larger team gets"
            description="The parts that matter once more than one brand, reviewer or budget is involved."
          />
          <div className="mt-8">
            <FeatureGrid items={CAPABILITIES} />
          </div>
        </Container>
      </Section>

      <Section tone="raised">
        <Container>
          <div className="grid gap-8 lg:grid-cols-3">
            {[
              {
                stat: "3",
                label: "adapters shipped",
                body: "OpenAI, Anthropic and Gemini ship today. Perplexity sits behind the same provider interface.",
              },
              {
                stat: "2",
                label: "testing modes",
                body: "Model only and web grounded, stored separately and never merged.",
              },
              {
                stat: "0",
                label: "invented rankings",
                body: "A position is shown only when an answer states an order.",
              },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-line bg-white p-6">
                <p className="tabular text-[2.5rem] leading-none font-bold tracking-[-0.03em] text-ink">
                  {item.stat}
                </p>
                <p className="mt-2 text-ui font-semibold text-ink">{item.label}</p>
                <p className="mt-2 font-body text-caption leading-relaxed text-ink-muted">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </Container>
      </Section>

      <Pricing compact />
      <FinalCta />
    </>
  );
}
