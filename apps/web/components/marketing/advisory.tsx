import { Database, Lock, Repeat, Scale } from "lucide-react";
import { Container, Section, SectionHead } from "./section";

const RULES = [
  {
    icon: Database,
    title: "Store the answer first",
    body: "The raw response, citations, model, mode, usage, latency and timestamp are saved before any classification runs.",
  },
  {
    icon: Scale,
    title: "Count levels apart",
    body: "Mention, recommendation and shortlist are different outcomes. They are never added together.",
  },
  {
    icon: Repeat,
    title: "Keep the cohort fixed",
    body: "Prompts, providers, modes and settings stay the same when periods are compared. A change in setup is flagged.",
  },
  {
    icon: Lock,
    title: "State the limit",
    body: "API answers are measurements under documented conditions. They are not what every consumer sees.",
  },
] as const;

const OLOSTEP_FACTS = [
  "Page discovery and crawling",
  "Page text extraction",
  "Source and citation lookup",
  "Site change monitoring",
] as const;

/**
 * Measurement rules section. It replaces the reference's advisory board with
 * the project's own method, then names Olostep as the web layer.
 */
export function Advisory() {
  return (
    <Section id="advisory" tone="raised">
      <Container>
        <SectionHead
          eyebrow="Method"
          title="How the record is kept"
          description="Four rules hold the whole product together. If a figure cannot be traced through them, it does not ship."
        />

        <div className="mt-10 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {RULES.map(({ icon: Icon, title, body }) => (
            <article
              key={title}
              className="flex flex-col gap-3 rounded-xl border border-line bg-white p-5 shadow-soft transition-transform duration-200 hover:-translate-y-0.5"
            >
              <span className="grid size-10 place-items-center rounded-lg bg-brand-wash text-brand">
                <Icon aria-hidden className="size-4" />
              </span>
              <h3 className="text-ui font-semibold text-ink">{title}</h3>
              <p className="font-body text-caption leading-relaxed text-ink-variant">{body}</p>
            </article>
          ))}
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
          <h3 className="text-h2-sm font-bold tracking-[-0.02em] text-ink">
            Olostep does the web work
          </h3>
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-2">
              {OLOSTEP_FACTS.map((fact) => (
                <span
                  key={fact}
                  className="rounded-full border border-line bg-white px-3 py-1.5 font-body text-caption text-ink-variant"
                >
                  {fact}
                </span>
              ))}
            </div>
            <p className="max-w-xl font-body text-ui leading-relaxed text-ink-muted">
              Model answers come from provider adapters. Everything that touches a live web page
              goes through Olostep, on the server, with usage and cost recorded for each workspace.
            </p>
          </div>
        </div>
      </Container>
    </Section>
  );
}
