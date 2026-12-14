import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Container, Glow } from "./section";

export function FinalCta() {
  return (
    <section className="relative overflow-hidden py-16 sm:py-20">
      <Glow className="top-0 left-1/2 h-[24rem] w-[24rem] -translate-x-1/2 opacity-50" />
      <Container>
        <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
          <h2 className="text-h2-sm font-bold tracking-[-0.02em] text-ink sm:text-h2">
            Ready to see what AI says about you?
          </h2>
          <p className="mt-4 max-w-xl font-body text-lead leading-relaxed text-ink-variant">
            Get a free audit. One business, ten prompts, every provider adapter, with the sources
            behind each answer.
          </p>

          <div className="mt-7 flex w-full max-w-md flex-col items-center justify-center gap-2 sm:flex-row">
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

          <div className="mt-8 flex flex-col items-center gap-2">
            <p className="text-micro font-bold tracking-[0.16em] text-ink-muted uppercase">
              Recorded today
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
              {["OpenAI", "Anthropic", "Gemini"].map((name) => (
                <span key={name} className="font-body text-ui font-semibold text-ink-variant">
                  {name}
                </span>
              ))}
            </div>
            <p className="font-body text-caption text-ink-muted">
              Perplexity uses the same interface. Web evidence gathered with Olostep.
            </p>
          </div>

          <p className="mt-6 font-body text-caption text-ink-muted">
            Already measuring?{" "}
            <Link
              href="/sign-in"
              className="font-semibold text-brand underline-offset-4 hover:underline"
            >
              Sign in
            </Link>
          </p>
        </div>
      </Container>
    </section>
  );
}
