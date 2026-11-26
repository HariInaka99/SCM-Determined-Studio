import Link from "next/link";
import { ClipboardList, Plus, Scissors, Wallet } from "lucide-react";
import { PageBanner, StatCard } from "@/components/domain";
import { RoleGuard } from "@/components/domain/role-guard";
import { OrdersTable } from "@/app/(app)/pesanan/orders-table";
import { SAMPLE_ORDERS } from "@/lib/domain/sample-data";
import { rupiah } from "@/lib/format";

export default function PesananPage() {
  const totalValue = SAMPLE_ORDERS.reduce((sum, item) => sum + item.agreedTotal, 0);
  const totalQty = SAMPLE_ORDERS.reduce((sum, item) => sum + item.totalQty, 0);

  return (
    <RoleGuard roles={["admin", "pemilik"]}>
      <div className="space-y-5">
        <PageBanner
          eyebrow="Catatan Satu Pintu"
          title="Daftar Pesanan"
          description="Pantau pesanan kaos sablon, kemeja korsa, PDH, dan PDL menurut tenggat."
          highlightLabel="Menunggu verifikasi bahan"
          highlightValue="1 pesanan (CONTOH-DS-2611-0002)"
          action={
            <Link
              href="/pesanan/baru"
              className="inline-flex min-h-12 items-center gap-2 rounded-[var(--radius-control)] bg-orchid-700 px-4 text-sm font-semibold text-surface hover:bg-orchid-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Pesanan Baru</span>
            </Link>
          }
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            tone="violet"
            label="CONTOH Pesanan Aktif"
            value={String(SAMPLE_ORDERS.length)}
            caption="Diurutkan menurut tenggat"
            icon={<ClipboardList className="h-5 w-5" />}
          />
          <StatCard
            tone="steel"
            label="CONTOH Total Potong"
            value={`${totalQty} potong`}
            caption="Kaos, korsa, PDH, PDL"
            icon={<Scissors className="h-5 w-5" />}
          />
          <StatCard
            tone="orchid"
            label="CONTOH Nilai Pesanan"
            value={rupiah(totalValue)}
            caption="Data contoh Fase 1"
            icon={<Wallet className="h-5 w-5" />}
          />
        </div>

        <OrdersTable rows={SAMPLE_ORDERS} />
      </div>
    </RoleGuard>
  );
}
