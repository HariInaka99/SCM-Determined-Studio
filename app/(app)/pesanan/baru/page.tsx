import { PlaceholderPage } from "@/components/domain";
import { RoleGuard } from "@/components/domain/role-guard";

export default function PesananBaruPage() {
  return (
    <RoleGuard roles={["admin", "pemilik"]}>
      <PlaceholderPage
        eyebrow="Pesanan Satu Pintu"
        title="Buat Pesanan Baru"
        description="Formulir pesanan tunggal dengan draf lokal dan panel cek stok langsung."
        roles="Admin, Pemilik"
        phaseNote="Diaktifkan di Fase 5 (P5-02)"
        items={[
          { label: "Draf lokal otomatis", value: "Tersimpan per 1 detik di browser" },
          { label: "Cek stok langsung", value: "Menghitung kain + 5% toleransi buangan" },
          { label: "Baris PDH / PDL", value: "Mendukung penerima personal dan ukuran KHUSUS" },
        ]}
        links={[{ href: "/pesanan", label: "Kembali ke Daftar Pesanan" }]}
      />
    </RoleGuard>
  );
}
