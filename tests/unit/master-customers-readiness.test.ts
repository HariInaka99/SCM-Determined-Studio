import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  class MockForbiddenError extends Error {}

  const state = {
    singleResult: { data: null as unknown, error: null as unknown },
    listResult: { data: [] as unknown, error: null as unknown },
    lastInsert: null as Record<string, unknown> | null,
    lastUpdate: null as Record<string, unknown> | null,
    filters: [] as Array<{ column: string; operator: string; value: unknown }>,
  };

  const builder = {
    select: vi.fn(() => builder),
    insert: vi.fn((payload: Record<string, unknown>) => {
      state.lastInsert = payload;
      return builder;
    }),
    update: vi.fn((payload: Record<string, unknown>) => {
      state.lastUpdate = payload;
      return builder;
    }),
    eq: vi.fn((column: string, value: unknown) => {
      state.filters.push({ column, operator: "eq", value });
      return builder;
    }),
    ilike: vi.fn((column: string, value: unknown) => {
      state.filters.push({ column, operator: "ilike", value });
      return builder;
    }),
    order: vi.fn(() => builder),
    limit: vi.fn(() => builder),
    single: vi.fn(async () => state.singleResult),
    then: (
      onFulfilled: (value: typeof state.listResult) => unknown,
      onRejected?: (reason: unknown) => unknown,
    ) => Promise.resolve(state.listResult).then(onFulfilled, onRejected),
  };

  return {
    MockForbiddenError,
    state,
    builder,
    requireRoleMock: vi.fn(),
    createClientMock: vi.fn(async () => ({ from: vi.fn(() => builder) })),
  };
});

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("@/lib/auth/roles", () => ({
  requireRole: (...args: unknown[]) => mocks.requireRoleMock(...args),
  ForbiddenError: mocks.MockForbiddenError,
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => mocks.createClientMock(),
}));

import {
  createCustomerAction,
  quickCreateCustomerAction,
  searchCustomersAction,
  setCustomerActiveAction,
  updateCustomerAction,
} from "@/app/(app)/master/pelanggan/actions";
import {
  buildReadinessIssues,
  groupIssuesByCategory,
  summarizeReadiness,
} from "@/lib/domain/readiness";
import { MESSAGES } from "@/lib/messages";
import {
  buildCustomerSearchPattern,
  CUSTOMER_SEARCH_MAX_LENGTH,
  CUSTOMER_GROUP_VALUES,
  createCustomerSchema,
  isCustomerGroup,
  normalizeCustomerSearch,
  updateCustomerSchema,
} from "@/lib/validation/master";

const CUSTOMER_ID = "550e8400-e29b-41d4-a716-446655440030";

function resetState() {
  mocks.state.singleResult = { data: null, error: null };
  mocks.state.listResult = { data: [], error: null };
  mocks.state.lastInsert = null;
  mocks.state.lastUpdate = null;
  mocks.state.filters = [];
  mocks.requireRoleMock.mockReset();
  mocks.createClientMock.mockClear();
  mocks.builder.select.mockClear();
  mocks.builder.insert.mockClear();
  mocks.builder.update.mockClear();
  mocks.builder.eq.mockClear();
  mocks.builder.ilike.mockClear();
  mocks.builder.order.mockClear();
  mocks.builder.limit.mockClear();
  mocks.builder.single.mockClear();
}

describe("P4-05: validasi pelanggan, pencarian trigram, dan server actions", () => {
  beforeEach(() => {
    resetState();
    mocks.requireRoleMock.mockResolvedValue({
      id: "550e8400-e29b-41d4-a716-446655440000",
      roles: ["admin"],
    });
  });

  it("menerima pelanggan dengan kelompok valid dan menolak isian tidak masuk akal", () => {
    expect(CUSTOMER_GROUP_VALUES).toEqual([
      "community",
      "campus",
      "institution",
      "brand",
      "individual",
      "other",
    ]);

    const ok = createCustomerSchema.safeParse({
      name: "  CONTOH BEM FKOM UNIKU  ",
      group_type: "campus",
      phone: "0812-3456-7890",
      address: "CONTOH Gedung FKOM",
      notes: "CONTOH pesan kaos kegiatan",
      is_active: true,
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.name).toBe("CONTOH BEM FKOM UNIKU");
    }

    const minimal = createCustomerSchema.safeParse({
      name: "CONTOH Himpunan SI",
      group_type: "other",
      phone: "",
      address: "",
      notes: "",
      is_active: false,
    });
    expect(minimal.success).toBe(true);

    expect(
      createCustomerSchema.safeParse({ name: "A", group_type: "campus", is_active: true }).success,
    ).toBe(false);
    expect(
      createCustomerSchema.safeParse({
        name: "CONTOH Toko",
        group_type: "sekolah",
        is_active: true,
      }).success,
    ).toBe(false);
    expect(
      createCustomerSchema.safeParse({
        name: "CONTOH Toko",
        group_type: "brand",
        phone: "0812",
        is_active: true,
      }).success,
    ).toBe(false);
    expect(
      createCustomerSchema.safeParse({
        name: "CONTOH Toko",
        group_type: "brand",
        phone: "0812-abcd-9999",
        is_active: true,
      }).success,
    ).toBe(false);
    expect(
      updateCustomerSchema.safeParse({
        id: "bukan-uuid",
        name: "CONTOH Toko",
        group_type: "brand",
        is_active: true,
      }).success,
    ).toBe(false);

    expect(isCustomerGroup("campus")).toBe(true);
    expect(isCustomerGroup("kampus")).toBe(false);
  });

  it("menyiapkan pola pencarian yang aman untuk wildcard LIKE dan sintaks filter PostgREST", () => {
    expect(buildCustomerSearchPattern("")).toBeNull();
    expect(buildCustomerSearchPattern("   ")).toBeNull();
    expect(buildCustomerSearchPattern(" ,.()'* ")).toBeNull();

    expect(buildCustomerSearchPattern("  bem   fkom ")).toBe("%bem fkom%");
    expect(buildCustomerSearchPattern("50%")).toBe("%50\\%%");
    expect(buildCustomerSearchPattern("a_b")).toBe("%a\\_b%");
    expect(buildCustomerSearchPattern("PT. Maju (Persero)")).toBe("%PT Maju Persero%");
    expect(buildCustomerSearchPattern("x".repeat(200))?.length).toBe(
      CUSTOMER_SEARCH_MAX_LENGTH + 2,
    );
    expect(normalizeCustomerSearch("  a   b ")).toBe("a b");
  });

  it("menolak peran produksi dan menyimpan pelanggan baru dengan kolom opsional kosong menjadi null", async () => {
    mocks.requireRoleMock.mockRejectedValueOnce(new mocks.MockForbiddenError("no"));
    const forbidden = await createCustomerAction({
      name: "CONTOH BEM",
      group_type: "campus",
      is_active: true,
    });
    expect(forbidden).toEqual({ ok: false, message: MESSAGES.errors.FORBIDDEN });
    expect(mocks.builder.insert).not.toHaveBeenCalled();

    mocks.state.singleResult = { data: { id: CUSTOMER_ID }, error: null };
    const created = await createCustomerAction({
      name: "CONTOH BEM FKOM",
      group_type: "campus",
      phone: "",
      address: "   ",
      notes: "",
      is_active: true,
    });

    expect(created).toEqual({
      ok: true,
      message: MESSAGES.master.customerCreated,
      customerId: CUSTOMER_ID,
    });
    expect(mocks.state.lastInsert).toEqual({
      name: "CONTOH BEM FKOM",
      group_type: "campus",
      phone: null,
      address: null,
      notes: null,
      is_active: true,
    });
  });

  it("menolak isian tidak valid tanpa menyentuh basis data", async () => {
    const result = await createCustomerAction({
      name: "A",
      group_type: "campus",
      is_active: true,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message).toBe(MESSAGES.master.customerSaveError);
      expect(result.fieldErrors?.name).toContain("minimal 2 karakter");
    }
    expect(mocks.builder.insert).not.toHaveBeenCalled();
  });

  it("memperbarui pelanggan dan menonaktifkannya lewat aksi terpisah", async () => {
    const updated = await updateCustomerAction({
      id: CUSTOMER_ID,
      name: "CONTOH BEM FKOM 2026",
      group_type: "campus",
      phone: "0812 3456 7890",
      address: "CONTOH Kampus UNIKU",
      notes: "",
      is_active: true,
    });

    expect(updated).toEqual({
      ok: true,
      message: MESSAGES.master.customerSaved,
      customerId: CUSTOMER_ID,
    });
    expect(mocks.state.lastUpdate).toEqual({
      name: "CONTOH BEM FKOM 2026",
      group_type: "campus",
      phone: "0812 3456 7890",
      address: "CONTOH Kampus UNIKU",
      notes: null,
      is_active: true,
    });
    expect(mocks.state.filters).toContainEqual({
      column: "id",
      operator: "eq",
      value: CUSTOMER_ID,
    });

    const deactivated = await setCustomerActiveAction({ id: CUSTOMER_ID, is_active: false });
    expect(deactivated).toEqual({
      ok: true,
      message: MESSAGES.master.customerDeactivated,
      customerId: CUSTOMER_ID,
    });
    expect(mocks.state.lastUpdate).toEqual({ is_active: false });
  });

  it("mencari pelanggan dengan pola ilike, filter kelompok dan status", async () => {
    mocks.state.listResult = {
      data: [
        {
          id: CUSTOMER_ID,
          name: "CONTOH BEM FKOM",
          group_type: "campus",
          phone: null,
          address: null,
          notes: null,
          is_active: true,
          updated_at: "2026-12-15T00:00:00.000Z",
        },
      ],
      error: null,
    };

    const found = await searchCustomersAction({ q: "bem", group: "campus", status: "active" });
    expect(found.ok).toBe(true);
    if (found.ok) {
      expect(found.rows).toHaveLength(1);
    }
    expect(mocks.state.filters).toEqual([
      { column: "name", operator: "ilike", value: "%bem%" },
      { column: "group_type", operator: "eq", value: "campus" },
      { column: "is_active", operator: "eq", value: true },
    ]);

    mocks.state.filters = [];
    await searchCustomersAction({ q: "", group: "kampus-tidak-valid", status: "inactive" });
    expect(mocks.state.filters).toEqual([
      { column: "is_active", operator: "eq", value: false },
    ]);

    mocks.state.filters = [];
    await searchCustomersAction({});
    expect(mocks.state.filters).toEqual([]);

    mocks.state.listResult = { data: null, error: { message: "boom" } };
    const failed = await searchCustomersAction({ q: "bem" });
    expect(failed).toEqual({ ok: false, message: MESSAGES.master.customerLoadError });
  });

  it("membuat pelanggan cepat dengan kelompok bawaan lain untuk formulir pesanan", async () => {
    mocks.state.singleResult = { data: { id: CUSTOMER_ID }, error: null };

    const created = await quickCreateCustomerAction({ name: "CONTOH Pelanggan Cepat" });
    expect(created.ok).toBe(true);
    expect(mocks.state.lastInsert).toEqual({
      name: "CONTOH Pelanggan Cepat",
      group_type: "other",
      is_active: true,
    });
  });
});

describe("P4-06: daftar kesiapan data master", () => {
  const sizes = ["S", "M", "L"];
  const completeSpecs = [
    { size: "S", fabric_per_unit: 1.8 },
    { size: "M", fabric_per_unit: 2 },
    { size: "L", fabric_per_unit: 2.2 },
  ];

  it("menghasilkan daftar kosong saat semua data siap", () => {
    const issues = buildReadinessIssues({
      products: [
        {
          id: "p1",
          name: "CONTOH Kaos",
          is_active: true,
          standardSizes: sizes,
          specs: completeSpecs,
        },
      ],
      fabrics: [{ id: "m1", name: "CONTOH Combed 30s", unit: "meter", min_stock: 20 }],
      bankAccounts: [
        { bank: "BCA", account_number: "1234567890", account_name: "CONTOH Pemilik" },
      ],
      settingsConfirmed: true,
    });

    expect(issues).toEqual([]);
    expect(summarizeReadiness(issues)).toEqual({
      total: 0,
      byCategory: { product: 0, material: 0, payment: 0, settings: 0 },
      isReady: true,
    });
  });

  it("menandai produk aktif yang ukurannya belum punya kebutuhan kain", () => {
    const issues = buildReadinessIssues({
      products: [
        {
          id: "p1",
          name: "CONTOH PDH",
          is_active: true,
          standardSizes: sizes,
          specs: [{ size: "S", fabric_per_unit: 1.8 }],
        },
        {
          id: "p2",
          name: "CONTOH Produk Arsip",
          is_active: false,
          standardSizes: sizes,
          specs: [],
        },
        {
          id: "p3",
          name: "CONTOH Kategori Tanpa Ukuran",
          is_active: true,
          standardSizes: [],
          specs: [],
        },
      ],
      fabrics: [],
      bankAccounts: [
        { bank: "BCA", account_number: "1234567890", account_name: "CONTOH Pemilik" },
      ],
      settingsConfirmed: true,
    });

    expect(issues).toHaveLength(2);
    expect(issues[0]).toMatchObject({
      id: "product-p1",
      category: "product",
      title: "CONTOH PDH",
      href: "/master/produk",
    });
    expect(issues[0].detail).toContain("M, L");
    expect(issues[1].id).toBe("product-p3");
    expect(issues[1].detail).toContain("belum punya ukuran baku");
  });

  it("menandai kain tanpa batas minimum, rekening kosong, dan pengaturan default", () => {
    const issues = buildReadinessIssues({
      products: [],
      fabrics: [
        { id: "m1", name: "CONTOH Combed", unit: "meter", min_stock: 0 },
        { id: "m2", name: "CONTOH Ripstop", unit: "meter", min_stock: 12 },
      ],
      bankAccounts: [{ bank: "BCA", account_number: "", account_name: "CONTOH Pemilik" }],
      settingsConfirmed: false,
    });

    const byId = new Map(issues.map((issue) => [issue.id, issue]));
    expect(byId.get("material-m1")?.href).toBe("/master/bahan");
    expect(byId.has("material-m2")).toBe(false);
    expect(byId.get("payment-bank-accounts")?.category).toBe("payment");
    expect(byId.get("settings-owner-confirmation")?.category).toBe("settings");

    const grouped = groupIssuesByCategory(issues);
    expect(grouped.material).toHaveLength(1);
    expect(grouped.payment).toHaveLength(1);
    expect(grouped.settings).toHaveLength(1);
    expect(grouped.product).toHaveLength(0);
    expect(summarizeReadiness(issues)).toMatchObject({
      total: 3,
      isReady: false,
      byCategory: { product: 0, material: 1, payment: 1, settings: 1 },
    });
  });
});
