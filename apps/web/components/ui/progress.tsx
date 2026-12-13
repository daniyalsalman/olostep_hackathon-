"use client";

import * as ProgressPrimitive from "@radix-ui/react-progress";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Progress({
  className,
  value = 0,
  tone = "brand",
  ...props
}: ComponentProps<typeof ProgressPrimitive.Root> & {
  tone?: "brand" | "positive" | "warning" | "critical";
}) {
  const pct = Math.max(0, Math.min(100, value ?? 0));
  return (
    <ProgressPrimitive.Root
      value={pct}
      className={cn("relative h-1.5 w-full overflow-hidden rounded-full bg-raised", className)}
      {...props}
    >
      <ProgressPrimitive.Indicator
        className={cn(
          "h-full rounded-full transition-[width] duration-500 ease-brand",
          tone === "brand" && "bg-brand",
          tone === "positive" && "bg-positive",
          tone === "warning" && "bg-warning",
          tone === "critical" && "bg-critical",
        )}
        style={{ width: `${pct}%` }}
      />
    </ProgressPrimitive.Root>
  );
}
