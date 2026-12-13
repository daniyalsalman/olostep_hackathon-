import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const base = [
  "w-full rounded-md border border-line bg-white/85 text-ink placeholder:text-ink-muted/80",
  "shadow-soft transition-[border-color,box-shadow] duration-200",
  "hover:border-line-strong",
  "focus-visible:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/25",
  "disabled:cursor-not-allowed disabled:opacity-50",
  "aria-invalid:border-critical aria-invalid:ring-2 aria-invalid:ring-critical/20",
];

export function Input({
  className,
  size = "default",
  ...props
}: Omit<ComponentProps<"input">, "size"> & { size?: "default" | "lg" }) {
  return (
    <input
      className={cn(
        base,
        size === "default" ? "h-10 px-3.5 text-ui" : "h-12 px-4 text-lead",
        className,
      )}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(base, "min-h-24 px-3.5 py-2.5 text-ui leading-relaxed", className)}
      {...props}
    />
  );
}

/** Native select styled to match Input. Zero JavaScript, instant paint. */
export function Select({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <div className="relative">
      <select
        className={cn(
          base,
          "h-10 cursor-pointer appearance-none bg-white pl-3.5 pr-9 text-ui",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <svg
        aria-hidden
        viewBox="0 0 16 16"
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ink-muted"
      >
        <path
          d="M4 6.5 8 10.5 12 6.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
