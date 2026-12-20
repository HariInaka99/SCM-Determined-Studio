import crypto from "node:crypto";
import { expect, test } from "@playwright/test";
import {
  createTemporaryUsers,
  deleteTemporaryUsers,
  loginViaUi,
  runRemoteSql,
  type TestAccount,
} from "@/tests/e2e/helpers/auth-fixtures";

let admin: TestAccount;
let produksi: TestAccount;
let uniqueTag = "";
let alphaCustomer = "";
let betaCustomer = "";
let productName = "";
let productSlug = "";
let materialName = "";
let alphaOrderId = "";
let betaOrderId = "";
let alphaOrderNumber = "";
let betaOrderNumber = "";
let packageId = "";
let customerAlphaId = "";
let customerBetaId = "";
let productId = "";
let materialId = "";
let statusFixtures: Array<{ id: string; number: string; status: string }> = [];

// Draf dan QC/pengemasan sudah diwakili pesanan beta dan alpha di fixture utama.
const ALL_ORDER_STATUSES = [
  "draft",
  "accepted",
  "dp_received",
  "spk_issued",
  "cutting",
  "decorating",
  "sewing",
  "qc_packing",
  "awaiting_final_payment",
  "ready_to_ship",
  "shipped",
  "completed",
  "cancelled",
] as const;

const EXTRA_ORDER_STATUSES = ALL_ORDER_STATUSES.filter(
  (status) => status !== "draft" && status !== "qc_packing",
);

const DETAIL_TABS = [
  "ringkasan",
  "item",
  "stok",
  "pembayaran",
  "produksi",
  "pengemasan",
  "riwayat",
] as const;

test.describe("P5-03: daftar dan detail pesanan", () => {
  test.beforeAll(async () => {
    test.setTimeout(180_000);
    uniqueTag = `${Date.now()}`;
    alphaCustomer = `CONTOH P5-03 Pelanggan Alfa ${uniqueTag}`;
    betaCustomer = `CONTOH P5-03 Pelanggan Beta ${uniqueTag}`;
    productName = `CONTOH P5-03 PDH ${uniqueTag}`;
    productSlug = `contoh-p503-${uniqueTag}`;
    materialName = `CONTOH P5-03 Kain ${uniqueTag}`;
    alphaOrderNumber = `CONTOH-P503-${uniqueTag}-A`;
    betaOrderNumber = `CONTOH-P503-${uniqueTag}-B`;
    customerAlphaId = crypto.randomUUID();
    customerBetaId = crypto.randomUUID();
    productId = crypto.randomUUID();
    materialId = crypto.randomUUID();
    alphaOrderId = crypto.randomUUID();
    betaOrderId = crypto.randomUUID();
    const itemSatuId = crypto.randomUUID();
    const packageItemOrderId = crypto.randomUUID();
    packageId = crypto.randomUUID();
    statusFixtures = EXTRA_ORDER_STATUSES.map((status, index) => ({
      id: crypto.randomUUID(),
      number: `CONTOH-P503-${uniqueTag}-S${index + 1}`,
      status,
    }));

    [admin, produksi] = await createTemporaryUsers([
      { tag: "p503-admin", fullName: "CONTOH Admin P5-03", roles: ["admin"] },
      { tag: "p503-produksi", fullName: "CONTOH Produksi P5-03", roles: ["produksi"] },
    ]);

    runRemoteSql(
      [
        `insert into public.customers (id, name)
           values ('${customerAlphaId}', '${alphaCustomer}'),
                  ('${customerBetaId}', '${betaCustomer}');`,
        `insert into public.products (id, category_id, name, slug)
           select '${productId}', id, '${productName}', '${productSlug}'
             from public.product_categories where slug = 'pdh';`,
        `insert into public.materials (id, name, kind, unit)
           values ('${materialId}', '${materialName}', 'fabric', 'meter');`,
        `insert into public.orders
           (id, order_number, customer_id, status, deadline, agreed_total, dp_amount,
            material_hold, material_hold_eta, on_hold, hold_reason, chat_summary,
            production_notes, notes, accepted_at, current_version)
         values
           ('${alphaOrderId}', '${alphaOrderNumber}', '${customerAlphaId}', 'qc_packing',
            date '2027-01-20', 4500000, 2250000, true, date '2027-01-10', true,
            'CONTOH menunggu konfirmasi bahan', 'CONTOH ringkasan chat pesanan Alfa',
            'CONTOH catatan produksi Alfa', 'CONTOH catatan internal Alfa',
            now() - interval '3 days', 2),
           ('${betaOrderId}', '${betaOrderNumber}', '${customerBetaId}', 'draft',
            date '2027-02-01', 1750000, 0, false, null, false, null,
            'CONTOH ringkasan chat pesanan Beta', null, null, null, 1);`,
        `insert into public.order_items
           (id, order_id, line_no, product_id, size, quantity, fabric_material_id,
            recipient_label, size_note, spec)
         values
           ('${itemSatuId}', '${alphaOrderId}', 1, '${productId}', 'M', 1, '${materialId}',
            'CONTOH Penerima Satu', null,
            '{"decorations":[{"technique":"bordir","position":"Dada kiri","text":"CONTOH Nama","colors":"Emas","note":"CONTOH bordir"}]}'::jsonb),
           ('${packageItemOrderId}', '${alphaOrderId}', 2, '${productId}', 'KHUSUS', 2, '${materialId}',
            'CONTOH Penerima Dua', 'Lingkar dada 104 cm', '{}'::jsonb);`,
        `insert into public.order_revisions
           (order_id, version, summary, snapshot, created_by, created_at)
         values
           ('${alphaOrderId}', 1, 'Versi awal pesanan', '{}'::jsonb, '${admin.id}',
            now() - interval '3 days'),
           ('${alphaOrderId}', 2, 'CONTOH revisi versi dua', '{}'::jsonb, '${admin.id}',
            now() - interval '2 days');`,
        `insert into public.order_status_history
           (order_id, from_status, to_status, reason, actor_id, created_at)
         values
           ('${alphaOrderId}', null, 'draft', 'CONTOH pesanan dibuat', '${admin.id}',
            now() - interval '3 days'),
           ('${alphaOrderId}', 'draft', 'accepted', 'CONTOH diterima admin', '${admin.id}',
            now() - interval '3 days' + interval '1 hour'),
           ('${alphaOrderId}', 'accepted', 'dp_received', 'CONTOH DP masuk', '${admin.id}',
            now() - interval '2 days'),
           ('${alphaOrderId}', 'dp_received', 'spk_issued', null, '${admin.id}',
            now() - interval '2 days' + interval '1 hour'),
           ('${alphaOrderId}', 'spk_issued', 'cutting', null, '${admin.id}',
            now() - interval '2 days' + interval '2 hours'),
           ('${alphaOrderId}', 'cutting', 'decorating', null, '${admin.id}',
            now() - interval '1 day'),
           ('${alphaOrderId}', 'decorating', 'sewing', null, '${admin.id}',
            now() - interval '20 hours'),
           ('${alphaOrderId}', 'sewing', 'qc_packing', 'CONTOH masuk pengemasan', '${admin.id}',
            now() - interval '3 hours');`,
        `insert into public.stock_reservations
           (order_id, material_id, quantity, status, expires_at)
         values ('${alphaOrderId}', '${materialId}', 3.5, 'active', now() + interval '2 days');`,
        `insert into public.payments
           (order_id, kind, amount, bank, note, status, received_at, settled_at)
         values
           ('${alphaOrderId}', 'dp', 2250000, 'BCA', 'CONTOH DP transfer',
            'settled', now() - interval '2 days', now() - interval '2 days'),
           ('${alphaOrderId}', 'final', 2250000, 'Mandiri', 'CONTOH pelunasan',
            'proof_received', now() - interval '1 day', null);`,
        `insert into public.production_stage_logs
           (order_id, stage, started_at, finished_at, delay_reason, delay_note)
         values
           ('${alphaOrderId}', 'cutting', now() - interval '2 days',
            now() - interval '2 days' + interval '4 hours', null, null),
           ('${alphaOrderId}', 'decorating', now() - interval '1 day',
            now() - interval '20 hours', null, null),
           ('${alphaOrderId}', 'sewing', now() - interval '18 hours', null,
            'seamstress_capacity', 'CONTOH penjahit sedang penuh');`,
        `insert into public.packages (id, order_id, package_no, packed_by)
         values ('${packageId}', '${alphaOrderId}', 1, '${admin.id}');`,
        `insert into public.package_items (package_id, order_item_id, quantity)
         values ('${packageId}', '${itemSatuId}', 1);`,
        `insert into public.packing_checks (order_id, result, diffs, checked_by, checked_at)
         values ('${alphaOrderId}', 'match', '[]'::jsonb, '${admin.id}', now() - interval '1 hour');`,
        ...statusFixtures.map(
          (fixture) =>
            `insert into public.orders (id, order_number, customer_id, status, deadline, agreed_total)
             values ('${fixture.id}', '${fixture.number}', '${customerAlphaId}', '${fixture.status}', date '2027-03-01', 100000);`,
        ),
      ].join("\n"),
      "p503-setup",
    );
  });

  test.afterAll(async () => {
    try {
      if (packageId) {
        const orderIds = [
          alphaOrderId,
          betaOrderId,
          ...statusFixtures.map((fixture) => fixture.id),
        ]
          .map((id) => `'${id}'`)
          .join(", ");
        runRemoteSql(
          [
            `delete from public.packages where id = '${packageId}';`,
            `delete from public.orders where id in (${orderIds});`,
            `delete from public.customers where id in ('${customerAlphaId}', '${customerBetaId}');`,
            `delete from public.products where id = '${productId}';`,
            `delete from public.materials where id = '${materialId}';`,
          ].join("\n"),
          "p503-cleanup",
        );
      }
    } finally {
      await deleteTemporaryUsers([admin?.id, produksi?.id].filter(Boolean));
    }
  });

  test("daftar menurut tenggat, pencarian nomor dan nama, filter status, badge hold", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1366, height: 768 });
    await loginViaUi(page, admin.email, admin.password);
    await expect(page).toHaveURL(/\/pesanan$/, { timeout: 15_000 });
    await expect(page.getByTestId("orders-list-page")).toBeVisible({ timeout: 15_000 });

    const table = page.getByTestId("orders-table");
    const rows = table.locator("tbody tr");
    await expect(rows.filter({ hasText: alphaOrderNumber })).toHaveCount(1);
    await expect(rows.filter({ hasText: betaOrderNumber })).toHaveCount(1);

    const alphaRow = rows.filter({ hasText: alphaOrderNumber });
    await expect(alphaRow).toContainText("Menunggu bahan");
    await expect(alphaRow).toContainText("Ditahan");
    await expect(alphaRow).toContainText("QC dan pengemasan");

    // Saat transisi rute, segmen lama dan baru sempat tampil bersamaan; ambil yang terbaru.
    const summary = page.getByTestId("orders-result-summary").last();

    // Cari dengan nomor pesanan
    await page.getByTestId("orders-search-input").last().fill(alphaOrderNumber);
    await page.getByTestId("orders-submit").last().click();
    await expect(page).toHaveURL(
      (url) => url.searchParams.get("q") === alphaOrderNumber,
    );
    await expect(summary).toContainText("Hasil: 1 pesanan");
    await expect(rows.filter({ hasText: alphaOrderNumber })).toHaveCount(1);
    await expect(rows.filter({ hasText: betaOrderNumber })).toHaveCount(0);

    // Cari dengan potongan nama pelanggan
    await page.getByTestId("orders-search-input").last().fill(`Beta ${uniqueTag}`);
    await page.getByTestId("orders-submit").last().click();
    await expect(summary).toContainText("Hasil: 1 pesanan");
    await expect(rows.filter({ hasText: betaOrderNumber })).toHaveCount(1);
    await expect(rows.filter({ hasText: alphaOrderNumber })).toHaveCount(0);

    // Saring status draft
    await page.getByTestId("orders-reset-link").last().click();
    await expect(page).toHaveURL(/\/pesanan$/);
    await expect(page.getByTestId("orders-search-input").last()).toHaveValue("");
    await page.getByTestId("orders-status-select").last().selectOption("draft");
    await page.getByTestId("orders-submit").last().click();
    await expect(page).toHaveURL((url) => url.searchParams.get("status") === "draft");
    await expect(summary).toContainText("Hasil: 1 pesanan");
    await expect(rows.filter({ hasText: betaOrderNumber })).toHaveCount(1);
    await expect(rows.filter({ hasText: alphaOrderNumber })).toHaveCount(0);

    // Saring status qc_packing
    await page.getByTestId("orders-status-select").last().selectOption("qc_packing");
    await page.getByTestId("orders-submit").last().click();
    await expect(page).toHaveURL((url) => url.searchParams.get("status") === "qc_packing");
    await expect(summary).toContainText("Hasil: 1 pesanan");
    await expect(rows.filter({ hasText: alphaOrderNumber })).toHaveCount(1);
    await expect(rows.filter({ hasText: betaOrderNumber })).toHaveCount(0);
  });

  test("detail pesanan membuka tujuh tab tanpa galat dan menampilkan riwayat status", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1366, height: 768 });
    await loginViaUi(page, admin.email, admin.password);
    await expect(page).toHaveURL(/\/pesanan$/, { timeout: 15_000 });

    await page.goto(`/pesanan/${alphaOrderId}`, { waitUntil: "networkidle" });
    await expect(page.getByTestId("order-detail-page")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("heading", { name: alphaOrderNumber, level: 1 })).toBeVisible();
    await expect(page.getByTestId("order-status-badges")).toContainText("QC dan pengemasan");
    await expect(page.getByTestId("order-status-badges")).toContainText("Menunggu bahan");
    await expect(page.getByTestId("order-status-badges")).toContainText("Ditahan");

    // Ringkasan
    await expect(page.getByTestId("order-tabpanel-ringkasan")).toBeVisible();
    await expect(page.getByTestId("order-hold-card")).toContainText("Perkiraan bahan tiba");
    await expect(page.getByTestId("order-hold-card")).toContainText("Alasan ditahan");
    await expect(page.getByTestId("order-hold-card")).toContainText(
      "CONTOH menunggu konfirmasi bahan",
    );
    await expect(page.getByTestId("order-tabpanel-ringkasan")).toContainText(
      "CONTOH ringkasan chat pesanan Alfa",
    );

    // Item
    await page.getByTestId("order-tab-item").click();
    await expect(page.getByTestId("order-tabpanel-item")).toBeVisible();
    await expect(page.getByTestId("order-items-table")).toContainText("CONTOH Penerima Satu");
    await expect(page.getByTestId("order-items-table")).toContainText("Lingkar dada 104 cm");
    await expect(page.getByTestId("order-items-table")).toContainText("Bordir");

    // Stok
    await page.getByTestId("order-tab-stok").click();
    await expect(page.getByTestId("order-tabpanel-stok")).toBeVisible();
    await expect(page.getByTestId("stock-reservation-list")).toContainText(materialName);
    await expect(page.getByTestId("reservation-countdown")).toBeVisible({ timeout: 15_000 });

    // Pembayaran
    await page.getByTestId("order-tab-pembayaran").click();
    await expect(page.getByTestId("order-tabpanel-pembayaran")).toBeVisible();
    await expect(page.getByTestId("payment-list")).toContainText("DP");
    await expect(page.getByTestId("payment-list")).toContainText("Pelunasan");
    await expect(page.getByTestId("payment-list")).toContainText("BCA");

    // Produksi
    await page.getByTestId("order-tab-produksi").click();
    await expect(page.getByTestId("order-tabpanel-produksi")).toBeVisible();
    await expect(page.getByTestId("production-stage-list")).toContainText("Penjahitan");
    await expect(page.getByTestId("production-stage-list")).toContainText("Kapasitas penjahit");
    await expect(page.getByTestId("order-tabpanel-produksi")).toContainText(
      "CONTOH catatan produksi Alfa",
    );

    // Pengemasan
    await page.getByTestId("order-tab-pengemasan").click();
    await expect(page.getByTestId("order-tabpanel-pengemasan")).toBeVisible();
    await expect(page.getByTestId("package-list")).toContainText("Paket 1");
    await expect(page.getByTestId("packing-check-list")).toContainText("Cocok");
    await expect(page.getByTestId("order-tabpanel-pengemasan")).toContainText(
      "Belum ada pengiriman",
    );

    // Riwayat
    await page.getByTestId("order-tab-riwayat").click();
    await expect(page.getByTestId("order-tabpanel-riwayat")).toBeVisible();
    await expect(page.getByTestId("status-history-list")).toContainText("QC dan pengemasan");
    await expect(page.getByTestId("status-history-list")).toContainText("CONTOH Admin P5-03");
    await expect(page.getByTestId("order-revision-list")).toContainText("Versi 2");
    await expect(page.getByTestId("order-revision-list")).toContainText("Versi aktif");
    await expect(page.getByTestId("order-revision-list")).toContainText(
      "CONTOH revisi versi dua",
    );

    // Pesanan draf juga membuka seluruh tab tanpa galat
    await page.goto(`/pesanan/${betaOrderId}`, { waitUntil: "networkidle" });
    await expect(page.getByTestId("order-detail-page")).toBeVisible({ timeout: 15_000 });
    for (const tab of DETAIL_TABS) {
      await page.getByTestId(`order-tab-${tab}`).click();
      await expect(page.getByTestId(`order-tabpanel-${tab}`)).toBeVisible();
    }
  });

  test("produksi diarahkan ke antrean dan id tidak dikenal menampilkan keadaan tidak ditemukan", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1366, height: 768 });
    await loginViaUi(page, produksi.email, produksi.password);
    await expect(page).toHaveURL(/\/produksi$/, { timeout: 15_000 });

    await page.goto(`/pesanan/${alphaOrderId}`, { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/produksi$/, { timeout: 15_000 });

    await loginViaUi(page, admin.email, admin.password);
    await expect(page).toHaveURL(/\/pesanan$/, { timeout: 15_000 });
    await page.goto("/pesanan/contoh-1", { waitUntil: "networkidle" });
    await expect(page.getByTestId("order-detail-page")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Pesanan tidak ditemukan" })).toBeVisible();
    await expect(page.getByTestId("back-to-orders")).toBeVisible();
  });

  test("sebelas status lainnya membuka tujuh tab tanpa galat", async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width: 1366, height: 768 });
    await loginViaUi(page, admin.email, admin.password);
    await expect(page).toHaveURL(/\/pesanan$/, { timeout: 15_000 });

    for (const fixture of statusFixtures) {
      await page.goto(`/pesanan/${fixture.id}`, { waitUntil: "domcontentloaded" });
      const detail = page.locator('[data-testid="order-detail-page"]:visible').last();
      await expect(detail).toBeVisible({ timeout: 15_000 });
      await expect(
        page.getByRole("heading", { name: fixture.number, level: 1 }),
      ).toBeVisible();

      for (const tab of DETAIL_TABS) {
        if (tab !== "ringkasan") {
          await detail.getByTestId(`order-tab-${tab}`).click();
        }
        await expect(detail.getByTestId(`order-tabpanel-${tab}`)).toBeVisible({
          timeout: 15_000,
        });
      }
    }
  });
});
