import { Check } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Container, Section, SectionHead } from "./section";

type Plan = {
  name: string;
  price: string;
  note: string;
  featured?: boolean;
  cta: { label: string; href: string };
  features: string[];
};

const PLANS: Plan[] = [
  {
    name: "Free audit",
    price: "Free",
    note: "One business, one run",
    cta: { label: "Start for Free", href: "/sign-up" },
    features: [
      "One business profile",
      "10 approved prompts",
      "4 provider adapters",
      "Mention, recommendation and citation readout",
      "Sample size shown on every figure",
    ],
  },
  {
    name: "Workspace",
    price: "Contact us",
    note: "For a team tracking more than one brand",
    featured: true,
    cta: { label: "Talk to us", href: "/contact" },
    features: [
      "Multiple businesses and brands",
      "Scheduled monitoring runs",
      "Competitor tracking and discovery",
      "Evidence-backed recommendations",
      "Frozen reports, export to PDF, CSV and JSON",
      "Usage and cost per workspace",
    ],
  },
  {
    name: "Enterprise",
    price: "Custom",
    note: "Controls for larger teams",
    cta: { label: "Contact sales", href: "/contact" },
    features: [
      "Owner, admin, analyst and viewer roles",
      "Row Level Security on every record",
      "Audit log of workspace changes",
      "Custom usage budgets and limits",
      "Onboarding and prompt design support",
    ],
  },
];

/**
 * Plans. There is no billing code in the project yet, so no price is invented:
 * the free audit is real, the other two ask for a conversation.
 */
export function Pricing({ compact = false }: { compact?: boolean }) {
  return (
    <Section id="pricing" className={cn(compact && "pt-0")}>
      <Container>
        <SectionHead
          eyebrow="Plans"
          title="Start with a free audit"
          description="The first readout costs nothing. Paid plans add more brands, scheduled runs and reporting."
        />

        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          {PLANS.map((plan) => (
            <article
              key={plan.name}
              className={cn(
                "relative flex flex-col gap-5 rounded-xl p-5 sm:p-6",
                plan.featured ? "border border-brand/30 bg-white shadow-brand" : "glass",
              )}
            >
              {plan.featured && (
                <span className="absolute -top-3 left-5 rounded-full bg-brand px-2.5 py-0.5 text-micro font-bold tracking-[0.1em] text-on-brand uppercase">
                  For teams
                </span>
              )}

              <div className="flex flex-col gap-1">
                <h3 className="text-title font-bold tracking-[-0.01em] text-ink">{plan.name}</h3>
                <div className="flex items-baseline gap-1">
                  <span className="text-[2rem] leading-none font-bold tracking-[-0.03em] text-ink">
                    {plan.price}
                  </span>
                </div>
                <p className="font-body text-caption text-ink-variant">{plan.note}</p>
              </div>

              <ul className="flex flex-col gap-2.5">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2">
                    <Check
                      aria-hidden
                      className={cn(
                        "mt-0.5 size-3.5 shrink-0",
                        plan.featured ? "text-brand" : "text-ink-muted",
                      )}
                      strokeWidth={3}
                    />
                    <span className="font-body text-caption leading-relaxed text-ink-variant">
                      {feature}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-auto flex flex-col gap-2 pt-2">
                {plan.featured ? (
                  <Button asChild size="lg" className="w-full">
                    <Link href={plan.cta.href}>{plan.cta.label}</Link>
                  </Button>
                ) : (
                  <Button asChild variant="secondary" size="lg" className="w-full">
                    <Link href={plan.cta.href}>{plan.cta.label}</Link>
                  </Button>
                )}
                <Link
                  href="/pricing"
                  className="text-center font-body text-caption font-semibold text-ink-muted underline-offset-4 hover:text-ink hover:underline"
                >
                  See what is included
                </Link>
              </div>
            </article>
          ))}
        </div>

        <p className="mt-5 text-center font-body text-micro text-ink-muted">
          Billing is not part of this build yet. The free audit runs on the same pipeline as a paid
          workspace.
        </p>
      </Container>
    </Section>
  );
}
