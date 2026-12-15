import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import { parseBankAccounts } from "@/lib/validation/master";
import {
  buildReadinessIssues,
  type ReadinessInput,
  type ReadinessIssue,
} from "@/lib/domain/readiness";

type Client = SupabaseClient<Database>;

export async function loadReadinessInput(supabase: Client): Promise<ReadinessInput> {
  const [categoryRows, productRows, specRows, fabricRows, settingsRow, confirmation] =
    await Promise.all([
      supabase.from("product_categories").select("id, size_options"),
      supabase.from("products").select("id, name, is_active, category_id"),
      supabase.from("product_size_specs").select("product_id, size, fabric_per_unit"),
      supabase
        .from("materials")
        .select("id, name, unit, min_stock")
        .eq("kind", "fabric")
        .eq("is_active", true),
      supabase.from("studio_settings").select("bank_accounts").eq("id", 1).maybeSingle(),
      supabase
        .from("audit_logs")
        .select("id", { count: "exact", head: true })
        .eq("table_name", "studio_settings")
        .eq("action", "UPDATE")
        .not("actor_id", "is", null),
    ]);

  const firstError =
    categoryRows.error ?? productRows.error ?? specRows.error ?? fabricRows.error ?? settingsRow.error;

  if (firstError) {
    throw new Error(firstError.message);
  }

  const sizesByCategory = new Map<string, string[]>();
  for (const row of categoryRows.data ?? []) {
    sizesByCategory.set(row.id, row.size_options ?? []);
  }

  const specsByProduct = new Map<string, Array<{ size: string; fabric_per_unit: number }>>();
  for (const row of specRows.data ?? []) {
    const list = specsByProduct.get(row.product_id) ?? [];
    list.push({ size: row.size, fabric_per_unit: Number(row.fabric_per_unit) });
    specsByProduct.set(row.product_id, list);
  }

  return {
    products: (productRows.data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      is_active: row.is_active,
      standardSizes: sizesByCategory.get(row.category_id) ?? [],
      specs: specsByProduct.get(row.id) ?? [],
    })),
    fabrics: (fabricRows.data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      unit: row.unit,
      min_stock: Number(row.min_stock),
    })),
    bankAccounts: parseBankAccounts(settingsRow.data?.bank_accounts),
    settingsConfirmed: (confirmation.count ?? 0) > 0,
  };
}

export async function loadReadinessIssues(supabase: Client): Promise<ReadinessIssue[]> {
  return buildReadinessIssues(await loadReadinessInput(supabase));
}
