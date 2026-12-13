import type { Metadata } from "next";
import { ResetPasswordForm } from "@/features/auth/auth-forms";

export const metadata: Metadata = { title: "Set new password" };

/** Reached through the emailed link; /auth/callback has already established a session. */
export default function ResetPasswordPage() {
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1.5">
        <h1 className="text-h3 font-bold tracking-[-0.02em] text-ink">Set a new password</h1>
        <p className="text-ui text-ink-muted">Choose a new password for your account.</p>
      </header>
      <ResetPasswordForm />
    </div>
  );
}
