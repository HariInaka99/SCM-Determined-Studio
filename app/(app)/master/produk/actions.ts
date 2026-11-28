"use server";

import { revalidatePath } from "next/cache";
import { ForbiddenError, requireRole } from "@/lib/auth/roles";
import { mapDbError } from "@/lib/errors";
import { MESSAGES } from "@/lib/messages";
import { createClient } from "@/lib/supabase/server";
import {
  createProductSchema,
  normalizeSizeLabel,
  updateProductSchema,
  type ProductSizeSpecInput,
} from "@/lib/validation/master";

export type ProductActionResult =
  | { ok: true; message: string; productId?: string }
  | {
      ok: false;
      message: string;
      fieldErrors?: Record<string, string>;
    };

function extractFieldErrors(
  issues: Array<{ path: PropertyKey[]; message: string }>,
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    if (!result[key]) {
      result[key] = issue.message;
    }
  }
  return result;
}

function findInvalidSizesForCategory(
  specs: readonly ProductSizeSpecInput[],
  sizeOptions: readonly string[],
): string[] {
  const allowed = new Set(sizeOptions.map(normalizeSizeLabel));
  allowed.add("KHUSUS");
  return specs.map((spec) => spec.size).filter((size) => !allowed.has(size));
}

export async function createProductAction(input: {
  category_id: string;
  name: string;
  slug: string;
  technique_notes?: string;
  is_active: boolean;
  specs: Array<{ size: string; fabric_per_unit: number; note?: string }>;
}): Promise<ProductActionResult> {
  try {
    await requireRole(["pemilik"]);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return { ok: false, message: MESSAGES.errors.FORBIDDEN };
    }
    return { ok: false, message: MESSAGES.errors.UNKNOWN };
  }

  const parsed = createProductSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: MESSAGES.master.productSaveError,
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { data: category, error: catErr } = await supabase
    .from("product_categories")
    .select("id, size_options")
    .eq("id", parsed.data.category_id)
    .maybeSingle();

  if (catErr || !category) {
    return {
      ok: false,
      message: MESSAGES.master.productCategoryInvalid,
      fieldErrors: { category_id: MESSAGES.master.productCategoryInvalid },
    };
  }

  const invalidSizes = findInvalidSizesForCategory(parsed.data.specs, category.size_options ?? []);
  if (invalidSizes.length > 0) {
    return {
      ok: false,
      message: `Ukuran tidak terdaftar pada kategori terpilih: ${invalidSizes.join(", ")}.`,
      fieldErrors: { specs: `Ukuran tidak sesuai kategori: ${invalidSizes.join(", ")}.` },
    };
  }

  const { data: created, error: prodErr } = await supabase
    .from("products")
    .insert({
      category_id: parsed.data.category_id,
      name: parsed.data.name,
      slug: parsed.data.slug,
      technique_notes: parsed.data.technique_notes?.trim() || null,
      is_active: parsed.data.is_active,
    })
    .select("id")
    .single();

  if (prodErr || !created) {
    if (prodErr?.code === "23505") {
      return {
        ok: false,
        message: MESSAGES.master.productSlugDuplicate,
        fieldErrors: { slug: MESSAGES.master.productSlugDuplicate },
      };
    }
    return { ok: false, message: mapDbError(prodErr?.message ?? "").message };
  }

  if (parsed.data.specs.length > 0) {
    const specRows = parsed.data.specs.map((spec) => ({
      product_id: created.id,
      size: spec.size,
      fabric_per_unit: spec.fabric_per_unit,
      note: spec.note?.trim() || null,
    }));

    const { error: specErr } = await supabase.from("product_size_specs").insert(specRows);
    if (specErr) {
      // Hapus produk yang baru dibuat agar tidak meninggalkan baris setengah jadi saat insert spek gagal.
      await supabase.from("products").delete().eq("id", created.id);
      return { ok: false, message: mapDbError(specErr.message).message };
    }
  }

  revalidatePath("/master/produk");
  revalidatePath("/master/kategori");
  revalidatePath("/master/kesiapan");

  return { ok: true, message: MESSAGES.master.productCreated, productId: created.id };
}

export async function updateProductAction(input: {
  id: string;
  category_id: string;
  name: string;
  technique_notes?: string;
  is_active: boolean;
  specs: Array<{ size: string; fabric_per_unit: number; note?: string }>;
}): Promise<ProductActionResult> {
  try {
    await requireRole(["pemilik"]);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return { ok: false, message: MESSAGES.errors.FORBIDDEN };
    }
    return { ok: false, message: MESSAGES.errors.UNKNOWN };
  }

  const parsed = updateProductSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: MESSAGES.master.productSaveError,
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { data: category, error: catErr } = await supabase
    .from("product_categories")
    .select("id, size_options")
    .eq("id", parsed.data.category_id)
    .maybeSingle();

  if (catErr || !category) {
    return {
      ok: false,
      message: MESSAGES.master.productCategoryInvalid,
      fieldErrors: { category_id: MESSAGES.master.productCategoryInvalid },
    };
  }

  const invalidSizes = findInvalidSizesForCategory(parsed.data.specs, category.size_options ?? []);
  if (invalidSizes.length > 0) {
    return {
      ok: false,
      message: `Ukuran tidak terdaftar pada kategori terpilih: ${invalidSizes.join(", ")}.`,
      fieldErrors: { specs: `Ukuran tidak sesuai kategori: ${invalidSizes.join(", ")}.` },
    };
  }

  const { error: prodErr } = await supabase
    .from("products")
    .update({
      category_id: parsed.data.category_id,
      name: parsed.data.name,
      technique_notes: parsed.data.technique_notes?.trim() || null,
      is_active: parsed.data.is_active,
    })
    .eq("id", parsed.data.id);

  if (prodErr) {
    return { ok: false, message: mapDbError(prodErr.message).message };
  }

  const { data: existingSpecs, error: loadSpecErr } = await supabase
    .from("product_size_specs")
    .select("size")
    .eq("product_id", parsed.data.id);

  if (loadSpecErr) {
    return { ok: false, message: mapDbError(loadSpecErr.message).message };
  }

  const nextSizes = new Set(parsed.data.specs.map((spec) => spec.size));
  const sizesToDelete = (existingSpecs ?? [])
    .map((row) => row.size)
    .filter((size) => !nextSizes.has(normalizeSizeLabel(size)));

  if (parsed.data.specs.length > 0) {
    const specRows = parsed.data.specs.map((spec) => ({
      product_id: parsed.data.id,
      size: spec.size,
      fabric_per_unit: spec.fabric_per_unit,
      note: spec.note?.trim() || null,
    }));

    const { error: upsertErr } = await supabase
      .from("product_size_specs")
      .upsert(specRows, { onConflict: "product_id,size" });

    if (upsertErr) {
      return { ok: false, message: mapDbError(upsertErr.message).message };
    }
  }

  if (sizesToDelete.length > 0) {
    const { error: delErr } = await supabase
      .from("product_size_specs")
      .delete()
      .eq("product_id", parsed.data.id)
      .in("size", sizesToDelete);

    if (delErr) {
      return { ok: false, message: mapDbError(delErr.message).message };
    }
  }

  revalidatePath("/master/produk");
  revalidatePath("/master/kategori");
  revalidatePath("/master/kesiapan");

  return { ok: true, message: MESSAGES.master.productSaved, productId: parsed.data.id };
}
