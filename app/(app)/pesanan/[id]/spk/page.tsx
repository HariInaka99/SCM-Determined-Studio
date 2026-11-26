import { RoleGuard } from "@/components/domain/role-guard";
import { PrintSheet } from "@/components/print";
import {
  SAMPLE_ORDERS,
  SAMPLE_PACKING_LINES,
  SAMPLE_STUDIO_HEADER,
} from "@/lib/domain/sample-data";

export default async function SpkPrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = SAMPLE_ORDERS.find((item) => item.id === id) ?? SAMPLE_ORDERS[0];

  return (
    <RoleGuard roles={["admin", "produksi", "pemilik"]}>
      <PrintSheet
        studio={SAMPLE_STUDIO_HEADER}
        documentTitle="SURAT PERINTAH KERJA (SPK)"
        documentNumber={order.orderNumber}
        documentMeta={`Versi aktif 1 · Tenggat ${order.deadline}`}
        printedAt="26 Nov 2026"
        backHref={`/pesanan/${id}`}
        backLabel="Kembali ke Pesanan"
      >
        <section className="print-avoid-break grid grid-cols-1 gap-3 border border-line p-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs text-muted">Produk</p>
            <p className="font-semibold text-ink">{order.productName}</p>
          </div>
          <div>
            <p className="text-xs text-muted">Kategori & Jumlah</p>
            <p className="font-semibold tabular-nums text-ink">
              {order.category} — {order.totalQty} potong
            </p>
          </div>
          <div className="sm:col-span-2">
            <p className="text-xs text-muted">Catatan Produksi</p>
            <p className="text-ink">
              CONTOH Bordir nama dada kanan, logo instansi lengan kiri. Harga dan kontak pelanggan
              sengaja tidak ditampilkan pada SPK.
            </p>
          </div>
        </section>

        <section>
          <h2 className="mb-2 text-sm font-semibold text-ink">Rincian Baris Pesanan</h2>
          <table className="w-full border-collapse border border-line text-left text-sm">
            <thead className="bg-steel-100 text-steel-700">
              <tr>
                <th scope="col" className="border border-line px-3 py-2 font-semibold">
                  No
                </th>
                <th scope="col" className="border border-line px-3 py-2 font-semibold">
                  Penerima
                </th>
                <th scope="col" className="border border-line px-3 py-2 font-semibold">
                  Ukuran
                </th>
                <th scope="col" className="border border-line px-3 py-2 font-semibold">
                  Catatan Ukuran
                </th>
                <th scope="col" className="border border-line px-3 py-2 text-right font-semibold">
                  Jumlah
                </th>
              </tr>
            </thead>
            <tbody>
              {SAMPLE_PACKING_LINES.map((line, index) => (
                <tr key={line.id}>
                  <td className="border border-line px-3 py-2 tabular-nums">{index + 1}</td>
                  <td className="border border-line px-3 py-2 font-medium">
                    {line.recipientLabel ?? "-"}
                  </td>
                  <td className="border border-line px-3 py-2 font-semibold">{line.size}</td>
                  <td className="border border-line px-3 py-2 text-muted">
                    {line.sizeNote ?? "-"}
                  </td>
                  <td className="border border-line px-3 py-2 text-right tabular-nums">
                    {line.ordered}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </PrintSheet>
    </RoleGuard>
  );
}
