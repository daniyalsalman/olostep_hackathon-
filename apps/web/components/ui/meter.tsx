import { cn } from "@/lib/utils";

/** Thin determinate bar. Used for inline rates; `Progress` handles long-running jobs. */
export function Meter({
  value,
  max = 1,
  tone = "brand",
  className,
  label,
}: {
  value: number | null;
  max?: number;
  tone?: "brand" | "positive" | "warning" | "critical" | "neutral";
  className?: string;
  label?: string;
}) {
  const ratio = value === null ? 0 : Math.max(0, Math.min(1, value / max));
  return (
    <div
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-raised", className)}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value ?? 0}
      aria-label={label}
    >
      <div
        className={cn(
          "h-full rounded-full transition-[width] duration-500 ease-brand",
          tone === "brand" && "bg-brand",
          tone === "positive" && "bg-positive",
          tone === "warning" && "bg-warning",
          tone === "critical" && "bg-critical",
          tone === "neutral" && "bg-ink-muted",
        )}
        style={{ width: `${ratio * 100}%` }}
      />
    </div>
  );
}

export function Separator({ className }: { className?: string }) {
  return <div role="separator" className={cn("h-px w-full bg-line", className)} />;
}
