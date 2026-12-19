import { Suspense } from "react";
import { PageBanner } from "@/components/domain/page-banner";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonCard } from "@/components/ui/skeleton";
import { requirePageRole } from "@/lib/auth/roles";
import { MESSAGES } from "@/lib/messages";
import { createClient } from "@/lib/supabase/server";
import { OrderForm, type OrderFormCustomer } from "./order-form";

async function PesananBaruContent() {
  const session = await requirePageRole(["admin", "pemilik"]);
  const supabase = await createClient();

  const [categoriesRes, productsRes, fabricsRes, customersRes] = await Promise.all([
    supabase
      .from("product_categories")
      .select("id, name, size_options, supports_personalization, is_active")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("products")
      .select("id, name, category_id, is_active")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("materials")
      .select("id, name, unit")
      .eq("kind", "fabric")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("customers")
      .select("id, name")
      .eq("is_active", true)
      .order("name", { ascending: true })
      .limit(100),
  ]);

  const loadError =
    categoriesRes.error ?? productsRes.error ?? fabricsRes.error ?? customersRes.error;

  if (loadError) {
    return (
      <div className="space-y-5">
        <PageBanner
          eyebrow={MESSAGES.orders.newEyebrow}
          title={MESSAGES.orders.newTitle}
          description={MESSAGES.orders.newDescription}
        />
        <ErrorState title={MESSAGES.orders.newTitle} description={MESSAGES.orders.loadError} />
      </div>
    );
  }

  const categories = categoriesRes.data ?? [];
  const products = productsRes.data ?? [];
  const fabrics = fabricsRes.data ?? [];
  const customers: OrderFormCustomer[] = (customersRes.data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
  }));

  return (
    <div className="space-y-5">
      <PageBanner
        eyebrow={MESSAGES.orders.newEyebrow}
        title={MESSAGES.orders.newTitle}
        description={MESSAGES.orders.newDescription}
      />
      <OrderForm
        userId={session.id}
        catalog={{
          categories,
          products,
          fabricIds: fabrics.map((fabric) => fabric.id),
        }}
        fabrics={fabrics}
        initialCustomers={customers}
      />
    </div>
  );
}

export default function PesananBaruPage() {
  return (
    <Suspense fallback={<SkeletonCard rows={8} label={MESSAGES.orders.newTitle} />}>
      <PesananBaruContent />
    </Suspense>
  );
}
