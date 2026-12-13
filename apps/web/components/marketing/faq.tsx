import { Container, Section, SectionHead } from "./section";

const QUESTIONS = [
  {
    q: "What is Answer Engine Optimization (AEO)?",
    a: "AEO is the work of appearing in AI generated answers, not only in ranked links. On promptRank it means measuring which prompts name your business, which recommend it, and which cite your pages.",
  },
  {
    q: "How is AI Search different from a search results page?",
    a: "A search page lists links. An AI answer writes one response and often ends the visit. Visibility depends on being mentioned and recommended in that text, and on the sources the model used.",
  },
  {
    q: "What does promptRank do?",
    a: "It records provider answers to approved prompts, keeps the citations and usage, and calculates mention rate, recommendation rate, share of voice, top-three presence, citation coverage and sentiment. Every figure links back to the answer that produced it.",
  },
  {
    q: "Which AI providers are recorded?",
    a: "OpenAI, Anthropic and Gemini have direct adapters today. Perplexity sits behind the same provider interface. Each provider, model and testing mode is stored and reported separately.",
  },
  {
    q: "How does Olostep fit in?",
    a: "Olostep is the web intelligence layer. It maps and crawls business sites, scrapes page text, searches for sources, returns source backed answers, processes URL batches and monitors pages for change. Every web fact in the app comes from Olostep.",
  },
  {
    q: "Is a mention the same as a recommendation?",
    a: "No. A mention means the business appears in the answer. A recommendation means the answer explicitly recommends it. Shortlists are counted separately again, so a passing reference never inflates the headline.",
  },
  {
    q: "How many prompts do I need?",
    a: "Enough to cover the decisions you care about. Most teams start with 10 to 20 approved prompts across discovery, comparison, pricing and location. The default is one answer per prompt, provider and mode, with two or three repetitions available for important questions.",
  },
  {
    q: "Do you keep the raw answers?",
    a: "Yes. Answer text, citations, model, testing mode, token usage, latency and timestamp are stored before classification. A failed call is stored too, and excluded from the denominator.",
  },
  {
    q: "Can I export the numbers?",
    a: "Reports freeze when they are generated and export as PDF, CSV or JSON. Later monitoring cannot change a report you already sent.",
  },
  {
    q: "Does this show what every consumer sees?",
    a: "No. promptRank records API responses under documented conditions. Logged in sessions, personalisation and silent model updates sit outside what any external tool can observe. The dashboard says so on every screen.",
  },
  {
    q: "How are competitors measured?",
    a: "With exactly the same prompts, providers, modes and settings as your business. Suggested competitors stay in a review queue until you approve them.",
  },
  {
    q: "Do you publish a single AI visibility score?",
    a: "Not yet. A composite score is deferred until the component metrics are validated. Today you see the separate figures, each with its own sample size.",
  },
] as const;

export function Faq() {
  return (
    <Section id="faq" tone="raised">
      <Container>
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <SectionHead
              align="left"
              eyebrow="FAQ"
              title="FAQ"
              description="Short answers about what the platform records, where Olostep fits, and what the numbers cannot tell you."
            />
          </div>

          <div className="flex flex-col gap-2">
            {QUESTIONS.map((item) => (
              <details
                key={item.q}
                className="group rounded-lg border border-line bg-white [&_summary::-webkit-details-marker]:hidden"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-3.5 font-body text-ui font-semibold text-ink transition-colors hover:text-brand">
                  {item.q}
                  <span
                    aria-hidden
                    className="grid size-6 shrink-0 place-items-center rounded-full border border-line text-ink-muted transition-transform duration-200 group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="px-4 pb-4 font-body text-caption leading-relaxed text-ink-variant">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </div>
      </Container>
    </Section>
  );
}
