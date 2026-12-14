"use client";

import { ArrowRight, ChevronDown, Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Wordmark } from "@/components/layout/brand";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { Container } from "./section";

const MENUS = [
  {
    label: "Platform",
    items: [
      { href: "/platform", label: "AI Visibility", note: "Mentions, citations, share of voice" },
      { href: "/platform#prompts", label: "Prompt Intelligence", note: "The questions buyers ask" },
      { href: "/platform#sources", label: "Sources & Citations", note: "Who AI quotes, and why" },
      { href: "/platform#agents", label: "AI Strategist", note: "Evidence-backed next actions" },
      { href: "/platform#platforms", label: "Olostep", note: "The web layer under every figure" },
    ],
  },
  {
    label: "Industry",
    items: [
      { href: "/industries#software", label: "Software" },
      { href: "/industries#ecommerce", label: "E-Commerce" },
      { href: "/industries#finance", label: "Financial Services" },
      { href: "/industries#agencies", label: "Agencies" },
      { href: "/industries", label: "All industries" },
    ],
  },
  {
    label: "Enterprise",
    items: [
      { href: "/enterprise", label: "For enterprise teams" },
      { href: "/security", label: "Security & compliance" },
      { href: "/pricing", label: "Plans & pricing" },
      { href: "/contact", label: "Talk to sales" },
    ],
  },
  {
    label: "Resources",
    items: [
      { href: "/resources", label: "Guides" },
      { href: "/resources#aeo", label: "What is AEO?" },
      { href: "/resources#chatgpt", label: "Getting cited by ChatGPT" },
      { href: "/about", label: "About promptRank" },
    ],
  },
] as const;

const SIMPLE = [{ href: "/pricing", label: "Pricing" }] as const;

export function SiteHeader() {
  const [open, setOpen] = useState<string | null>(null);
  const [mobile, setMobile] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!mobile) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobile(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [mobile]);

  useEffect(
    () => () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    },
    [],
  );

  const hoverOpen = (label: string) => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setOpen(label);
  };
  const hoverClose = () => {
    closeTimer.current = setTimeout(() => setOpen(null), 120);
  };

  return (
    <header className="sticky top-0 z-50 pt-3 sm:pt-4">
      <Container>
        <div className="glass flex h-14 items-center justify-between gap-3 rounded-full px-3 sm:px-4">
          <Wordmark href="/" size="md" />

          <nav aria-label="Main" className="hidden items-center gap-0.5 lg:flex">
            {MENUS.map((menu) => {
              const expanded = open === menu.label;
              return (
                <div
                  key={menu.label}
                  className="relative"
                  onMouseEnter={() => hoverOpen(menu.label)}
                  onMouseLeave={hoverClose}
                >
                  <button
                    type="button"
                    aria-expanded={expanded}
                    aria-haspopup="true"
                    onClick={() => setOpen(expanded ? null : menu.label)}
                    className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-ui font-medium text-ink-variant transition-colors duration-200 hover:bg-white/70 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  >
                    {menu.label}
                    <ChevronDown
                      aria-hidden
                      className={`size-3.5 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}
                    />
                  </button>

                  {expanded && (
                    <div className="absolute top-full left-0 w-72 pt-2">
                      <div className="animate-[industryFadeIn_180ms_ease-out] rounded-xl border border-line bg-canvas p-2 shadow-lift">
                        {menu.items.map((item) => (
                          <Link
                            key={`${menu.label}-${item.label}`}
                            href={item.href}
                            onClick={() => setOpen(null)}
                            className="flex flex-col gap-0.5 rounded-lg px-3 py-2 transition-colors hover:bg-ink/[0.04]"
                          >
                            <span className="text-ui font-semibold text-ink">{item.label}</span>
                            {"note" in item && item.note && (
                              <span className="font-body text-caption text-ink-muted">
                                {item.note}
                              </span>
                            )}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {SIMPLE.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-full px-3 py-2 text-ui font-medium text-ink-variant transition-colors duration-200 hover:bg-white/70 hover:text-ink"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="hidden items-center gap-2 lg:flex">
            <ThemeToggle className="border-transparent bg-transparent" />
            <Button asChild variant="ghost" size="sm">
              <Link href="/sign-in">Login</Link>
            </Button>
            <Button asChild size="sm" className="rounded-lg px-4">
              <Link href="/contact">Book a Demo</Link>
            </Button>
          </div>

          <div className="flex items-center gap-1 lg:hidden">
            <ThemeToggle className="border-transparent bg-transparent" />
            <button
              type="button"
              aria-label={mobile ? "Close menu" : "Open menu"}
              aria-expanded={mobile}
              onClick={() => setMobile((value) => !value)}
              className="grid size-10 place-items-center rounded-full text-ink transition-colors hover:bg-white/70"
            >
              {mobile ? (
                <X aria-hidden className="size-5" />
              ) : (
                <Menu aria-hidden className="size-5" />
              )}
            </button>
          </div>
        </div>
      </Container>

      {mobile && (
        <div className="fixed inset-0 top-0 z-50 lg:hidden">
          <div
            aria-hidden
            className="absolute inset-0 bg-ink/25 backdrop-blur-sm"
            onClick={() => setMobile(false)}
          />
          <div className="relative mx-3 mt-3 max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-xl border border-line bg-canvas p-4 shadow-lift">
            <div className="mb-3 flex items-center justify-between">
              <Wordmark href="/" size="md" />
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMobile(false)}
                className="grid size-10 place-items-center rounded-full hover:bg-ink/5"
              >
                <X aria-hidden className="size-5" />
              </button>
            </div>

            <nav aria-label="Mobile" className="flex flex-col gap-4">
              {MENUS.map((menu) => (
                <div key={menu.label} className="flex flex-col">
                  <p className="px-2 pb-1 text-micro font-bold tracking-[0.1em] text-ink-muted uppercase">
                    {menu.label}
                  </p>
                  {menu.items.map((item) => (
                    <Link
                      key={`m-${menu.label}-${item.label}`}
                      href={item.href}
                      onClick={() => setMobile(false)}
                      className="rounded-lg px-2 py-2.5 text-lead font-medium text-ink-variant hover:bg-ink/[0.04] hover:text-ink"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              ))}
              <Link
                href="/pricing"
                onClick={() => setMobile(false)}
                className="rounded-lg px-2 py-2.5 text-lead font-medium text-ink-variant hover:bg-ink/[0.04] hover:text-ink"
              >
                Pricing
              </Link>
            </nav>

            <div className="mt-4 flex flex-col gap-2 border-t border-line pt-4">
              <Button asChild variant="secondary" size="lg">
                <Link href="/sign-in" onClick={() => setMobile(false)}>
                  Login
                </Link>
              </Button>
              <Button asChild size="lg">
                <Link href="/contact" onClick={() => setMobile(false)}>
                  Book a Demo
                  <ArrowRight aria-hidden />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
