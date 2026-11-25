"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/cn";

export type ToastVariant = "success" | "error" | "warning";

export type ToastItem = {
  id: string;
  variant: ToastVariant;
  title: string;
  description?: string;
};

export type ToastProps = {
  variant: ToastVariant;
  title: string;
  description?: string;
  onDismiss?: () => void;
  className?: string;
};

const TOAST_STYLES: Record<ToastVariant, string> = {
  success: "border-success-fg/30 bg-success-bg text-success-fg",
  error: "border-danger-fg/30 bg-danger-bg text-danger-fg",
  warning: "border-warning-fg/30 bg-warning-bg text-warning-fg",
};

export function Toast({ variant, title, description, onDismiss, className }: ToastProps) {
  const isError = variant === "error";
  const Icon = variant === "success" ? CheckCircle2 : variant === "error" ? AlertCircle : Info;

  return (
    <div
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
      className={cn(
        "flex items-start justify-between gap-3 rounded-[var(--radius-card)] border px-4 py-3 shadow-sm",
        TOAST_STYLES[variant],
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-sm font-semibold leading-5">{title}</p>
          {description ? <p className="mt-0.5 text-sm leading-5">{description}</p> : null}
        </div>
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup notifikasi"
          className="inline-flex min-h-12 min-w-12 -mr-2 -my-1.5 shrink-0 cursor-pointer items-center justify-center rounded-[var(--radius-control)] text-current transition-colors duration-150 hover:bg-surface/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

type ToastContextValue = {
  notify: (input: Omit<ToastItem, "id"> & { durationMs?: number }) => string;
  dismiss: (id: string) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    ({ durationMs = 5000, ...rest }: Omit<ToastItem, "id"> & { durationMs?: number }) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setItems((prev) => [...prev, { id, ...rest }]);
      if (durationMs > 0) {
        const timer = setTimeout(() => dismiss(id), durationMs);
        timersRef.current.set(id, timer);
      }
      return id;
    },
    [dismiss],
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ notify, dismiss }}>
      {children}
      <section
        aria-label="Notifikasi"
        className="pointer-events-none fixed right-4 bottom-4 left-4 z-50 flex flex-col gap-2 sm:left-auto sm:w-full sm:max-w-sm"
      >
        {items.map((item) => (
          <div key={item.id} className="pointer-events-auto">
            <Toast
              variant={item.variant}
              title={item.title}
              description={item.description}
              onDismiss={() => dismiss(item.id)}
            />
          </div>
        ))}
      </section>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast harus dipakai di dalam ToastProvider.");
  }
  return ctx;
}
