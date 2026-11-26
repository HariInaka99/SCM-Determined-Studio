import { PlaceholderPage } from "@/components/domain";
import { RoleGuard } from "@/components/domain/role-guard";

export default function MasterBahanPage() {
  return (
    <RoleGuard roles={["pemilik"]}>
      <PlaceholderPage
        eyebrow="Master Data"
        title="Bahan Baku, Pengganti, dan Konsumsi"
        description="Kelola kain, aksesori, tinta, dan bahan pengganti saat stok utama habis."
        roles="Pemilik"
        phaseNote="Diaktifkan di Fase 4 (P4-04)"
        items={[
          { label: "Dilacak per pesanan", value: "Kain dan aksesori (reservasi aktif)" },
          { label: "Batas minimum & opname", value: "Tinta, film DTF, benang" },
        ]}
        links={[{ href: "/master/pelanggan", label: "Lanjut ke Pelanggan" }]}
      />
    </RoleGuard>
  );
}
