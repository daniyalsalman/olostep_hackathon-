import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Metric tile. `value` is always preformatted by the caller so units stay honest
 * (%, USD, counts) instead of being guessed inside a shared component.
 */
export function Stat({
  label,
  value,
  hint,
  delta,
  deltaLabel,
  icon,
  footer,
  emphasis = false,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  delta?: number | null;
  deltaLabel?: string;
  icon?: ReactNode;
  footer?: ReactNode;
  emphasis?: boolean;
  className?: string;
}) {
  const showDelta = typeof delta === "number" && Number.isFinite(delta);
  const Direction = !showDelta
    ? Minus
    : delta > 0
      ? ArrowUpRight
      : delta < 0
        ? ArrowDownRight
        : Minus;

  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-lg border border-line bg-white p-4 shadow-soft",
        emphasis && "border-brand/20 bg-brand-wash/60",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-caption font-semibold tracking-[0.02em] text-ink-muted">{label}</span>
        {icon && <span className="text-ink-muted/70">{icon}</span>}
      </div>
      <div className="flex items-baseline gap-2">
        <span
          className={cn(
            "tabular font-bold tracking-[-0.02em] text-ink",
            emphasis ? "text-[2.5rem] leading-none" : "text-[1.75rem] leading-none",
          )}
        >
          {value}
        </span>
        {showDelta && (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-micro font-bold",
              delta > 0
                ? "bg-positive-wash text-positive-ink"
                : delta < 0
                  ? "bg-critical-wash text-critical-ink"
                  : "bg-raised text-ink-muted",
            )}
            title={deltaLabel}
          >
            <Direction aria-hidden className="size-3" />
            {Math.abs(delta).toFixed(0)}
          </span>
        )}
      </div>
      {hint && <p className="text-caption text-ink-muted">{hint}</p>}
      {footer}
    </div>
  );
}
