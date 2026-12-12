import { BarChart3, FileSearch, Lightbulb, Radar, Tags, Users } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

const workflow = [
  { icon: FileSearch, title: "Research", body: "Map your website and public presence." },
  { icon: Users, title: "Competitors", body: "Discover who AI assistants suggest instead." },
  { icon: Radar, title: "Measure", body: "Run customer-intent prompts across AI providers." },
  { icon: Tags, title: "Classify", body: "Separate real recommendations from mere mentions." },
  { icon: BarChart3, title: "Analyze", body: "Track share of voice, citations and trends." },
  { icon: Lightbulb, title: "Improve", body: "Act on evidence-backed recommendations." },
] as const;

export default function HomePage() {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-16 px-6 py-24">
      <section className="flex flex-col gap-5">
        <p className="text-sm font-medium text-accent">AI Visibility Intelligence</p>
        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight sm:text-5xl">
          See how AI assistants describe, recommend and compare your business.
        </h1>
        <p className="max-w-2xl text-lg text-muted-foreground">
          Evidence-based measurement of your presence in AI-generated answers: which queries surface
          you, which competitors appear instead, and which sources are cited.
        </p>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Results reflect observed API outputs under documented test conditions. They do not
          guarantee what every user sees.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link href="/sign-up">Create account</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/sign-in">Sign in</Link>
          </Button>
        </div>
      </section>

      <section aria-labelledby="workflow-heading" className="flex flex-col gap-6">
        <h2 id="workflow-heading" className="text-sm font-medium text-muted-foreground">
          How it works
        </h2>
        <ol className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
          {workflow.map(({ icon: Icon, title, body }, i) => (
            <li key={title} className="flex flex-col gap-2 bg-background p-5">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Icon aria-hidden className="size-4 text-muted-foreground" />
                <span className="text-muted-foreground tabular-nums">{i + 1}.</span>
                {title}
              </div>
              <p className="text-sm text-muted-foreground">{body}</p>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
