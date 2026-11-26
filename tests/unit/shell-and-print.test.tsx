import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PrintSheet } from "@/components/print";
import { ROLE_HOME, ROLE_NAV_ITEMS, parseAppRole } from "@/lib/auth/role-config";

describe("shell peran, kerangka cetak, dan penghapusan rute /dev (P1-05, P1-06)", () => {
  it("menyediakan menu navigasi berbeda untuk admin, produksi, dan pemilik sesuai §15 P1-05", () => {
    expect(ROLE_NAV_ITEMS.admin.map((i) => i.label)).toEqual(["Pesanan", "Stok", "Pelanggan"]);
    expect(ROLE_NAV_ITEMS.produksi.map((i) => i.label)).toEqual(["Antrean", "Stok", "Opname"]);
    expect(ROLE_NAV_ITEMS.pemilik.map((i) => i.label)).toEqual([
      "Dasbor",
      "Pesanan",
      "Persetujuan",
      "Laporan",
      "Master",
    ]);

    expect(ROLE_HOME).toEqual({
      admin: "/pesanan",
      produksi: "/produksi",
      pemilik: "/dasbor",
    });
    expect(parseAppRole("admin")).toBe("admin");
    expect(parseAppRole("tidak-dikenal")).toBe("pemilik");
  });

  it("merender PrintSheet dengan kop studio, nomor dokumen, dan tombol cetak tersembunyi saat print", () => {
    const html = renderToStaticMarkup(
      <PrintSheet
        studio={{
          studioName: "Determined Studio",
          tagline: "Konveksi",
          address: "TODO(pemilik)",
          phone: "TODO(pemilik)",
        }}
        documentTitle="SURAT PERINTAH KERJA (SPK)"
        documentNumber="CONTOH-DS-2611-0001"
      >
        <p>Isi cetak</p>
      </PrintSheet>,
    );

    expect(html).toContain("data-print-sheet");
    expect(html).toContain("no-print");
    expect(html).toContain("Determined Studio");
    expect(html).toContain("SURAT PERINTAH KERJA (SPK)");
    expect(html).toContain("CONTOH-DS-2611-0001");
  });

  it("memastikan tidak ada direktori rute app/dev yang tersisa", () => {
    expect(fs.existsSync(path.resolve("app/dev"))).toBe(false);
  });
});
