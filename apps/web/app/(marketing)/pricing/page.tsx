import type { Metadata } from "next";
import Link from "next/link";
import { Faq } from "@/components/marketing/faq";
import { FinalCta } from "@/components/marketing/final-cta";
import { PageHero } from "@/components/marketing/page-shell";
import { Pricing } from "@/components/marketing/pricing";
import { Container, Section } from "@/components/marketing/section";
import { Table, TBody, TD, TH, THead, TR, TableShell } from "@/components/ui/table";

export const metadata: Metadata = {
  title: "Plans",
  description:
    "Start with a free audit. Paid workspaces add more brands, scheduled runs, competitors and reports.",
};

const ROWS = [
  { feature: "Businesses", free: "1", workspace: "Several", enterprise: "Custom" },
  { feature: "Provider adapters", free: "3", workspace: "3", enterprise: "3" },
  { feature: "Prompts", free: "10", workspace: "Unlimited", enterprise: "Unlimited" },
  { feature: "Scheduled runs", free: "No", workspace: "Yes", enterprise: "Yes" },
  { feature: "Competitors", free: "No", workspace: "Yes", enterprise: "Yes" },
  { feature: "Recommendations", free: "Readout only", workspace: "Yes", enterprise: "Yes" },
  {
    feature: "Reports and export",
    free: "No",
    workspace: "PDF, CSV, JSON",
    enterprise: "PDF, CSV, JSON",
  },
  { feature: "Roles", free: "Owner", workspace: "All four", enterprise: "All four" },
  { feature: "Row Level Security", free: "Yes", workspace: "Yes", enterprise: "Yes" },
  { feature: "Audit log", free: "No", workspace: "Yes", enterprise: "Yes" },
  { feature: "Usage budgets", free: "Default", workspace: "Configurable", enterprise: "Custom" },
] as const;

export default function PricingPage() {
  return (
    <>
      <PageHero
        eyebrow="Plans"
        title="Start with the free audit"
        description="The first readout costs nothing. It runs the same pipeline as a paid workspace: prompts, provider answers, Olostep sources and the metrics."
        primary={{ href: "/sign-up", label: "Start for Free" }}
        secondary={{ href: "/contact", label: "Talk to us" }}
      />

      <Pricing />

      <Section className="pt-0">
        <Container>
          <h2 className="text-h2-sm font-bold tracking-[-0.02em] text-ink">
            What each plan includes
          </h2>
          <p className="mt-2 max-w-2xl font-body text-ui text-ink-muted">
            Billing is not built yet. These rows describe the features that exist in the app today.
          </p>
          <TableShell className="mt-6">
            <Table>
              <THead>
                <TR>
                  <TH>Feature</TH>
                  <TH>Free audit</TH>
                  <TH>Workspace</TH>
                  <TH>Enterprise</TH>
                </TR>
              </THead>
              <TBody>
                {ROWS.map((row) => (
                  <TR key={row.feature}>
                    <TD className="font-medium text-ink">{row.feature}</TD>
                    <TD>{row.free}</TD>
                    <TD>{row.workspace}</TD>
                    <TD>{row.enterprise}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </TableShell>
          <p className="mt-4 font-body text-micro text-ink-muted">
            Need a specific limit or control?{" "}
            <Link
              href="/contact"
              className="font-semibold text-brand underline-offset-4 hover:underline"
            >
              Ask us
            </Link>
            .
          </p>
        </Container>
      </Section>

      <Faq />
      <FinalCta />
    </>
  );
}
