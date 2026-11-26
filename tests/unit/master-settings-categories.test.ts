import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const { requireRoleMock, MockForbiddenError, updateEqMock, insertMock } = vi.hoisted(() => {
  class MockForbiddenError extends Error {}
  return {
    requireRoleMock: vi.fn(),
    MockForbiddenError,
    updateEqMock: vi.fn(),
    insertMock: vi.fn(),
  };
});

vi.mock("@/lib/auth/roles", () => ({
  requireRole: (...args: unknown[]) => requireRoleMock(...args),
  ForbiddenError: MockForbiddenError,
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    from: () => ({
      update: () => ({
        eq: updateEqMock,
      }),
      insert: insertMock,
    }),
  })),
}));

import { updateStudioSettingsAction } from "@/app/(app)/master/pengaturan/actions";
import { createCategoryAction, updateCategoryAction } from "@/app/(app)/master/kategori/actions";
import { MESSAGES } from "@/lib/messages";
import {
  createCategorySchema,
  extractValidBankAccounts,
  parseBankAccounts,
  reorderList,
  slugifyCategoryName,
  studioSettingsSchema,
  updateCategorySchema,
} from "@/lib/validation/master";

describe("P4-01 & P4-02: validasi pengaturan studio, kategori, dan server actions", () => {
  beforeEach(() => {
    requireRoleMock.mockReset();
    updateEqMock.mockReset();
    insertMock.mockReset();
    requireRoleMock.mockResolvedValue({
      id: "550e8400-e29b-41d4-a716-446655440000",
      roles: ["pemilik"],
    });
  });

  it("menerima pengaturan studio yang valid termasuk rekening BCA dan Mandiri", () => {
    const parsed = studioSettingsSchema.safeParse({
      studio_name: "Determined Studio",
      contact_whatsapp: "081200001111",
      address: "CONTOH Jl. Workshop No. 10",
      bank_accounts: [
        { bank: "BCA", account_number: "1234567890", account_name: "CONTOH Studio" },
        { bank: "Mandiri", account_number: "9876543210", account_name: "CONTOH Studio" },
      ],
      dp_percent: 50,
      waste_percent: 5.25,
      reservation_expiry_days: 3,
      count_tolerance_pct: 2.5,
      require_second_checker: true,
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(extractValidBankAccounts(parsed.data.bank_accounts)).toHaveLength(2);
    }
  });

  it("mengabaikan baris template BCA/Mandiri yang nomor & atas namanya masih kosong", () => {
    const parsed = studioSettingsSchema.safeParse({
      studio_name: "Determined Studio",
      contact_whatsapp: "",
      address: "",
      bank_accounts: [
        { bank: "BCA", account_number: "", account_name: "" },
        { bank: "Mandiri", account_number: "", account_name: "" },
      ],
      dp_percent: 50,
      waste_percent: 5,
      reservation_expiry_days: 3,
      count_tolerance_pct: 2,
      require_second_checker: false,
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(extractValidBankAccounts(parsed.data.bank_accounts)).toEqual([]);
    }
  });

  it("menolak nilai di luar batas constraint pada studio_settings", () => {
    const base = {
      studio_name: "Determined Studio",
      contact_whatsapp: "",
      address: "",
      bank_accounts: [],
      dp_percent: 50,
      waste_percent: 5,
      reservation_expiry_days: 3,
      count_tolerance_pct: 2,
      require_second_checker: false,
    };

    expect(studioSettingsSchema.safeParse({ ...base, dp_percent: 0 }).success).toBe(false);
    expect(studioSettingsSchema.safeParse({ ...base, dp_percent: 101 }).success).toBe(false);
    expect(studioSettingsSchema.safeParse({ ...base, dp_percent: 50.5 }).success).toBe(false);
    expect(studioSettingsSchema.safeParse({ ...base, waste_percent: -1 }).success).toBe(false);
    expect(studioSettingsSchema.safeParse({ ...base, waste_percent: 50.01 }).success).toBe(false);
    expect(studioSettingsSchema.safeParse({ ...base, reservation_expiry_days: 0 }).success).toBe(
      false,
    );
    expect(studioSettingsSchema.safeParse({ ...base, reservation_expiry_days: 61 }).success).toBe(
      false,
    );
    expect(studioSettingsSchema.safeParse({ ...base, count_tolerance_pct: -0.1 }).success).toBe(
      false,
    );
    expect(studioSettingsSchema.safeParse({ ...base, count_tolerance_pct: 100.5 }).success).toBe(
      false,
    );
    expect(
      studioSettingsSchema.safeParse({
        ...base,
        bank_accounts: [{ bank: "BCA", account_number: "123456", account_name: "" }],
      }).success,
    ).toBe(false);
  });

  it("memvalidasi daftar ukuran kategori, menolak duplikat dan menolak KHUSUS sebagai ukuran baku", () => {
    const valid = updateCategorySchema.safeParse({
      id: "550e8400-e29b-41d4-a716-446655440000",
      name: "PDH",
      size_options: ["xs", "s", "m", "l", "xl"],
      supports_personalization: true,
      is_active: true,
      sort_order: 3,
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.size_options).toEqual(["XS", "S", "M", "L", "XL"]);
    }

    const withKhusus = createCategorySchema.safeParse({
      name: "CONTOH Kategori",
      slug: "contoh-kategori",
      size_options: ["S", "M", "KHUSUS"],
      supports_personalization: true,
      is_active: true,
      sort_order: 5,
    });
    expect(withKhusus.success).toBe(false);

    const withDuplicate = createCategorySchema.safeParse({
      name: "CONTOH Kategori",
      slug: "contoh-kategori",
      size_options: ["M", "m"],
      supports_personalization: false,
      is_active: true,
      sort_order: 5,
    });
    expect(withDuplicate.success).toBe(false);

    expect(reorderList(["S", "M", "L"], 2, 0)).toEqual(["L", "S", "M"]);
    expect(slugifyCategoryName("Kemeja Korsa 2026!")).toBe("kemeja-korsa-2026");
    expect(
      parseBankAccounts([{ bank: "BCA", account_number: "1111", account_name: "A" }]),
    ).toHaveLength(1);
  });

  it("menolak non-pemilik dan memetakan galat constraint/duplikat database di Server Action", async () => {
    requireRoleMock.mockRejectedValueOnce(new MockForbiddenError("no"));
    const forbiddenRes = await updateStudioSettingsAction({
      studio_name: "Determined Studio",
      contact_whatsapp: "",
      address: "",
      bank_accounts: [],
      dp_percent: 50,
      waste_percent: 5,
      reservation_expiry_days: 3,
      count_tolerance_pct: 2,
      require_second_checker: false,
    });
    expect(forbiddenRes).toEqual({ ok: false, message: MESSAGES.errors.FORBIDDEN });

    updateEqMock.mockResolvedValueOnce({ error: { code: "23514", message: "check violation" } });
    const constraintRes = await updateStudioSettingsAction({
      studio_name: "Determined Studio",
      contact_whatsapp: "",
      address: "",
      bank_accounts: [],
      dp_percent: 50,
      waste_percent: 5,
      reservation_expiry_days: 3,
      count_tolerance_pct: 2,
      require_second_checker: false,
    });
    expect(constraintRes).toEqual({
      ok: false,
      message: MESSAGES.master.settingsConstraintError,
    });

    insertMock.mockResolvedValueOnce({ error: { code: "23505", message: "duplicate slug" } });
    const dupRes = await createCategoryAction({
      name: "PDH Baru",
      slug: "pdh",
      size_options: ["S", "M"],
      supports_personalization: true,
      is_active: true,
      sort_order: 9,
    });
    expect(dupRes.ok).toBe(false);
    expect(dupRes.message).toBe(MESSAGES.master.categorySlugDuplicate);

    updateEqMock.mockResolvedValueOnce({ error: null });
    const okCat = await updateCategoryAction({
      id: "550e8400-e29b-41d4-a716-446655440000",
      name: "PDH",
      size_options: ["S", "M", "L"],
      supports_personalization: true,
      is_active: true,
      sort_order: 3,
    });
    expect(okCat).toEqual({ ok: true, message: MESSAGES.master.categorySaved });
  });
});
