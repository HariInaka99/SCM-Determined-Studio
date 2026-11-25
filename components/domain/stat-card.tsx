import type { ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";

const accentBandVariants = cva("h-1.5 w-full", {
  variants: {
    tone: {
      violet: "bg-violet-500",
      steel: "bg-steel-500",
      orchid: "bg-orchid-500",
      success: "bg-success-fg",
      warning: "bg-warning-fg",
      danger: "bg-danger-fg",
    },
  },
  defaultVariants: {
    tone: "steel",
  },
});

const iconWrapVariants = cva(
  "flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-control)]",
  {
    variants: {
      tone: {
        violet: "bg-violet-100 text-violet-700",
        steel: "bg-steel-100 text-steel-700",
        orchid: "bg-orchid-100 text-orchid-700",
        success: "bg-success-bg text-success-fg",
        warning: "bg-warning-bg text-warning-fg",
        danger: "bg-danger-bg text-danger-fg",
      },
    },
    defaultVariants: {
      tone: "steel",
    },
  },
);

export type StatCardProps = VariantProps<typeof accentBandVariants> & {
  label: string;
  value: string;
  caption?: string;
  icon?: ReactNode;
  className?: string;
};

export function StatCard({ label, value, caption, icon, tone, className }: StatCardProps) {
  return (
    <article
      className={cn(
        "overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-sm",
        className,
      )}
    >
      <div aria-hidden="true" className={accentBandVariants({ tone })} />
      <div className="flex items-start justify-between gap-3 p-4">
        <div className="min-w-0">
          <p className="text-sm font-medium leading-5 text-muted">{label}</p>
          <p className="mt-1 text-2xl font-semibold leading-8 tabular-nums text-ink">{value}</p>
          {caption ? <p className="mt-1 text-xs leading-4 text-muted">{caption}</p> : null}
        </div>
        {icon ? (
          <div aria-hidden="true" className={iconWrapVariants({ tone })}>
            {icon}
          </div>
        ) : null}
      </div>
    </article>
  );
}
