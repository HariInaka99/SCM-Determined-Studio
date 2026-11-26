"use client";

import { useActionState } from "react";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { MESSAGES } from "@/lib/messages";
import {
  changePasswordAction,
  type ChangePasswordActionState,
} from "@/app/(auth)/atur-sandi/actions";

const INITIAL_STATE: ChangePasswordActionState = {};

export function ChangePasswordForm() {
  const [state, formAction, isPending] = useActionState(changePasswordAction, INITIAL_STATE);

  return (
    <form action={formAction} noValidate className="space-y-4">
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
        name="password"
        type="password"
        label={MESSAGES.auth.newPasswordLabel}
        placeholder="Minimal 10 karakter"
        hint="Gunakan kombinasi huruf dan angka minimal 10 karakter."
        autoComplete="new-password"
        required
        error={state.fieldErrors?.password}
      />

      <Field
        name="confirmPassword"
        type="password"
        label={MESSAGES.auth.confirmPasswordLabel}
        placeholder="Ketik ulang kata sandi baru"
        autoComplete="new-password"
        required
        error={state.fieldErrors?.confirmPassword}
      />

      <Button
        type="submit"
        variant="primary"
        fullWidth
        loading={isPending}
        loadingLabel={MESSAGES.auth.savingPasswordBusy}
      >
        {MESSAGES.auth.savePasswordButton}
      </Button>
    </form>
  );
}
