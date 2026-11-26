import { expect, test } from "@playwright/test";
import {
  createTemporaryUsers,
  deleteTemporaryUsers,
  loginViaUi,
  type TestAccount,
} from "@/tests/e2e/helpers/auth-fixtures";

let pemilik: TestAccount;
let admin: TestAccount;
let produksi: TestAccount;
let nonaktif: TestAccount;
let sandiSementara: TestAccount;

test.describe("P3-01 & P3-02: autentikasi, penjaga sesi, dan alur sandi", () => {
  test.beforeAll(async () => {
    [pemilik, admin, produksi, nonaktif, sandiSementara] = await createTemporaryUsers([
      { tag: "pemilik", fullName: "CONTOH Pemilik E2E", roles: ["pemilik"] },
      { tag: "admin", fullName: "CONTOH Admin E2E", roles: ["admin"] },
      { tag: "produksi", fullName: "CONTOH Produksi E2E", roles: ["produksi"] },
      { tag: "nonaktif", fullName: "CONTOH Nonaktif E2E", roles: ["admin"], isActive: false },
      {
        tag: "temp-pass",
        fullName: "CONTOH Sandi Sementara",
        roles: ["admin"],
        mustChangePassword: true,
      },
    ]);
  });

  test.afterAll(async () => {
    await deleteTemporaryUsers(
      [admin?.id, produksi?.id, nonaktif?.id, sandiSementara?.id, pemilik?.id].filter(Boolean),
    );
  });

  test("tamu yang membuka rute (app) diarahkan ke /masuk", async ({ page }) => {
    await page.context().clearCookies();
    await page.goto("/pesanan", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/masuk/);
    await expect(page.getByRole("heading", { name: "Masuk Determined Studio" })).toBeVisible();

    await page.goto("/dasbor", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/masuk/);
  });

  test("galat login tidak membedakan akun tidak ada dan sandi salah", async ({ page }) => {
    await loginViaUi(page, "tidak.terdaftar.99999@contoh.test", "SandiAcak12345!");
    const alert1 = page.locator('form [role="alert"]');
    await expect(alert1).toBeVisible({ timeout: 15_000 });
    const errUnknown = await alert1.textContent();

    await loginViaUi(page, admin.email, "SandiSalahTotal999!");
    const alert2 = page.locator('form [role="alert"]');
    await expect(alert2).toBeVisible({ timeout: 15_000 });
    const errWrongPass = await alert2.textContent();

    expect(errUnknown?.trim()).toBe("Email atau kata sandi tidak sesuai.");
    expect(errWrongPass?.trim()).toBe(errUnknown?.trim());
  });

  test("login dan keluar bekerja untuk tiga peran (pemilik, admin, produksi)", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });

    // 1. Pemilik -> /dasbor
    await loginViaUi(page, pemilik.email, pemilik.password);
    await expect(page).toHaveURL(/\/dasbor$/, { timeout: 15_000 });
    await expect(page.locator("aside nav a")).toHaveText(
      ["Dasbor", "Pesanan", "Persetujuan", "Laporan", "Master"],
      { timeout: 15_000 },
    );
    await page.getByRole("button", { name: "Keluar" }).click();
    await expect(page).toHaveURL(/\/masuk/, { timeout: 15_000 });

    // 2. Admin -> /pesanan
    await loginViaUi(page, admin.email, admin.password);
    await expect(page).toHaveURL(/\/pesanan$/, { timeout: 15_000 });
    await expect(page.locator("aside nav a")).toHaveText(["Pesanan", "Stok", "Pelanggan"], {
      timeout: 15_000,
    });
    await page.getByRole("button", { name: "Keluar" }).click();
    await expect(page).toHaveURL(/\/masuk/, { timeout: 15_000 });

    // 3. Produksi -> /produksi
    await loginViaUi(page, produksi.email, produksi.password);
    await expect(page).toHaveURL(/\/produksi$/, { timeout: 15_000 });
    await expect(page.locator("aside nav a")).toHaveText(["Antrean", "Stok", "Opname"], {
      timeout: 15_000,
    });
    await page.getByRole("button", { name: "Keluar" }).click();
    await expect(page).toHaveURL(/\/masuk/, { timeout: 15_000 });

    // Pastikan setelah keluar tidak bisa kembali ke /produksi
    await page.goto("/produksi", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/masuk/, { timeout: 15_000 });
  });

  test("pengguna nonaktif ditolak saat login", async ({ page }) => {
    await loginViaUi(page, nonaktif.email, nonaktif.password);
    await expect(page).toHaveURL(/\/masuk/, { timeout: 15_000 });
    await expect(page.locator('form [role="alert"]')).toContainText(
      "Akun tidak aktif atau belum memiliki peran. Hubungi pemilik.",
      { timeout: 15_000 },
    );

    await page.goto("/pesanan", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/masuk/, { timeout: 15_000 });
  });

  test("sesi berakhir akibat idle timeout mengarahkan ke /masuk dengan pesan jelas", async ({
    page,
  }) => {
    await loginViaUi(page, admin.email, admin.password);
    await expect(page).toHaveURL(/\/pesanan$/, { timeout: 15_000 });
    await page.waitForLoadState("networkidle");

    // Ganti host-only cookie ds_last_activity agar melewati batas 480 menit (9 jam lalu)
    const nineHoursAgo = String(Date.now() - 9 * 60 * 60 * 1000);
    await page.context().clearCookies({ name: "ds_last_activity" });
    await page.context().addCookies([
      {
        name: "ds_last_activity",
        value: nineHoursAgo,
        url: "http://127.0.0.1:3100",
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);

    await page.goto("/pesanan", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/masuk\?alasan=sesi_berakhir/, { timeout: 15_000 });
    await expect(page.locator('form [role="alert"]')).toContainText("Sesi Anda telah berakhir", {
      timeout: 15_000,
    });
  });

  test("pengguna dengan kata sandi sementara diarahkan ke /atur-sandi dan dapat mengganti sandi", async ({
    page,
  }) => {
    await loginViaUi(page, sandiSementara.email, sandiSementara.password);
    await expect(page).toHaveURL(/\/atur-sandi$/, { timeout: 15_000 });

    const newPassword = "CONTOH-SandiBaru-2026!";
    await page.getByPlaceholder("Minimal 10 karakter").fill(newPassword);
    await page.getByPlaceholder("Ketik ulang kata sandi baru").fill(newPassword);
    await page.getByRole("button", { name: "Simpan Kata Sandi" }).click();

    await expect(page).toHaveURL(/\/pesanan$/, { timeout: 15_000 });
  });
});
