import type { Metadata, Viewport } from "next";
import { Open_Sans, Space_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import { ThemeProvider, themeScript } from "@/components/theme/theme-provider";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const openSans = Open_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-open-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "promptRank | Become the brand AI trusts",
    template: "%s · promptRank",
  },
  description:
    "promptRank measures whether AI assistants and search engines mention, recommend and cite your business, and shows you the evidence behind every number.",
  applicationName: "promptRank",
  openGraph: {
    title: "promptRank | Become the brand AI trusts",
    description:
      "See, act and win on AI Search. Record what OpenAI, Anthropic, Gemini and Perplexity answer about your business, with the sources behind each answer.",
    siteName: "promptRank",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "promptRank | Become the brand AI trusts",
    description: "Record how AI assistants describe, recommend and compare your business.",
  },
  icons: { icon: "/icon.svg" },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfbfb" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0b0f" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${spaceGrotesk.variable} ${openSans.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh bg-canvas font-sans text-ink">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
