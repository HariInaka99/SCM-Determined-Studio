import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import {
  NumberStepper,
  SizeMatrix,
  StatCard,
  StatusBadge,
  StockPanel,
  formatShortageSentence,
} from "@/components/domain";
import { ORDER_STATUS_MAP, type OrderStatus } from "@/lib/domain/status";

describe("komponen data P1-04", () => {
  it("merender StatusBadge untuk seluruh 13 status pesanan dan flag hold", () => {
    for (const [status, display] of Object.entries(ORDER_STATUS_MAP)) {
      const html = renderToStaticMarkup(<StatusBadge status={status as OrderStatus} />);
      expect(html).toContain(display.label);
    }

    const matHold = renderToStaticMarkup(<StatusBadge kind="material_hold" eta="30 Nov 2026" />);
    expect(matHold).toContain("Menunggu bahan (ETA 30 Nov 2026)");
    expect(matHold).toContain("bg-warning-bg");

    const onHold = renderToStaticMarkup(<StatusBadge kind="on_hold" reason="Cek desain" />);
    expect(onHold).toContain("Ditahan: Cek desain");
    expect(onHold).toContain("bg-danger-bg");
  });

  it("merender NumberStepper dengan tombol 48 px, aria-label jelas, dan tabular-nums", () => {
    const html = renderToStaticMarkup(
      <NumberStepper label="Ukuran L" value={8} onChange={() => {}} unit="potong" />,
    );
    expect(html).toContain('aria-label="Kurangi Ukuran L"');
    expect(html).toContain('aria-label="Tambah Ukuran L"');
    expect(html).toContain("min-h-12 min-w-12");
    expect(html).toContain("tabular-nums");
    expect(html).toContain("potong");
  });

  it("merender StatCard dan DataTable (terisi dan kosong)", () => {
    const statHtml = renderToStaticMarkup(
      <StatCard tone="violet" label="CONTOH Pesanan" value="12" caption="Bulan ini" />,
    );
    expect(statHtml).toContain("CONTOH Pesanan");
    expect(statHtml).toContain("tabular-nums");

    type Row = { id: string; code: string; qty: number };
    const cols: DataTableColumn<Row>[] = [
      {
        id: "code",
        header: "Kode",
        priority: "primary",
        sortable: true,
        sortValue: (r) => r.code,
        cell: (r) => r.code,
      },
      { id: "qty", header: "Jumlah", align: "right", cell: (r) => `${r.qty} potong` },
    ];
    const tableHtml = renderToStaticMarkup(
      <DataTable
        rows={[{ id: "1", code: "CONTOH-01", qty: 20 }]}
        columns={cols}
        getRowKey={(r) => r.id}
        searchable
      />,
    );
    expect(tableHtml).toContain("CONTOH-01");
    expect(tableHtml).toContain("md:hidden");
    expect(tableHtml).toContain("md:block");

    const emptyHtml = renderToStaticMarkup(
      <DataTable rows={[]} columns={cols} getRowKey={(r) => r.id} emptyTitle="Belum ada pesanan" />,
    );
    expect(emptyHtml).toContain("Belum ada pesanan");
  });

  it("merender SizeMatrix dengan teks selisih, penerima personal PDH/PDL, dan catatan ukuran KHUSUS", () => {
    const bulkHtml = renderToStaticMarkup(
      <SizeMatrix
        lines={[
          { id: "1", size: "L", ordered: 10, packed: 8 },
          { id: "2", size: "XL", ordered: 0, packed: 2 },
        ]}
      />,
    );
    expect(bulkHtml).toContain("L kurang 2, XL lebih 2");
    expect(bulkHtml).toContain('role="alert"');
    expect(bulkHtml).toContain("bg-danger-bg");

    const personalHtml = renderToStaticMarkup(
      <SizeMatrix
        lines={[
          { id: "p1", size: "M", ordered: 1, packed: 0, recipientLabel: "Budi" },
          {
            id: "p2",
            size: "KHUSUS",
            ordered: 1,
            packed: 1,
            recipientLabel: "Raka",
            sizeNote: "LD 118 cm",
          },
        ]}
      />,
    );
    expect(personalHtml).toContain("Budi");
    expect(personalHtml).toContain("Budi (M) belum terkemas");
    expect(personalHtml).toContain("Raka");
    expect(personalHtml).toContain("LD 118 cm");
  });

  it("merender StockPanel dengan teks kekurangan 4,0 m, status cukup, dan aturan kain kosong", () => {
    const shortageRow = {
      materialId: "m1",
      materialName: "CONTOH American Drill Navy",
      unit: "m",
      needed: 14,
      available: 10,
      shortage: 4,
    };
    expect(formatShortageSentence(shortageRow)).toBe(
      "CONTOH American Drill Navy kurang 4,0 m (butuh 14,0 m, tersedia 10,0 m)",
    );

    const shortHtml = renderToStaticMarkup(<StockPanel rows={[shortageRow]} />);
    expect(shortHtml).toContain("Kurang 4,0 m");
    expect(shortHtml).toContain("CONTOH American Drill Navy kurang 4,0 m");
    expect(shortHtml).toContain('role="alert"');
    expect(shortHtml).toContain("bg-danger-bg");

    const okHtml = renderToStaticMarkup(
      <StockPanel
        rows={[
          {
            materialId: "m2",
            materialName: "CONTOH Combed 30s",
            unit: "m",
            needed: 8,
            available: 12,
            shortage: 0,
          },
        ]}
      />,
    );
    expect(okHtml).toContain("Stok cukup");
    expect(okHtml).toContain("Cukup");

    const missingHtml = renderToStaticMarkup(
      <StockPanel rows={[]} missingSpecs={[{ productName: "CONTOH PDH Drill", size: "KHUSUS" }]} />,
    );
    expect(missingHtml).toContain("Aturan kain belum lengkap");
    expect(missingHtml).toContain("CONTOH PDH Drill");
    expect(missingHtml).toContain("KHUSUS");
  });
});
