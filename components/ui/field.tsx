import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/cn";

const CONTROL_BASE_CLASS =
  "w-full min-h-12 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3.5 py-2.5 text-base leading-6 text-ink placeholder:text-muted transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700 disabled:cursor-not-allowed disabled:bg-steel-50 disabled:text-muted";

const CONTROL_ERROR_CLASS = "border-danger-fg";

export type FieldShellProps = {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  className?: string;
  children: (controlProps: {
    id: string;
    "aria-invalid": boolean | undefined;
    "aria-describedby": string | undefined;
  }) => ReactNode;
};

export function FieldShell({
  id,
  label,
  required = false,
  hint,
  error,
  className,
  children,
}: FieldShellProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-semibold leading-5 text-ink">
        {label}
        {required ? (
          <span className="ml-1 text-danger-fg" aria-hidden="true">
            *
          </span>
        ) : null}
        {required ? <span className="sr-only"> (wajib diisi)</span> : null}
      </label>
      {children({
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": describedBy,
      })}
      {hint ? (
        <p id={hintId} className="text-xs leading-4 text-muted">
          {hint}
        </p>
      ) : null}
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

export type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label: string;
  type?: "text" | "number" | "date" | "email" | "password" | "tel" | "url";
  hint?: string;
  error?: string;
  containerClassName?: string;
};

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  {
    id,
    label,
    type = "text",
    required,
    hint,
    error,
    className,
    containerClassName,
    inputMode,
    ...props
  },
  ref,
) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const resolvedInputMode = inputMode ?? (type === "number" ? "decimal" : undefined);

  return (
    <FieldShell
      id={fieldId}
      label={label}
      required={required}
      hint={hint}
      error={error}
      className={containerClassName}
    >
      {(ariaProps) => (
        <input
          ref={ref}
          type={type}
          required={required}
          inputMode={resolvedInputMode}
          className={cn(
            CONTROL_BASE_CLASS,
            type === "number" && "tabular-nums",
            error && CONTROL_ERROR_CLASS,
            className,
          )}
          {...ariaProps}
          {...props}
        />
      )}
    </FieldShell>
  );
});

export type SelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

export type SelectFieldProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  options: SelectOption[];
  placeholder?: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
};

export const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(function SelectField(
  {
    id,
    label,
    options,
    placeholder,
    required,
    hint,
    error,
    className,
    containerClassName,
    ...props
  },
  ref,
) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <FieldShell
      id={fieldId}
      label={label}
      required={required}
      hint={hint}
      error={error}
      className={containerClassName}
    >
      {(ariaProps) => (
        <select
          ref={ref}
          required={required}
          className={cn(CONTROL_BASE_CLASS, error && CONTROL_ERROR_CLASS, className)}
          {...ariaProps}
          {...props}
        >
          {placeholder ? (
            <option value="" disabled={required}>
              {placeholder}
            </option>
          ) : null}
          {options.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </FieldShell>
  );
});

export type TextareaFieldProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
};

export const TextareaField = forwardRef<HTMLTextAreaElement, TextareaFieldProps>(
  function TextareaField(
    { id, label, required, hint, error, className, containerClassName, rows = 3, ...props },
    ref,
  ) {
    const generatedId = useId();
    const fieldId = id ?? generatedId;

    return (
      <FieldShell
        id={fieldId}
        label={label}
        required={required}
        hint={hint}
        error={error}
        className={containerClassName}
      >
        {(ariaProps) => (
          <textarea
            ref={ref}
            required={required}
            rows={rows}
            className={cn(
              CONTROL_BASE_CLASS,
              "min-h-24 resize-y",
              error && CONTROL_ERROR_CLASS,
              className,
            )}
            {...ariaProps}
            {...props}
          />
        )}
      </FieldShell>
    );
  },
);

export const Field = Object.assign(TextField, {
  Text: TextField,
  Select: SelectField,
  Textarea: TextareaField,
  Shell: FieldShell,
});
