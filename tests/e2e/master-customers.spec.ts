import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import {
  createTemporaryUsers,
  deleteTemporaryUsers,
  loginViaUi,
  runRemoteSql,
  type TestAccount,
} from "@/tests/e2e/helpers/auth-fixtures";

let pemilik: TestAccount;
let admin: TestAccount;
let produksi: TestAccount;
let cleanupPattern = "";

test.describe("P4-05: pelanggan dan batas akses kontak", () => {
  test.beforeAll(async () => {
    [pemilik, admin, produksi] = await createTemporaryUsers([
      { tag: "master-pelanggan-pemilik", fullName: "CONTOH Pemilik Pelanggan", roles: ["pemilik"] },
      { tag: "master-pelanggan-admin", fullName: "CONTOH Admin Pelanggan", roles: ["admin"] },
      {
        tag: "master-pelanggan-produksi",
        fullName: "CONTOH Produksi Pelanggan",
        roles: ["produksi"],
      },
    ]);
  });

  test.afterAll(async () => {
    try {
      if (cleanupPattern) {
        // Tabel customers tidak memberi grant delete ke peran API mana pun (soft delete lewat
        // is_active), jadi pembersihan data uji memakai SQL admin pada basis data DEV.
        runRemoteSql(
          `delete from public.customers where name ilike '${cleanupPattern}';`,
          "customers-cleanup",
        );
      }
    } finally {
      await deleteTemporaryUsers([pemilik?.id, admin?.id, produksi?.id].filter(Boolean));
    }
  });

  test("P4-05: admin menambah pelanggan, mencari sebagian nama, mengubah, dan menonaktifkan", async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const uniqueTag = Date.now();
    cleanupPattern = `CONTOH E2E Pelanggan ${uniqueTag}%`;

    const bemName = `CONTOH E2E Pelanggan ${uniqueTag} BEM`;
    const brandName = `CONTOH E2E Pelanggan ${uniqueTag} Brand`;

    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.setViewportSize({ width: 1366, height: 768 });
    await loginViaUi(page, admin.email, admin.password);
    await expect(page).toHaveURL(/\/pesanan$/, { timeout: 15_000 });

    await page.goto("/master/pelanggan", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "Daftar Pelanggan", level: 1 })).toBeVisible();
    await expect(page.getByTestId("customer-policy-guide")).toContainText(
      "hanya terlihat oleh admin dan pemilik",
    );

    // 1. Tambah pelanggan kampus dengan kontak
    await page.getByRole("button", { name: "Tambah Pelanggan", exact: true }).click();
    const createCard = page.getByTestId("create-customer-card");
    await expect(createCard).toBeVisible();

    await createCard.getByLabel("Nama pelanggan").fill(bemName);
    await createCard.getByLabel("Kelompok").selectOption("campus");
    await createCard.getByLabel(/Nomor telepon/).fill("0812-3456-7890");
    await createCard.getByLabel(/Alamat/).fill("CONTOH Gedung FKOM UNIKU, Kuningan");
    await createCard.getByLabel(/Catatan/).fill("CONTOH pesan kaos kegiatan tahunan");
    await createCard.getByRole("button", { name: "Simpan Pelanggan Baru" }).click();

    const table = page.getByTestId("customers-list").getByRole("table");

    await expect(table.getByText(bemName, { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(table.locator("tr", { hasText: bemName })).toContainText("0812-3456-7890");

    // 2. Tambah pelanggan brand tanpa kontak
    await page.getByRole("button", { name: "Tambah Pelanggan", exact: true }).click();
    const createCard2 = page.getByTestId("create-customer-card");
    await createCard2.getByLabel("Nama pelanggan").fill(brandName);
    await createCard2.getByLabel("Kelompok").selectOption("brand");
    await createCard2.getByRole("button", { name: "Simpan Pelanggan Baru" }).click();
    await expect(table.getByText(brandName, { exact: true })).toBeVisible({ timeout: 15_000 });

    // 3. Cari sebagian nama: hanya BEM yang tersisa
    await page.getByLabel("Cari pelanggan").fill("BEM");
    await expect(table.getByText(bemName, { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(table.getByText(brandName, { exact: true })).toHaveCount(0, { timeout: 15_000 });

    // 4. Filter kelompok brand mengembalikan pelanggan brand
    await page.getByLabel("Cari pelanggan").fill("");
    await page.getByLabel("Kelompok", { exact: true }).selectOption("brand");
    await expect(table.getByText(brandName, { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(table.getByText(bemName, { exact: true })).toHaveCount(0, { timeout: 15_000 });
    await page.getByLabel("Kelompok", { exact: true }).selectOption("all");

    // 5. Ubah nomor telepon pelanggan kampus
    const bemRow = table.locator("tr", { hasText: bemName });
    await bemRow.getByRole("button", { name: "Ubah" }).click();
    const editCard = page.getByTestId("edit-customer-card");
    await expect(editCard).toBeVisible();
    await editCard.getByLabel(/Nomor telepon/).fill("0813-1111-2222");
    await editCard.getByRole("button", { name: "Simpan Perubahan" }).click();
    await expect(table.locator("tr", { hasText: bemName })).toContainText("0813-1111-2222", {
      timeout: 15_000,
    });

    // 6. Nonaktifkan lalu saring hanya nonaktif
    await table.locator("tr", { hasText: bemName }).getByRole("button", { name: "Nonaktifkan" }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Ya, Nonaktifkan" })
      .click();
    await expect(table.locator("tr", { hasText: bemName })).toContainText("0813-1111-2222", {
      timeout: 15_000,
    });

    await page.getByLabel("Status", { exact: true }).selectOption("inactive");
    await expect(table.getByText(bemName, { exact: true })).toBeVisible({ timeout: 15_000 });
    await page.getByLabel("Status", { exact: true }).selectOption("active");
    await expect(table.getByText(bemName, { exact: true })).toHaveCount(0, { timeout: 15_000 });

    await page.getByLabel("Status", { exact: true }).selectOption("all");
    const inactiveRow = table.locator("tr", { hasText: bemName });
    await inactiveRow.getByRole("button", { name: "Aktifkan" }).click();
    await expect(
      table.locator("tr", { hasText: bemName }).getByText("Aktif", { exact: true }),
    ).toBeVisible({ timeout: 15_000 });

    expect(consoleErrors, "Tidak boleh ada console.error pada alur P4-05").toEqual([]);
  });

  test("P4-05: produksi tidak dapat membuka /master/pelanggan", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await loginViaUi(page, produksi.email, produksi.password);
    await expect(page).toHaveURL(/\/produksi$/, { timeout: 15_000 });

    await page.goto("/master/pelanggan", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/produksi$/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "Daftar Pelanggan" })).toHaveCount(0);
  });

  test("P4-06: pemilik melihat daftar kesiapan data dan jumlahnya di dasbor", async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1366, height: 768 });
    await loginViaUi(page, pemilik.email, pemilik.password);
    await expect(page).toHaveURL(/\/dasbor$/, { timeout: 15_000 });

    const readinessCard = page.getByTestId("dashboard-readiness");
    await expect(readinessCard).toBeVisible({ timeout: 15_000 });
    await expect(readinessCard).toContainText("Kesiapan data master");

    await readinessCard.getByRole("link", { name: "Buka Kesiapan Data" }).click();
    await expect(page).toHaveURL(/\/master\/kesiapan$/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "Kesiapan Data Master" })).toBeVisible();

    const issueList = page.getByTestId("readiness-issue-list");
    const readyState = page.getByText("Semua data master siap dipakai.");
    await expect(issueList.or(readyState)).toBeVisible({ timeout: 15_000 });
  });

  test("G5 (P4-05, P4-06): bebas pelanggaran axe dan overflow di 1366px & 360px", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await loginViaUi(page, pemilik.email, pemilik.password);
    await expect(page).toHaveURL(/\/dasbor$/, { timeout: 15_000 });

    const viewports = [
      { label: "desktop", width: 1366, height: 768 },
      { label: "mobile-360", width: 360, height: 800 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const route of ["/master/pelanggan", "/master/kesiapan"]) {
        await page.goto(route, { waitUntil: "networkidle" });

        if (route === "/master/pelanggan") {
          await page.getByRole("button", { name: "Tambah Pelanggan", exact: true }).click();
          await expect(page.getByTestId("create-customer-card")).toBeVisible();
        }

        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
        );
        expect(overflow, `${route} (${vp.label}) tidak boleh overflow horizontal`).toBe(false);

        const axe = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
          .analyze();
        const seriousOrCritical = axe.violations.filter(
          (v) => v.impact === "serious" || v.impact === "critical",
        );
        expect(
          seriousOrCritical,
          `Pelanggaran a11y serius/kritis di ${route} (${vp.label}): ${JSON.stringify(
            seriousOrCritical.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })),
          )}`,
        ).toEqual([]);
      }
    }
  });
});
