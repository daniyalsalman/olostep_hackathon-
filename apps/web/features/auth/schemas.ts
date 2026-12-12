import { z } from "zod";

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."));
const newPassword = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(72, "Use at most 72 characters.");

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password."),
});
export type SignInValues = z.infer<typeof signInSchema>;

export const signUpSchema = z.object({
  displayName: z.string().trim().max(100).optional(),
  email,
  password: newPassword,
});
export type SignUpValues = z.infer<typeof signUpSchema>;

export const forgotPasswordSchema = z.object({ email });
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({ password: newPassword, confirm: z.string() })
  .refine((v) => v.password === v.confirm, {
    message: "Passwords do not match.",
    path: ["confirm"],
  });
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

/**
 * User-facing message for Supabase Auth errors. Deliberately generic for credential failures so the
 * UI does not reveal whether an account exists.
 */
export function authErrorMessage(error: {
  code?: string;
  message: string;
  status?: number;
}): string {
  switch (error.code) {
    case "invalid_credentials":
      return "Incorrect email or password.";
    case "email_not_confirmed":
      return "Confirm your email address first. Check your inbox for the link.";
    case "weak_password":
      return "Choose a stronger password.";
    case "over_request_rate_limit":
      return "Too many attempts. Wait a minute and try again.";
    case "over_email_send_rate_limit":
      // The auth email quota is hourly, so "wait a minute" would mislead.
      return "We can't send more emails right now. Try again later.";
    case "same_password":
      return "Choose a password different from your current one.";
    default:
      return error.status && error.status >= 500
        ? "The authentication service is unavailable. Try again shortly."
        : "Something went wrong. Please try again.";
  }
}
