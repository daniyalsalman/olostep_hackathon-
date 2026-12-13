import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const TONES = {
  error: {
    role: "alert" as const,
    shell: "border-critical/25 bg-critical-wash text-critical-ink",
    Icon: XCircle,
  },
  success: {
    role: "status" as const,
    shell: "border-positive/25 bg-positive-wash text-positive-ink",
    Icon: CheckCircle2,
  },
  warning: {
    role: "status" as const,
    shell: "border-warning/35 bg-warning-wash text-warning-ink",
    Icon: AlertTriangle,
  },
  info: {
    role: "status" as const,
    shell: "border-brand/20 bg-brand-wash text-ink",
    Icon: Info,
  },
} as const;

/**
 * Inline message. `role="alert"` is reserved for errors so the auth e2e suite can
 * keep asserting `getByRole("alert")` on failed sign-in attempts.
 */
export function Alert({
  className,
  tone = "error",
  withIcon = true,
  children,
  ...props
}: ComponentProps<"div"> & { tone?: keyof typeof TONES; withIcon?: boolean }) {
  const { role, shell, Icon } = TONES[tone];
  return (
    <div
      role={role}
      className={cn(
        "flex items-start gap-2.5 rounded-md border px-3.5 py-2.5 text-ui",
        shell,
        className,
      )}
      {...props}
    >
      {withIcon && <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
