import { PlaceholderPage } from "@/components/domain";
import { RoleGuard } from "@/components/domain/role-guard";

export default async function ProduksiDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <RoleGuard roles={["produksi", "pemilik"]}>
      <PlaceholderPage
        eyebrow="Tahap Produksi"
        title={`Eksekusi Produksi (${id})`}
        description="Mulai pemotongan mewajibkan pencatatan pemakaian aktual dan sisa potongan."
        roles="Produksi, Pemilik"
        phaseNote="Diaktifkan di Fase 7 (P7-03, P7-04)"
        items={[
          { label: "Tahap saat ini", value: "Pemotongan (CONTOH)" },
          { label: "Wajib sebelum potong", value: "Pemakaian aktual + sisa potongan" },
        ]}
        links={[
          { href: `/pesanan/${id}/spk`, label: "Buka SPK Cetak" },
          { href: `/pengemasan/${id}`, label: "Lanjut ke Pengemasan", accent: true },
        ]}
      />
    </RoleGuard>
  );
}
