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
const createdMaterialNames: string[] = [];
const createdProductSlugs: string[] = [];

test.describe("P4-04: bahan baku, pengganti, dan aturan konsumsi non-kain", () => {
  test.beforeAll(async () => {
    [pemilik] = await createTemporaryUsers([
      { tag: "master-bahan-pemilik", fullName: "CONTOH Pemilik Bahan", roles: ["pemilik"] },
    ]);
  });

  test.afterAll(async () => {
    try {
      if (pemilik) {
        const authed = await createAuthedClient(pemilik.email, pemilik.password);
        if (createdProductSlugs.length > 0) {
          await authed.from("products").delete().in("slug", createdProductSlugs);
        }
        if (createdMaterialNames.length > 0) {
          await authed.from("materials").delete().in("name", createdMaterialNames);
        }
      }
    } finally {
      await deleteTemporaryUsers([pemilik?.id].filter(Boolean));
    }
  });

  test("P4-04: pemilik menambah kain, pengganti, aksesori, tinta, serta aturan konsumsi non-kain", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const uniqueTag = Date.now();
    const fabricName = `CONTOH Drill Navy ${uniqueTag}`;
    const altFabricName = `CONTOH Nagata Navy ${uniqueTag}`;
    const buttonName = `CONTOH Kancing PDH ${uniqueTag}`;
    const inkName = `CONTOH Tinta Plastisol ${uniqueTag}`;
    const productSlug = `contoh-pdh-bahan-${uniqueTag}`;
    const productName = `CONTOH PDH Uji Bahan ${uniqueTag}`;

    createdMaterialNames.push(fabricName, altFabricName, buttonName, inkName);
    createdProductSlugs.push(productSlug);

    // Siapkan 1 produk PDH contoh agar aturan konsumsi non-kain bisa diuji bersama preview_stock
    const authed = await createAuthedClient(pemilik.email, pemilik.password);
    const { data: pdhCat, error: catErr } = await authed
      .from("product_categories")
      .select("id")
      .eq("slug", "pdh")
      .single();
    expect(catErr).toBeNull();

    const { data: prodRow, error: prodErr } = await authed
      .from("products")
      .insert({
        category_id: pdhCat!.id,
        name: productName,
        slug: productSlug,
        is_active: true,
      })
      .select("id")
      .single();
    expect(prodErr).toBeNull();

    const { error: specErr } = await authed.from("product_size_specs").insert({
      product_id: prodRow!.id,
      size: "L",
      fabric_per_unit: 2.2,
    });
    expect(specErr).toBeNull();

    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.setViewportSize({ width: 1366, height: 768 });
    await loginViaUi(page, pemilik.email, pemilik.password);
    await expect(page).toHaveURL(/\/dasbor$/, { timeout: 15_000 });

    await page.goto("/master/bahan", { waitUntil: "networkidle" });
    await expect(
      page.getByRole("heading", { name: "Bahan Baku, Pengganti, dan Konsumsi" }),
    ).toBeVisible();

    // Verifikasi panduan bahasa usaha tampil
    const guide = page.getByTestId("material-policy-guide");
    await expect(guide).toContainText("Dilacak per pesanan");
    await expect(guide).toContainText("Memblokir penerimaan pesanan");

    async function createMaterialViaUi(params: {
      name: string;
      kind: string;
      unit: string;
      minStock: string;
      trackPerOrder: boolean;
      blocksAcceptance: boolean;
    }) {
      await page.getByRole("button", { name: "Tambah Bahan", exact: true }).click();
      const card = page.getByTestId("create-material-card");
      await expect(card).toBeVisible();

      await card.getByLabel(/Nama bahan/).fill(params.name);
      await card.getByLabel(/Jenis bahan/).selectOption(params.kind);
      await card.getByLabel(/Satuan stok/).fill(params.unit);
      await card.getByLabel(/Batas minimum stok/).fill(params.minStock);

      const trackBox = card.locator("#create-material-track");
      if ((await trackBox.isChecked()) !== params.trackPerOrder) {
        await trackBox.click();
      }
      if (params.trackPerOrder) {
        const blocksBox = card.locator("#create-material-blocks");
        if ((await blocksBox.isChecked()) !== params.blocksAcceptance) {
          await blocksBox.click();
        }
      }

      await card.getByRole("button", { name: "Simpan Bahan Baru" }).click();
      await expect(card).toBeHidden({ timeout: 15_000 });
    }

    // 1. Tambah 4 bahan dengan pengaturan berbeda (kain utama, kain pengganti, aksesori, tinta)
    await createMaterialViaUi({
      name: fabricName,
      kind: "fabric",
      unit: "meter",
      minStock: "20",
      trackPerOrder: true,
      blocksAcceptance: true,
    });
    await createMaterialViaUi({
      name: altFabricName,
      kind: "fabric",
      unit: "meter",
      minStock: "15",
      trackPerOrder: true,
      blocksAcceptance: true,
    });
    await createMaterialViaUi({
      name: buttonName,
      kind: "accessory",
      unit: "pcs",
      minStock: "100",
      trackPerOrder: true,
      blocksAcceptance: true,
    });
    await createMaterialViaUi({
      name: inkName,
      kind: "ink",
      unit: "kg",
      minStock: "2,5",
      trackPerOrder: false,
      blocksAcceptance: false,
    });

    await page.reload({ waitUntil: "networkidle" });

    // Pastikan badge pengaturan berbeda tampil benar
    const fabricSlugId = fabricName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const inkSlugId = inkName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    await expect(page.getByTestId(`material-card-${fabricSlugId}`)).toContainText(
      "Dilacak per pesanan",
    );
    await expect(page.getByTestId(`material-card-${fabricSlugId}`)).toContainText(
      "Memblokir penerimaan",
    );
    await expect(page.getByTestId(`material-card-${inkSlugId}`)).toContainText(
      "Opname & batas minimum",
    );
    await expect(page.getByTestId(`material-card-${inkSlugId}`)).toContainText(
      "Tidak memblokir",
    );

    // 2. Tambah pasangan bahan pengganti (Drill Navy -> Nagata Navy)
    const altCard = page.getByTestId("material-alternatives-card");
    const primarySelect = altCard.locator("#alt-primary-material");
    const fabricValue = await primarySelect.evaluate((el, targetName) => {
      const sel = el as HTMLSelectElement;
      return Array.from(sel.options).find((o) => o.textContent?.includes(targetName))?.value ?? "";
    }, fabricName);
    expect(fabricValue).toBeTruthy();
    await primarySelect.selectOption(fabricValue);

    const subSelect = altCard.locator("#alt-substitute-material");
    const altValue = await subSelect.evaluate((el, targetName) => {
      const sel = el as HTMLSelectElement;
      return Array.from(sel.options).find((o) => o.textContent?.includes(targetName))?.value ?? "";
    }, altFabricName);
    expect(altValue).toBeTruthy();
    await subSelect.selectOption(altValue);

    await altCard.locator("#alt-note").fill("CONTOH Warna navy setara");
    await altCard.getByRole("button", { name: "Tambah Pasangan Pengganti" }).click();

    await expect(page.getByTestId("material-alternatives-list")).toContainText(fabricName, {
      timeout: 15_000,
    });
    await expect(page.getByTestId("material-alternatives-list")).toContainText(altFabricName);

    // 3. Tambah aturan konsumsi non-kain: 7 kancing per PDH
    const ruleCard = page.getByTestId("consumption-rules-card");
    await ruleCard.locator("#rule-product").selectOption(prodRow!.id);

    const ruleMatSelect = ruleCard.locator("#rule-material");
    const buttonValue = await ruleMatSelect.evaluate((el, targetName) => {
      const sel = el as HTMLSelectElement;
      return Array.from(sel.options).find((o) => o.textContent?.includes(targetName))?.value ?? "";
    }, buttonName);
    expect(buttonValue).toBeTruthy();
    await ruleMatSelect.selectOption(buttonValue);

    await ruleCard.locator("#rule-qty").fill("7");
    await ruleCard.getByRole("button", { name: "Simpan Aturan Konsumsi" }).click();

    await expect(page.getByTestId("consumption-rules-list")).toContainText(productName, {
      timeout: 15_000,
    });
    await expect(page.getByTestId("consumption-rules-list")).toContainText("7 pcs / potong");

    // Verifikasi preview_stock di DB ikut menghitung kebutuhan aksesori 7 * 10 = 70 pcs
    const { data: preview, error: prevErr } = await authed.rpc("preview_stock", {
      p_items: [
        {
          product_id: prodRow!.id,
          size: "L",
          quantity: 10,
          fabric_material_id: fabricValue,
        },
      ],
    });
    expect(prevErr).toBeNull();
    const previewObj = preview as {
      blocked: boolean;
      rows: Array<{ material_id: string; needed: number }>;
    };
    expect(previewObj.blocked).toBe(true);
    const buttonNeed = previewObj.rows.find((r) => r.material_id === buttonValue);
    expect(buttonNeed?.needed).toBe(70);

    expect(consoleErrors).toEqual([]);
  });

  test("P4-04 aksesibilitas axe dan tanpa overflow di 1366 px serta 360 px", async ({ page }) => {
    test.setTimeout(90_000);
    await loginViaUi(page, pemilik.email, pemilik.password);
    await expect(page).toHaveURL(/\/dasbor$/, { timeout: 15_000 });

    for (const vp of [
      { width: 1366, height: 768 },
      { width: 360, height: 800 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto("/master/bahan", { waitUntil: "networkidle" });

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `Overflow di ${vp.width}px`).toBeLessThanOrEqual(2);

      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      const serious = results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      );
      expect(serious, `Axe violations di ${vp.width}px`).toEqual([]);
    }
  });
});
