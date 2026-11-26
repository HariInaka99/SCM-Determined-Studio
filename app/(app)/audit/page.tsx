import { PlaceholderPage } from "@/components/domain";
import { RoleGuard } from "@/components/domain/role-guard";

export default function AuditPage() {
  return (
    <RoleGuard roles={["pemilik"]}>
      <PlaceholderPage
        eyebrow="Jejak Audit Append-Only"
        title="Audit Log Sistem"
        description="Catatan perubahan pesanan, stok, pembayaran, persetujuan, dan master data."
        roles="Pemilik"
        phaseNote="Diaktifkan di Fase 9 (P9-04)"
        items={[
          { label: "Sifat tabel", value: "Append-only (tanpa UPDATE/DELETE)" },
          { label: "Filter", value: "Tabel, pelaku, dan rentang waktu" },
        ]}
        links={[{ href: "/laporan", label: "Kembali ke Laporan" }]}
      />
    </RoleGuard>
  );
}
