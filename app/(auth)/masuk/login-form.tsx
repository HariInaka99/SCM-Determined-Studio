"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { MESSAGES } from "@/lib/messages";
import { loginAction, type LoginActionState } from "@/app/(auth)/masuk/actions";

const INITIAL_STATE: LoginActionState = {};

export function LoginForm() {
  const searchParams = useSearchParams();
  const reason = searchParams.get("alasan");
  const nextPath = searchParams.get("next") ?? "";
  const [state, formAction, isPending] = useActionState(loginAction, INITIAL_STATE);

  const bannerMessage =
    reason === "sesi_berakhir"
      ? MESSAGES.auth.sessionExpired
      : reason === "nonaktif"
        ? MESSAGES.auth.inactiveOrNoRole
        : reason === "sandi_diubah"
          ? MESSAGES.auth.passwordChanged
          : null;

  return (
    <form action={formAction} noValidate className="space-y-4">
      <input type="hidden" name="next" value={nextPath} />

      {bannerMessage ? (
        <div
          role={reason === "sandi_diubah" ? "status" : "alert"}
          className={
            reason === "sandi_diubah"
              ? "flex items-start gap-2.5 rounded-[var(--radius-control)] border border-success-fg/30 bg-success-bg px-3.5 py-3 text-sm font-medium text-success-fg"
              : "flex items-start gap-2.5 rounded-[var(--radius-control)] border border-warning-fg/30 bg-warning-bg px-3.5 py-3 text-sm font-medium text-warning-fg"
          }
        >
          {reason === "sandi_diubah" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{bannerMessage}</span>
        </div>
      ) : null}

      {state.error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[var(--radius-control)] border border-danger-fg/30 bg-danger-bg px-3.5 py-3 text-sm font-medium text-danger-fg"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.error}</span>
        </div>
      ) : null}

      <Field
        name="email"
        type="email"
        label={MESSAGES.auth.emailLabel}
        placeholder={MESSAGES.auth.emailPlaceholder}
        autoComplete="email"
        required
        error={state.fieldErrors?.email}
      />

      <Field
        name="password"
        type="password"
        label={MESSAGES.auth.passwordLabel}
        placeholder={MESSAGES.auth.passwordPlaceholder}
        autoComplete="current-password"
        required
        error={state.fieldErrors?.password}
      />

      <Button
        type="submit"
        variant="primary"
        fullWidth
        loading={isPending}
        loadingLabel={MESSAGES.auth.loginBusy}
      >
        {MESSAGES.auth.loginButton}
      </Button>

      <div className="pt-1 text-center">
        <Link
          href="/lupa-sandi"
          className="inline-flex min-h-12 items-center text-sm font-semibold text-violet-700 underline underline-offset-2 hover:text-violet-800"
        >
          {MESSAGES.auth.forgotLink}
        </Link>
      </div>
    </form>
  );
}
