"use client";

import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  Building2,
  FileText,
  Gauge,
  Globe,
  LayoutGrid,
  Link2,
  MessagesSquare,
  MessageSquareText,
  Settings,
  Sparkles,
  Swords,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AccountMenu } from "@/components/layout/account-menu";
import { Wordmark } from "@/components/layout/brand";
import { WorkspaceSwitcher } from "@/components/layout/workspace-switcher";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { cn } from "@/lib/utils";
import { useBusiness } from "@/features/businesses/hooks";
import type { ProfileDto, WorkspaceSummaryDto } from "@/features/workspaces/types";

const iconClass = "size-4 shrink-0";

function NavLink({
  href,
  active,
  icon,
  children,
}: {
  href: string;
  active: boolean;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-ui transition-colors duration-200",
        active
          ? "bg-ink text-canvas shadow-soft"
          : "text-ink-variant hover:bg-ink/[0.045] hover:text-ink",
      )}
    >
      <span className={active ? "text-canvas" : "text-ink-muted group-hover:text-ink"}>{icon}</span>
      <span className="truncate font-medium">{children}</span>
    </Link>
  );
}

function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <p className="px-2.5 pt-4 pb-1.5 text-micro font-bold tracking-[0.1em] text-ink-muted uppercase">
      {children}
    </p>
  );
}

function BusinessNav({
  workspaceId,
  businessId,
  pathname,
}: {
  workspaceId: string;
  businessId: string;
  pathname: string;
}) {
  const business = useBusiness(workspaceId, businessId);
  const base = `/workspaces/${workspaceId}/businesses/${businessId}`;
  const tabs = [
    { href: base, label: "Overview", icon: <LayoutGrid aria-hidden className={iconClass} /> },
    {
      href: `${base}/visibility`,
      label: "Visibility",
      icon: <BarChart3 aria-hidden className={iconClass} />,
    },
    {
      href: `${base}/platforms`,
      label: "AI platforms",
      icon: <Bot aria-hidden className={iconClass} />,
    },
    {
      href: `${base}/prompts`,
      label: "Prompts",
      icon: <MessageSquareText aria-hidden className={iconClass} />,
    },
    {
      href: `${base}/monitoring`,
      label: "Monitoring",
      icon: <Activity aria-hidden className={iconClass} />,
    },
    {
      href: `${base}/competitors`,
      label: "Competitors",
      icon: <Swords aria-hidden className={iconClass} />,
    },
    {
      href: `${base}/sources`,
      label: "Sources",
      icon: <Link2 aria-hidden className={iconClass} />,
    },
    {
      href: `${base}/recommendations`,
      label: "Recommendations",
      icon: <Sparkles aria-hidden className={iconClass} />,
    },
    {
      href: `${base}/reports`,
      label: "Reports",
      icon: <FileText aria-hidden className={iconClass} />,
    },
    {
      href: `${base}/observations`,
      label: "Observations",
      icon: <MessagesSquare aria-hidden className={iconClass} />,
    },
  ];

  return (
    <>
      <SectionLabel>Business</SectionLabel>
      <div className="px-2.5 pb-2">
        <p className="truncate text-ui font-semibold text-ink">
          {business.data?.name ?? "Loading…"}
        </p>
        {business.data && (
          <p className="truncate text-caption text-ink-muted">
            {[business.data.industry, business.data.country].filter(Boolean).join(" · ") ||
              "No profile details"}
          </p>
        )}
      </div>
      <nav aria-label="Business sections" className="flex flex-col gap-0.5">
        {tabs.map((tab) => (
          <NavLink
            key={tab.href}
            href={tab.href}
            active={tab.href === base ? pathname === base : pathname.startsWith(tab.href)}
            icon={tab.icon}
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>
    </>
  );
}

export function SidebarContent({
  workspaceId,
  businessId,
  pathname,
  workspaces,
  me,
}: {
  workspaceId?: string;
  businessId?: string;
  pathname: string;
  workspaces: WorkspaceSummaryDto[] | undefined;
  me: ProfileDto | undefined;
}) {
  const base = workspaceId ? `/workspaces/${workspaceId}` : "/workspaces";

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 p-3">
      <div className="flex h-10 items-center justify-between px-1">
        <Wordmark href="/workspaces" size="md" />
        <span className="rounded-full border border-brand/20 bg-brand-wash px-2 py-0.5 text-micro font-bold tracking-[0.08em] text-brand uppercase">
          Beta
        </span>
      </div>

      <WorkspaceSwitcher workspaceId={workspaceId} workspaces={workspaces} />

      <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
        <SectionLabel>Workspace</SectionLabel>
        <nav aria-label="Workspace" className="flex flex-col gap-0.5">
          <NavLink
            href={`${base}/businesses`}
            active={pathname.startsWith(`${base}/businesses`)}
            icon={<Building2 aria-hidden className={iconClass} />}
          >
            Businesses
          </NavLink>
          <NavLink
            href={`${base}/web-intelligence`}
            active={pathname.startsWith(`${base}/web-intelligence`)}
            icon={<Globe aria-hidden className={iconClass} />}
          >
            Web intelligence
          </NavLink>
          <NavLink
            href={`${base}/usage`}
            active={pathname.startsWith(`${base}/usage`)}
            icon={<Gauge aria-hidden className={iconClass} />}
          >
            Usage
          </NavLink>
          <NavLink
            href={`${base}/settings/notifications`}
            active={pathname.startsWith(`${base}/settings/notifications`)}
            icon={<Bell aria-hidden className={iconClass} />}
          >
            Notifications
          </NavLink>
          <NavLink
            href={`${base}/settings`}
            active={
              pathname.startsWith(`${base}/settings`) &&
              !pathname.startsWith(`${base}/settings/notifications`)
            }
            icon={<Settings aria-hidden className={iconClass} />}
          >
            Settings
          </NavLink>
        </nav>

        {workspaceId && businessId && (
          <BusinessNav workspaceId={workspaceId} businessId={businessId} pathname={pathname} />
        )}

        <div className="mt-4 rounded-xl border border-line bg-white/70 p-3">
          <p className="text-caption leading-relaxed text-ink-muted">
            Every figure here comes from a recorded AI answer. Sample size is always shown.
          </p>
          <Link
            href="/"
            className="mt-2 inline-block text-caption font-semibold text-brand underline-offset-4 hover:underline"
          >
            How measurement works
          </Link>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-line bg-canvas pt-2">
        <AccountMenu name={me?.displayName} email={me?.email} workspaceId={workspaceId} />
        <ThemeToggle />
      </div>
    </div>
  );
}
