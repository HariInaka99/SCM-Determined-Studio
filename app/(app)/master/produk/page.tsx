import { PlaceholderPage } from "@/components/domain";
import { RoleGuard } from "@/components/domain/role-guard";

export default function MasterProdukPage() {
  return (
    <RoleGuard roles={["pemilik"]}>
      <PlaceholderPage
        eyebrow="Master Data"
        title="Produk dan Kebutuhan Kain per Ukuran"
        description="Atur model produk dan kebutuhan kain per ukuran agar pesanan dapat dihitung stoknya (D-10)."
        roles="Pemilik"
        phaseNote="Diaktifkan di Fase 4 (P4-03)"
        items={[
          { label: "Aturan wajib (D-10)", value: "Tanpa spesifikasi kain, pesanan diblokir" },
          { label: "Toleransi buangan kain", value: "5% default (TODO pemilik)" },
        ]}
        links={[{ href: "/master/bahan", label: "Lanjut ke Bahan" }]}
      />
    </RoleGuard>
  );
}
