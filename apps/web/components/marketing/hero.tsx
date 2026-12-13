import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Container, Glow } from "./section";

const PROVIDERS = ["OpenAI", "Anthropic", "Gemini"] as const;

/**
 * Hero. The copy names only what the platform records today: provider adapters,
 * Olostep web evidence and the metrics the dashboard calculates.
 */
export function Hero() {
  return (
    <section className="gradient-hero relative overflow-hidden pt-10 pb-16 sm:pt-14 sm:pb-20 lg:pt-16 lg:pb-24">
      <Glow className="top-[-14rem] left-1/2 h-[34rem] w-[34rem] -translate-x-1/2 opacity-60" />
      <Glow className="top-10 right-[-16rem] h-[24rem] w-[24rem] opacity-30" />

      <Container>
        <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
          <Link
            href="/platform"
            className="glass inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-caption font-medium text-ink-variant transition-colors hover:text-ink"
          >
            <span className="rounded-full bg-brand px-2 py-0.5 text-micro font-bold tracking-wide text-on-brand uppercase">
              Core
            </span>
            Olostep brings the web evidence behind every answer
            <ArrowRight aria-hidden className="size-3" />
          </Link>

          <h1 className="mt-7 text-display-sm font-bold text-ink sm:text-h1 xl:text-display">
            Become the
            <br />
            Brand AI Trusts
          </h1>

          <p className="mt-6 max-w-2xl font-body text-lead leading-relaxed text-ink-variant sm:text-[1.125rem]">
            promptRank records what OpenAI, Anthropic and Gemini answer when a buyer asks about
            your category. Perplexity uses the same interface. Olostep gathers the web evidence:
            the pages AI cites, the sources behind each answer, and the gaps it fills from another
            site.
          </p>

          <div className="mt-8 flex w-full max-w-md flex-col items-center justify-center gap-2 sm:flex-row">
            <Button asChild size="lg" className="h-12 w-full rounded-lg px-6 sm:w-auto">
              <Link href="/sign-up">
                Sign up
                <ArrowRight aria-hidden />
              </Link>
            </Button>
            <Button
              asChild
              variant="secondary"
              size="lg"
              className="h-12 w-full rounded-lg px-6 sm:w-auto"
            >
              <Link href="/sign-in">Login</Link>
            </Button>
          </div>

          <ul className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            {["No credit card", "First readout in 10 minutes", "Sample size on every figure"].map(
              (item) => (
                <li
                  key={item}
                  className="flex items-center gap-1.5 font-body text-caption font-medium text-ink-muted"
                >
                  <Check aria-hidden className="size-3 text-brand" />
                  {item}
                </li>
              ),
            )}
          </ul>

          <div className="mt-10 flex flex-col items-center gap-3">
            <p className="text-micro font-bold tracking-[0.16em] text-ink-muted uppercase">
              Recorded today
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-7 gap-y-2">
              {PROVIDERS.map((provider) => (
                <span key={provider} className="font-body text-lead font-semibold text-ink-variant">
                  {provider}
                </span>
              ))}
            </div>
            <p className="max-w-md font-body text-caption text-ink-muted">
              Recorded separately, in model only and web grounded modes. Perplexity uses the same
              provider interface. No score is blended across providers.
            </p>
          </div>

          <div className="relative mt-12 w-full max-w-3xl">
            <div
              aria-hidden
              className="absolute inset-x-8 -bottom-4 h-24 rounded-[50%] bg-brand/15 blur-3xl"
            />
            <div className="glass relative rounded-2xl p-3 text-left sm:p-4">
              <div className="flex flex-wrap items-center gap-2 border-b border-line/60 pb-3">
                <span className="flex gap-1.5" aria-hidden>
                  <span className="size-2 rounded-full bg-ink/15" />
                  <span className="size-2 rounded-full bg-ink/15" />
                  <span className="size-2 rounded-full bg-ink/15" />
                </span>
                <span className="ml-2 font-body text-caption text-ink-muted">
                  Example readout for one business
                </span>
                <span className="ml-auto rounded-full border border-line bg-white/70 px-2 py-0.5 text-micro font-bold tracking-[0.08em] text-ink-muted uppercase">
                  Example
                </span>
              </div>

              <div className="grid gap-3 pt-3 sm:grid-cols-[1.15fr_1fr]">
                <div className="rounded-xl border border-line bg-white/80 p-4">
                  <p className="font-body text-caption font-semibold text-ink-muted">
                    Prompt: “best AI visibility tools for marketing teams”
                  </p>
                  <p className="mt-2 font-body text-ui leading-relaxed text-ink-variant">
                    Leading options include{" "}
                    <mark className="rounded bg-brand/15 px-1 font-semibold text-ink">
                      promptRank
                    </mark>
                    , which tracks brand mentions and the sources behind each answer. The answer
                    cites a comparison page and two review threads.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {PROVIDERS.map((provider) => (
                      <span
                        key={provider}
                        className="rounded-full border border-line bg-canvas px-2 py-0.5 font-body text-micro text-ink-muted"
                      >
                        {provider}
                      </span>
                    ))}
                  </div>
                  <p className="mt-3 font-body text-micro text-ink-muted">
                    Sources found and classified with Olostep.
                  </p>
                </div>

                <div className="flex flex-col gap-2 rounded-xl border border-line bg-white/80 p-4">
                  <p className="font-body text-caption font-semibold text-ink-muted">
                    What the dashboard records
                  </p>
                  {[
                    { label: "Mention rate", value: "62%" },
                    { label: "Recommendation rate", value: "41%" },
                    { label: "Citation coverage", value: "38%" },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="flex items-center justify-between gap-3 border-b border-line/70 pb-2 last:border-0 last:pb-0"
                    >
                      <span className="font-body text-caption text-ink-muted">{row.label}</span>
                      <span className="tabular text-caption font-bold text-ink">{row.value}</span>
                    </div>
                  ))}
                  <p className="mt-auto font-body text-micro text-ink-muted">
                    n = 48 valid answers. Example figures, not a promise.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
