import type { HTMLAttributes, ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";

export const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border px-2.5 py-1 text-xs font-semibold leading-4",
  {
    variants: {
      variant: {
        steel: "border-steel-200 bg-steel-100 text-steel-700",
        violet: "border-violet-200 bg-violet-100 text-violet-700",
        orchid: "border-orchid-200 bg-orchid-100 text-orchid-700",
        success: "border-success-fg/20 bg-success-bg text-success-fg",
        warning: "border-warning-fg/25 bg-warning-bg text-warning-fg",
        danger: "border-danger-fg/25 bg-danger-bg text-danger-fg",
        neutral: "border-line bg-canvas text-muted",
      },
    },
    defaultVariants: {
      variant: "steel",
    },
  },
);

export type BadgeProps = HTMLAttributes<HTMLSpanElement> &
  VariantProps<typeof badgeVariants> & {
    icon?: ReactNode;
  };

export function Badge({ className, variant, icon, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props}>
      {icon ? (
        <span className="inline-flex shrink-0" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span>{children}</span>
    </span>
  );
}
