import type { ReactNode } from "react";
import { Wordmark } from "@/components/layout/brand";
import { Card } from "@/components/ui/card";
import { Meter } from "@/components/ui/meter";

const PROVIDERS = [
  { name: "OpenAI", value: 71 },
  { name: "Anthropic", value: 58 },
  { name: "Google", value: 44 },
] as const;

/**
 * Illustrative readout for the brand panel. No workspace exists before sign-in, so this
 * is sample content and stays out of the accessibility tree.
 */
function VisibilityPreview() {
  return (
    <div aria-hidden className="relative">
      <Card variant="glass" className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <p className="text-caption font-semibold text-ink-muted">Mention rate</p>
          <p className="text-caption text-ink-muted">Last 7 days</p>
        </div>

        <p className="tabular mt-2 text-display-sm leading-none font-bold tracking-[-0.03em] text-ink">
          62<span className="ml-0.5 text-title font-semibold text-ink-muted">%</span>
        </p>
        <p className="mt-2 text-ui text-ink-variant">of answers mention the tracked business</p>

        <div className="mt-5 flex flex-col gap-3.5">
          {PROVIDERS.map((provider) => (
            <div key={provider.name} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-caption font-semibold text-ink-variant">{provider.name}</span>
                <span className="tabular text-caption font-semibold text-ink">
                  {provider.value}%
                </span>
              </div>
              <Meter value={provider.value} max={100} label={`${provider.name} mention rate`} />
            </div>
          ))}
        </div>

        <p className="mt-5 border-t border-line pt-3 text-caption text-ink-muted">n = 48 answers</p>
      </Card>
    </div>
  );
}

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-canvas lg:grid lg:grid-cols-2">
      <main className="flex min-h-dvh flex-col px-5 py-6 sm:px-8 sm:py-8 lg:min-h-0 lg:justify-center lg:px-10 lg:py-12 xl:px-16">
        <div className="lg:hidden">
          <Wordmark href="/" size="md" />
        </div>

        <div className="flex flex-1 items-center justify-center py-8 sm:py-10 lg:flex-none lg:py-0">
          <div className="w-full max-w-sm">
            <Card className="p-5 sm:p-7">{children}</Card>
          </div>
        </div>
      </main>

      <aside className="gradient-brand relative hidden overflow-hidden lg:flex lg:flex-col lg:px-10 lg:py-10 xl:px-14 xl:py-14">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-40 -right-32 size-[34rem] rounded-full border border-white/20"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 -right-16 size-[24rem] rounded-full border border-white/15"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-40 -left-24 size-[28rem] rounded-full bg-white/10 blur-3xl"
        />

        <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-between gap-10">
          <Wordmark
            href="/"
            size="md"
            className="text-on-brand [&_span]:text-on-brand"
          />

          <div className="flex flex-col gap-7">
            <div className="flex flex-col gap-3">
              <h2 className="max-w-sm text-h2-sm font-bold tracking-[-0.02em] text-on-brand">
                Visibility, with the evidence attached.
              </h2>
              <p className="max-w-sm text-lead leading-relaxed text-on-brand/85">
                Every figure links back to the answer that produced it.
              </p>
            </div>
            <VisibilityPreview />
          </div>

          <p className="text-caption text-on-brand/70">
            Illustrative sample. Your readout starts with your first run.
          </p>
        </div>
      </aside>
    </div>
  );
}
