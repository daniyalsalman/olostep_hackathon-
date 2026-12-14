import Link from "next/link";
import { Wordmark } from "@/components/layout/brand";
import { Container } from "./section";

const COLUMNS = [
  {
    title: "Platform",
    links: [
      { href: "/platform", label: "AI visibility" },
      { href: "/platform#prompts", label: "Prompt intelligence" },
      { href: "/platform#sources", label: "Sources & citations" },
      { href: "/platform#agents", label: "AI strategist" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: "/industries", label: "Industries" },
      { href: "/enterprise", label: "Enterprise" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    title: "Resources",
    links: [
      { href: "/resources", label: "Guides" },
      { href: "/resources#aeo", label: "What is AEO?" },
      { href: "/pricing", label: "Pricing" },
      { href: "/security", label: "Security" },
    ],
  },
  {
    title: "Account",
    links: [
      { href: "/sign-in", label: "Login" },
      { href: "/sign-up", label: "Start free" },
      { href: "/workspaces", label: "Workspaces" },
      { href: "/contact", label: "Book a demo" },
    ],
  },
] as const;

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-white/60">
      <Container className="py-12 sm:py-14">
        <div className="grid gap-10 lg:grid-cols-[1.3fr_2fr]">
          <div className="flex flex-col gap-4">
            <Wordmark href="/" size="md" />
            <p className="max-w-xs font-body text-ui leading-relaxed text-ink-muted">
              Action on AI Search With promptRank. Every figure traces back to a recorded answer,
              with the sample size attached.
            </p>
            <p className="font-body text-caption text-ink-muted">
              Provider answers from OpenAI, Anthropic and Gemini, plus Perplexity behind the same
              interface. Web evidence from Olostep.
            </p>
          </div>

          <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {COLUMNS.map((column) => (
              <div key={column.title} className="flex flex-col gap-3">
                <h3 className="text-micro font-bold tracking-[0.12em] text-ink uppercase">
                  {column.title}
                </h3>
                <ul className="flex flex-col gap-2">
                  {column.links.map((link) => (
                    <li key={`${column.title}-${link.label}`}>
                      <Link
                        href={link.href}
                        className="font-body text-ui text-ink-muted transition-colors hover:text-ink"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-body text-caption text-ink-muted">
            © {new Date().getFullYear()} promptRank. Results reflect observed API outputs under
            documented test conditions.
          </p>
          <div className="flex flex-wrap gap-4 font-body text-caption text-ink-muted">
            <Link href="/privacy" className="hover:text-ink">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-ink">
              Terms
            </Link>
            <Link href="/security" className="hover:text-ink">
              Security
            </Link>
          </div>
        </div>
      </Container>
    </footer>
  );
}
