import { expect, test } from "@playwright/test";
import {
  createTemporaryUsers,
  deleteTemporaryUsers,
  loginViaUi,
  runRemoteSql,
  type TestAccount,
} from "@/tests/e2e/helpers/auth-fixtures";

let admin: TestAccount;
let uniqueTag = "";
let kaosProductName = "";
let pdhProductName = "";
let fabricName = "";
let cleanupPattern = "";

function wibYearMonth(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "2-digit",
    month: "2-digit",
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  return `${year}${month}`;
}

test.describe("P5-02: formulir Pesanan Baru", () => {
  test.beforeAll(async () => {
    uniqueTag = `${Date.now()}`;
    kaosProductName = `CONTOH E2E Pesanan Kaos ${uniqueTag}`;
    pdhProductName = `CONTOH E2E Pesanan PDH ${uniqueTag}`;
    fabricName = `CONTOH E2E Pesanan Kain ${uniqueTag}`;
    cleanupPattern = `CONTOH E2E Pesanan Pelanggan ${uniqueTag}%`;

    [admin] = await createTemporaryUsers([
      { tag: "pesanan-baru-admin", fullName: "CONTOH Admin Pesanan Baru", roles: ["admin"] },
    ]);

    runRemoteSql(
      [
        `insert into public.products (category_id, name, slug)
           select id, '${kaosProductName}', 'contoh-e2e-pesanan-${uniqueTag}-kaos'
             from public.product_categories where slug = 'kaos-sablon';`,
        `insert into public.products (category_id, name, slug)
           select id, '${pdhProductName}', 'contoh-e2e-pesanan-${uniqueTag}-pdh'
             from public.product_categories where slug = 'pdh';`,
        `insert into public.materials (name, kind, unit)
           values ('${fabricName}', 'fabric', 'meter');`,
      ].join("\n"),
      "orders-create-fixtures",
    );
  });

  test.afterAll(async () => {
    try {
      if (uniqueTag) {
        runRemoteSql(
          [
            `delete from public.orders
               where customer_id in (
                 select id from public.customers where name ilike '${cleanupPattern}'
               );`,
            `delete from public.customers where name ilike '${cleanupPattern}';`,
            `delete from public.products where slug like 'contoh-e2e-pesanan-${uniqueTag}-%';`,
            `delete from public.materials where name = '${fabricName}';`,
          ].join("\n"),
          "orders-create-cleanup",
        );
      }
    } finally {
      await deleteTemporaryUsers([admin?.id].filter(Boolean));
    }
  });

  test("P5-02: draf pulih setelah muat ulang, kaos 14 x S dan PDH 4 baris personal tersimpan dengan nomor DS-YYMM-NNNN", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const customerName = `CONTOH E2E Pesanan Pelanggan ${uniqueTag}`;
    const expectedPattern = new RegExp(`^DS-${wibYearMonth()}-\\d{4}$`);

    await page.setViewportSize({ width: 1366, height: 768 });
    await loginViaUi(page, admin.email, admin.password);
    await expect(page).toHaveURL(/\/pesanan$/, { timeout: 15_000 });

    await page.goto("/pesanan/baru", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "Buat Pesanan Baru", level: 1 })).toBeVisible();

    // 1. Tambah cepat pelanggan dari formulir
    await page.getByTestId("quick-add-customer-button").click();
    const quickDialog = page.getByRole("dialog");
    await expect(quickDialog).toBeVisible();
    await quickDialog.getByLabel("Nama pelanggan").fill(customerName);
    await quickDialog.getByRole("button", { name: "Simpan pelanggan" }).click();
    await expect(quickDialog).toBeHidden({ timeout: 15_000 });
    await expect(page.getByTestId("customer-select").locator("option:checked")).toHaveText(
      customerName,
    );

    // 2. Isi header kaos 14 x S
    await page.getByTestId("deadline-input").fill("2027-01-31");
    await page.getByTestId("agreed-total-input").fill("3.500.000");
    await page.getByTestId("chat-summary-input").fill(`CONTOH kesepakatan kaos ${uniqueTag}`);
    await page.getByTestId("production-notes-input").fill("CONTOH sablon plastisol 1 warna");
    await page.getByTestId("internal-notes-input").fill("CONTOH catatan internal admin");

    await page.getByTestId("add-item-row").click();
    const kaosRow = page.getByTestId("item-row-0");
    await kaosRow.getByLabel(/^Produk/).selectOption({ label: kaosProductName });
    await kaosRow.getByLabel(/^Ukuran/).selectOption("S");
    await kaosRow.getByLabel(/^Jumlah baris/).fill("14");
    await kaosRow.getByLabel(/^Kain/).selectOption({ label: `${fabricName} (meter)` });
    await expect(page.getByTestId("order-total-pieces")).toHaveText("14 potong");

    // 3. Draf tersimpan otomatis lalu pulih setelah muat ulang
    await expect(page.getByTestId("draft-status")).toContainText("Draf tersimpan", {
      timeout: 10_000,
    });
    const draftSnapshot = await page.evaluate(() => {
      const key = Object.keys(window.localStorage).find((item) =>
        item.startsWith("ds:draft:order-baru:"),
      );
      return key ? window.localStorage.getItem(key) : null;
    });
    expect(draftSnapshot).toContain("CONTOH kesepakatan kaos");
    expect(draftSnapshot).not.toContain('"phone"');
    expect(draftSnapshot).not.toContain('"address"');

    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByTestId("draft-banner")).toBeVisible({ timeout: 15_000 });
    await page.getByTestId("restore-draft-button").click();
    await expect(page.getByTestId("deadline-input")).toHaveValue("2027-01-31");
    await expect(page.getByTestId("agreed-total-input")).toHaveValue("3.500.000");
    await expect(page.getByTestId("customer-select").locator("option:checked")).toHaveText(
      customerName,
    );
    const restoredRow = page.getByTestId("item-row-0");
    await expect(restoredRow.getByLabel(/^Jumlah baris/)).toHaveValue("14");
    await expect(restoredRow.getByLabel(/^Ukuran/)).toHaveValue("S");
    await expect(page.getByTestId("order-total-pieces")).toHaveText("14 potong");

    // 4. Simpan draf pertama
    await page.getByTestId("save-draft-button").click();
    const createdNumber = page.getByTestId("created-order-number");
    await expect(createdNumber).toBeVisible({ timeout: 15_000 });
    const kaosOrderNumber = (await createdNumber.textContent())?.trim() ?? "";
    expect(kaosOrderNumber).toMatch(expectedPattern);

    const remainingDraftKeys = await page.evaluate(() =>
      Object.keys(window.localStorage).filter((key) => key.startsWith("ds:draft:order-baru:")),
    );
    expect(remainingDraftKeys).toEqual([]);

    // 5. Buat pesanan PDH 4 baris personal
    await page.getByRole("button", { name: "Buat pesanan lain" }).click();
    await expect(page.getByTestId("order-form")).toBeVisible();
    await page.getByTestId("customer-search-input").fill(customerName);
    await expect(
      page.getByTestId("customer-select").locator("option", { hasText: customerName }),
    ).toHaveCount(1, { timeout: 15_000 });
    await page.getByTestId("customer-select").selectOption({ label: customerName });
    await page.getByTestId("deadline-input").fill("2027-02-15");
    await page.getByTestId("agreed-total-input").fill("4.500.000");

    for (let index = 0; index < 4; index += 1) {
      await page.getByTestId("add-item-row").click();
      const row = page.getByTestId(`item-row-${index}`);
      await row.getByLabel(/^Produk/).selectOption({ label: pdhProductName });
      await row.getByLabel(/^Ukuran/).selectOption("M");
      await row.getByLabel(/^Jumlah baris/).fill("1");
      await row.getByLabel(/^Kain/).selectOption({ label: `${fabricName} (meter)` });
      await row.getByLabel(/^Nama penerima/).fill(`CONTOH Penerima ${index + 1}`);
    }

    await expect(page.getByTestId("order-total-pieces")).toHaveText("4 potong");
    await page.getByTestId("save-draft-button").click();
    await expect(createdNumber).toBeVisible({ timeout: 15_000 });
    const pdhOrderNumber = (await createdNumber.textContent())?.trim() ?? "";
    expect(pdhOrderNumber).toMatch(expectedPattern);
    expect(pdhOrderNumber).not.toBe(kaosOrderNumber);
  });
});
