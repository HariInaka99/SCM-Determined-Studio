import { PlaceholderPage } from "@/components/domain";

export default function MasterPenggunaPage() {
  return (
    <PlaceholderPage
      eyebrow="Manajemen Akses"
      title="Pengguna dan Peran"
      description="Kelola akun admin, produksi, dan pemilik. Pemilik terakhir dilindungi dari penonaktifan (R13)."
      roles="Pemilik"
      phaseNote="Diaktifkan di Fase 3 (P3-04)"
      items={[
        { label: "Peran tersedia", value: "Admin, Produksi, Pemilik (peran jamak didukung)" },
        { label: "Pendaftaran mandiri", value: "Dimatikan; akun dibuat oleh Pemilik" },
      ]}
      links={[{ href: "/master/pengaturan", label: "Pengaturan Studio" }]}
    />
  );
}
