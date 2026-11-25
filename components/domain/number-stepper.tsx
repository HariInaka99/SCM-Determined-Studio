"use client";

import { useId } from "react";
import { AlertCircle, Minus, Plus } from "lucide-react";
import { cn } from "@/lib/cn";

export type NumberStepperProps = {
  id?: string;
  label: string;
  value: number;
  onChange: (nextValue: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  disabled?: boolean;
  error?: string;
  className?: string;
};

export function NumberStepper({
  id,
  label,
  value,
  onChange,
  min = 0,
  max = 9999,
  step = 1,
  unit,
  disabled = false,
  error,
  className,
}: NumberStepperProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = error ? `${inputId}-error` : undefined;

  const clamp = (raw: number) => Math.min(max, Math.max(min, raw));

  function decrement() {
    if (disabled || value <= min) return;
    onChange(clamp(value - step));
  }

  function increment() {
    if (disabled || value >= max) return;
    onChange(clamp(value + step));
  }

  function handleInputChange(raw: string) {
    if (raw.trim() === "") {
      onChange(min);
      return;
    }
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isNaN(parsed)) {
      onChange(clamp(parsed));
    }
  }

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={inputId} className="text-sm font-semibold leading-5 text-ink">
        {label}
      </label>
      <div className="inline-flex items-center gap-2">
        <button
          type="button"
          onClick={decrement}
          disabled={disabled || value <= min}
          aria-label={`Kurangi ${label}`}
          className="inline-flex min-h-12 min-w-12 shrink-0 cursor-pointer items-center justify-center rounded-[var(--radius-control)] border border-steel-700 bg-surface text-steel-700 transition-colors duration-150 hover:bg-steel-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Minus className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="relative flex min-w-20 items-center">
          <input
            id={inputId}
            type="number"
            inputMode="numeric"
            min={min}
            max={max}
            step={step}
            value={value}
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            aria-describedby={errorId}
            onChange={(event) => handleInputChange(event.target.value)}
            className={cn(
              "min-h-12 w-24 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 py-2 text-center text-base font-semibold tabular-nums text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700 disabled:cursor-not-allowed disabled:bg-steel-50 disabled:text-muted",
              error && "border-danger-fg",
            )}
          />
        </div>

        <button
          type="button"
          onClick={increment}
          disabled={disabled || value >= max}
          aria-label={`Tambah ${label}`}
          className="inline-flex min-h-12 min-w-12 shrink-0 cursor-pointer items-center justify-center rounded-[var(--radius-control)] bg-violet-600 text-surface transition-colors duration-150 hover:bg-violet-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Plus className="h-5 w-5" aria-hidden="true" />
        </button>

        {unit ? <span className="text-sm text-muted">{unit}</span> : null}
      </div>

      {error ? (
        <p
          id={errorId}
          role="alert"
          className="flex items-start gap-1.5 text-xs font-medium leading-4 text-danger-fg"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}
