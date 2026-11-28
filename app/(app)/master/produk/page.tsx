import { Suspense } from "react";
import { MasterNav } from "@/components/domain/master-nav";
import { PageBanner } from "@/components/domain/page-banner";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonCard } from "@/components/ui/skeleton";
import { requirePageRole } from "@/lib/auth/roles";
import { MESSAGES } from "@/lib/messages";
import { createClient } from "@/lib/supabase/server";
import { computeProductReadiness } from "@/lib/validation/master";
import {
  ProductsClient,
  type CategoryOptionItem,
  type ProductListItem,
  type ProductSpecView,
} from "@/app/(app)/master/produk/products-client";

async function ProdukContent() {
  await requirePageRole(["pemilik"]);
  const supabase = await createClient();

  const [
    { data: categoryRows, error: catErr },
    { data: productRows, error: prodErr },
    { data: specRows, error: specErr },
    { data: settingsRow },
  ] = await Promise.all([
    supabase
      .from("product_categories")
      .select("id, name, slug, size_options, supports_personalization, is_active, sort_order")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
    supabase
      .from("products")
      .select("id, category_id, name, slug, technique_notes, is_active, created_at")
      .order("created_at", { ascending: false })
      .order("name", { ascending: true }),
    supabase
      .from("product_size_specs")
      .select("product_id, size, fabric_per_unit, note")
      .order("size", { ascending: true }),
    supabase.from("studio_settings").select("waste_percent").eq("id", 1).maybeSingle(),
  ]);

  if (catErr || prodErr || specErr) {
    return (
      <div className="space-y-5">
        <PageBanner
          eyebrow="Master Data · Katalog"
          title="Produk dan Kebutuhan Kain per Ukuran"
          description="Atur model produk dan kebutuhan kain bersih per ukuran (meter) agar cek stok pesanan berjalan tepat."
        />
        <MasterNav />
        <ErrorState
          title="Gagal memuat data produk"
          description={MESSAGES.master.productLoadError}
        />
      </div>
    );
  }

  const categories: CategoryOptionItem[] = (categoryRows ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    size_options: row.size_options ?? [],
    supports_personalization: row.supports_personalization,
    is_active: row.is_active,
  }));

  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const specsByProduct = new Map<string, ProductSpecView[]>();

  for (const row of specRows ?? []) {
    const list = specsByProduct.get(row.product_id) ?? [];
    list.push({
      size: row.size,
      fabric_per_unit: Number(row.fabric_per_unit),
      note: row.note,
    });
    specsByProduct.set(row.product_id, list);
  }

  const products: ProductListItem[] = (productRows ?? []).map((row) => {
    const category = categoryById.get(row.category_id);
    const standardSizes = category?.size_options ?? [];
    const specs = specsByProduct.get(row.id) ?? [];
    return {
      id: row.id,
      category_id: row.category_id,
      category_name: category?.name ?? "Kategori tidak ditemukan",
      category_slug: category?.slug ?? "tanpa-kategori",
      category_size_options: standardSizes,
      category_supports_personalization: Boolean(category?.supports_personalization),
      name: row.name,
      slug: row.slug,
      technique_notes: row.technique_notes,
      is_active: row.is_active,
      specs,
      readiness: computeProductReadiness(standardSizes, specs),
    };
  });

  const readyCount = products.filter((p) => p.readiness.isReady).length;
  const unreadyCount = products.length - readyCount;
  const wastePercent = Number(settingsRow?.waste_percent ?? 5);

  return (
    <div className="space-y-5">
      <PageBanner
        eyebrow="Master Data · Katalog"
        title="Produk dan Kebutuhan Kain per Ukuran"
        description="Kelola model produk per kategori, catatan teknik, serta matriks kebutuhan kain (meter) termasuk ukuran KHUSUS."
        highlightLabel="Kesiapan produk"
        highlightValue={
          products.length === 0
            ? "Belum ada produk"
            : unreadyCount > 0
              ? `${readyCount} siap · ${unreadyCount} belum siap`
              : `${readyCount} dari ${products.length} produk siap`
        }
      />
      <MasterNav />
      <ProductsClient
        categories={categories}
        products={products}
        wastePercent={wastePercent}
      />
    </div>
  );
}

export default function MasterProdukPage() {
  return (
    <Suspense fallback={<SkeletonCard rows={5} label="Memuat daftar produk dan spesifikasi kain" />}>
      <ProdukContent />
    </Suspense>
  );
}
