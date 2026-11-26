"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { LAST_ACTIVITY_COOKIE } from "@/lib/supabase/proxy";
import { getHomeForRoles, type AppRole } from "@/lib/auth/role-config";
import { getPublicEnv } from "@/lib/env.public";
import { changePasswordSchema } from "@/lib/validation/auth";
import { MESSAGES } from "@/lib/messages";

export type ChangePasswordActionState = {
  error?: string;
  fieldErrors?: {
    password?: string;
    confirmPassword?: string;
  };
};

export async function changePasswordAction(
  _prevState: ChangePasswordActionState,
  formData: FormData,
): Promise<ChangePasswordActionState> {
  const parsed = changePasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    const fieldErrors: ChangePasswordActionState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      if (issue.path[0] === "password" && !fieldErrors.password) {
        fieldErrors.password = issue.message;
      }
      if (issue.path[0] === "confirmPassword" && !fieldErrors.confirmPassword) {
        fieldErrors.confirmPassword = issue.message;
      }
    }
    return { fieldErrors };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/masuk");
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
    data: { must_change_password: false },
  });

  if (error) {
    return { error: MESSAGES.errors.UNKNOWN };
  }

  const cookieStore = await cookies();
  cookieStore.set(LAST_ACTIVITY_COOKIE, String(Date.now()), {
    httpOnly: true,
    sameSite: "lax",
    secure: getPublicEnv().NEXT_PUBLIC_SITE_URL.startsWith("https://"),
    path: "/",
  });

  const { data: roleRows } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id);

  const roles: AppRole[] = (roleRows ?? []).map((row) => row.role);
  if (roles.length === 0) {
    redirect("/masuk?alasan=sandi_diubah");
  }

  redirect(getHomeForRoles(roles));
}
