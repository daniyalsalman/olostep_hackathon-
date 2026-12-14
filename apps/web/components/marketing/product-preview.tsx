import { ArrowUpRight, Link2, SearchX } from "lucide-react";
import Link from "next/link";
import { Container, Panel, Section } from "./section";

/**
 * The method band and the two evidence surfaces. Every claim here matches
 * docs/MEASUREMENT_METHODOLOGY.md.
 */
export function ProductPreview() {
  return (
    <>
      <Section tone="plain" className="py-10 sm:py-14">
        <Container>
          <div className="gradient-brand relative overflow-hidden rounded-xl px-6 py-10 text-center shadow-brand sm:px-10 sm:py-12">
            <div
              aria-hidden
              className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full border border-white/15"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute -bottom-28 -left-12 size-72 rounded-full border border-white/10"
            />
            <p className="relative mx-auto max-w-3xl text-h2-sm leading-tight font-bold tracking-[-0.02em] text-on-brand sm:text-h2">
              “A mention is not a recommendation. A citation is not a cause.”
            </p>
            <div className="relative mt-5 flex flex-col items-center gap-1.5">
              <p className="font-body text-lead text-on-brand/85">
                Four levels of evidence, counted apart, sample size attached.
              </p>
              <p className="font-body text-caption tracking-[0.08em] text-on-brand/60 uppercase">
                promptRank measurement rules
              </p>
            </div>
          </div>
        </Container>
      </Section>

      <Section id="product" className="pt-0 pb-12 sm:pb-16">
        <Container>
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel tone="glass" className="flex flex-col gap-4">
              <span className="grid size-10 place-items-center rounded-lg bg-ink text-canvas">
                <Link2 aria-hidden className="size-4" />
              </span>
              <h2 className="text-h2-sm font-bold tracking-[-0.02em] text-ink">
                Pinpoint the sites AI cites
              </h2>
              <p className="font-body text-lead leading-relaxed text-ink-variant">
                Every grounded answer keeps its citations. Olostep reads those pages and the app
                groups them by host, then marks each one as your site, a competitor or a third
                party.
              </p>

              <div className="mt-2 flex flex-col gap-2">
                {[
                  {
                    domain: "comparison site",
                    note: "Third party, cited in 41 answers",
                    share: 78,
                  },
                  { domain: "review thread", note: "Third party, cited in 27 answers", share: 52 },
                  { domain: "yourbrand.com", note: "Your site, cited in 9 answers", share: 22 },
                ].map((row) => (
                  <div
                    key={row.domain}
                    className="rounded-lg border border-line bg-white/80 px-3 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-body text-caption font-semibold text-ink">
                        {row.domain}
                      </span>
                      <span className="font-body text-micro text-ink-muted">{row.share}%</span>
                    </div>
                    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-raised">
                      <div
                        className="h-full rounded-full bg-brand"
                        style={{ width: `${row.share}%` }}
                      />
                    </div>
                    <p className="mt-1.5 font-body text-micro text-ink-muted">{row.note}</p>
                  </div>
                ))}
              </div>

              <Link
                href="/platform#sources"
                className="mt-auto inline-flex items-center gap-1.5 text-ui font-semibold text-brand underline-offset-4 hover:underline"
              >
                See source analysis
                <ArrowUpRight aria-hidden className="size-3.5" />
              </Link>
            </Panel>

            <Panel tone="glass" className="flex flex-col gap-4">
              <span className="grid size-10 place-items-center rounded-lg bg-ink text-canvas">
                <SearchX aria-hidden className="size-4" />
              </span>
              <h2 className="text-h2-sm font-bold tracking-[-0.02em] text-ink">
                Find the gaps AI fills elsewhere
              </h2>
              <p className="font-body text-lead leading-relaxed text-ink-variant">
                When AI misunderstands a service, quotes a stale price or leaves you out of a
                comparison, the app records the prompt, the answer and the source it used instead.
              </p>

              <div className="mt-2 flex flex-col gap-2">
                {[
                  {
                    prompt: "best AI visibility tool for B2B teams",
                    gap: "Not mentioned",
                    tone: "critical",
                  },
                  {
                    prompt: "what does an AI visibility audit cost",
                    gap: "Price missing",
                    tone: "warning",
                  },
                  {
                    prompt: "how are AI citations measured",
                    gap: "Source gap",
                    tone: "neutral",
                  },
                ].map((row) => (
                  <div
                    key={row.prompt}
                    className="flex items-start justify-between gap-3 rounded-lg border border-line bg-white/80 px-3 py-2.5"
                  >
                    <span className="font-body text-caption leading-relaxed text-ink">
                      “{row.prompt}”
                    </span>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 font-body text-micro font-bold ${
                        row.tone === "critical"
                          ? "border-critical/25 bg-critical-wash text-critical-ink"
                          : row.tone === "warning"
                            ? "border-warning/35 bg-warning-wash text-warning-ink"
                            : "border-line bg-canvas text-ink-muted"
                      }`}
                    >
                      {row.gap}
                    </span>
                  </div>
                ))}
              </div>

              <Link
                href="/platform#agents"
                className="mt-auto inline-flex items-center gap-1.5 text-ui font-semibold text-brand underline-offset-4 hover:underline"
              >
                See the recommendation engine
                <ArrowUpRight aria-hidden className="size-3.5" />
              </Link>
            </Panel>
          </div>
        </Container>
      </Section>
    </>
  );
}
