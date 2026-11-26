import { PlaceholderPage } from "@/components/domain";
import { RoleGuard } from "@/components/domain/role-guard";

export default function StokCatatPage() {
  return (
    <RoleGuard roles={["produksi", "pemilik"]}>
      <PlaceholderPage
        eyebrow="Pergerakan Stok"
        title="Catat Stok Masuk dan Sisa Terpakai"
        description="Setiap pencatatan menambah baris baru pada buku pergerakan stok (append-only)."
        roles="Produksi, Pemilik"
        phaseNote="Diaktifkan di Fase 7 (P7-02)"
        items={[
          { label: "Kolam stok", value: "Utama (main) dan Sisa Potongan (remnant)" },
          { label: "Penyesuaian langsung", value: "Khusus Pemilik dengan alasan wajib" },
        ]}
        links={[{ href: "/stok", label: "Kembali ke Ringkasan Stok" }]}
      />
    </RoleGuard>
  );
}
