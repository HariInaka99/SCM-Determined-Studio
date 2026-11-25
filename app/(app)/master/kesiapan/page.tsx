import { PlaceholderPage } from "@/components/domain";

export default function MasterKesiapanPage() {
  return (
    <PlaceholderPage
      eyebrow="Pemeriksaan Pra-Operasional"
      title="Kesiapan Data Master"
      description="Daftar periksa data nyata dari pemilik sebelum pesanan sungguhan diterima."
      roles="Pemilik"
      phaseNote="Diaktifkan di Fase 4 (P4-06)"
      items={[
        { label: "Rekening bank invoice", value: "TODO(pemilik)" },
        { label: "Kebutuhan kain per ukuran", value: "TODO(pemilik)" },
        { label: "Daftar bahan & batas minimum", value: "TODO(pemilik)" },
      ]}
      links={[{ href: "/master/pengaturan", label: "Buka Pengaturan Studio" }]}
    />
  );
}
