import { PlaceholderPage } from "@/components/domain";
import { RoleGuard } from "@/components/domain/role-guard";

export default function MasterPengaturanPage() {
  return (
    <RoleGuard roles={["pemilik"]}>
      <PlaceholderPage
        eyebrow="Konfigurasi Studio"
        title="Pengaturan Studio"
        description="Nama studio, rekening bank invoice, persen DP, buangan kain, masa reservasi, dan toleransi opname."
        roles="Pemilik"
        phaseNote="Diaktifkan di Fase 4 (P4-01)"
        items={[
          { label: "Persen DP default", value: "50% (Q-09)" },
          { label: "Lama reservasi sebelum DP", value: "3 hari (Q-10)" },
          { label: "Rekening BCA & Mandiri", value: "TODO(pemilik) (Q-12)" },
        ]}
        links={[{ href: "/master/kesiapan", label: "Cek Kesiapan Data", accent: true }]}
      />
    </RoleGuard>
  );
}
