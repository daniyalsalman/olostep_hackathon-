"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { BrandMark, Wordmark } from "@/components/layout/brand";
import { MobileNav } from "@/components/layout/mobile-nav";
import { SidebarContent } from "@/components/layout/sidebar-content";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { NotificationBell } from "@/features/notifications/bell";
import { useBusiness } from "@/features/businesses/hooks";
import { useMe, useWorkspaces } from "@/features/workspaces/hooks";

function BusinessCrumb({
  workspaceId,
  businessId,
  section,
}: {
  workspaceId: string;
  businessId: string;
  section?: string;
}) {
  const business = useBusiness(workspaceId, businessId);
  return (
    <>
      <span className="text-ink-muted">/</span>
      <Link
        href={`/workspaces/${workspaceId}/businesses/${businessId}`}
        className="truncate text-ink-variant transition-colors hover:text-ink"
      >
        {business.data?.name ?? "Business"}
      </Link>
      {section && (
        <>
          <span className="text-ink-muted">/</span>
          <span className="truncate font-semibold text-ink capitalize">{section}</span>
        </>
      )}
    </>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);
  const workspaceId = segments[0] === "workspaces" ? segments[1] : undefined;
  const businessCandidate = segments[2] === "businesses" ? segments[3] : undefined;
  const businessId = businessCandidate && businessCandidate !== "new" ? businessCandidate : undefined;
  const section = businessId ? segments[4] : undefined;

  const workspaces = useWorkspaces();
  const me = useMe();
  const currentWorkspace = workspaces.data?.find((w) => w.id === workspaceId);

  // Invitation links are not workspace-scoped: no sidebar until the visitor joins.
  if (pathname.startsWith("/invite")) {
    return <BareShell>{children}</BareShell>;
  }

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16.5rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh border-r border-line bg-white/55 backdrop-blur-xl lg:block">
        <SidebarContent
          workspaceId={workspaceId}
          businessId={businessId}
          pathname={pathname}
          workspaces={workspaces.data}
          me={me.data}
        />
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line bg-canvas/80 px-3 backdrop-blur-xl sm:px-4 lg:px-8">
          <MobileNav
            workspaceId={workspaceId}
            businessId={businessId}
            pathname={pathname}
            workspaces={workspaces.data}
            me={me.data}
          />
          <Link href="/workspaces" className="flex items-center gap-2 lg:hidden">
            <BrandMark size={22} />
            <span className="text-ui font-bold tracking-[-0.02em]">
              <span className="font-medium">prompt</span>
              <span className="text-brand">Rank</span>
            </span>
          </Link>

          <nav
            aria-label="Breadcrumb"
            className="hidden min-w-0 items-center gap-2 text-caption lg:flex"
          >
            <Link
              href="/workspaces"
              className="shrink-0 font-semibold text-ink transition-colors hover:text-brand"
            >
              promptRank
            </Link>
            {workspaceId && (
              <>
                <span className="text-ink-muted">/</span>
                <Link
                  href={`/workspaces/${workspaceId}/businesses`}
                  className="max-w-40 truncate text-ink-variant transition-colors hover:text-ink"
                >
                  {currentWorkspace?.name ?? "Workspace"}
                </Link>
              </>
            )}
            {workspaceId && businessId && (
              <BusinessCrumb
                workspaceId={workspaceId}
                businessId={businessId}
                section={section}
              />
            )}
          </nav>

          <div className="ml-auto flex items-center gap-1.5">
            <ThemeToggle />
            <NotificationBell />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[88rem] flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
          {children}
        </main>
      </div>
    </div>
  );
}

/** Minimal shell for routes that live outside a workspace (invitation landing). */
export function BareShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex h-16 items-center justify-center border-b border-line">
        <Wordmark href="/" size="md" />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-12">{children}</main>
    </div>
  );
}
