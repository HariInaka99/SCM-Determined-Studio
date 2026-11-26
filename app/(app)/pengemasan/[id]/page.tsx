import { PlaceholderPage } from "@/components/domain";
import { RoleGuard } from "@/components/domain/role-guard";

export default async function PengemasanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <RoleGuard roles={["produksi", "pemilik"]}>
      <PlaceholderPage
        eyebrow="Verifikasi Pengemasan"
        title={`Pengemasan Pesanan (${id})`}
        description="Pencocokan jumlah aktual per baris pesanan (termasuk penerima PDH dan PDL)."
        roles="Produksi, Pemilik"
        phaseNote="Diaktifkan di Fase 8 (P8-01, P8-02)"
        items={[
          { label: "Syarat selesai", value: "Seluruh baris pesanan cocok 100%" },
          { label: "Pengecualian", value: "Hanya dengan persetujuan pemilik" },
        ]}
        links={[{ href: `/pesanan/${id}/rincian`, label: "Cetak Lembar Rincian" }]}
      />
    </RoleGuard>
  );
}
