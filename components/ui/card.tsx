import type { HTMLAttributes, ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";

const cardVariants = cva(
  "overflow-hidden rounded-[var(--radius-card)] border bg-surface shadow-sm",
  {
    variants: {
      variant: {
        default: "border-line",
        warning: "border-warning-fg/40",
        danger: "border-danger-fg/40",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

const cardHeaderVariants = cva(
  "flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 sm:px-5",
  {
    variants: {
      variant: {
        default: "border-line bg-steel-100 text-ink",
        warning: "border-warning-fg/25 bg-warning-bg text-warning-fg",
        danger: "border-danger-fg/25 bg-danger-bg text-danger-fg",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export type CardProps = HTMLAttributes<HTMLElement> &
  VariantProps<typeof cardVariants> & {
    as?: "section" | "article" | "div";
  };

export function Card({ as = "section", variant, className, children, ...props }: CardProps) {
  const Component = as;
  return (
    <Component className={cn(cardVariants({ variant }), className)} {...props}>
      {children}
    </Component>
  );
}

export type CardHeaderProps = HTMLAttributes<HTMLDivElement> &
  VariantProps<typeof cardHeaderVariants> & {
    title?: string;
    description?: string;
    action?: ReactNode;
  };

export function CardHeader({
  variant,
  title,
  description,
  action,
  className,
  children,
  ...props
}: CardHeaderProps) {
  return (
    <div className={cn(cardHeaderVariants({ variant }), className)} {...props}>
      {title || description ? (
        <div className="min-w-0">
          {title ? <h2 className="text-base font-semibold leading-6">{title}</h2> : null}
          {description ? (
            <p className="mt-0.5 text-sm leading-5 text-muted">{description}</p>
          ) : null}
        </div>
      ) : null}
      {children}
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function CardBody({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("p-4 sm:p-5", className)} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-end gap-2 border-t border-line bg-canvas px-4 py-3 sm:px-5",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
