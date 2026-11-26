import { PlaceholderPage } from "@/components/domain";
import { RoleGuard } from "@/components/domain/role-guard";

export default function StokOpnamePage() {
  return (
    <RoleGuard roles={["produksi", "pemilik"]}>
      <PlaceholderPage
        eyebrow="Kontrol Inventaris Mingguan"
        title="Opname Stok Mingguan"
        description="Selisih ≤ 2% diterapkan langsung; selisih di atas 2% menunggu persetujuan pemilik."
        roles="Produksi, Pemilik"
        phaseNote="Diaktifkan di Fase 7 (P7-05)"
        items={[
          { label: "Toleransi otomatis", value: "2% dari stok sistem (default Q-11)" },
          { label: "Alasan selisih", value: "Wajib diisi bila fisik berbeda dari sistem" },
        ]}
        links={[{ href: "/stok", label: "Kembali ke Ringkasan Stok" }]}
      />
    </RoleGuard>
  );
}
