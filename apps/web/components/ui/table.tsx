import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Bordered, horizontally scrollable table container. */
export function TableShell({
  className,
  children,
  footer,
}: {
  className?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className={cn("overflow-hidden rounded-lg border border-line bg-white", className)}>
      <div className="overflow-x-auto">{children}</div>
      {footer}
    </div>
  );
}

export function Table({ className, ...props }: ComponentProps<"table">) {
  return (
    <table className={cn("w-full min-w-[40rem] border-collapse text-ui", className)} {...props} />
  );
}

export function THead({ className, ...props }: ComponentProps<"thead">) {
  return <thead className={cn("border-b border-line bg-canvas/70", className)} {...props} />;
}

export function TBody({ className, ...props }: ComponentProps<"tbody">) {
  return <tbody className={cn("divide-y divide-line", className)} {...props} />;
}

export function TR({ className, ...props }: ComponentProps<"tr">) {
  return <tr className={cn("transition-colors hover:bg-canvas/70", className)} {...props} />;
}

export function TH({ className, ...props }: ComponentProps<"th">) {
  return (
    <th
      scope="col"
      className={cn(
        "px-4 py-3 text-left text-micro font-bold tracking-[0.08em] whitespace-nowrap text-ink-muted uppercase",
        className,
      )}
      {...props}
    />
  );
}

export function TD({ className, ...props }: ComponentProps<"td">) {
  return <td className={cn("px-4 py-3 align-top text-ink-variant", className)} {...props} />;
}
