import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/features/auth/auth-forms";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1.5">
        <h1 className="text-h3 font-bold tracking-[-0.02em] text-ink">Reset your password</h1>
        <p className="text-ui text-ink-muted">We will email you a link to set a new one.</p>
      </header>
      <ForgotPasswordForm />
    </div>
  );
}
