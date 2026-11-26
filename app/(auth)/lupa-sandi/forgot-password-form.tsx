"use client";

import { useActionState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { MESSAGES } from "@/lib/messages";
import {
  forgotPasswordAction,
  type ForgotPasswordActionState,
} from "@/app/(auth)/lupa-sandi/actions";

const INITIAL_STATE: ForgotPasswordActionState = {};

export function ForgotPasswordForm() {
  const [state, formAction, isPending] = useActionState(forgotPasswordAction, INITIAL_STATE);

  return (
    <form action={formAction} noValidate className="space-y-4">
      {state.sent && state.message ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-[var(--radius-control)] border border-success-fg/30 bg-success-bg px-3.5 py-3 text-sm font-medium text-success-fg"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </div>
      ) : null}

      <Field
        name="email"
        type="email"
        label={MESSAGES.auth.emailLabel}
        placeholder={MESSAGES.auth.emailPlaceholder}
        autoComplete="email"
        required
        error={state.fieldError}
      />

      <Button
        type="submit"
        variant="primary"
        fullWidth
        loading={isPending}
        loadingLabel={MESSAGES.auth.forgotBusy}
      >
        {MESSAGES.auth.forgotButton}
      </Button>

      <div className="pt-1 text-center">
        <Link
          href="/masuk"
          className="inline-flex min-h-12 items-center text-sm font-semibold text-violet-700 underline underline-offset-2 hover:text-violet-800"
        >
          {MESSAGES.auth.backToLogin}
        </Link>
      </div>
    </form>
  );
}
