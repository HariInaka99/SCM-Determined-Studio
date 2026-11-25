import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SHOTS_DIR = path.resolve("tests/e2e/__shots__");

const FIVE_SCREENS = [
  { name: "pesanan", url: "/pesanan" },
  { name: "pesanan-detail", url: "/pesanan/contoh-1" },
  { name: "produksi", url: "/produksi" },
  { name: "stok", url: "/stok" },
  { name: "dasbor", url: "/dasbor" },
];

const VIEWPORTS = [
  { suffix: "desktop", width: 1366, height: 768 },
  { suffix: "mobile", width: 390, height: 844 },
];

test.beforeAll(() => {
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
});

test.describe("G5: tangkapan layar 5 layar, aksesibilitas axe, peran, dan cetak A4", () => {
  for (const screen of FIVE_SCREENS) {
    for (const vp of VIEWPORTS) {
      test(`${screen.name} (${vp.width}x${vp.height}) — a11y + no overflow + shot`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto(screen.url, { waitUntil: "networkidle" });

        await page.screenshot({
          path: path.join(SHOTS_DIR, `${screen.name}-${vp.suffix}.png`),
          fullPage: false,
        });

        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
        );
        expect(overflow, `${screen.url} (${vp.suffix}) tidak boleh overflow horizontal`).toBe(
          false,
        );

        const axe = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
          .analyze();
        const seriousOrCritical = axe.violations.filter(
          (v) => v.impact === "serious" || v.impact === "critical",
        );
        expect(
          seriousOrCritical,
          `Pelanggaran a11y serius/kritis di ${screen.url} (${vp.suffix}): ${JSON.stringify(
            seriousOrCritical.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })),
          )}`,
        ).toEqual([]);
      });
    }
  }

  test("navigasi berbeda per peran (admin, produksi, pemilik)", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto("/pesanan?peran=admin", { waitUntil: "networkidle" });
    const adminNav = await page.locator("aside nav a").allTextContents();
    expect(adminNav).toEqual(["Pesanan", "Stok", "Pelanggan"]);

    await page.goto("/produksi?peran=produksi", { waitUntil: "networkidle" });
    const produksiNav = await page.locator("aside nav a").allTextContents();
    expect(produksiNav).toEqual(["Antrean", "Stok", "Opname"]);

    await page.goto("/dasbor?peran=pemilik", { waitUntil: "networkidle" });
    const pemilikNav = await page.locator("aside nav a").allTextContents();
    expect(pemilikNav).toEqual(["Dasbor", "Pesanan", "Persetujuan", "Laporan", "Master"]);
  });

  test("PrintSheet A4 pada media cetak menyembunyikan navigasi dan bayangan", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/pesanan/contoh-1/spk", { waitUntil: "networkidle" });
    await page.emulateMedia({ media: "print" });

    const navHidden = await page.evaluate(() => {
      const navs = Array.from(document.querySelectorAll("[data-app-shell-nav], .no-print"));
      return navs.every((el) => getComputedStyle(el).display === "none");
    });
    expect(navHidden).toBe(true);

    const sheetShadow = await page.evaluate(() => {
      const sheet = document.querySelector("[data-print-sheet]");
      return sheet ? getComputedStyle(sheet).boxShadow : null;
    });
    expect(sheetShadow).toBe("none");

    await expect(page.locator("[data-print-sheet]")).toContainText("Determined Studio");
    await expect(page.locator("[data-print-sheet]")).toContainText("SURAT PERINTAH KERJA (SPK)");
  });
});
