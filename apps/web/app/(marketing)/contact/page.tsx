import type { Metadata } from "next";
import { CalendarClock, Mail, ShieldCheck } from "lucide-react";
import { FinalCta } from "@/components/marketing/final-cta";
import { PageHero } from "@/components/marketing/page-shell";
import { Container, Panel, Section } from "@/components/marketing/section";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const metadata: Metadata = {
  title: "Contact",
  description: "Book a demo or ask for the free 10-minute AI visibility audit.",
};

export default function ContactPage() {
  return (
    <>
      <PageHero
        eyebrow="Book a demo"
        title="See what AI says about your brand"
        description="A 30-minute walkthrough with your own prompts. You leave with the audit, whether or not you become a customer."
      />

      <Section className="pt-0">
        <Container>
          <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
            <Panel tone="solid" className="p-5 sm:p-7">
              <h2 className="text-h3 font-bold tracking-[-0.02em] text-ink">
                Tell us about the brand
              </h2>
              <p className="mt-1.5 font-body text-ui text-ink-muted">
                This form is a design demo. It does not send yet.
              </p>

              <form className="mt-6 flex flex-col gap-4" aria-describedby="contact-demo-note">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="contact-name">Full name</Label>
                    <Input id="contact-name" name="name" autoComplete="name" size="lg" />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="contact-email">Work email</Label>
                    <Input
                      id="contact-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      size="lg"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="contact-company">Company</Label>
                    <Input
                      id="contact-company"
                      name="company"
                      autoComplete="organization"
                      size="lg"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="contact-size">Team size</Label>
                    <Select id="contact-size" name="size" className="h-12 text-lead">
                      <option>1–10</option>
                      <option>11–50</option>
                      <option>51–200</option>
                      <option>200+</option>
                    </Select>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="contact-message">What do you want to know?</Label>
                  <Textarea
                    id="contact-message"
                    name="message"
                    placeholder="The prompts your buyers ask, the markets you care about, or the number you have to defend."
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Button type="button" size="lg">
                    Request a demo
                  </Button>
                  <p id="contact-demo-note" className="font-body text-caption text-ink-muted">
                    Demo form only, no message is sent from this page.
                  </p>
                </div>
              </form>
            </Panel>

            <div className="flex flex-col gap-3">
              {[
                {
                  icon: CalendarClock,
                  title: "30 minutes, your prompts",
                  body: "We run a live audit on your category before the call, then walk through the answers.",
                },
                {
                  icon: ShieldCheck,
                  title: "No deck, no pressure",
                  body: "You get the audit and the source list whether or not the product is a fit.",
                },
                {
                  icon: Mail,
                  title: "Prefer email?",
                  body: "hello@promptrank.example, replace this with your real address before launch.",
                },
              ].map(({ icon: Icon, title, body }) => (
                <div key={title} className="glass flex gap-3 rounded-xl p-4">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-ink text-canvas">
                    <Icon aria-hidden className="size-4" />
                  </span>
                  <div>
                    <p className="text-ui font-semibold text-ink">{title}</p>
                    <p className="mt-1 font-body text-caption leading-relaxed text-ink-muted">
                      {body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Container>
      </Section>

      <FinalCta />
    </>
  );
}
