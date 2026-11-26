"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { ForbiddenError, requireRole, type AppRole } from "@/lib/auth/roles";
import { callRpc } from "@/lib/rpc";
import { mapDbError } from "@/lib/errors";
import { MESSAGES } from "@/lib/messages";
import {
  createUserSchema,
  resetUserPasswordSchema,
  setUserActiveSchema,
  toggleUserRoleSchema,
} from "@/lib/validation/auth";

function generateTemporaryPassword(): string {
  const partA = crypto.randomBytes(4).toString("hex");
  const partB = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `DS-${partA}-${partB}!9`;
}

export type CreateUserResult =
  | {
      ok: true;
      userId: string;
      email: string;
      fullName: string;
      temporaryPassword: string;
      roles: AppRole[];
    }
  | {
      ok: false;
      message: string;
      fieldErrors?: Partial<Record<"fullName" | "email" | "roles", string>>;
    };

export async function createUserAction(input: {
  fullName: string;
  email: string;
  roles: AppRole[];
}): Promise<CreateUserResult> {
  try {
    await requireRole(["pemilik"]);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return { ok: false, message: MESSAGES.errors.FORBIDDEN };
    }
    return { ok: false, message: MESSAGES.errors.UNKNOWN };
  }

  const parsed = createUserSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Partial<Record<"fullName" | "email" | "roles", string>> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if ((key === "fullName" || key === "email" || key === "roles") && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return { ok: false, message: "Periksa kembali isian pengguna baru.", fieldErrors };
  }

  const temporaryPassword = generateTemporaryPassword();
  const adminClient = createAdminClient();

  const created = await adminClient.auth.admin.createUser({
    email: parsed.data.email,
    password: temporaryPassword,
    email_confirm: true,
    user_metadata: {
      full_name: parsed.data.fullName,
      must_change_password: true,
    },
  });

  if (created.error || !created.data.user) {
    const msg = created.error?.message?.toLowerCase().includes("already")
      ? "Email tersebut sudah terdaftar."
      : MESSAGES.errors.UNKNOWN;
    return { ok: false, message: msg };
  }

  const userId = created.data.user.id;
  const supabase = await createClient();
  const uniqueRoles = Array.from(new Set(parsed.data.roles));

  const roleInsert = await supabase
    .from("user_roles")
    .insert(uniqueRoles.map((role) => ({ user_id: userId, role })));

  if (roleInsert.error) {
    await adminClient.auth.admin.deleteUser(userId).catch(() => null);
    return { ok: false, message: mapDbError(roleInsert.error.message).message };
  }

  revalidatePath("/master/pengguna");
  return {
    ok: true,
    userId,
    email: parsed.data.email,
    fullName: parsed.data.fullName,
    temporaryPassword,
    roles: uniqueRoles,
  };
}

export type SimpleActionResult = { ok: true; message: string } | { ok: false; message: string };

export async function toggleUserRoleAction(input: {
  userId: string;
  role: AppRole;
  grant: boolean;
}): Promise<SimpleActionResult> {
  try {
    await requireRole(["pemilik"]);
  } catch {
    return { ok: false, message: MESSAGES.errors.FORBIDDEN };
  }

  const parsed = toggleUserRoleSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: MESSAGES.errors.VALIDATION };
  }

  const supabase = await createClient();
  const { userId, role, grant } = parsed.data;

  if (grant) {
    const { error } = await supabase.from("user_roles").insert({ user_id: userId, role });
    if (error && error.code !== "23505") {
      return { ok: false, message: mapDbError(error.message).message };
    }
    revalidatePath("/master/pengguna");
    return { ok: true, message: `Peran ${role} ditambahkan.` };
  }

  const { error } = await supabase
    .from("user_roles")
    .delete()
    .eq("user_id", userId)
    .eq("role", role);

  if (error) {
    return { ok: false, message: mapDbError(error.message).message };
  }

  revalidatePath("/master/pengguna");
  return { ok: true, message: `Peran ${role} dicabut.` };
}

export async function setUserActiveAction(input: {
  userId: string;
  active: boolean;
}): Promise<SimpleActionResult> {
  try {
    await requireRole(["pemilik"]);
  } catch {
    return { ok: false, message: MESSAGES.errors.FORBIDDEN };
  }

  const parsed = setUserActiveSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: MESSAGES.errors.VALIDATION };
  }

  const res = await callRpc("set_user_active", {
    p_user_id: parsed.data.userId,
    p_active: parsed.data.active,
  });

  if (!res.ok) {
    return { ok: false, message: res.message };
  }

  revalidatePath("/master/pengguna");
  return {
    ok: true,
    message: parsed.data.active ? "Pengguna diaktifkan kembali." : "Pengguna dinonaktifkan.",
  };
}

export type ResetPasswordResult =
  { ok: true; temporaryPassword: string } | { ok: false; message: string };

export async function resetTemporaryPasswordAction(input: {
  userId: string;
}): Promise<ResetPasswordResult> {
  try {
    await requireRole(["pemilik"]);
  } catch {
    return { ok: false, message: MESSAGES.errors.FORBIDDEN };
  }

  const parsed = resetUserPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: MESSAGES.errors.VALIDATION };
  }

  const adminClient = createAdminClient();
  const existing = await adminClient.auth.admin.getUserById(parsed.data.userId);
  if (existing.error || !existing.data.user) {
    return { ok: false, message: "Pengguna tidak ditemukan." };
  }

  const temporaryPassword = generateTemporaryPassword();
  const updated = await adminClient.auth.admin.updateUserById(parsed.data.userId, {
    password: temporaryPassword,
    user_metadata: {
      ...(existing.data.user.user_metadata ?? {}),
      must_change_password: true,
    },
  });

  if (updated.error) {
    return { ok: false, message: MESSAGES.errors.UNKNOWN };
  }

  revalidatePath("/master/pengguna");
  return { ok: true, temporaryPassword };
}
