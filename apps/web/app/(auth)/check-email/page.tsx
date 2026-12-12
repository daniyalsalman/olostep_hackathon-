import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Check your email" };

export default async function CheckEmailPage({ searchParams }: PageProps<"/check-email">) {
  const { email } = await searchParams;
  return (
    <div className="flex flex-col gap-3">
      <h1 className="text-lg font-semibold">Check your email</h1>
      <p className="text-sm text-muted-foreground">
        We sent a confirmation link to{" "}
        <span className="font-medium text-foreground">
          {typeof email === "string" ? email : "your inbox"}
        </span>
        . Open it to activate your account.
      </p>
      <Link href="/sign-in" className="text-sm text-accent hover:underline">
        Back to sign in
      </Link>
    </div>
  );
}
