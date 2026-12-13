import { Mail } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Check your email" };

export default async function CheckEmailPage({ searchParams }: PageProps<"/check-email">) {
  const { email } = await searchParams;
  return (
    <div className="flex flex-col gap-6">
      <span className="grid size-11 place-items-center rounded-full bg-brand-wash text-brand">
        <Mail aria-hidden className="size-5" />
      </span>
      <div className="flex flex-col gap-2">
        <h1 className="text-h3 font-bold tracking-[-0.02em] text-ink">Check your email</h1>
        <p className="text-ui leading-relaxed text-ink-muted">
          We sent a confirmation link to{" "}
          <span className="font-medium break-words text-ink">
            {typeof email === "string" ? email : "your inbox"}
          </span>
          . Open it to activate your account.
        </p>
      </div>
      <Button asChild variant="secondary" size="lg" className="w-full">
        <Link href="/sign-in">Back to sign in</Link>
      </Button>
    </div>
  );
}
