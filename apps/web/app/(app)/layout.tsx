import Link from "next/link";
import type { ReactNode } from "react";
import { QueryProvider } from "@/components/providers/query-provider";
import { Button } from "@/components/ui/button";
import { NotificationBell } from "@/features/notifications/bell";
import { UserBadge } from "@/features/workspaces/user-badge";

/** Signed-in shell. The proxy guarantees a session before these pages render. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <QueryProvider>
      <div className="flex min-h-dvh flex-col">
        <header className="flex h-12 items-center justify-between border-b border-border px-4">
          <Link href="/workspaces" className="text-sm font-semibold">
            AI Visibility Intelligence
          </Link>
          <div className="flex items-center gap-3">
            <NotificationBell />
            <UserBadge />
            <form action="/auth/sign-out" method="post">
              <Button type="submit" size="sm" variant="ghost">
                Sign out
              </Button>
            </form>
          </div>
        </header>
        <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-10">{children}</main>
      </div>
    </QueryProvider>
  );
}
