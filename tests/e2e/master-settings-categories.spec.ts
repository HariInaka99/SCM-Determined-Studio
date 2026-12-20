import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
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

function runCleanupSql(sql: string, label: string): void {
  const tmpFile = path.join(os.tmpdir(), `e2e-master-${label}-${Date.now()}.sql`);
  fs.writeFileSync(tmpFile, sql, "utf8");
  try {
    const bin = process.platform === "win32" ? "cmd.exe" : "npx";
    const supaArgs = ["supabase", "db", "query", "--remote", "--yes", "-f", tmpFile];
    const args = process.platform === "win32" ? ["/c", "npx", ...supaArgs] : supaArgs;
    spawnSync(bin, args, { encoding: "utf8", maxBuffer: 10 * 1024 * 1024 });
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
}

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
let originalSettings: Record<string, unknown> | null = null;
let originalPdh: {
  id: string;
  name: string;
  size_options: string[];
  supports_personalization: boolean;
  is_active: boolean;
  sort_order: number;
} | null = null;

test.describe("P4-01 & P4-02: pengaturan studio, kategori & ukuran, dan a11y mobile/desktop", () => {
  test.beforeAll(async () => {
    [pemilik] = await createTemporaryUsers([
      { tag: "master-pemilik", fullName: "CONTOH Pemilik Master", roles: ["pemilik"] },
    ]);

    const authed = await createAuthedClient(pemilik.email, pemilik.password);
    const { data: settings } = await authed
      .from("studio_settings")
      .select(
        "studio_name, contact_whatsapp, address, bank_accounts, dp_percent, waste_percent, reservation_expiry_days, count_tolerance_pct, require_second_checker",
      )
      .eq("id", 1)
      .single();
    originalSettings = settings ?? null;

    const { data: pdh } = await authed
      .from("product_categories")
      .select("id, name, size_options, supports_personalization, is_active, sort_order")
      .eq("slug", "pdh")
      .single();
    originalPdh = pdh ?? null;
  });

  test.afterAll(async () => {
    try {
      if (pemilik) {
        const authed = await createAuthedClient(pemilik.email, pemilik.password);
        if (originalSettings) {
          await authed.from("studio_settings").update(originalSettings).eq("id", 1);
        }
        if (originalPdh) {
          await authed
            .from("product_categories")
            .update({
              name: originalPdh.name,
              size_options: originalPdh.size_options,
              supports_personalization: originalPdh.supports_personalization,
              is_active: originalPdh.is_active,
              sort_order: originalPdh.sort_order,
            })
            .eq("id", originalPdh.id);
        }
      }
    } finally {
      await deleteTemporaryUsers([pemilik?.id].filter(Boolean));
    }
  });

  test("P4-01: pengaturan studio menolak nilai luar batas di form & DB, menyimpan perubahan, dan mencatat audit log", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1366, height: 768 });

    await loginViaUi(page, pemilik.email, pemilik.password);
    await expect(page).toHaveURL(/\/dasbor$/, { timeout: 15_000 });

    await page.goto("/master/pengaturan", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "Pengaturan Studio" })).toBeVisible();
    // Status konfirmasi bersifat permanen (berasal dari riwayat audit), jadi DEV bisa saja sudah terkonfirmasi.
    await expect(
      page.getByTestId("settings-default-badge").or(page.getByTestId("settings-confirmed-badge")),
    ).toBeVisible();

    // 1. Uji penolakan nilai di luar batas pada formulir
    await page.getByLabel(/Persen uang muka/).fill("120");
    await page.getByLabel(/Persen buangan potong kain/).fill("80");
    await page.getByRole("button", { name: "Simpan Pengaturan Studio" }).click();

    await expect(page.getByText("Persen DP maksimal 100%.")).toBeVisible();
    await expect(page.getByText("Persen buangan kain maksimal 50%.")).toBeVisible();

    // 2. Uji penolakan nilai di luar batas langsung di level database (CHECK constraint)
    const authed = await createAuthedClient(pemilik.email, pemilik.password);
    const dbBadDp = await authed.from("studio_settings").update({ dp_percent: 120 }).eq("id", 1);
    expect(dbBadDp.error?.code).toBe("23514");

    const dbBadWaste = await authed
      .from("studio_settings")
      .update({ waste_percent: 80 })
      .eq("id", 1);
    expect(dbBadWaste.error?.code).toBe("23514");

    // 3. Simpan nilai valid termasuk rekening BCA & Mandiri CONTOH
    await page.getByLabel(/Persen uang muka/).fill("45");
    await page.getByLabel(/Persen buangan potong kain/).fill("7.5");
    await page.getByLabel(/Masa kedaluwarsa reservasi/).fill("4");
    await page.getByLabel(/Toleransi selisih opname/).fill("3");
    await page.locator('input[name="bank_accounts.0.account_number"]').fill("1112223334");
    await page.locator('input[name="bank_accounts.0.account_name"]').fill("CONTOH Determined BCA");
    await page.locator('input[name="bank_accounts.1.account_number"]').fill("5556667778");
    await page
      .locator('input[name="bank_accounts.1.account_name"]')
      .fill("CONTOH Determined Mandiri");
    await page.getByRole("checkbox", { name: /Wajib pemeriksa kedua/ }).check();

    await page.getByRole("button", { name: "Simpan Pengaturan Studio" }).click();
    await expect(page.getByTestId("settings-form-status")).toContainText(
      "Pengaturan studio berhasil disimpan dan dicatat ke audit log.",
      { timeout: 15_000 },
    );

    // 4. Reload dan pastikan nilai tersimpan + tercatat di audit_logs
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByLabel(/Persen uang muka/)).toHaveValue("45");
    await expect(page.getByLabel(/Persen buangan potong kain/)).toHaveValue("7.5");
    await expect(page.getByTestId("settings-confirmed-badge")).toBeVisible();
    await expect(page.getByTestId("settings-audit-list")).toContainText("CONTOH Pemilik Master");

    const { data: auditRows } = await authed
      .from("audit_logs")
      .select("id, action, table_name, actor_id, new_data")
      .eq("table_name", "studio_settings")
      .eq("action", "UPDATE")
      .eq("actor_id", pemilik.id)
      .order("id", { ascending: false })
      .limit(1);

    expect(auditRows?.length).toBe(1);
    expect((auditRows?.[0]?.new_data as Record<string, unknown>)?.dp_percent).toBe(45);
  });

  test("P4-02: pemilik mengubah ukuran & personalisasi PDH, sementara Kaos tetap menolak recipient_label", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1366, height: 768 });

    await loginViaUi(page, pemilik.email, pemilik.password);
    await expect(page).toHaveURL(/\/dasbor$/, { timeout: 15_000 });

    await page.goto("/master/kategori", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "Kategori Produk dan Ukuran" })).toBeVisible();

    for (const slug of ["kaos-sablon", "kemeja-korsa", "pdh", "pdl"]) {
      await expect(page.getByTestId(`category-card-${slug}`)).toBeVisible();
    }

    // 1. Buka editor PDH
    const pdhCard = page.getByTestId("category-card-pdh");
    await pdhCard.getByRole("button", { name: "Ubah" }).click();

    // Coba tambah KHUSUS -> harus ditolak dengan penjelasan otomatis
    await pdhCard.getByLabel("Tambah ukuran baku").fill("KHUSUS");
    await pdhCard.getByRole("button", { name: "Tambah Ukuran" }).click();
    await expect(pdhCard.getByText(/Ukuran KHUSUS tidak perlu dimasukkan/)).toBeVisible();

    // Tambah XS lalu geser ke atas beberapa kali & simpan dengan personalisasi nonaktif lalu aktifkan lagi
    await pdhCard.getByLabel("Tambah ukuran baku").fill("XS");
    await pdhCard.getByRole("button", { name: "Tambah Ukuran" }).click();
    await expect(pdhCard.getByTestId("edit-pdh-size-item-XS")).toBeVisible();

    for (let i = 0; i < 6; i++) {
      await pdhCard.getByRole("button", { name: "Geser ukuran XS ke atas" }).click();
    }

    // Toggle personalisasi PDH ke false, simpan, cek persisten, lalu kembalikan ke true
    const pdhPersCheckbox = pdhCard.getByRole("checkbox", { name: /Mendukung personalisasi/ });
    await expect(pdhPersCheckbox).toBeChecked();
    await pdhPersCheckbox.uncheck();
    await pdhCard.getByRole("button", { name: "Simpan Perubahan" }).click();

    await expect(pdhCard.getByTestId("category-sizes-pdh")).toContainText("XS", {
      timeout: 15_000,
    });
    await page.reload({ waitUntil: "networkidle" });

    const reloadedPdh = page.getByTestId("category-card-pdh");
    await expect(reloadedPdh).toContainText("Massal (tolak nama penerima)");
    const sizeText = await reloadedPdh.getByTestId("category-sizes-pdh").textContent();
    expect(sizeText?.trim().startsWith("XS")).toBe(true);

    // Kembalikan personalisasi PDH ke true
    await reloadedPdh.getByRole("button", { name: "Ubah" }).click();
    await reloadedPdh.getByRole("checkbox", { name: /Mendukung personalisasi/ }).check();
    await reloadedPdh.getByRole("button", { name: "Simpan Perubahan" }).click();
    await expect(reloadedPdh).toContainText("Personalisasi aktif", { timeout: 15_000 });

    // 2. Verifikasi Kaos Sablon tetap menolak recipient_label di database (INVALID_ITEM:PERSONALIZATION)
    const authed = await createAuthedClient(pemilik.email, pemilik.password);
    const { data: kaosCat } = await authed
      .from("product_categories")
      .select("id, supports_personalization")
      .eq("slug", "kaos-sablon")
      .single();
    expect(kaosCat?.supports_personalization).toBe(false);

    const uniqueTag = Date.now();
    const { data: tmpProd, error: prodErr } = await authed
      .from("products")
      .insert({
        category_id: kaosCat!.id,
        name: `CONTOH Kaos Uji ${uniqueTag}`,
        slug: `contoh-kaos-uji-${uniqueTag}`,
      })
      .select("id")
      .single();
    expect(prodErr).toBeNull();

    const { data: tmpFabric, error: fabErr } = await authed
      .from("materials")
      .insert({
        name: `CONTOH Kain Uji ${uniqueTag}`,
        kind: "fabric",
        unit: "meter",
      })
      .select("id")
      .single();
    expect(fabErr).toBeNull();

    const { data: tmpCust, error: custErr } = await authed
      .from("customers")
      .insert({
        name: `CONTOH Pelanggan Uji ${uniqueTag}`,
        group_type: "campus",
      })
      .select("id")
      .single();
    expect(custErr).toBeNull();

    try {
      const tomorrow = new Date(Date.now() + 86_400_000 * 3).toISOString().slice(0, 10);
      const rpcRes = await authed.rpc("create_draft_order", {
        p_customer_id: tmpCust!.id,
        p_deadline: tomorrow,
        p_agreed_total: 1_000_000,
        p_chat_summary: "CONTOH Uji personalisasi kaos",
        p_notes: "",
        p_production_notes: "",
        p_items: [
          {
            product_id: tmpProd!.id,
            size: "L",
            quantity: 10,
            fabric_material_id: tmpFabric!.id,
            recipient_label: "CONTOH Nama Seharusnya Ditolak",
          },
        ],
      });
      expect(rpcRes.error?.message).toContain("INVALID_ITEM:PERSONALIZATION");
    } finally {
      if (tmpProd?.id) await authed.from("products").delete().eq("id", tmpProd.id);
      if (tmpFabric?.id) await authed.from("materials").delete().eq("id", tmpFabric.id);
      if (tmpCust?.id) {
        runCleanupSql(`delete from public.customers where id = '${tmpCust.id}';`, "customer");
      }
    }
  });

  test("G5 (P4-01 & P4-02): /master/pengaturan dan /master/kategori bebas pelanggaran axe dan overflow di 1366px & 360px", async ({
    page,
  }) => {
    await loginViaUi(page, pemilik.email, pemilik.password);
    await expect(page).toHaveURL(/\/dasbor$/, { timeout: 15_000 });

    const screens = ["/master/pengaturan", "/master/kategori"];
    const viewports = [
      { label: "desktop", width: 1366, height: 768 },
      { label: "mobile-360", width: 360, height: 800 },
    ];

    for (const url of screens) {
      for (const vp of viewports) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto(url, { waitUntil: "networkidle" });

        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
        );
        expect(overflow, `${url} (${vp.label}) tidak boleh overflow horizontal`).toBe(false);

        const axe = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
          .analyze();
        const seriousOrCritical = axe.violations.filter(
          (v) => v.impact === "serious" || v.impact === "critical",
        );
        expect(
          seriousOrCritical,
          `Pelanggaran a11y serius/kritis di ${url} (${vp.label}): ${JSON.stringify(
            seriousOrCritical.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })),
          )}`,
        ).toEqual([]);
      }
    }
  });
});
