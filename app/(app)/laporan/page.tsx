import { PlaceholderPage } from "@/components/domain";
import { RoleGuard } from "@/components/domain/role-guard";

export default function LaporanPage() {
  return (
    <RoleGuard roles={["pemilik"]}>
      <PlaceholderPage
        eyebrow="Pelaporan & Ekspor CSV"
        title="Laporan Operasional"
        description="Rekap volume produksi, penerimaan pembayaran, selisih opname, kesalahan pengemasan, dan durasi tahap."
        roles="Pemilik"
        phaseNote="Diaktifkan di Fase 9 (P9-03)"
        items={[
          { label: "Format ekspor", value: "CSV UTF-8 BOM pemisah titik koma (Excel ID)" },
          { label: "Audit log", value: "Tersedia di /audit khusus pemilik" },
        ]}
        links={[{ href: "/audit", label: "Buka Audit Log" }]}
      />
    </RoleGuard>
  );
}
