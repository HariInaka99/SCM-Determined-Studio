import { Suspense } from "react";
import { MasterNav } from "@/components/domain/master-nav";
import { PageBanner } from "@/components/domain/page-banner";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonCard } from "@/components/ui/skeleton";
import { requirePageRole } from "@/lib/auth/roles";
import { MESSAGES } from "@/lib/messages";
import { createClient } from "@/lib/supabase/server";
import type { CustomerRow } from "@/app/(app)/master/pelanggan/actions";
import { CustomersClient } from "@/app/(app)/master/pelanggan/customers-client";

const CUSTOMER_SELECT = "id, name, group_type, phone, address, notes, is_active, updated_at";
const LOADED_LIMIT = 200;

async function PelangganContent() {
  const session = await requirePageRole(["admin", "pemilik"]);
  const isOwner = session.roles.includes("pemilik");
  const supabase = await createClient();

  const { data, error, count } = await supabase
    .from("customers")
    .select(CUSTOMER_SELECT, { count: "exact" })
    .order("name", { ascending: true })
    .limit(LOADED_LIMIT);

  if (error) {
    return (
      <div className="space-y-5">
        <PageBanner
          eyebrow="Master Data · Pelanggan"
          title="Daftar Pelanggan"
          description="Cari, tambah, ubah, dan nonaktifkan pelanggan studio."
        />
        <MasterNav showOwnerOnly={isOwner} />
        <ErrorState
          title="Gagal memuat daftar pelanggan"
          description={MESSAGES.master.customerLoadError}
        />
      </div>
    );
  }

  const customers = (data ?? []) as CustomerRow[];
  const total = count ?? customers.length;
  const activeCount = customers.filter((customer) => customer.is_active).length;
  const allLoaded = total <= customers.length;

  return (
    <div className="space-y-5">
      <PageBanner
        eyebrow="Master Data · Pelanggan"
        title="Daftar Pelanggan"
        description="Cari nama dengan potongan kata, kelompokkan pelanggan, dan nonaktifkan yang sudah tidak memesan. Nomor telepon, alamat, dan catatan hanya terlihat admin dan pemilik."
        highlightLabel="Pelanggan terdaftar"
        highlightValue={
          allLoaded
            ? `${total} nama · ${activeCount} aktif`
            : `${total} nama terdaftar · ${customers.length} dimuat`
        }
      />
      <MasterNav showOwnerOnly={isOwner} />
      <CustomersClient
        initialCustomers={customers}
        totalCount={total}
        loadedLimit={LOADED_LIMIT}
      />
    </div>
  );
}

export default function MasterPelangganPage() {
  return (
    <Suspense fallback={<SkeletonCard rows={5} label="Memuat daftar pelanggan" />}>
      <PelangganContent />
    </Suspense>
  );
}
