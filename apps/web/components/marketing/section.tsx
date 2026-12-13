import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** 1280px container with the reference 30px page margin. */
export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("mx-auto w-full max-w-page px-5 sm:px-8 lg:px-[30px]", className)}>
      {children}
    </div>
  );
}

/** 1220px container for dense sections. */
export function WideContainer({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("mx-auto w-full max-w-wide px-5 sm:px-8 lg:px-[30px]", className)}>
      {children}
    </div>
  );
}

export function Section({
  id,
  className,
  children,
  tone = "default",
}: {
  id?: string;
  className?: string;
  children: ReactNode;
  tone?: "default" | "raised" | "plain";
}) {
  return (
    <section
      id={id}
      className={cn(
        "section-y relative scroll-mt-24",
        tone === "raised" && "bg-white/55",
        tone === "plain" && "py-0",
        className,
      )}
    >
      {children}
    </section>
  );
}

/** Small uppercase label with a brand dot, used above section headings. */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-2 rounded-full border border-line bg-white/80 px-3 py-1 text-micro font-bold tracking-[0.14em] text-ink-variant uppercase",
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-brand" aria-hidden />
      {children}
    </span>
  );
}

export function SectionHead({
  eyebrow,
  title,
  description,
  align = "center",
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  align?: "center" | "left";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4",
        align === "center" ? "items-center text-center" : "items-start text-left",
        className,
      )}
    >
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h2 className="max-w-3xl text-h2-sm font-bold tracking-[-0.02em] text-ink sm:text-h2">
        {title}
      </h2>
      {description && (
        <p
          className={cn(
            "max-w-2xl font-body text-lead leading-relaxed text-ink-variant",
            align === "center" && "mx-auto",
          )}
        >
          {description}
        </p>
      )}
    </div>
  );
}

/** Soft brand glow used behind hero and CTA blocks. Decorative only. */
export function Glow({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute -z-10 rounded-full bg-brand/20 blur-[100px]",
        className,
      )}
    />
  );
}

/** Section-level card: glass by default, the reference's surface treatment. */
export function Panel({
  className,
  children,
  tone = "glass",
}: {
  className?: string;
  children: ReactNode;
  tone?: "glass" | "solid" | "soft";
}) {
  return (
    <div
      className={cn(
        "rounded-xl p-5 sm:p-6",
        tone === "glass" && "glass",
        tone === "solid" && "border border-line bg-white shadow-soft",
        tone === "soft" && "border border-line bg-canvas/70",
        className,
      )}
    >
      {children}
    </div>
  );
}
