import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getHomeForRoles, hasAllowedRole, type AppRole } from "@/lib/auth/role-config";

export type SessionUser = {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  isActive: boolean;
  roles: AppRole[];
  mustChangePassword: boolean;
};

export class ForbiddenError extends Error {
  readonly code = "FORBIDDEN" as const;

  constructor(message = "FORBIDDEN") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  const [{ data: roleRows }, { data: profile }] = await Promise.all([
    supabase.from("user_roles").select("role").eq("user_id", user.id),
    supabase.from("profiles").select("full_name, phone, is_active").eq("id", user.id).maybeSingle(),
  ]);

  const roles: AppRole[] = (roleRows ?? []).map((row) => row.role);
  // RLS pada profiles hanya mengembalikan baris jika pengguna aktif dan memiliki peran internal.
  const isActive = Boolean(profile?.is_active) && roles.length > 0;
  const fullName =
    profile?.full_name?.trim() ||
    (typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name.trim()
      : "") ||
    user.email ||
    "Pengguna";

  return {
    id: user.id,
    email: user.email ?? "",
    fullName,
    phone: profile?.phone ?? null,
    isActive,
    roles,
    mustChangePassword: user.user_metadata?.must_change_password === true,
  };
}

export async function requireRole(allowedRoles: AppRole[]): Promise<SessionUser> {
  const session = await getSessionUser();
  if (!session || !session.isActive || !hasAllowedRole(session.roles, allowedRoles)) {
    throw new ForbiddenError("FORBIDDEN");
  }
  return session;
}

export async function requirePageRole(allowedRoles: AppRole[]): Promise<SessionUser> {
  await connection();
  const session = await getSessionUser();
  if (!session) {
    redirect("/masuk");
  }
  if (!session.isActive || session.roles.length === 0) {
    redirect("/masuk?alasan=nonaktif");
  }
  if (session.mustChangePassword) {
    redirect("/atur-sandi");
  }
  if (!hasAllowedRole(session.roles, allowedRoles)) {
    redirect(getHomeForRoles(session.roles));
  }
  return session;
}
