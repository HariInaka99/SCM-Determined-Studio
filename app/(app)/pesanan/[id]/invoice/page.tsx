import { RoleGuard } from "@/components/domain/role-guard";
import { PrintSheet } from "@/components/print";
import { SAMPLE_ORDERS, SAMPLE_STUDIO_HEADER } from "@/lib/domain/sample-data";
import { rupiah } from "@/lib/format";

export default async function InvoicePrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = SAMPLE_ORDERS.find((item) => item.id === id) ?? SAMPLE_ORDERS[0];
  const remaining = order.agreedTotal - order.dpAmount;

  return (
    <RoleGuard roles={["admin", "pemilik"]}>
      <PrintSheet
        studio={SAMPLE_STUDIO_HEADER}
        documentTitle="INVOICE PESANAN"
        documentNumber={`INV-${order.orderNumber}`}
        documentMeta={`Tenggat ${order.deadline}`}
        printedAt="26 Nov 2026"
        backHref={`/pesanan/${id}`}
        backLabel="Kembali ke Pesanan"
      >
        <section className="print-avoid-break grid grid-cols-1 gap-3 border border-line p-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs text-muted">Pelanggan</p>
            <p className="font-semibold text-ink">{order.customer}</p>
          </div>
          <div>
            <p className="text-xs text-muted">Nomor Pesanan</p>
            <p className="font-semibold tabular-nums text-ink">{order.orderNumber}</p>
          </div>
        </section>

        <table className="w-full border-collapse border border-line text-left text-sm">
          <thead className="bg-steel-100 text-steel-700">
            <tr>
              <th scope="col" className="border border-line px-3 py-2 font-semibold">
                Uraian
              </th>
              <th scope="col" className="border border-line px-3 py-2 text-right font-semibold">
                Jumlah
              </th>
              <th scope="col" className="border border-line px-3 py-2 text-right font-semibold">
                Nominal
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-line px-3 py-2">{order.productName}</td>
              <td className="border border-line px-3 py-2 text-right tabular-nums">
                {order.totalQty} potong
              </td>
              <td className="border border-line px-3 py-2 text-right font-semibold tabular-nums">
                {rupiah(order.agreedTotal)}
              </td>
            </tr>
            <tr>
              <td colSpan={2} className="border border-line px-3 py-2 font-medium">
                Uang Muka (DP 50%)
              </td>
              <td className="border border-line px-3 py-2 text-right font-semibold tabular-nums">
                {rupiah(order.dpAmount)}
              </td>
            </tr>
            <tr>
              <td colSpan={2} className="border border-line px-3 py-2 font-medium">
                Sisa Pelunasan
              </td>
              <td className="border border-line px-3 py-2 text-right font-semibold tabular-nums">
                {rupiah(remaining)}
              </td>
            </tr>
          </tbody>
        </table>

        <section className="print-avoid-break border border-line p-4 text-xs text-muted">
          <p className="font-semibold text-ink">Rekening Pembayaran</p>
          <p className="mt-1">BCA: TODO(pemilik) · Mandiri: TODO(pemilik)</p>
        </section>
      </PrintSheet>
    </RoleGuard>
  );
}
