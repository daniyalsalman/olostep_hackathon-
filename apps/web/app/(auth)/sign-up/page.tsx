import type { Metadata } from "next";
import { SignUpForm } from "@/features/auth/auth-forms";

export const metadata: Metadata = { title: "Create account" };

export default function SignUpPage() {
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1.5">
        <h1 className="text-h3 font-bold tracking-[-0.02em] text-ink">Create your account</h1>
        <p className="text-ui text-ink-muted">Measure how AI assistants describe your business.</p>
      </header>
      <SignUpForm />
    </div>
  );
}
