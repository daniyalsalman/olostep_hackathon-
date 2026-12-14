import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  [
    "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-sm font-medium",
    "transition-[background-color,border-color,color,box-shadow,transform] duration-200",
    "[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
    "disabled:pointer-events-none disabled:opacity-45",
    "active:translate-y-px",
  ],
  {
    variants: {
      variant: {
        primary: "bg-brand text-on-brand shadow-brand hover:bg-brand-hover",
        default: "bg-ink text-canvas hover:bg-ink/90",
        secondary:
          "border border-line bg-white text-ink shadow-soft hover:border-line-strong hover:bg-canvas",
        outline:
          "border border-line bg-white text-ink shadow-soft hover:border-line-strong hover:bg-canvas",
        glass: "glass text-ink hover:bg-white/80",
        ghost: "text-ink-variant hover:bg-ink/[0.045] hover:text-ink",
        destructive: "bg-critical text-white hover:bg-critical-ink",
        link: "h-auto rounded-none p-0 text-brand underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-8 px-3 text-caption",
        default: "h-10 px-4 text-ui",
        lg: "h-12 px-6 text-lead",
        icon: "size-9",
        "icon-sm": "size-8",
        "icon-lg": "size-11",
      },
    },
    defaultVariants: { variant: "primary", size: "default" },
  },
);

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
