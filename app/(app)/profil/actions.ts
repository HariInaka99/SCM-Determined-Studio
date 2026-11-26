"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { mapDbError } from "@/lib/errors";
import { MESSAGES } from "@/lib/messages";
import { changePasswordSchema, updateProfileSchema } from "@/lib/validation/auth";

export type ProfileFormResult =
  | { ok: true; message: string }
  | {
      ok: false;
      message: string;
      fieldErrors?: Partial<Record<"fullName" | "phone", string>>;
    };

export async function updateProfileAction(input: {
  fullName: string;
  phone: string;
}): Promise<ProfileFormResult> {
  let session;
  try {
    session = await requireRole(["admin", "produksi", "pemilik"]);
  } catch {
    return { ok: false, message: MESSAGES.errors.FORBIDDEN };
  }

  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Partial<Record<"fullName" | "phone", string>> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if ((key === "fullName" || key === "phone") && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return { ok: false, message: "Periksa kembali isian profil.", fieldErrors };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      phone: parsed.data.phone ? parsed.data.phone : null,
    })
    .eq("id", session.id);

  if (error) {
    return { ok: false, message: mapDbError(error.message).message };
  }

  revalidatePath("/profil");
  revalidatePath("/", "layout");
  return { ok: true, message: "Profil berhasil diperbarui." };
}

export type PasswordFormResult =
  | { ok: true; message: string }
  | {
      ok: false;
      message: string;
      fieldErrors?: Partial<Record<"password" | "confirmPassword", string>>;
    };

export async function updateOwnPasswordAction(input: {
  password: string;
  confirmPassword: string;
}): Promise<PasswordFormResult> {
  try {
    await requireRole(["admin", "produksi", "pemilik"]);
  } catch {
    return { ok: false, message: MESSAGES.errors.FORBIDDEN };
  }

  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Partial<Record<"password" | "confirmPassword", string>> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if ((key === "password" || key === "confirmPassword") && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return { ok: false, message: "Periksa kembali kata sandi baru.", fieldErrors };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
    data: { must_change_password: false },
  });

  if (error) {
    return { ok: false, message: MESSAGES.errors.UNKNOWN };
  }

  return { ok: true, message: MESSAGES.auth.passwordChanged };
}
