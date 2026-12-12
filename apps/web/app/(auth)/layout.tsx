import Link from "next/link";
import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 px-6 py-12">
      <Link href="/" className="text-sm font-medium text-accent">
        AI Visibility Intelligence
      </Link>
      <div className="w-full max-w-sm rounded-lg border border-border bg-background p-6 shadow-xs">
        {children}
      </div>
    </main>
  );
}
