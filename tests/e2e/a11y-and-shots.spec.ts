import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import {
  createTemporaryUsers,
  deleteTemporaryUsers,
  loginViaUi,
  type TestAccount,
} from "@/tests/e2e/helpers/auth-fixtures";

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

let pemilik: TestAccount;
let admin: TestAccount;
let produksi: TestAccount;

test.beforeAll(async () => {
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
  [pemilik, admin, produksi] = await createTemporaryUsers([
    { tag: "a11y-pemilik", fullName: "CONTOH Pemilik A11y", roles: ["pemilik"] },
    { tag: "a11y-admin", fullName: "CONTOH Admin A11y", roles: ["admin"] },
    { tag: "a11y-produksi", fullName: "CONTOH Produksi A11y", roles: ["produksi"] },
  ]);
});

test.afterAll(async () => {
  await deleteTemporaryUsers([admin?.id, produksi?.id, pemilik?.id].filter(Boolean));
});

test.describe("G5: tangkapan layar 5 layar, aksesibilitas axe, peran, dan cetak A4", () => {
  test("lima layar utama pada desktop & mobile bebas pelanggaran axe dan overflow", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await loginViaUi(page, pemilik.email, pemilik.password);
    await expect(page).toHaveURL(/\/dasbor$/);

    for (const screen of FIVE_SCREENS) {
      for (const vp of VIEWPORTS) {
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
      }
    }
  });

  test("navigasi berbeda per peran nyata (admin, produksi, pemilik)", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });

    await loginViaUi(page, admin.email, admin.password);
    await expect(page).toHaveURL(/\/pesanan$/, { timeout: 15_000 });
    await expect(page.locator("aside nav a")).toHaveText(["Pesanan", "Stok", "Pelanggan"], {
      timeout: 15_000,
    });

    await loginViaUi(page, produksi.email, produksi.password);
    await expect(page).toHaveURL(/\/produksi$/, { timeout: 15_000 });
    await expect(page.locator("aside nav a")).toHaveText(["Antrean", "Stok", "Opname"], {
      timeout: 15_000,
    });

    await loginViaUi(page, pemilik.email, pemilik.password);
    await expect(page).toHaveURL(/\/dasbor$/, { timeout: 15_000 });
    await expect(page.locator("aside nav a")).toHaveText(
      ["Dasbor", "Pesanan", "Persetujuan", "Laporan", "Master"],
      { timeout: 15_000 },
    );
  });

  test("PrintSheet A4 pada media cetak menyembunyikan navigasi dan bayangan", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await loginViaUi(page, pemilik.email, pemilik.password);
    await expect(page).toHaveURL(/\/dasbor$/);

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
