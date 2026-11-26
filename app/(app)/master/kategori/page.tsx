import { PlaceholderPage } from "@/components/domain";
import { RoleGuard } from "@/components/domain/role-guard";

export default function MasterKategoriPage() {
  return (
    <RoleGuard roles={["pemilik"]}>
      <PlaceholderPage
        eyebrow="Master Data"
        title="Kategori Produk"
        description="Kelola kategori Kaos Sablon, Kemeja Korsa, PDH, dan PDL beserta daftar ukuran dan personalisasi."
        roles="Pemilik"
        phaseNote="Diaktifkan di Fase 4 (P4-02)"
        items={[
          { label: "Kaos Sablon & Kemeja Korsa", value: "S sampai XXXL (massal)" },
          { label: "PDH & PDL", value: "S sampai XXXL + KHUSUS (personal)" },
        ]}
        links={[
          { href: "/master/produk", label: "Produk" },
          { href: "/master/pengguna", label: "Pengguna" },
          { href: "/master/kesiapan", label: "Kesiapan Data", accent: true },
        ]}
      />
    </RoleGuard>
  );
}
