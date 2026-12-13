"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  authErrorMessage,
  forgotPasswordSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
  type ForgotPasswordValues,
  type ResetPasswordValues,
  type SignInValues,
  type SignUpValues,
} from "./schemas";

/** Quiet secondary action: forgot password, back to sign in. */
const quietLink = "rounded-sm text-ui text-ink-muted transition-colors hover:text-ink";

/** Cross-navigation between sign in and sign up. */
const crossLink =
  "rounded-sm text-ui font-semibold text-brand transition-colors hover:text-brand-hover hover:underline";

function callbackUrl(next: string) {
  return `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
}

export function SignInForm({ next }: { next: string }) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInValues>({ resolver: zodResolver(signInSchema) });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const { error } = await createSupabaseBrowserClient().auth.signInWithPassword(values);
    if (error) return setFormError(authErrorMessage(error));
    router.replace(next as never);
    router.refresh();
  });

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      {formError && <Alert>{formError}</Alert>}
      <FormField id="email" label="Email" error={errors.email?.message}>
        <Input
          id="email"
          size="lg"
          type="email"
          autoComplete="email"
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? "email-error" : undefined}
          {...register("email")}
        />
      </FormField>
      <FormField id="password" label="Password" error={errors.password?.message}>
        <Input
          id="password"
          size="lg"
          type="password"
          autoComplete="current-password"
          aria-invalid={!!errors.password}
          aria-describedby={errors.password ? "password-error" : undefined}
          {...register("password")}
        />
      </FormField>
      <Button type="submit" size="lg" className="mt-1 w-full" disabled={isSubmitting}>
        {isSubmitting ? "Signing in…" : "Sign in"}
      </Button>
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-t border-line pt-4">
        <Link href="/forgot-password" className={quietLink}>
          Forgot password?
        </Link>
        <Link href="/sign-up" className={crossLink}>
          Create account
        </Link>
      </div>
    </form>
  );
}

export function SignUpForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignUpValues>({ resolver: zodResolver(signUpSchema) });

  const onSubmit = handleSubmit(async ({ email, password, displayName }) => {
    setFormError(null);
    const { data, error } = await createSupabaseBrowserClient().auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: callbackUrl("/workspaces"),
        data: displayName ? { display_name: displayName } : {},
      },
    });
    if (error) return setFormError(authErrorMessage(error));
    if (data.session) {
      // Email confirmation disabled for this project: the user is signed in already.
      router.replace("/workspaces");
      router.refresh();
    } else {
      router.replace(`/check-email?email=${encodeURIComponent(email)}` as never);
    }
  });

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      {formError && <Alert>{formError}</Alert>}
      <FormField id="displayName" label="Name (optional)" error={errors.displayName?.message}>
        <Input id="displayName" size="lg" autoComplete="name" {...register("displayName")} />
      </FormField>
      <FormField id="email" label="Email" error={errors.email?.message}>
        <Input
          id="email"
          size="lg"
          type="email"
          autoComplete="email"
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? "email-error" : undefined}
          {...register("email")}
        />
      </FormField>
      <FormField
        id="password"
        label="Password"
        error={errors.password?.message}
        hint="At least 8 characters."
      >
        <Input
          id="password"
          size="lg"
          type="password"
          autoComplete="new-password"
          aria-invalid={!!errors.password}
          aria-describedby={errors.password ? "password-error" : undefined}
          {...register("password")}
        />
      </FormField>
      <Button type="submit" size="lg" className="mt-1 w-full" disabled={isSubmitting}>
        {isSubmitting ? "Creating account…" : "Create account"}
      </Button>
      <p className="border-t border-line pt-4 text-center text-ui text-ink-muted">
        Already have an account?{" "}
        <Link href="/sign-in" className={crossLink}>
          Sign in
        </Link>
      </p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordValues>({ resolver: zodResolver(forgotPasswordSchema) });

  const onSubmit = handleSubmit(async ({ email }) => {
    setFormError(null);
    const { error } = await createSupabaseBrowserClient().auth.resetPasswordForEmail(email, {
      redirectTo: callbackUrl("/reset-password"),
    });
    // Only rate limits and outages are surfaced; the result never reveals whether the email exists.
    if (error && (error.status === 429 || (error.status ?? 0) >= 500)) {
      return setFormError(authErrorMessage(error));
    }
    setSent(true);
  });

  if (sent) {
    return (
      <div className="flex flex-col gap-4">
        <Alert tone="success">
          If an account exists for that email, a password reset link is on its way.
        </Alert>
        <p className="text-center">
          <Link href="/sign-in" className={quietLink}>
            Back to sign in
          </Link>
        </p>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      {formError && <Alert>{formError}</Alert>}
      <FormField id="email" label="Email" error={errors.email?.message}>
        <Input
          id="email"
          size="lg"
          type="email"
          autoComplete="email"
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? "email-error" : undefined}
          {...register("email")}
        />
      </FormField>
      <Button type="submit" size="lg" className="mt-1 w-full" disabled={isSubmitting}>
        {isSubmitting ? "Sending…" : "Send reset link"}
      </Button>
      <div className="border-t border-line pt-4 text-center">
        <Link href="/sign-in" className={quietLink}>
          Back to sign in
        </Link>
      </div>
    </form>
  );
}

export function ResetPasswordForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({ resolver: zodResolver(resetPasswordSchema) });

  const onSubmit = handleSubmit(async ({ password }) => {
    setFormError(null);
    const { error } = await createSupabaseBrowserClient().auth.updateUser({ password });
    if (error) return setFormError(authErrorMessage(error));
    router.replace("/workspaces");
    router.refresh();
  });

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      {formError && <Alert>{formError}</Alert>}
      <FormField
        id="password"
        label="New password"
        error={errors.password?.message}
        hint="At least 8 characters."
      >
        <Input
          id="password"
          size="lg"
          type="password"
          autoComplete="new-password"
          aria-invalid={!!errors.password}
          aria-describedby={errors.password ? "password-error" : undefined}
          {...register("password")}
        />
      </FormField>
      <FormField id="confirm" label="Confirm password" error={errors.confirm?.message}>
        <Input
          id="confirm"
          size="lg"
          type="password"
          autoComplete="new-password"
          aria-invalid={!!errors.confirm}
          aria-describedby={errors.confirm ? "confirm-error" : undefined}
          {...register("confirm")}
        />
      </FormField>
      <Button type="submit" size="lg" className="mt-1 w-full" disabled={isSubmitting}>
        {isSubmitting ? "Saving…" : "Set new password"}
      </Button>
    </form>
  );
}
