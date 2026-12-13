import { Container, Section, SectionHead } from "./section";

const OLOSTEP = [
  { name: "Maps", note: "Find the pages that belong to a site" },
  { name: "Crawls", note: "Walk business and competitor sites" },
  { name: "Scrapes", note: "Read one page as clean text or HTML" },
  { name: "Searches", note: "Find the sources AI relies on" },
  { name: "Answers", note: "Source backed research for a question" },
  { name: "Batches", note: "Process many URLs in one job" },
  { name: "Monitors", note: "Watch a page for change" },
] as const;

/**
 * Olostep section. The platform uses Olostep as its web intelligence layer;
 * provider adapters are not a separate integration list on this page.
 */
export function Capabilities() {
  return (
    <Section id="platforms" tone="raised">
      <Container>
        <div className="grid gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:gap-16">
          <div>
            <SectionHead
              align="left"
              eyebrow="Built on Olostep"
              title="Every web fact comes from Olostep"
              description="Olostep is the web intelligence layer of promptRank. It finds the pages, reads them, and returns the sources behind each AI answer. Your business profile, your competitor sites, the citations and the source changes all come from it."
            />
            <div className="mt-7 flex flex-wrap gap-2">
              {[
                "Server side only",
                "Usage and cost tracked",
                "Retries and failures handled",
                "Nothing scraped in the browser",
              ].map((chip) => (
                <span
                  key={chip}
                  className="rounded-full border border-line bg-white/80 px-3 py-1 font-body text-caption text-ink-variant"
                >
                  {chip}
                </span>
              ))}
            </div>
            <p className="mt-5 max-w-lg font-body text-caption leading-relaxed text-ink-muted">
              Our own provider keys stay on the server. Olostep credentials never reach the browser,
              and no page content is logged with customer data.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {OLOSTEP.map((item) => (
              <div
                key={item.name}
                className="glass flex items-start gap-2.5 rounded-lg px-3 py-3 transition-transform duration-200 hover:-translate-y-0.5"
              >
                <span
                  aria-hidden
                  className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md border border-line bg-white text-caption font-bold text-brand"
                >
                  {item.name.slice(0, 1)}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="font-body text-caption font-semibold text-ink">{item.name}</span>
                  <span className="font-body text-micro leading-relaxed text-ink-muted">
                    {item.note}
                  </span>
                </span>
              </div>
            ))}
            <div className="flex items-start gap-2.5 rounded-lg border border-dashed border-line-strong px-3 py-3">
              <span
                aria-hidden
                className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md border border-line bg-white text-caption font-bold text-ink-muted"
              >
                +
              </span>
              <span className="font-body text-micro leading-relaxed text-ink-muted">
                One integration, seven capabilities, one usage ledger.
              </span>
            </div>
          </div>
        </div>
      </Container>
    </Section>
  );
}
