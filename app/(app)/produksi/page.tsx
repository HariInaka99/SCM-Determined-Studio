import Link from "next/link";
import { ArrowRight, PackageCheck, Scissors } from "lucide-react";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/card";
import { PageBanner, StatCard, StatusBadge } from "@/components/domain";
import { RoleGuard } from "@/components/domain/role-guard";
import { SAMPLE_ORDERS } from "@/lib/domain/sample-data";

export default function ProduksiPage() {
  return (
    <RoleGuard roles={["produksi", "pemilik"]}>
      <div className="space-y-5">
        <PageBanner
          eyebrow="Lantai Produksi · Mobile-First"
          title="Antrean Produksi"
          description="Urutan pekerjaan menurut tenggat terdekat. Harga dan kontak pelanggan disembunyikan."
          highlightLabel="Tahap aktif hari ini"
          highlightValue="1 pemotongan · 1 QC dan pengemasan"
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <StatCard
            tone="violet"
            label="CONTOH Siap Dipotong"
            value="1 pesanan"
            caption="SPK terbit dan bahan tersedia"
            icon={<Scissors className="h-5 w-5" />}
          />
          <StatCard
            tone="orchid"
            label="CONTOH Menunggu Kemas"
            value="1 pesanan"
            caption="Verifikasi ukuran per baris"
            icon={<PackageCheck className="h-5 w-5" />}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {SAMPLE_ORDERS.map((order) => (
            <Card key={order.id} variant={order.materialHold ? "warning" : "default"}>
              <CardHeader
                variant={order.materialHold ? "warning" : "default"}
                title={order.orderNumber}
                action={<StatusBadge status={order.status} />}
              />
              <CardBody className="space-y-2.5 text-sm">
                <p className="font-semibold text-ink">{order.productName}</p>
                <dl className="grid grid-cols-2 gap-2 tabular-nums">
                  <div>
                    <dt className="text-xs text-muted">Jumlah</dt>
                    <dd className="font-semibold text-ink">{order.totalQty} potong</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Tenggat</dt>
                    <dd className="font-semibold text-ink">{order.deadline}</dd>
                  </div>
                </dl>
                {order.materialHold ? (
                  <div className="pt-1">
                    <StatusBadge kind="material_hold" eta={order.materialHold.eta} />
                  </div>
                ) : null}
              </CardBody>
              <CardFooter className="justify-between">
                <Link
                  href={`/pesanan/${order.id}/spk`}
                  className="inline-flex min-h-12 items-center rounded-[var(--radius-control)] border border-steel-700 bg-surface px-3.5 text-sm font-semibold text-steel-700 hover:bg-steel-50"
                >
                  SPK Digital
                </Link>
                <Link
                  href={
                    order.status === "qc_packing"
                      ? `/pengemasan/${order.id}`
                      : `/produksi/${order.id}`
                  }
                  className={
                    order.status === "qc_packing"
                      ? "inline-flex min-h-12 items-center gap-1.5 rounded-[var(--radius-control)] bg-orchid-700 px-4 text-sm font-semibold text-surface hover:bg-orchid-800"
                      : "inline-flex min-h-12 items-center gap-1.5 rounded-[var(--radius-control)] bg-violet-600 px-4 text-sm font-semibold text-surface hover:bg-violet-700"
                  }
                >
                  <span>{order.status === "qc_packing" ? "Buka Pengemasan" : "Buka Tahap"}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </CardFooter>
            </Card>
          ))}
        </div>
      </div>
    </RoleGuard>
  );
}
