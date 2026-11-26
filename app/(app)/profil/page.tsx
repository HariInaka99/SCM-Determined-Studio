import { Suspense } from "react";
import { PageBanner } from "@/components/domain/page-banner";
import { SkeletonCard } from "@/components/ui/skeleton";
import { ROLE_LABELS } from "@/lib/auth/role-config";
import { requirePageRole } from "@/lib/auth/roles";
import { ProfileClient } from "@/app/(app)/profil/profile-client";

async function ProfileContent() {
  const session = await requirePageRole(["admin", "produksi", "pemilik"]);
  const roleLabel = session.roles.map((r) => ROLE_LABELS[r]).join(" · ");

  return (
    <div className="space-y-5">
      <PageBanner
        eyebrow="Akun Saya"
        title="Profil Pengguna"
        description="Ubah nama tampilan, nomor telepon, dan kata sandi akun Anda."
        highlightLabel="Peran aktif"
        highlightValue={roleLabel}
      />
      <ProfileClient
        email={session.email}
        initialFullName={session.fullName}
        initialPhone={session.phone ?? ""}
        roles={session.roles}
      />
    </div>
  );
}

export default function ProfilPage() {
  return (
    <Suspense fallback={<SkeletonCard rows={4} label="Memuat profil pengguna" />}>
      <ProfileContent />
    </Suspense>
  );
}
