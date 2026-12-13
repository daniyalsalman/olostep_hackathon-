"use client";

import * as CollapsiblePrimitive from "@radix-ui/react-collapsible";
import { ChevronDown } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export const Collapsible = CollapsiblePrimitive.Root;
export const CollapsibleTrigger = CollapsiblePrimitive.Trigger;

export function CollapsibleContent({
  className,
  ...props
}: ComponentProps<typeof CollapsiblePrimitive.Content>) {
  return (
    <CollapsiblePrimitive.Content
      className={cn("overflow-hidden data-[state=closed]:animate-none", className)}
      {...props}
    />
  );
}

/** Disclosure row used for run details, evidence and "why suggested" lists. */
export function Disclosure({
  summary,
  children,
  meta,
  defaultOpen = false,
  className,
}: {
  summary: ReactNode;
  children: ReactNode;
  meta?: ReactNode;
  defaultOpen?: boolean;
  className?: string;
}) {
  return (
    <Collapsible defaultOpen={defaultOpen} className={cn("group", className)}>
      <CollapsibleTrigger className="flex w-full items-center justify-between gap-3 rounded-sm px-1 py-2 text-left text-ui text-ink-variant transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
        <span className="flex min-w-0 items-center gap-2">
          {summary}
          {meta}
        </span>
        <ChevronDown
          aria-hidden
          className="size-4 shrink-0 text-ink-muted transition-transform duration-200 group-data-[state=open]:rotate-180"
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-2 pb-1 pl-1">{children}</CollapsibleContent>
    </Collapsible>
  );
}
