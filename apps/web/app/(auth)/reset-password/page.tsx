import type { Metadata } from "next";
import { ResetPasswordForm } from "@/features/auth/auth-forms";

export const metadata: Metadata = { title: "Set new password" };

/** Reached through the emailed link; /auth/callback has already established a session. */
export default function ResetPasswordPage() {
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-lg font-semibold">Set a new password</h1>
      <ResetPasswordForm />
    </div>
  );
}
