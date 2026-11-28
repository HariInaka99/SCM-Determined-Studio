import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import {
  createTemporaryUsers,
  deleteTemporaryUsers,
  loginViaUi,
  type TestAccount,
} from "@/tests/e2e/helpers/auth-fixtures";

function loadEnvLocal(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const raw of fs.readFileSync(path.resolve(".env.local"), "utf8").split(/\r?\n/)) {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq > 0) {
      out[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
    }
  }
  return out;
}

async function createAuthedClient(email: string, password: string) {
  const env = loadEnvLocal();
  const client = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Gagal signInWithPassword untuk ${email}: ${error.message}`);
  return client;
}

let pemilik: TestAccount;
const createdProductSlugs: string[] = [];

test.describe("P4-03: produk dan matriks kebutuhan kain per ukuran termasuk KHUSUS", () => {
  test.beforeAll(async () => {
    [pemilik] = await createTemporaryUsers([
      { tag: "master-produk-pemilik", fullName: "CONTOH Pemilik Produk", roles: ["pemilik"] },
    ]);
  });

  test.afterAll(async () => {
    try {
      if (pemilik && createdProductSlugs.length > 0) {
        const authed = await createAuthedClient(pemilik.email, pemilik.password);
        await authed.from("products").delete().in("slug", createdProductSlugs);
      }
    } finally {
      await deleteTemporaryUsers([pemilik?.id].filter(Boolean));
    }
  });

  test("P4-03: pemilik menambah produk PDH lengkap S sampai XXXL + KHUSUS dan produk belum lengkap tampil di daftar belum siap", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const uniqueTag = Date.now();
    const pdhSlug = `contoh-pdh-drill-${uniqueTag}`;
    const partialSlug = `contoh-kaos-belum-siap-${uniqueTag}`;
    createdProductSlugs.push(pdhSlug, partialSlug);

    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.setViewportSize({ width: 1366, height: 768 });
    await loginViaUi(page, pemilik.email, pemilik.password);
    await expect(page).toHaveURL(/\/dasbor$/, { timeout: 15_000 });

    await page.goto("/master/produk", { waitUntil: "networkidle" });
    await expect(
      page.getByRole("heading", { name: "Produk dan Kebutuhan Kain per Ukuran" }),
    ).toBeVisible();

    // 1. Tambah produk PDH dengan spesifikasi S..XXXL dan KHUSUS
    await page.getByRole("button", { name: "Tambah Produk", exact: true }).click();
    const createCard = page.getByTestId("create-product-card");
    await expect(createCard).toBeVisible();

    const categorySelect = createCard.getByLabel(/Kategori produk/);
    const pdhOptionValue = await categorySelect.evaluate((el) => {
      const select = el as HTMLSelectElement;
      const match = Array.from(select.options).find((opt) =>
        opt.textContent?.toUpperCase().includes("PDH"),
      );
      return match?.value ?? "";
    });
    expect(pdhOptionValue).toBeTruthy();
    await categorySelect.selectOption(pdhOptionValue);

    await createCard.getByLabel(/Nama produk/).fill(`CONTOH PDH Drill ${uniqueTag}`);
    await createCard.getByLabel(/Slug kode/).fill(pdhSlug);
    await createCard
      .getByLabel(/Catatan teknik produksi/)
      .fill("CONTOH Bordir dada kanan dan emblem lengan");

    // Uji validasi menolak angka <= 0 sebelum mengisi nilai valid
    await createCard.locator('input[name="spec_S_meters"]').fill("0");
    await createCard.getByRole("button", { name: "Simpan Produk Baru" }).click();
    await expect(createCard.getByText("Kebutuhan kain harus lebih dari 0 meter.")).toBeVisible();

    // Isi seluruh ukuran baku S sampai XXXL dan aktifkan KHUSUS
    const pdhMeters: Record<string, string> = {
      S: "1,8",
      M: "2,0",
      L: "2,2",
      XL: "2,4",
      XXL: "2,6",
      XXXL: "2,8",
    };
    for (const [size, val] of Object.entries(pdhMeters)) {
      await createCard.locator(`input[name="spec_${size}_meters"]`).fill(val);
    }
    await createCard.locator("#create-product-khusus-toggle").check();
    await createCard.locator('input[name="spec_KHUSUS_meters"]').fill("3,1");
    await createCard.locator('input[name="spec_KHUSUS_note"]').fill("CONTOH ukur badan besar");

    await createCard.getByRole("button", { name: "Simpan Produk Baru" }).click();

    const pdhCard = page.getByTestId(`product-card-${pdhSlug}`);
    await expect(pdhCard).toBeVisible({ timeout: 15_000 });
    await page.reload({ waitUntil: "networkidle" });

    const reloadedPdhCard = page.getByTestId(`product-card-${pdhSlug}`);
    await expect(reloadedPdhCard).toContainText("Siap dipesan");
    await expect(reloadedPdhCard).toContainText("KHUSUS tersedia");
    await expect(reloadedPdhCard.getByTestId(`product-specs-${pdhSlug}`)).toContainText("1,8 m");
    await expect(reloadedPdhCard.getByTestId(`product-specs-${pdhSlug}`)).toContainText("2,8 m");
    await expect(reloadedPdhCard.getByTestId(`product-specs-${pdhSlug}`)).toContainText("3,1 m");

    // 2. Tambah produk kedua tanpa spesifikasi lengkap -> harus muncul di Daftar Produk Belum Siap
    await page.getByRole("button", { name: "Tambah Produk", exact: true }).click();
    const createCard2 = page.getByTestId("create-product-card");
    const kaosOptionValue = await createCard2.getByLabel(/Kategori produk/).evaluate((el) => {
      const select = el as HTMLSelectElement;
      const match = Array.from(select.options).find((opt) =>
        opt.textContent?.toUpperCase().includes("KAOS"),
      );
      return match?.value ?? "";
    });
    expect(kaosOptionValue).toBeTruthy();
    await createCard2.getByLabel(/Kategori produk/).selectOption(kaosOptionValue);
    await createCard2.getByLabel(/Nama produk/).fill(`CONTOH Kaos Belum Siap ${uniqueTag}`);
    await createCard2.getByLabel(/Slug kode/).fill(partialSlug);
    await createCard2.locator('input[name="spec_S_meters"]').fill("1,0");
    await createCard2.locator('input[name="spec_M_meters"]').fill("1,1");

    await expect(createCard2.getByTestId("create-product-missing-warning")).toContainText("L");
    await createCard2.getByRole("button", { name: "Simpan Produk Baru" }).click();

    await expect(page.getByTestId(`product-card-${partialSlug}`)).toBeVisible({ timeout: 15_000 });
    await page.reload({ waitUntil: "networkidle" });

    const unreadyPanel = page.getByTestId("unready-products-panel");
    await expect(unreadyPanel).toBeVisible();
    const unreadyRow = page.getByTestId(`unready-product-row-${partialSlug}`);
    await expect(unreadyRow).toBeVisible();
    await expect(unreadyRow).toContainText("L, XL, XXL, XXXL");

    // 3. Verifikasi database: preview_stock memblokir ukuran tanpa spesifikasi (D-10)
    const authed = await createAuthedClient(pemilik.email, pemilik.password);
    const { data: partialProd } = await authed
      .from("products")
      .select("id")
      .eq("slug", partialSlug)
      .single();
    const { data: tmpFabric } = await authed
      .from("materials")
      .insert({ name: `CONTOH Kain P403 ${uniqueTag}`, kind: "fabric", unit: "meter" })
      .select("id")
      .single();

    try {
      const previewRes = await authed.rpc("preview_stock", {
        p_items: [
          {
            product_id: partialProd!.id,
            size: "XL",
            quantity: 5,
            fabric_material_id: tmpFabric!.id,
          },
        ],
      });
      expect(previewRes.error).toBeNull();
      const body = previewRes.data as { blocked: boolean; missing: Array<{ size: string }> };
      expect(body.blocked).toBe(true);
      expect(body.missing.some((m) => m.size === "XL")).toBe(true);
    } finally {
      if (tmpFabric?.id) {
        await authed.from("materials").delete().eq("id", tmpFabric.id);
      }
    }

    // 4. Klik "Lengkapi Spesifikasi" dari daftar belum siap, isi ukuran kurang, lalu simpan
    await unreadyRow.getByRole("button", { name: "Lengkapi Spesifikasi" }).click();
    const partialCard = page.getByTestId(`product-card-${partialSlug}`);
    await partialCard.locator('input[name="spec_L_meters"]').fill("1,2");
    await partialCard.locator('input[name="spec_XL_meters"]').fill("1,3");
    await partialCard.locator('input[name="spec_XXL_meters"]').fill("1,4");
    await partialCard.locator('input[name="spec_XXXL_meters"]').fill("1,5");
    await partialCard.getByRole("button", { name: "Simpan Perubahan" }).click();

    await expect(partialCard).toContainText("Siap dipesan", { timeout: 15_000 });
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByTestId(`unready-product-row-${partialSlug}`)).toHaveCount(0);

    // 5. Uji filter kesiapan dan pencarian produk serta pastikan tidak ada console error
    await page.getByRole("button", { name: /^Siap \(/ }).click();
    await expect(page.getByTestId(`product-card-${pdhSlug}`)).toBeVisible();
    await page.getByLabel("Cari produk").fill("PDH Drill");
    await expect(page.getByTestId(`product-card-${pdhSlug}`)).toBeVisible();
    await expect(page.getByTestId(`product-card-${partialSlug}`)).toHaveCount(0);
    await page.getByLabel("Cari produk").fill("");
    await page.getByRole("button", { name: /^Semua \(/ }).click();
    expect(consoleErrors, "Tidak boleh ada console.error pada alur P4-03").toEqual([]);
  });

  test("G5 (P4-03): /master/produk bebas pelanggaran axe dan overflow di 1366px & 360px", async ({
    page,
  }) => {
    await loginViaUi(page, pemilik.email, pemilik.password);
    await expect(page).toHaveURL(/\/dasbor$/, { timeout: 15_000 });

    const viewports = [
      { label: "desktop", width: 1366, height: 768 },
      { label: "mobile-360", width: 360, height: 800 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/master/produk", { waitUntil: "networkidle" });

      // Buka formulir tambah agar matriks kain ikut teruji a11y & overflow di 360px maupun 1366px
      await page.getByRole("button", { name: "Tambah Produk", exact: true }).click();
      await expect(page.getByTestId("create-product-card")).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow, `/master/produk (${vp.label}) tidak boleh overflow horizontal`).toBe(false);

      const axe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
        .analyze();
      const seriousOrCritical = axe.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      );
      expect(
        seriousOrCritical,
        `Pelanggaran a11y serius/kritis di /master/produk (${vp.label}): ${JSON.stringify(
          seriousOrCritical.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })),
        )}`,
      ).toEqual([]);
    }
  });
});
