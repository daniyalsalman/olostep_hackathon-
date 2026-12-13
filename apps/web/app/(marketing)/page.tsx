import type { Metadata } from "next";
import { Advisory } from "@/components/marketing/advisory";
import { Audience } from "@/components/marketing/audience";
import { Capabilities } from "@/components/marketing/capabilities";
import { Faq } from "@/components/marketing/faq";
import { FinalCta } from "@/components/marketing/final-cta";
import { Hero } from "@/components/marketing/hero";
import { HowItWorks } from "@/components/marketing/how-it-works";
import { Industries } from "@/components/marketing/industries";
import { Pricing } from "@/components/marketing/pricing";
import { ProductPreview } from "@/components/marketing/product-preview";

export const metadata: Metadata = {
  title: "Become the brand AI trusts",
  description:
    "See, act and win on AI Search. promptRank measures whether ChatGPT, Gemini, Perplexity and Claude mention, recommend and cite your business.",
};

/**
 * Home page, in the reference order: header (layout), logo wall, how teams use
 * promptRank, platforms, sources, industries, advisory, pricing, FAQ, CTA, footer.
 */
export default function HomePage() {
  return (
    <>
      <Hero />
      <Audience />
      <HowItWorks />
      <Capabilities />
      <ProductPreview />
      <Industries />
      <Advisory />
      <Pricing />
      <Faq />
      <FinalCta />
    </>
  );
}
