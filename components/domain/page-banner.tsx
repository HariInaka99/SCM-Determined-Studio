import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type PageBannerProps = {
  eyebrow?: string;
  title: string;
  description: string;
  highlightLabel?: string;
  highlightValue?: string;
  action?: ReactNode;
  className?: string;
};

export function PageBanner({
  eyebrow,
  title,
  description,
  highlightLabel,
  highlightValue,
  action,
  className,
}: PageBannerProps) {
  return (
    <section
      className={cn(
        "overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-sm",
        className,
      )}
    >
      <div className="flex flex-col gap-3 bg-violet-500 px-5 py-3.5 text-ink sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          {eyebrow ? (
            <p className="text-xs font-semibold uppercase tracking-wide text-ink">{eyebrow}</p>
          ) : null}
          <h1 className="mt-0.5 text-2xl font-semibold leading-8 text-ink">{title}</h1>
        </div>
        {action ? <div className="flex shrink-0 flex-wrap gap-2">{action}</div> : null}
      </div>

      <div className="border-t border-line bg-steel-300 px-5 py-3 text-sm leading-5 text-ink lg:bg-steel-100">
        {description}
      </div>

      {highlightLabel || highlightValue ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-orchid-500 px-5 py-3 text-sm font-semibold text-ink">
          <span>{highlightLabel}</span>
          {highlightValue ? <span className="tabular-nums">{highlightValue}</span> : null}
        </div>
      ) : null}
    </section>
  );
}
