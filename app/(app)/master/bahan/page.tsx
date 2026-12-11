import { Suspense } from "react";
import { MasterNav } from "@/components/domain/master-nav";
import { PageBanner } from "@/components/domain/page-banner";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonCard } from "@/components/ui/skeleton";
import { requirePageRole } from "@/lib/auth/roles";
import { MESSAGES } from "@/lib/messages";
import { createClient } from "@/lib/supabase/server";
import type { MaterialKind } from "@/lib/validation/master";
import { MaterialsClient } from "@/app/(app)/master/bahan/materials-client";
import type {
  ConsumptionRuleView,
  MaterialAlternativeView,
  MaterialSummaryItem,
  ProductOptionForRule,
} from "@/app/(app)/master/bahan/material-relations-section";

async function BahanContent() {
  await requirePageRole(["pemilik"]);
  const supabase = await createClient();

  const [
    { data: materialRows, error: matErr },
    { data: altRows, error: altErr },
    { data: ruleRows, error: ruleErr },
    { data: productRows, error: prodErr },
    { data: categoryRows },
  ] = await Promise.all([
    supabase
      .from("materials")
      .select(
        "id, name, kind, unit, min_stock, track_per_order, blocks_acceptance, is_active, notes",
      )
      .order("kind", { ascending: true })
      .order("name", { ascending: true }),
    supabase
      .from("material_alternatives")
      .select("material_id, alternative_id, note"),
    supabase
      .from("consumption_rules")
      .select("product_id, material_id, qty_per_unit"),
    supabase
      .from("products")
      .select("id, name, category_id, is_active")
      .order("name", { ascending: true }),
    supabase.from("product_categories").select("id, name"),
  ]);

  if (matErr || altErr || ruleErr || prodErr) {
    return (
      <div className="space-y-5">
        <PageBanner
          eyebrow="Master Data · Bahan Baku"
          title="Bahan Baku, Pengganti, dan Konsumsi"
          description="Kelola kain, aksesori, tinta, bahan pengganti saat stok habis, serta aturan konsumsi non-kain per produk."
        />
        <MasterNav />
        <ErrorState
          title="Gagal memuat data bahan baku"
          description={MESSAGES.master.materialLoadError}
        />
      </div>
    );
  }

  const categoryNameById = new Map(
    (categoryRows ?? []).map((cat) => [cat.id, cat.name]),
  );

  const materials: MaterialSummaryItem[] = (materialRows ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    kind: row.kind as MaterialKind,
    unit: row.unit,
    min_stock: Number(row.min_stock),
    track_per_order: row.track_per_order,
    blocks_acceptance: row.blocks_acceptance,
    is_active: row.is_active,
    notes: row.notes,
  }));

  const alternatives: MaterialAlternativeView[] = (altRows ?? []).map((row) => ({
    material_id: row.material_id,
    alternative_id: row.alternative_id,
    note: row.note,
  }));

  const consumptionRules: ConsumptionRuleView[] = (ruleRows ?? []).map((row) => ({
    product_id: row.product_id,
    material_id: row.material_id,
    qty_per_unit: Number(row.qty_per_unit),
  }));

  const products: ProductOptionForRule[] = (productRows ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    category_name: categoryNameById.get(row.category_id) ?? "Tanpa kategori",
    is_active: row.is_active,
  }));

  const trackedCount = materials.filter((m) => m.track_per_order).length;

  return (
    <div className="space-y-5">
      <PageBanner
        eyebrow="Master Data · Bahan Baku"
        title="Bahan Baku, Pengganti, dan Konsumsi"
        description="Atur jenis bahan, batas minimum, pelacakan per pesanan, pasangan bahan pengganti, dan kebutuhan aksesori per produk."
        highlightLabel="Ringkasan bahan"
        highlightValue={
          materials.length === 0
            ? "Belum ada bahan"
            : `${materials.length} bahan · ${trackedCount} dilacak per pesanan`
        }
      />

      <MasterNav />

      <MaterialsClient
        materials={materials}
        alternatives={alternatives}
        products={products}
        consumptionRules={consumptionRules}
      />
    </div>
  );
}

export default function MasterBahanPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      }
    >
      <BahanContent />
    </Suspense>
  );
}
