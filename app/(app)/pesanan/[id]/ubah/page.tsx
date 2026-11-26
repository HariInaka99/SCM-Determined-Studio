import { PlaceholderPage } from "@/components/domain";
import { RoleGuard } from "@/components/domain/role-guard";

export default async function PesananUbahPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <RoleGuard roles={["admin", "pemilik"]}>
      <PlaceholderPage
        eyebrow="Revisi Bernomor Versi"
        title={`Ubah Pesanan (${id})`}
        description="Revisi sebelum pemotongan memeriksa ulang stok; revisi terlambat memerlukan persetujuan pemilik."
        roles="Admin, Pemilik"
        phaseNote="Diaktifkan di Fase 5 (P5-04)"
        items={[
          { label: "Versi aktif", value: "Versi 1 (CONTOH)" },
          { label: "Perlindungan konflik", value: "Menolak simpan bila versi berubah" },
        ]}
        links={[{ href: `/pesanan/${id}`, label: "Kembali ke Detail Pesanan" }]}
      />
    </RoleGuard>
  );
}
