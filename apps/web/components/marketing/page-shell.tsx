import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Container, Eyebrow, Glow } from "./section";

/** Shared hero for every marketing page that is not the home page. */
export function PageHero({
  eyebrow,
  title,
  description,
  primary,
  secondary,
  children,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  primary?: { href: string; label: string };
  secondary?: { href: string; label: string };
  children?: ReactNode;
}) {
  return (
    <section className="gradient-hero relative overflow-hidden pt-10 pb-12 sm:pt-14 sm:pb-16">
      <Glow className="top-[-16rem] left-1/2 h-[30rem] w-[30rem] -translate-x-1/2 opacity-50" />
      <Container>
        <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
          {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
          <h1 className="mt-5 text-display-sm font-bold tracking-[-0.03em] text-ink sm:text-h1">
            {title}
          </h1>
          {description && (
            <p className="mt-5 max-w-2xl font-body text-lead leading-relaxed text-ink-variant sm:text-[1.125rem]">
              {description}
            </p>
          )}
          {(primary || secondary) && (
            <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
              {primary && (
                <Button asChild size="lg">
                  <Link href={primary.href}>
                    {primary.label}
                    <ArrowRight aria-hidden />
                  </Link>
                </Button>
              )}
              {secondary && (
                <Button asChild variant="secondary" size="lg">
                  <Link href={secondary.href}>{secondary.label}</Link>
                </Button>
              )}
            </div>
          )}
          {children}
        </div>
      </Container>
    </section>
  );
}

/** Feature grid shared by platform, enterprise and resource pages. */
export function FeatureGrid({
  items,
  columns = 3,
}: {
  items: ReadonlyArray<{ title: string; body: string }>;
  columns?: 2 | 3;
}) {
  return (
    <div
      className={`grid gap-3 ${columns === 2 ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3"}`}
    >
      {items.map((item) => (
        <article
          key={item.title}
          className="glass flex flex-col gap-2 rounded-xl p-5 transition-transform duration-200 hover:-translate-y-0.5"
        >
          <h3 className="text-lead font-semibold text-ink">{item.title}</h3>
          <p className="font-body text-caption leading-relaxed text-ink-variant">{item.body}</p>
        </article>
      ))}
    </div>
  );
}

/** Readable prose block for legal and security pages. */
export function Prose({
  sections,
}: {
  sections: ReadonlyArray<{
    heading: string;
    paragraphs?: readonly string[];
    points?: readonly string[];
  }>;
}) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      {sections.map((section) => (
        <section key={section.heading} className="flex flex-col gap-3">
          <h2 className="text-h3 font-bold tracking-[-0.02em] text-ink">{section.heading}</h2>
          {section.paragraphs?.map((paragraph) => (
            <p
              key={paragraph.slice(0, 32)}
              className="font-body text-ui leading-relaxed text-ink-variant"
            >
              {paragraph}
            </p>
          ))}
          {section.points && (
            <ul className="flex list-disc flex-col gap-1.5 pl-5 font-body text-ui leading-relaxed text-ink-variant">
              {section.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
