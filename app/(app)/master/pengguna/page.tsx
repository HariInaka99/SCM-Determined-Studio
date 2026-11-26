import { Suspense } from "react";
import { PageBanner } from "@/components/domain/page-banner";
import { SkeletonCard } from "@/components/ui/skeleton";
import { requirePageRole, type AppRole } from "@/lib/auth/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  UserManagementClient,
  type ManagedUser,
} from "@/app/(app)/master/pengguna/user-management-client";

async function UsersContent() {
  const session = await requirePageRole(["pemilik"]);
  const supabase = await createClient();
  const adminClient = createAdminClient();

  const [{ data: profiles }, { data: roleRows }, authUsersRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, phone, is_active, created_at")
      .order("created_at", { ascending: true }),
    supabase.from("user_roles").select("user_id, role"),
    adminClient.auth.admin.listUsers({ page: 1, perPage: 200 }),
  ]);

  const rolesByUser = new Map<string, AppRole[]>();
  for (const row of roleRows ?? []) {
    const existing = rolesByUser.get(row.user_id) ?? [];
    existing.push(row.role);
    rolesByUser.set(row.user_id, existing);
  }

  const authMap = new Map(
    (authUsersRes.data?.users ?? []).map((u) => [
      u.id,
      {
        email: u.email ?? "",
        mustChangePassword: u.user_metadata?.must_change_password === true,
      },
    ]),
  );

  const managedUsers: ManagedUser[] = (profiles ?? []).map((profile) => {
    const authInfo = authMap.get(profile.id);
    return {
      id: profile.id,
      email: authInfo?.email ?? "(email tidak tersedia)",
      fullName: profile.full_name.trim() || authInfo?.email || "Pengguna",
      phone: profile.phone,
      isActive: profile.is_active,
      roles: rolesByUser.get(profile.id) ?? [],
      mustChangePassword: authInfo?.mustChangePassword ?? false,
    };
  });

  const activeCount = managedUsers.filter((u) => u.isActive).length;

  return (
    <div className="space-y-5">
      <PageBanner
        eyebrow="Manajemen Akses"
        title="Pengguna dan Peran"
        description="Buat akun internal, atur peran jamak, dan kelola status aktif. Pemilik terakhir dilindungi basis data."
        highlightLabel="Pengguna aktif saat ini"
        highlightValue={`${activeCount} dari ${managedUsers.length} akun`}
      />
      <UserManagementClient users={managedUsers} currentUserId={session.id} />
    </div>
  );
}

export default function MasterPenggunaPage() {
  return (
    <Suspense fallback={<SkeletonCard rows={5} label="Memuat daftar pengguna" />}>
      <UsersContent />
    </Suspense>
  );
}
