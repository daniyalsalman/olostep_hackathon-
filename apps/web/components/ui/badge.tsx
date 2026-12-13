import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

const VARIANTS = {
  neutral: "border-line bg-canvas text-ink-variant",
  brand: "border-brand/15 bg-brand-wash text-brand",
  positive: "border-positive/25 bg-positive-wash text-positive-ink",
  warning: "border-warning/35 bg-warning-wash text-warning-ink",
  critical: "border-critical/25 bg-critical-wash text-critical-ink",
  outline: "border-line-strong bg-transparent text-ink-variant",
  dark: "border-ink bg-ink text-canvas",
} as const;

export type BadgeTone = keyof typeof VARIANTS;

export function Badge({
  className,
  tone = "neutral",
  ...props
}: ComponentProps<"span"> & { tone?: BadgeTone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-micro font-bold tracking-[0.08em] uppercase",
        VARIANTS[tone],
        className,
      )}
      {...props}
    />
  );
}

/** Status pill with a leading dot, the app-wide vocabulary for job/run/report state. */
export function StatusPill({
  tone = "neutral",
  children,
  className,
  pulse = false,
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
  pulse?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-micro font-bold tracking-[0.08em] uppercase",
        VARIANTS[tone],
        className,
      )}
    >
      <span className="relative flex size-1.5">
        {pulse && (
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-60" />
        )}
        <span className="relative inline-flex size-1.5 rounded-full bg-current" />
      </span>
      {children}
    </span>
  );
}
