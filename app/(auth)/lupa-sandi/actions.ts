"use server";

import { getPublicEnv } from "@/lib/env.public";
import { createClient } from "@/lib/supabase/server";
import { forgotPasswordSchema } from "@/lib/validation/auth";
import { MESSAGES } from "@/lib/messages";

export type ForgotPasswordActionState = {
  sent?: boolean;
  message?: string;
  fieldError?: string;
};

export async function forgotPasswordAction(
  _prevState: ForgotPasswordActionState,
  formData: FormData,
): Promise<ForgotPasswordActionState> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    return {
      fieldError: parsed.error.issues[0]?.message ?? "Masukkan alamat email yang valid.",
    };
  }

  const supabase = await createClient();
  const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
  const redirectTo = `${NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "")}/atur-sandi`;

  // Abaikan galat akun tidak ditemukan agar keberadaan email tidak pernah bocor.
  await supabase.auth.resetPasswordForEmail(parsed.data.email, { redirectTo }).catch(() => null);

  return {
    sent: true,
    message: MESSAGES.auth.forgotSent,
  };
}
