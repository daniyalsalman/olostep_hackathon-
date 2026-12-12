import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Alert({
  className,
  tone = "error",
  ...props
}: ComponentProps<"div"> & { tone?: "error" | "success" | "info" }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-md border px-3 py-2 text-sm",
        tone === "error" && "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300",
        tone === "success" &&
          "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
        tone === "info" && "border-border bg-muted text-foreground",
        className,
      )}
      {...props}
    />
  );
}
