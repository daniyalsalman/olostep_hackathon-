"use client";

import { Menu } from "lucide-react";
import { useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { ProfileDto, WorkspaceSummaryDto } from "@/features/workspaces/types";
import { SidebarContent } from "./sidebar-content";

export function MobileNav({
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
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        aria-label="Open navigation"
        className="grid size-9 place-items-center rounded-sm text-ink-variant transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand lg:hidden"
      >
        <Menu aria-hidden className="size-5" />
      </DialogTrigger>
      <DialogContent
        className="fixed inset-y-0 left-0 top-0 h-dvh w-[17.5rem] max-w-[86vw] translate-x-0 translate-y-0 rounded-none border-y-0 border-l-0 bg-canvas p-0"
        onClick={() => setOpen(false)}
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        <DialogTitle className="sr-only">Navigation</DialogTitle>
        <div className="h-full pt-1" onClick={(event) => event.stopPropagation()}>
          <SidebarContent
            workspaceId={workspaceId}
            businessId={businessId}
            pathname={pathname}
            workspaces={workspaces}
            me={me}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
