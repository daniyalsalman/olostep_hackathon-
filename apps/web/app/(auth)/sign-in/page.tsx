import type { Metadata } from "next";
import { Alert } from "@/components/ui/alert";
import { SignInForm } from "@/features/auth/auth-forms";
import { safeNextPath } from "@/lib/safe-redirect";

export const metadata: Metadata = { title: "Sign in" };

const CALLBACK_ERRORS: Record<string, string> = {
  link_invalid: "That link is invalid or has expired. Request a new one.",
};

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const params = await searchParams;
  const next = safeNextPath(typeof params.next === "string" ? params.next : null);
  const error = typeof params.error === "string" ? CALLBACK_ERRORS[params.error] : undefined;
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1.5">
        <h1 className="text-h3 font-bold tracking-[-0.02em] text-ink">Sign in</h1>
        <p className="text-ui text-ink-muted">Sign in to your visibility workspace.</p>
      </header>
      {error && <Alert>{error}</Alert>}
      <SignInForm next={next} />
    </div>
  );
}
