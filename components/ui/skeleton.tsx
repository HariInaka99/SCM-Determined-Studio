import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "rounded-[var(--radius-control)] bg-steel-100 motion-safe:animate-pulse",
        className,
      )}
      {...props}
    />
  );
}

export function SkeletonCard({
  rows = 3,
  label = "Memuat data",
}: {
  rows?: number;
  label?: string;
}) {
  return (
    <div
      role="status"
      aria-label={label}
      className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-sm"
    >
      <div className="border-b border-line bg-steel-100 px-4 py-3">
        <Skeleton className="h-5 w-40 bg-steel-200" />
      </div>
      <div className="space-y-3 p-4">
        {Array.from({ length: rows }).map((_, index) => (
          <Skeleton key={index} className={cn("h-4", index === rows - 1 ? "w-2/3" : "w-full")} />
        ))}
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}
