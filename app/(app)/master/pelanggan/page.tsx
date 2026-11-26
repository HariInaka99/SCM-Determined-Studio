import { PlaceholderPage } from "@/components/domain";
import { RoleGuard } from "@/components/domain/role-guard";

export default function MasterPelangganPage() {
  return (
    <RoleGuard roles={["admin", "pemilik"]}>
      <PlaceholderPage
        eyebrow="Master Data"
        title="Daftar Pelanggan"
        description="Data pelanggan hanya dapat diakses oleh Admin dan Pemilik (R12)."
        roles="Admin, Pemilik"
        phaseNote="Diaktifkan di Fase 4 (P4-05)"
        items={[
          { label: "CONTOH Pelanggan 1", value: "CONTOH Himpunan SI UNIKU" },
          { label: "CONTOH Pelanggan 2", value: "CONTOH BEM FKOM" },
        ]}
        links={[{ href: "/pesanan/baru", label: "Buat Pesanan Baru", accent: true }]}
      />
    </RoleGuard>
  );
}
