import type { Metadata } from "next";
import { PageHero, Prose } from "@/components/marketing/page-shell";
import { Container, Section } from "@/components/marketing/section";

export const metadata: Metadata = { title: "Privacy" };

const SECTIONS = [
  {
    heading: "What we collect",
    paragraphs: [
      "Account details (name and email), workspace and business information you enter, the prompts you approve, and the provider answers recorded during a monitoring run.",
      "Product analytics are used to understand feature use, not to profile individuals for advertising.",
    ],
  },
  {
    heading: "Why we keep provider answers",
    paragraphs: [
      "An answer is the evidence for a metric. Without it, a visibility figure cannot be checked. Answers are stored with their model, mode, citations and timestamp, and are visible only to members of the owning workspace.",
    ],
  },
  {
    heading: "What we never do",
    points: [
      "Sell customer data",
      "Expose provider keys to the browser",
      "Use one workspace's answers to improve another workspace's figures",
    ],
  },
  {
    heading: "Your controls",
    paragraphs: [
      "Workspace owners can remove members, delete businesses and request export or deletion of workspace data. Deleting a business removes its observations, citations and derived metrics.",
    ],
  },
  {
    heading: "Contact",
    paragraphs: ["Privacy questions: privacy@promptrank.example, replace with your real address."],
  },
] as const;

export default function PrivacyPage() {
  return (
    <>
      <PageHero
        eyebrow="Legal"
        title="Privacy"
        description="A short, plain description of the data promptRank stores and why. Replace this with counsel-reviewed text before launch."
      />
      <Section>
        <Container>
          <Prose sections={SECTIONS} />
        </Container>
      </Section>
    </>
  );
}
