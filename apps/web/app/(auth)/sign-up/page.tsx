import type { Metadata } from "next";
import { SignUpForm } from "@/features/auth/auth-forms";

export const metadata: Metadata = { title: "Create account" };

export default function SignUpPage() {
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-lg font-semibold">Create your account</h1>
      <SignUpForm />
    </div>
  );
}
