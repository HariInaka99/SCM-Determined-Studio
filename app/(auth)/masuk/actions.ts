"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { LAST_ACTIVITY_COOKIE } from "@/lib/supabase/proxy";
import { getHomeForRoles, isSafeInternalRedirect, type AppRole } from "@/lib/auth/role-config";
import { getPublicEnv } from "@/lib/env.public";
import { loginSchema } from "@/lib/validation/auth";
import { MESSAGES } from "@/lib/messages";

export type LoginActionState = {
  error?: string;
  fieldErrors?: {
    email?: string;
    password?: string;
  };
};

export async function loginAction(
  _prevState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: typeof formData.get("next") === "string" ? formData.get("next") : undefined,
  });

  if (!parsed.success) {
    const fieldErrors: LoginActionState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      if (issue.path[0] === "email" && !fieldErrors.email) fieldErrors.email = issue.message;
      if (issue.path[0] === "password" && !fieldErrors.password) {
        fieldErrors.password = issue.message;
      }
    }
    return { fieldErrors };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return { error: MESSAGES.auth.invalidCredentials };
  }

  const [{ data: roleRows }, { data: profile }] = await Promise.all([
    supabase.from("user_roles").select("role").eq("user_id", data.user.id),
    supabase.from("profiles").select("is_active").eq("id", data.user.id).maybeSingle(),
  ]);

  const roles: AppRole[] = (roleRows ?? []).map((row) => row.role);
  const isActive = Boolean(profile?.is_active) && roles.length > 0;

  if (!isActive) {
    await supabase.auth.signOut();
    const cookieStore = await cookies();
    cookieStore.delete(LAST_ACTIVITY_COOKIE);
    return { error: MESSAGES.auth.inactiveOrNoRole };
  }

  const cookieStore = await cookies();
  cookieStore.set(LAST_ACTIVITY_COOKIE, String(Date.now()), {
    httpOnly: true,
    sameSite: "lax",
    secure: getPublicEnv().NEXT_PUBLIC_SITE_URL.startsWith("https://"),
    path: "/",
  });

  if (data.user.user_metadata?.must_change_password === true) {
    redirect("/atur-sandi");
  }

  const target = isSafeInternalRedirect(parsed.data.next)
    ? parsed.data.next
    : getHomeForRoles(roles);
  redirect(target);
}
