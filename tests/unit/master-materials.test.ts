import { describe, expect, it } from "vitest";
import {
  createMaterialAlternativeSchema,
  createMaterialSchema,
  MATERIAL_KIND_META,
  MATERIAL_KIND_VALUES,
  parseDecimalQty,
  upsertConsumptionRuleSchema,
} from "@/lib/validation/master";

describe("P4-04 validasi bahan, pengganti, dan konsumsi non-kain", () => {
  it("parseDecimalQty menerima koma dan titik, menolak negatif dan lebih dari 3 desimal", () => {
    expect(parseDecimalQty("")).toEqual({ kind: "empty" });
    expect(parseDecimalQty("0", { allowZero: true })).toEqual({ kind: "valid", value: 0 });
    expect(parseDecimalQty("0", { allowZero: false }).kind).toBe("invalid");
    expect(parseDecimalQty("7,5")).toEqual({ kind: "valid", value: 7.5 });
    expect(parseDecimalQty("2.125")).toEqual({ kind: "valid", value: 2.125 });
    expect(parseDecimalQty("2,1234").kind).toBe("invalid");
    expect(parseDecimalQty("-1", { allowZero: true }).kind).toBe("invalid");
    expect(parseDecimalQty("abc").kind).toBe("invalid");
  });

  it("MATERIAL_KIND_META menetapkan default bisnis sesuai §6.4", () => {
    expect(MATERIAL_KIND_VALUES).toHaveLength(7);
    expect(MATERIAL_KIND_META.fabric.defaultTrackPerOrder).toBe(true);
    expect(MATERIAL_KIND_META.fabric.defaultBlocksAcceptance).toBe(true);
    expect(MATERIAL_KIND_META.accessory.defaultTrackPerOrder).toBe(true);
    expect(MATERIAL_KIND_META.ink.defaultTrackPerOrder).toBe(false);
    expect(MATERIAL_KIND_META.ink.defaultBlocksAcceptance).toBe(false);
    expect(MATERIAL_KIND_META.thread.defaultTrackPerOrder).toBe(false);
  });

  it("createMaterialSchema menerima kain, aksesori, dan tinta dengan pengaturan berbeda", () => {
    const fabric = createMaterialSchema.safeParse({
      name: "CONTOH American Drill Navy",
      kind: "fabric",
      unit: "meter",
      min_stock: 20,
      track_per_order: true,
      blocks_acceptance: true,
      is_active: true,
    });
    expect(fabric.success).toBe(true);

    const ink = createMaterialSchema.safeParse({
      name: "CONTOH Tinta Plastisol Putih",
      kind: "ink",
      unit: "kg",
      min_stock: 2.5,
      track_per_order: false,
      blocks_acceptance: false,
      is_active: true,
    });
    expect(ink.success).toBe(true);
  });

  it("createMaterialSchema menolak blocks_acceptance=true saat track_per_order=false dan menolak min_stock negatif", () => {
    const invalidCombo = createMaterialSchema.safeParse({
      name: "CONTOH Tinta Salah",
      kind: "ink",
      unit: "kg",
      min_stock: 1,
      track_per_order: false,
      blocks_acceptance: true,
      is_active: true,
    });
    expect(invalidCombo.success).toBe(false);

    const negativeMin = createMaterialSchema.safeParse({
      name: "CONTOH Kain Negatif",
      kind: "fabric",
      unit: "meter",
      min_stock: -5,
      track_per_order: true,
      blocks_acceptance: true,
      is_active: true,
    });
    expect(negativeMin.success).toBe(false);
  });

  it("createMaterialAlternativeSchema menolak pasangan bahan dengan dirinya sendiri", () => {
    const idA = "11111111-1111-4111-8111-111111111111";
    const idB = "22222222-2222-4222-8222-222222222222";

    expect(
      createMaterialAlternativeSchema.safeParse({
        material_id: idA,
        alternative_id: idA,
      }).success,
    ).toBe(false);

    expect(
      createMaterialAlternativeSchema.safeParse({
        material_id: idA,
        alternative_id: idB,
        note: "Warna senada",
        bidirectional: true,
      }).success,
    ).toBe(true);
  });

  it("upsertConsumptionRuleSchema mewajibkan qty_per_unit > 0 dan maksimal 3 desimal", () => {
    const productId = "11111111-1111-4111-8111-111111111111";
    const materialId = "22222222-2222-4222-8222-222222222222";

    expect(
      upsertConsumptionRuleSchema.safeParse({
        product_id: productId,
        material_id: materialId,
        qty_per_unit: 7,
      }).success,
    ).toBe(true);

    expect(
      upsertConsumptionRuleSchema.safeParse({
        product_id: productId,
        material_id: materialId,
        qty_per_unit: 0,
      }).success,
    ).toBe(false);

    expect(
      upsertConsumptionRuleSchema.safeParse({
        product_id: productId,
        material_id: materialId,
        qty_per_unit: 1.2345,
      }).success,
    ).toBe(false);
  });
});
