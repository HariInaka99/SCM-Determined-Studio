"use server";

import { revalidatePath } from "next/cache";
import { ForbiddenError, requireRole } from "@/lib/auth/roles";
import { mapDbError } from "@/lib/errors";
import { MESSAGES } from "@/lib/messages";
import { createClient } from "@/lib/supabase/server";
import {
  createCategorySchema,
  reorderCategorySchema,
  updateCategorySchema,
} from "@/lib/validation/master";

export type CategoryActionResult =
  | { ok: true; message: string }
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

export async function updateCategoryAction(input: {
  id: string;
  name: string;
  size_options: string[];
  supports_personalization: boolean;
  is_active: boolean;
  sort_order: number;
}): Promise<CategoryActionResult> {
  try {
    await requireRole(["pemilik"]);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return { ok: false, message: MESSAGES.errors.FORBIDDEN };
    }
    return { ok: false, message: MESSAGES.errors.UNKNOWN };
  }

  const parsed = updateCategorySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Periksa kembali isian kategori produk.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("product_categories")
    .update({
      name: parsed.data.name,
      size_options: parsed.data.size_options,
      supports_personalization: parsed.data.supports_personalization,
      is_active: parsed.data.is_active,
      sort_order: parsed.data.sort_order,
    })
    .eq("id", parsed.data.id);

  if (error) {
    return { ok: false, message: mapDbError(error.message).message };
  }

  revalidatePath("/master/kategori");
  revalidatePath("/master/produk");
  revalidatePath("/master/kesiapan");

  return { ok: true, message: MESSAGES.master.categorySaved };
}

export async function createCategoryAction(input: {
  name: string;
  slug: string;
  size_options: string[];
  supports_personalization: boolean;
  is_active: boolean;
  sort_order: number;
}): Promise<CategoryActionResult> {
  try {
    await requireRole(["pemilik"]);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return { ok: false, message: MESSAGES.errors.FORBIDDEN };
    }
    return { ok: false, message: MESSAGES.errors.UNKNOWN };
  }

  const parsed = createCategorySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Periksa kembali isian kategori baru.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("product_categories").insert({
    name: parsed.data.name,
    slug: parsed.data.slug,
    size_options: parsed.data.size_options,
    supports_personalization: parsed.data.supports_personalization,
    is_active: parsed.data.is_active,
    sort_order: parsed.data.sort_order,
  });

  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        message: MESSAGES.master.categorySlugDuplicate,
        fieldErrors: { slug: MESSAGES.master.categorySlugDuplicate },
      };
    }
    return { ok: false, message: mapDbError(error.message).message };
  }

  revalidatePath("/master/kategori");
  revalidatePath("/master/produk");

  return { ok: true, message: MESSAGES.master.categoryCreated };
}

export async function reorderCategoryAction(input: {
  id: string;
  direction: "up" | "down";
}): Promise<CategoryActionResult> {
  try {
    await requireRole(["pemilik"]);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return { ok: false, message: MESSAGES.errors.FORBIDDEN };
    }
    return { ok: false, message: MESSAGES.errors.UNKNOWN };
  }

  const parsed = reorderCategorySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: MESSAGES.errors.VALIDATION };
  }

  const supabase = await createClient();
  const { data: rows, error: loadErr } = await supabase
    .from("product_categories")
    .select("id, sort_order, name")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (loadErr || !rows) {
    return { ok: false, message: MESSAGES.errors.UNKNOWN };
  }

  const idx = rows.findIndex((row) => row.id === parsed.data.id);
  if (idx === -1) {
    return { ok: false, message: "Kategori tidak ditemukan." };
  }

  const targetIdx = parsed.data.direction === "up" ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= rows.length) {
    return { ok: true, message: MESSAGES.master.categoryReordered };
  }

  const current = rows[idx];
  const neighbor = rows[targetIdx];
  const currentNewOrder =
    neighbor.sort_order === current.sort_order ? targetIdx + 1 : neighbor.sort_order;
  const neighborNewOrder =
    neighbor.sort_order === current.sort_order ? idx + 1 : current.sort_order;

  const [resA, resB] = await Promise.all([
    supabase
      .from("product_categories")
      .update({ sort_order: currentNewOrder })
      .eq("id", current.id),
    supabase
      .from("product_categories")
      .update({ sort_order: neighborNewOrder })
      .eq("id", neighbor.id),
  ]);

  if (resA.error || resB.error) {
    return { ok: false, message: MESSAGES.errors.UNKNOWN };
  }

  revalidatePath("/master/kategori");
  return { ok: true, message: MESSAGES.master.categoryReordered };
}
