import { Suspense } from "react";
import { MasterNav } from "@/components/domain/master-nav";
import { PageBanner } from "@/components/domain/page-banner";
import { SkeletonCard } from "@/components/ui/skeleton";
import { requirePageRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { CategoriesClient, type CategoryItem } from "@/app/(app)/master/kategori/categories-client";

async function KategoriContent() {
  await requirePageRole(["pemilik"]);
  const supabase = await createClient();

  const [{ data: categoryRows }, { data: productRows }] = await Promise.all([
    supabase
      .from("product_categories")
      .select(
        "id, name, slug, size_options, supports_personalization, is_active, sort_order, created_at, updated_at",
      )
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
    supabase.from("products").select("id, category_id"),
  ]);

  const countByCategory = new Map<string, number>();
  for (const product of productRows ?? []) {
    countByCategory.set(product.category_id, (countByCategory.get(product.category_id) ?? 0) + 1);
  }

  const categories: CategoryItem[] = (categoryRows ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    size_options: row.size_options ?? [],
    supports_personalization: row.supports_personalization,
    is_active: row.is_active,
    sort_order: row.sort_order,
    productCount: countByCategory.get(row.id) ?? 0,
    isInitialDefault: row.created_at === row.updated_at,
  }));

  const activeCount = categories.filter((c) => c.is_active).length;

  return (
    <div className="space-y-5">
      <PageBanner
        eyebrow="Master Data · Katalog"
        title="Kategori Produk dan Ukuran"
        description="Kelola kategori Kaos Sablon, Kemeja Korsa, PDH, dan PDL beserta urutan ukuran baku dan dukungan personalisasi."
        highlightLabel="Kategori aktif"
        highlightValue={`${activeCount} dari ${categories.length} kategori`}
      />
      <MasterNav />
      <CategoriesClient categories={categories} />
    </div>
  );
}

export default function MasterKategoriPage() {
  return (
    <Suspense fallback={<SkeletonCard rows={5} label="Memuat kategori produk" />}>
      <KategoriContent />
    </Suspense>
  );
}
