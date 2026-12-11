"use server";

import { revalidatePath } from "next/cache";
import { ForbiddenError, requireRole } from "@/lib/auth/roles";
import { mapDbError } from "@/lib/errors";
import { MESSAGES } from "@/lib/messages";
import { createClient } from "@/lib/supabase/server";
import {
  createMaterialAlternativeSchema,
  createMaterialSchema,
  deleteConsumptionRuleSchema,
  deleteMaterialAlternativeSchema,
  updateMaterialSchema,
  upsertConsumptionRuleSchema,
  type MaterialKind,
} from "@/lib/validation/master";

export type MaterialActionResult =
  | { ok: true; message: string; materialId?: string }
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

async function ensureOwner(): Promise<MaterialActionResult | null> {
  try {
    await requireRole(["pemilik"]);
    return null;
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return { ok: false, message: MESSAGES.errors.FORBIDDEN };
    }
    return { ok: false, message: MESSAGES.errors.UNKNOWN };
  }
}

export async function createMaterialAction(input: {
  name: string;
  kind: MaterialKind;
  unit: string;
  min_stock: number;
  track_per_order: boolean;
  blocks_acceptance: boolean;
  is_active: boolean;
  notes?: string;
}): Promise<MaterialActionResult> {
  const authErr = await ensureOwner();
  if (authErr) return authErr;

  const parsed = createMaterialSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: MESSAGES.master.materialSaveError,
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { data: created, error } = await supabase
    .from("materials")
    .insert({
      name: parsed.data.name,
      kind: parsed.data.kind,
      unit: parsed.data.unit,
      min_stock: parsed.data.min_stock,
      track_per_order: parsed.data.track_per_order,
      blocks_acceptance: parsed.data.blocks_acceptance,
      is_active: parsed.data.is_active,
      notes: parsed.data.notes?.trim() || null,
    })
    .select("id")
    .single();

  if (error || !created) {
    if (error?.code === "23505") {
      return {
        ok: false,
        message: MESSAGES.master.materialNameDuplicate,
        fieldErrors: { name: MESSAGES.master.materialNameDuplicate },
      };
    }
    return { ok: false, message: mapDbError(error?.message ?? "").message };
  }

  revalidatePath("/master/bahan");
  revalidatePath("/master/kesiapan");

  return { ok: true, message: MESSAGES.master.materialCreated, materialId: created.id };
}

export async function updateMaterialAction(input: {
  id: string;
  name: string;
  kind: MaterialKind;
  unit: string;
  min_stock: number;
  track_per_order: boolean;
  blocks_acceptance: boolean;
  is_active: boolean;
  notes?: string;
}): Promise<MaterialActionResult> {
  const authErr = await ensureOwner();
  if (authErr) return authErr;

  const parsed = updateMaterialSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: MESSAGES.master.materialSaveError,
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("materials")
    .update({
      name: parsed.data.name,
      kind: parsed.data.kind,
      unit: parsed.data.unit,
      min_stock: parsed.data.min_stock,
      track_per_order: parsed.data.track_per_order,
      blocks_acceptance: parsed.data.blocks_acceptance,
      is_active: parsed.data.is_active,
      notes: parsed.data.notes?.trim() || null,
    })
    .eq("id", parsed.data.id);

  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        message: MESSAGES.master.materialNameDuplicate,
        fieldErrors: { name: MESSAGES.master.materialNameDuplicate },
      };
    }
    return { ok: false, message: mapDbError(error.message).message };
  }

  revalidatePath("/master/bahan");
  revalidatePath("/master/kesiapan");

  return { ok: true, message: MESSAGES.master.materialSaved, materialId: parsed.data.id };
}

export async function addMaterialAlternativeAction(input: {
  material_id: string;
  alternative_id: string;
  note?: string;
  bidirectional?: boolean;
}): Promise<MaterialActionResult> {
  const authErr = await ensureOwner();
  if (authErr) return authErr;

  const parsed = createMaterialAlternativeSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: MESSAGES.master.alternativeSaveError,
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const trimmedNote = parsed.data.note?.trim() || null;

  const { error: insertErr } = await supabase.from("material_alternatives").insert({
    material_id: parsed.data.material_id,
    alternative_id: parsed.data.alternative_id,
    note: trimmedNote,
  });

  if (insertErr) {
    if (insertErr.code === "23505") {
      return {
        ok: false,
        message: MESSAGES.master.alternativeDuplicate,
        fieldErrors: { alternative_id: MESSAGES.master.alternativeDuplicate },
      };
    }
    return { ok: false, message: mapDbError(insertErr.message).message };
  }

  if (parsed.data.bidirectional) {
    await supabase.from("material_alternatives").upsert(
      {
        material_id: parsed.data.alternative_id,
        alternative_id: parsed.data.material_id,
        note: trimmedNote,
      },
      { onConflict: "material_id,alternative_id", ignoreDuplicates: true },
    );
  }

  revalidatePath("/master/bahan");

  return { ok: true, message: MESSAGES.master.alternativeCreated };
}

export async function removeMaterialAlternativeAction(input: {
  material_id: string;
  alternative_id: string;
}): Promise<MaterialActionResult> {
  const authErr = await ensureOwner();
  if (authErr) return authErr;

  const parsed = deleteMaterialAlternativeSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: MESSAGES.master.alternativeSaveError };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("material_alternatives")
    .delete()
    .eq("material_id", parsed.data.material_id)
    .eq("alternative_id", parsed.data.alternative_id);

  if (error) {
    return { ok: false, message: mapDbError(error.message).message };
  }

  revalidatePath("/master/bahan");

  return { ok: true, message: MESSAGES.master.alternativeRemoved };
}

export async function upsertConsumptionRuleAction(input: {
  product_id: string;
  material_id: string;
  qty_per_unit: number;
}): Promise<MaterialActionResult> {
  const authErr = await ensureOwner();
  if (authErr) return authErr;

  const parsed = upsertConsumptionRuleSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: MESSAGES.master.consumptionSaveError,
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { data: materialRow, error: matErr } = await supabase
    .from("materials")
    .select("id, kind")
    .eq("id", parsed.data.material_id)
    .maybeSingle();

  if (matErr || !materialRow) {
    return {
      ok: false,
      message: "Bahan non-kain yang dipilih tidak ditemukan.",
      fieldErrors: { material_id: "Bahan non-kain tidak ditemukan." },
    };
  }

  if (materialRow.kind === "fabric") {
    return {
      ok: false,
      message: MESSAGES.master.consumptionFabricNotAllowed,
      fieldErrors: { material_id: MESSAGES.master.consumptionFabricNotAllowed },
    };
  }

  const { error } = await supabase.from("consumption_rules").upsert(
    {
      product_id: parsed.data.product_id,
      material_id: parsed.data.material_id,
      qty_per_unit: parsed.data.qty_per_unit,
    },
    { onConflict: "product_id,material_id" },
  );

  if (error) {
    return { ok: false, message: mapDbError(error.message).message };
  }

  revalidatePath("/master/bahan");
  revalidatePath("/master/kesiapan");

  return { ok: true, message: MESSAGES.master.consumptionSaved };
}

export async function removeConsumptionRuleAction(input: {
  product_id: string;
  material_id: string;
}): Promise<MaterialActionResult> {
  const authErr = await ensureOwner();
  if (authErr) return authErr;

  const parsed = deleteConsumptionRuleSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: MESSAGES.master.consumptionSaveError };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("consumption_rules")
    .delete()
    .eq("product_id", parsed.data.product_id)
    .eq("material_id", parsed.data.material_id);

  if (error) {
    return { ok: false, message: mapDbError(error.message).message };
  }

  revalidatePath("/master/bahan");
  revalidatePath("/master/kesiapan");

  return { ok: true, message: MESSAGES.master.consumptionRemoved };
}
