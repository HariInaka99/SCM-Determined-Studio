import Link from "next/link";
import { FileText, Printer, Receipt } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageBanner, SizeMatrix, StatusBadge, StockPanel } from "@/components/domain";
import { RoleGuard } from "@/components/domain/role-guard";
import { SAMPLE_ORDERS, SAMPLE_PACKING_LINES, SAMPLE_STOCK_ROWS } from "@/lib/domain/sample-data";
import { rupiah } from "@/lib/format";

export default async function PesananDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = SAMPLE_ORDERS.find((item) => item.id === id) ?? SAMPLE_ORDERS[0];

  return (
    <RoleGuard roles={["admin", "pemilik"]}>
      <div className="space-y-5">
        <PageBanner
          eyebrow={`Detail Pesanan · ${order.category}`}
          title={order.orderNumber}
          description={`${order.customer} — ${order.productName}`}
          highlightLabel={`Tenggat: ${order.deadline}`}
          highlightValue={`${order.totalQty} potong · ${rupiah(order.agreedTotal)}`}
          action={
            <>
              <Link
                href={`/pesanan/${id}/spk`}
                className="inline-flex min-h-12 items-center gap-1.5 rounded-[var(--radius-control)] bg-violet-600 px-4 text-sm font-semibold text-surface hover:bg-violet-700"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                <span>Cetak SPK</span>
              </Link>
              <Link
                href={`/pesanan/${id}/invoice`}
                className="inline-flex min-h-12 items-center gap-1.5 rounded-[var(--radius-control)] bg-orchid-700 px-4 text-sm font-semibold text-surface hover:bg-orchid-800"
              >
                <Receipt className="h-4 w-4" aria-hidden="true" />
                <span>Invoice</span>
              </Link>
            </>
          }
        />

        <Card>
          <CardHeader
            title="Ringkasan Pesanan dan Pembayaran"
            action={<StatusBadge status={order.status} />}
          />
          <CardBody>
            <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-[var(--radius-control)] border border-line bg-canvas p-3">
                <dt className="text-xs text-muted">Pelanggan</dt>
                <dd className="mt-1 font-semibold text-ink">{order.customer}</dd>
              </div>
              <div className="rounded-[var(--radius-control)] border border-line bg-canvas p-3">
                <dt className="text-xs text-muted">Harga Disepakati</dt>
                <dd className="mt-1 font-semibold tabular-nums text-ink">
                  {rupiah(order.agreedTotal)}
                </dd>
              </div>
              <div className="rounded-[var(--radius-control)] border border-line bg-canvas p-3">
                <dt className="text-xs text-muted">DP 50%</dt>
                <dd className="mt-1 font-semibold tabular-nums text-ink">
                  {rupiah(order.dpAmount)}
                </dd>
              </div>
              <div className="rounded-[var(--radius-control)] border border-line bg-canvas p-3">
                <dt className="text-xs text-muted">Dokumen Terkait</dt>
                <dd className="mt-1 flex flex-wrap gap-3">
                  <Link
                    href={`/pesanan/${id}/ubah`}
                    className="font-semibold text-violet-700 underline underline-offset-2"
                  >
                    Revisi
                  </Link>
                  <Link
                    href={`/pesanan/${id}/rincian`}
                    className="inline-flex items-center gap-1 font-semibold text-violet-700 underline underline-offset-2"
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Rincian Paket</span>
                  </Link>
                </dd>
              </div>
            </dl>
          </CardBody>
        </Card>

        <StockPanel rows={SAMPLE_STOCK_ROWS} />
        <SizeMatrix lines={SAMPLE_PACKING_LINES} />
      </div>
    </RoleGuard>
  );
}
