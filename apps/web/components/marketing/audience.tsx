import { Container, Section } from "./section";

const FACTS = [
  {
    value: "3",
    label: "adapters shipped",
    note: "OpenAI, Anthropic, Gemini. Perplexity uses the same interface.",
  },
  { value: "2", label: "testing modes", note: "Model only and web grounded, never merged" },
  { value: "11", label: "metrics", note: "Each with its own denominator and sample size" },
  { value: "7", label: "Olostep capabilities", note: "Maps, crawls, scrapes, searches and more" },
] as const;

/**
 * Trust strip. It states coverage from `packages/shared` and
 * docs/MEASUREMENT_METHODOLOGY.md instead of customer logos.
 */
export function Audience() {
  return (
    <Section className="pt-10 pb-12 sm:pt-12 sm:pb-14">
      <Container>
        <p className="text-center font-body text-caption font-semibold tracking-[0.14em] text-ink-muted uppercase">
          What the platform measures today
        </p>
        <div className="mt-6 grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {FACTS.map((fact) => (
            <div key={fact.label} className="flex flex-col gap-1 bg-canvas px-5 py-5">
              <span className="tabular text-[2rem] leading-none font-bold tracking-[-0.03em] text-ink">
                {fact.value}
              </span>
              <span className="text-ui font-semibold text-ink">{fact.label}</span>
              <span className="font-body text-caption leading-relaxed text-ink-muted">
                {fact.note}
              </span>
            </div>
          ))}
        </div>
      </Container>
    </Section>
  );
}
