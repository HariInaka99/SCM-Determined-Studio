import { PlaceholderPage } from "@/components/domain";
import { RoleGuard } from "@/components/domain/role-guard";

export default function PersetujuanPage() {
  return (
    <RoleGuard roles={["pemilik"]}>
      <PlaceholderPage
        eyebrow="Keputusan Pemilik"
        title="Kotak Persetujuan"
        description="Tinjau dan putuskan override stok, revisi terlambat, selisih opname, dan pengecualian pengemasan."
        roles="Pemilik"
        phaseNote="Diaktifkan di Fase 6–9"
        items={[
          { label: "CONTOH Override stok", value: "1 permintaan menunggu (ETA 30 Nov 2026)" },
          { label: "CONTOH Selisih opname", value: "1 permintaan menunggu (> 2%)" },
        ]}
        links={[{ href: "/dasbor", label: "Kembali ke Dasbor" }]}
      />
    </RoleGuard>
  );
}
