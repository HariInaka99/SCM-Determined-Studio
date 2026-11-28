import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const {
  requireRoleMock,
  MockForbiddenError,
  catSelectMaybeSingleMock,
  prodInsertSingleMock,
  prodDeleteEqMock,
  prodUpdateEqMock,
  specInsertMock,
  specSelectEqMock,
  specUpsertMock,
  specDeleteInMock,
} = vi.hoisted(() => {
  class MockForbiddenError extends Error {}
  return {
    requireRoleMock: vi.fn(),
    MockForbiddenError,
    catSelectMaybeSingleMock: vi.fn(),
    prodInsertSingleMock: vi.fn(),
    prodDeleteEqMock: vi.fn(),
    prodUpdateEqMock: vi.fn(),
    specInsertMock: vi.fn(),
    specSelectEqMock: vi.fn(),
    specUpsertMock: vi.fn(),
    specDeleteInMock: vi.fn(),
  };
});

vi.mock("@/lib/auth/roles", () => ({
  requireRole: (...args: unknown[]) => requireRoleMock(...args),
  ForbiddenError: MockForbiddenError,
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    from: (table: string) => {
      if (table === "product_categories") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: catSelectMaybeSingleMock,
            }),
          }),
        };
      }
      if (table === "products") {
        return {
          insert: () => ({
            select: () => ({
              single: prodInsertSingleMock,
            }),
          }),
          update: () => ({
            eq: prodUpdateEqMock,
          }),
          delete: () => ({
            eq: prodDeleteEqMock,
          }),
        };
      }
      if (table === "product_size_specs") {
        return {
          insert: specInsertMock,
          select: () => ({
            eq: specSelectEqMock,
          }),
          upsert: specUpsertMock,
          delete: () => ({
            eq: () => ({
              in: specDeleteInMock,
            }),
          }),
        };
      }
      throw new Error(`Tabel tidak dikenali dalam mock: ${table}`);
    },
  })),
}));

import { createProductAction, updateProductAction } from "@/app/(app)/master/produk/actions";
import { MESSAGES } from "@/lib/messages";
import {
  computeProductReadiness,
  createProductSchema,
  parseFabricMeters,
  slugifyProductName,
  updateProductSchema,
} from "@/lib/validation/master";

const CAT_ID = "550e8400-e29b-41d4-a716-446655440010";
const PROD_ID = "550e8400-e29b-41d4-a716-446655440020";

describe("P4-03: validasi produk, matriks kebutuhan kain, kesiapan, dan server actions", () => {
  beforeEach(() => {
    requireRoleMock.mockReset();
    catSelectMaybeSingleMock.mockReset();
    prodInsertSingleMock.mockReset();
    prodDeleteEqMock.mockReset();
    prodUpdateEqMock.mockReset();
    specInsertMock.mockReset();
    specSelectEqMock.mockReset();
    specUpsertMock.mockReset();
    specDeleteInMock.mockReset();

    requireRoleMock.mockResolvedValue({
      id: "550e8400-e29b-41d4-a716-446655440000",
      roles: ["pemilik"],
    });
    catSelectMaybeSingleMock.mockResolvedValue({
      data: { id: CAT_ID, size_options: ["S", "M", "L", "XL", "XXL", "XXXL"] },
      error: null,
    });
  });

  it("mem-parse input kebutuhan kain meter dengan koma maupun titik serta menolak nilai tidak valid", () => {
    expect(parseFabricMeters("")).toEqual({ kind: "empty" });
    expect(parseFabricMeters("   ")).toEqual({ kind: "empty" });
    expect(parseFabricMeters("2,2")).toEqual({ kind: "valid", value: 2.2 });
    expect(parseFabricMeters("2.25")).toEqual({ kind: "valid", value: 2.25 });
    expect(parseFabricMeters("1,875 m")).toEqual({ kind: "valid", value: 1.875 });

    expect(parseFabricMeters("0").kind).toBe("invalid");
    expect(parseFabricMeters("-1,5").kind).toBe("invalid");
    expect(parseFabricMeters("abc").kind).toBe("invalid");
    expect(parseFabricMeters("1,2345").kind).toBe("invalid");
    expect(parseFabricMeters("1000").kind).toBe("invalid");
  });

  it("menerima produk PDH lengkap S sampai XXXL beserta KHUSUS dan menolak spesifikasi <= 0 atau duplikat", () => {
    const fullSpecs = [
      { size: "S", fabric_per_unit: 1.8, note: "" },
      { size: "M", fabric_per_unit: 2.0, note: "" },
      { size: "L", fabric_per_unit: 2.2, note: "" },
      { size: "XL", fabric_per_unit: 2.4, note: "" },
      { size: "XXL", fabric_per_unit: 2.6, note: "" },
      { size: "XXXL", fabric_per_unit: 2.8, note: "" },
      { size: "khusus", fabric_per_unit: 3.0, note: "CONTOH ukur badan" },
    ];

    const ok = createProductSchema.safeParse({
      category_id: CAT_ID,
      name: "CONTOH PDH American Drill",
      slug: "contoh-pdh-american-drill",
      technique_notes: "Bordir nama dada kanan dan emblem lengan",
      is_active: true,
      specs: fullSpecs,
    });

    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.specs[6].size).toBe("KHUSUS");
    }

    const zeroFabric = createProductSchema.safeParse({
      category_id: CAT_ID,
      name: "CONTOH PDH",
      slug: "contoh-pdh",
      is_active: true,
      specs: [{ size: "M", fabric_per_unit: 0 }],
    });
    expect(zeroFabric.success).toBe(false);

    const dupSize = updateProductSchema.safeParse({
      id: PROD_ID,
      category_id: CAT_ID,
      name: "CONTOH PDH",
      is_active: true,
      specs: [
        { size: "L", fabric_per_unit: 2.2 },
        { size: "l", fabric_per_unit: 2.3 },
      ],
    });
    expect(dupSize.success).toBe(false);

    expect(slugifyProductName("CONTOH PDH Lengan Panjang (Drill)!")).toBe(
      "contoh-pdh-lengan-panjang-drill",
    );
  });

  it("menghitung status kesiapan produk dan mendeteksi ukuran baku tanpa spesifikasi", () => {
    const standardSizes = ["S", "M", "L", "XL", "XXL", "XXXL"];

    const complete = computeProductReadiness(standardSizes, [
      { size: "S", fabric_per_unit: 1.8 },
      { size: "M", fabric_per_unit: 2.0 },
      { size: "L", fabric_per_unit: 2.2 },
      { size: "XL", fabric_per_unit: 2.4 },
      { size: "XXL", fabric_per_unit: 2.6 },
      { size: "XXXL", fabric_per_unit: 2.8 },
      { size: "KHUSUS", fabric_per_unit: 3.0 },
    ]);
    expect(complete).toEqual({
      totalStandardCount: 6,
      filledStandardCount: 6,
      missingStandardSizes: [],
      hasKhusus: true,
      extraSpecSizes: [],
      isReady: true,
    });

    const incomplete = computeProductReadiness(standardSizes, [
      { size: "S", fabric_per_unit: 1.8 },
      { size: "M", fabric_per_unit: 2.0 },
      { size: "KHUSUS", fabric_per_unit: 2.6 },
      { size: "4XL", fabric_per_unit: 3.2 },
    ]);
    expect(incomplete.isReady).toBe(false);
    expect(incomplete.filledStandardCount).toBe(2);
    expect(incomplete.missingStandardSizes).toEqual(["L", "XL", "XXL", "XXXL"]);
    expect(incomplete.hasKhusus).toBe(true);
    expect(incomplete.extraSpecSizes).toEqual(["4XL"]);
  });

  it("menolak non-pemilik, ukuran di luar kategori, dan slug duplikat pada createProductAction", async () => {
    requireRoleMock.mockRejectedValueOnce(new MockForbiddenError("no"));
    const forbidden = await createProductAction({
      category_id: CAT_ID,
      name: "CONTOH Kaos",
      slug: "contoh-kaos",
      is_active: true,
      specs: [],
    });
    expect(forbidden).toEqual({ ok: false, message: MESSAGES.errors.FORBIDDEN });

    const badSize = await createProductAction({
      category_id: CAT_ID,
      name: "CONTOH Kaos",
      slug: "contoh-kaos",
      is_active: true,
      specs: [{ size: "5XL", fabric_per_unit: 2.5 }],
    });
    expect(badSize.ok).toBe(false);
    expect(badSize.message).toContain("5XL");

    prodInsertSingleMock.mockResolvedValueOnce({
      data: null,
      error: { code: "23505", message: "duplicate key value" },
    });
    const dupSlug = await createProductAction({
      category_id: CAT_ID,
      name: "CONTOH Kaos",
      slug: "contoh-kaos",
      is_active: true,
      specs: [{ size: "M", fabric_per_unit: 1.1 }],
    });
    expect(dupSlug.ok).toBe(false);
    expect(dupSlug.message).toBe(MESSAGES.master.productSlugDuplicate);
  });

  it("menyimpan produk baru + spek kain dan menyinkronkan upsert/delete saat updateProductAction", async () => {
    prodInsertSingleMock.mockResolvedValueOnce({ data: { id: PROD_ID }, error: null });
    specInsertMock.mockResolvedValueOnce({ error: null });

    const created = await createProductAction({
      category_id: CAT_ID,
      name: "CONTOH PDH Lengkap",
      slug: "contoh-pdh-lengkap",
      technique_notes: "Bordir komputer",
      is_active: true,
      specs: [
        { size: "S", fabric_per_unit: 1.8 },
        { size: "KHUSUS", fabric_per_unit: 2.6, note: "Ukur badan" },
      ],
    });
    expect(created).toEqual({
      ok: true,
      message: MESSAGES.master.productCreated,
      productId: PROD_ID,
    });
    expect(specInsertMock).toHaveBeenCalledTimes(1);

    prodUpdateEqMock.mockResolvedValueOnce({ error: null });
    specSelectEqMock.mockResolvedValueOnce({
      data: [{ size: "S" }, { size: "KHUSUS" }],
      error: null,
    });
    specUpsertMock.mockResolvedValueOnce({ error: null });
    specDeleteInMock.mockResolvedValueOnce({ error: null });

    const updated = await updateProductAction({
      id: PROD_ID,
      category_id: CAT_ID,
      name: "CONTOH PDH Diubah",
      technique_notes: "Bordir + emblem",
      is_active: true,
      specs: [
        { size: "S", fabric_per_unit: 1.9 },
        { size: "M", fabric_per_unit: 2.0 },
      ],
    });

    expect(updated).toEqual({
      ok: true,
      message: MESSAGES.master.productSaved,
      productId: PROD_ID,
    });
    expect(specUpsertMock).toHaveBeenCalledTimes(1);
    expect(specDeleteInMock).toHaveBeenCalledWith("size", ["KHUSUS"]);
  });
});
