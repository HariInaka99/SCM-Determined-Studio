import Link from "next/link";
import { Boxes, ClipboardCheck, Layers, Plus } from "lucide-react";
import { PageBanner, StatCard, StockPanel } from "@/components/domain";
import { RoleGuard } from "@/components/domain/role-guard";
import { SAMPLE_STOCK_ROWS } from "@/lib/domain/sample-data";
import { meter } from "@/lib/format";

export default function StokPage() {
  const totalAvailable = SAMPLE_STOCK_ROWS.reduce((sum, item) => sum + item.available, 0);
  const lowCount = SAMPLE_STOCK_ROWS.filter((item) => item.shortage > 0).length;

  return (
    <RoleGuard roles={["admin", "produksi", "pemilik"]}>
      <div className="space-y-5">
        <PageBanner
          eyebrow="Inventaris Bahan Baku"
          title="Ringkasan Stok Bahan"
          description="Stok fisik kolam utama dan sisa potongan dicatat sebagai pergerakan append-only."
          highlightLabel="Bahan di bawah kebutuhan aktif"
          highlightValue={`${lowCount} bahan (CONTOH American Drill Navy kurang 4,0 m)`}
          action={
            <>
              <Link
                href="/stok/catat"
                className="inline-flex min-h-12 items-center gap-1.5 rounded-[var(--radius-control)] bg-orchid-700 px-4 text-sm font-semibold text-surface hover:bg-orchid-800"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Catat Stok</span>
              </Link>
              <Link
                href="/stok/opname"
                className="inline-flex min-h-12 items-center gap-1.5 rounded-[var(--radius-control)] bg-violet-600 px-4 text-sm font-semibold text-surface hover:bg-violet-700"
              >
                <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                <span>Opname Mingguan</span>
              </Link>
            </>
          }
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            tone="violet"
            label="CONTOH Tersedia (Kolam Utama)"
            value={meter(totalAvailable)}
            caption="3 jenis kain utama"
            icon={<Boxes className="h-5 w-5" />}
          />
          <StatCard
            tone="steel"
            label="CONTOH Kolam Sisa Potongan"
            value={meter(6.5)}
            caption="Tercatat terpisah dari stok utama"
            icon={<Layers className="h-5 w-5" />}
          />
          <StatCard
            tone="orchid"
            label="CONTOH Stok Menipis"
            value={`${lowCount} bahan`}
            caption="Memerlukan pembelian ulang"
            icon={<ClipboardCheck className="h-5 w-5" />}
          />
        </div>

        <StockPanel title="Ketersediaan Bahan Terhadap Pesanan Aktif" rows={SAMPLE_STOCK_ROWS} />
      </div>
    </RoleGuard>
  );
}
