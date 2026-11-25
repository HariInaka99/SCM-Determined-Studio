import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

export const buttonVariants = cva(
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-[var(--radius-control)] font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700 disabled:cursor-not-allowed disabled:opacity-55",
  {
    variants: {
      variant: {
        primary: "bg-violet-600 text-surface hover:bg-violet-700 active:bg-violet-800",
        accent: "bg-orchid-700 text-surface hover:bg-orchid-800 active:bg-orchid-900",
        secondary:
          "border border-steel-700 bg-surface text-steel-700 hover:bg-steel-50 active:bg-steel-100",
        danger:
          "border border-danger-fg bg-danger-bg text-danger-fg hover:bg-danger-bg/80 active:bg-danger-bg",
        icon: "border border-line-strong bg-surface text-ink hover:bg-steel-50 active:bg-steel-100",
      },
      size: {
        md: "min-h-12 px-4 text-sm",
        sm: "min-h-12 px-3 text-sm sm:min-h-10",
        lg: "min-h-12 px-5 text-base",
        icon: "min-h-12 min-w-12 p-0",
      },
      fullWidth: {
        true: "w-full",
        false: "",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
      fullWidth: false,
    },
  },
);

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & {
    loading?: boolean;
    loadingLabel?: string;
  };

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    className,
    variant,
    size,
    fullWidth,
    loading = false,
    loadingLabel,
    disabled,
    type = "button",
    children,
    ...props
  },
  ref,
) {
  const resolvedSize = size ?? (variant === "icon" ? "icon" : "md");
  const isDisabled = Boolean(disabled || loading);

  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={cn(buttonVariants({ variant, size: resolvedSize, fullWidth }), className)}
      {...props}
    >
      {loading ? (
        <>
          <Loader2 className="h-4 w-4 shrink-0 motion-safe:animate-spin" aria-hidden="true" />
          {variant === "icon" ? (
            <span className="sr-only">{loadingLabel ?? "Memproses"}</span>
          ) : (
            <span>{loadingLabel ?? children}</span>
          )}
        </>
      ) : (
        children
      )}
    </button>
  );
});
