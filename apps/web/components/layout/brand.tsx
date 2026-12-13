import Link from "next/link";
import { cn } from "@/lib/utils";

export function BrandMark({ className, size = 28 }: { className?: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden
      className={cn("shrink-0", className)}
    >
      <rect width="32" height="32" rx="8" fill="#4f39f6" />
      <path
        d="M9 22v-5M16 22V13M23 22V8"
        stroke="#f8f8f8"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** prompt + Rank wordmark. `prompt` stays ink, `Rank` carries the brand colour. */
export function Wordmark({
  className,
  size = "md",
  href,
}: {
  className?: string;
  size?: "sm" | "md" | "lg";
  href?: string;
}) {
  const content = (
    <span
      className={cn(
        "inline-flex items-center gap-2 font-sans tracking-[-0.02em] text-ink",
        size === "sm" && "text-ui",
        size === "md" && "text-lead",
        size === "lg" && "text-title",
        className,
      )}
    >
      <BrandMark size={size === "lg" ? 32 : size === "md" ? 26 : 22} />
      <span className="leading-none">
        <span className="font-medium">prompt</span>
        <span className="font-bold text-brand">Rank</span>
      </span>
    </span>
  );

  if (!href) return content;
  return (
    <Link href={href} className="rounded-sm focus-visible:outline-2 focus-visible:outline-brand">
      {content}
    </Link>
  );
}
