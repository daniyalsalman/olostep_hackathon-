"use client";

import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import { Check } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Checkbox({ className, ...props }: ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      className={cn(
        "peer grid size-4.5 shrink-0 place-items-center rounded-[4px] border border-line-strong bg-white",
        "transition-colors data-[state=checked]:border-brand data-[state=checked]:bg-brand data-[state=checked]:text-on-brand",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator className="grid place-items-center">
        <Check aria-hidden className="size-3.5" strokeWidth={3} />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

/** Checkbox + inline label, so call sites never re-wire the id/aria pair. */
export function CheckboxField({
  id,
  label,
  className,
  ...props
}: ComponentProps<typeof CheckboxPrimitive.Root> & { id: string; label: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <Checkbox id={id} {...props} />
      <label htmlFor={id} className="cursor-pointer text-ui text-ink-variant select-none">
        {label}
      </label>
    </div>
  );
}
