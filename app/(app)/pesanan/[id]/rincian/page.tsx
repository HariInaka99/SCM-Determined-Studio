import { RoleGuard } from "@/components/domain/role-guard";
import { PrintSheet } from "@/components/print";
import {
  SAMPLE_ORDERS,
  SAMPLE_PACKING_LINES,
  SAMPLE_STUDIO_HEADER,
} from "@/lib/domain/sample-data";

export default async function RincianPrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = SAMPLE_ORDERS.find((item) => item.id === id) ?? SAMPLE_ORDERS[0];

  return (
    <RoleGuard roles={["admin", "produksi", "pemilik"]}>
      <PrintSheet
        studio={SAMPLE_STUDIO_HEADER}
        documentTitle="LEMBAR RINCIAN PAKET"
        documentNumber={order.orderNumber}
        documentMeta="Tanpa harga · Verifikasi ukuran per baris"
        printedAt="26 Nov 2026"
        backHref={`/pesanan/${id}`}
        backLabel="Kembali ke Pesanan"
      >
        <table className="w-full border-collapse border border-line text-left text-sm">
          <thead className="bg-steel-100 text-steel-700">
            <tr>
              <th scope="col" className="border border-line px-3 py-2 font-semibold">
                Penerima
              </th>
              <th scope="col" className="border border-line px-3 py-2 font-semibold">
                Ukuran
              </th>
              <th scope="col" className="border border-line px-3 py-2 text-right font-semibold">
                Dipesan
              </th>
              <th scope="col" className="border border-line px-3 py-2 text-right font-semibold">
                Terkemas
              </th>
            </tr>
          </thead>
          <tbody>
            {SAMPLE_PACKING_LINES.map((line) => (
              <tr key={line.id}>
                <td className="border border-line px-3 py-2 font-medium">
                  {line.recipientLabel ?? "-"}
                </td>
                <td className="border border-line px-3 py-2">
                  <span className="font-semibold">{line.size}</span>
                  {line.size === "KHUSUS" && line.sizeNote ? (
                    <span className="block text-xs text-muted">{line.sizeNote}</span>
                  ) : null}
                </td>
                <td className="border border-line px-3 py-2 text-right tabular-nums">
                  {line.ordered}
                </td>
                <td className="border border-line px-3 py-2 text-right tabular-nums">
                  {line.packed}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </PrintSheet>
    </RoleGuard>
  );
}
