import { expect, test } from "@playwright/test";
import {
  createTemporaryUsers,
  deleteTemporaryUsers,
  loginViaUi,
  type TestAccount,
} from "@/tests/e2e/helpers/auth-fixtures";

type RoleRouteExpectation = {
  path: string;
  pemilik: boolean;
  admin: boolean;
  produksi: boolean;
};

const ROUTE_MATRIX: RoleRouteExpectation[] = [
  { path: "/pesanan", pemilik: true, admin: true, produksi: false },
  { path: "/pesanan/baru", pemilik: true, admin: true, produksi: false },
  { path: "/pesanan/contoh-1", pemilik: true, admin: true, produksi: false },
  { path: "/pesanan/contoh-1/ubah", pemilik: true, admin: true, produksi: false },
  { path: "/pesanan/contoh-1/spk", pemilik: true, admin: true, produksi: true },
  { path: "/pesanan/contoh-1/invoice", pemilik: true, admin: true, produksi: false },
  { path: "/pesanan/contoh-1/rincian", pemilik: true, admin: true, produksi: true },
  { path: "/produksi", pemilik: true, admin: false, produksi: true },
  { path: "/produksi/contoh-1", pemilik: true, admin: false, produksi: true },
  { path: "/stok", pemilik: true, admin: true, produksi: true },
  { path: "/stok/catat", pemilik: true, admin: false, produksi: true },
  { path: "/stok/opname", pemilik: true, admin: false, produksi: true },
  { path: "/pengemasan/contoh-1", pemilik: true, admin: false, produksi: true },
  { path: "/persetujuan", pemilik: true, admin: false, produksi: false },
  { path: "/dasbor", pemilik: true, admin: false, produksi: false },
  { path: "/laporan", pemilik: true, admin: false, produksi: false },
  { path: "/audit", pemilik: true, admin: false, produksi: false },
  { path: "/master/kategori", pemilik: true, admin: false, produksi: false },
  { path: "/master/produk", pemilik: true, admin: false, produksi: false },
  { path: "/master/bahan", pemilik: true, admin: false, produksi: false },
  { path: "/master/pelanggan", pemilik: true, admin: true, produksi: false },
  { path: "/master/pengguna", pemilik: true, admin: false, produksi: false },
  { path: "/master/pengaturan", pemilik: true, admin: false, produksi: false },
  { path: "/master/kesiapan", pemilik: true, admin: false, produksi: false },
  { path: "/profil", pemilik: true, admin: true, produksi: true },
];

let pemilik: TestAccount;
let admin: TestAccount;
let produksi: TestAccount;
const createdEmails: string[] = [];

test.describe("P3-04 & P3-05: manajemen pengguna, profil, dan matriks rute §11", () => {
  test.beforeAll(async () => {
    [pemilik, admin, produksi] = await createTemporaryUsers([
      { tag: "rbac-pemilik", fullName: "CONTOH Pemilik RBAC", roles: ["pemilik"] },
      { tag: "rbac-admin", fullName: "CONTOH Admin RBAC", roles: ["admin"] },
      { tag: "rbac-produksi", fullName: "CONTOH Produksi RBAC", roles: ["produksi"] },
    ]);
  });

  test.afterAll(async () => {
    // Hapus juga user yang dibuat lewat UI pada test manajemen pengguna
    const { createClient } = await import("@supabase/supabase-js");
    const fs = await import("node:fs");
    const path = await import("node:path");
    const env: Record<string, string> = {};
    for (const raw of fs.readFileSync(path.resolve(".env.local"), "utf8").split(/\r?\n/)) {
      const t = raw.trim();
      if (!t || t.startsWith("#")) continue;
      const eq = t.indexOf("=");
      if (eq > 0) env[t.slice(0, eq).trim()] = t.slice(eq + 1).trim();
    }
    const supa = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const list = await supa.auth.admin.listUsers({ page: 1, perPage: 200 });
    const uiCreatedIds = (list.data?.users ?? [])
      .filter((u) => u.email && createdEmails.includes(u.email))
      .map((u) => u.id);

    await deleteTemporaryUsers(
      [...uiCreatedIds, admin?.id, produksi?.id, pemilik?.id].filter(Boolean),
    );
  });

  test("P3-04: pemilik membuat admin & produksi, memberi peran jamak, dan ditolak menonaktifkan diri sendiri", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1366, height: 768 });

    await loginViaUi(page, pemilik.email, pemilik.password);
    await expect(page).toHaveURL(/\/dasbor$/, { timeout: 15_000 });

    await page.goto("/master/pengguna", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "Pengguna dan Peran" })).toBeVisible();

    // 1. Coba nonaktifkan diri sendiri -> CANNOT_DEACTIVATE_SELF
    const selfCard = page.getByTestId(`user-card-${pemilik.email}`);
    await selfCard.getByRole("button", { name: "Nonaktifkan" }).click();
    await page.getByRole("button", { name: "Ya, Nonaktifkan" }).click();
    await expect(page.getByTestId("user-action-error")).toContainText(
      "Anda tidak dapat menonaktifkan akun sendiri.",
      { timeout: 15_000 },
    );

    // 2. Buat 1 akun Admin
    const adminEmail = `e2e.ui.admin.${Date.now()}@contoh.test`;
    createdEmails.push(adminEmail);
    await page.getByLabel("Nama lengkap").fill("CONTOH Staf Admin UI");
    await page.getByLabel("Email akun").fill(adminEmail);
    await page.getByRole("button", { name: "Buat Pengguna" }).click();

    const tempPassEl = page.getByTestId("temporary-password");
    await expect(tempPassEl).toBeVisible({ timeout: 15_000 });
    const adminTempPassword = (await tempPassEl.textContent())!.trim();
    expect(adminTempPassword.length).toBeGreaterThanOrEqual(10);

    // 3. Beri peran tambahan Produksi kepada Admin tersebut (peran jamak)
    const newAdminCard = page.getByTestId(`user-card-${adminEmail}`);
    await expect(newAdminCard).toBeVisible({ timeout: 15_000 });
    await newAdminCard.getByRole("button", { name: /^Produksi/ }).click();
    await expect(newAdminCard.getByRole("button", { name: /^Produksi/ })).toHaveAttribute(
      "aria-pressed",
      "true",
      { timeout: 15_000 },
    );

    // 4. Buat 1 akun Produksi
    const prodEmail = `e2e.ui.prod.${Date.now()}@contoh.test`;
    createdEmails.push(prodEmail);
    await page.getByLabel("Nama lengkap").fill("CONTOH Staf Produksi UI");
    await page.getByLabel("Email akun").fill(prodEmail);
    await page.getByRole("checkbox", { name: "Admin" }).uncheck();
    await page.getByRole("checkbox", { name: "Produksi" }).check();
    await page.getByRole("button", { name: "Buat Pengguna" }).click();
    await expect(page.getByTestId(`user-card-${prodEmail}`)).toBeVisible({ timeout: 15_000 });

    // 5. Login sebagai admin+produksi -> wajib /atur-sandi -> lalu dapat membuka /pesanan dan /produksi
    await loginViaUi(page, adminEmail, adminTempPassword);
    await expect(page).toHaveURL(/\/atur-sandi$/, { timeout: 15_000 });
    await page.getByPlaceholder("Minimal 10 karakter").fill("CONTOH-SandiAdminPack-2026!");
    await page.getByPlaceholder("Ketik ulang kata sandi baru").fill("CONTOH-SandiAdminPack-2026!");
    await page.getByRole("button", { name: "Simpan Kata Sandi" }).click();
    await expect(page).toHaveURL(/\/pesanan$/, { timeout: 15_000 });

    await page.goto("/produksi", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/produksi$/);
    await expect(page.getByRole("heading", { name: "Antrean Produksi" })).toBeVisible();
  });

  test("P3-05: halaman /profil mengubah nama, telepon, dan kata sandi sendiri", async ({
    page,
  }) => {
    await loginViaUi(page, admin.email, admin.password);
    await expect(page).toHaveURL(/\/pesanan$/, { timeout: 15_000 });

    await page.goto("/profil", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "Profil Pengguna" })).toBeVisible();

    await page.getByLabel("Nama lengkap").fill("CONTOH Admin Diperbarui");
    await page.getByLabel("Nomor telepon").fill("081299990000");
    await page.getByRole("button", { name: "Simpan Profil" }).click();
    await expect(page.getByText("Profil berhasil diperbarui.").first()).toBeVisible({
      timeout: 15_000,
    });

    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByLabel("Nama lengkap")).toHaveValue("CONTOH Admin Diperbarui");
    await expect(page.getByLabel("Nomor telepon")).toHaveValue("081299990000");

    // Ganti kata sandi sendiri lalu verifikasi login ulang dengan sandi baru
    const updatedPassword = "CONTOH-SandiProfilBaru-2026!";
    await page.getByPlaceholder("Minimal 10 karakter").fill(updatedPassword);
    await page.getByPlaceholder("Ketik ulang kata sandi baru").fill(updatedPassword);
    await page.getByRole("button", { name: "Perbarui Kata Sandi" }).click();
    await expect(page.getByText("Kata sandi baru berhasil disimpan.").first()).toBeVisible({
      timeout: 15_000,
    });
    admin.password = updatedPassword;

    await loginViaUi(page, admin.email, admin.password);
    await expect(page).toHaveURL(/\/pesanan$/, { timeout: 15_000 });
  });

  test("P3-05: matriks rute §11 lulus untuk tamu, produksi, admin, dan pemilik", async ({
    page,
  }) => {
    test.setTimeout(180_000);

    // 1. Tamu: seluruh 25 rute (app) diarahkan ke /masuk
    await page.context().clearCookies();
    for (const entry of ROUTE_MATRIX) {
      await page.goto(entry.path, { waitUntil: "domcontentloaded" });
      await expect(page, `Tamu membuka ${entry.path} wajib ke /masuk`).toHaveURL(/\/masuk/, {
        timeout: 15_000,
      });
    }

    // 2. Produksi: hanya rute produksi & bersama; rute admin/pemilik diarahkan ke /produksi
    await loginViaUi(page, produksi.email, produksi.password);
    await expect(page).toHaveURL(/\/produksi$/, { timeout: 15_000 });
    for (const entry of ROUTE_MATRIX) {
      await page.goto(entry.path, { waitUntil: "domcontentloaded" });
      if (entry.produksi) {
        await expect(page, `Produksi boleh membuka ${entry.path}`).toHaveURL(
          new RegExp(`${entry.path.replace(/\//g, "\\/")}$`),
          { timeout: 15_000 },
        );
      } else {
        await expect(page, `Produksi ditolak dari ${entry.path} -> /produksi`).toHaveURL(
          /\/produksi$/,
          { timeout: 15_000 },
        );
      }
    }

    // 3. Admin: hanya rute admin & bersama; rute produksi/pemilik diarahkan ke /pesanan
    await loginViaUi(page, admin.email, admin.password);
    await expect(page).toHaveURL(/\/pesanan$/, { timeout: 15_000 });
    for (const entry of ROUTE_MATRIX) {
      await page.goto(entry.path, { waitUntil: "domcontentloaded" });
      if (entry.admin) {
        await expect(page, `Admin boleh membuka ${entry.path}`).toHaveURL(
          new RegExp(`${entry.path.replace(/\//g, "\\/")}$`),
          { timeout: 15_000 },
        );
      } else {
        await expect(page, `Admin ditolak dari ${entry.path} -> /pesanan`).toHaveURL(/\/pesanan$/, {
          timeout: 15_000,
        });
      }
    }

    // 4. Pemilik: seluruh 25 rute dapat diakses
    await loginViaUi(page, pemilik.email, pemilik.password);
    await expect(page).toHaveURL(/\/dasbor$/, { timeout: 15_000 });
    for (const entry of ROUTE_MATRIX) {
      await page.goto(entry.path, { waitUntil: "domcontentloaded" });
      await expect(page, `Pemilik boleh membuka ${entry.path}`).toHaveURL(
        new RegExp(`${entry.path.replace(/\//g, "\\/")}$`),
        { timeout: 15_000 },
      );
    }
  });
});
