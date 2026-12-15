import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  ClipboardList,
  Scissors,
  Wallet,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageBanner, StatCard, StatusBadge } from "@/components/domain";
import { RoleGuard } from "@/components/domain/role-guard";
import { READINESS_CATEGORY_META, summarizeReadiness } from "@/lib/domain/readiness";
import { loadReadinessIssues } from "@/lib/master/readiness";
import { SAMPLE_ORDERS } from "@/lib/domain/sample-data";
import { meter, rupiah } from "@/lib/format";
import { MESSAGES } from "@/lib/messages";
import { createClient } from "@/lib/supabase/server";

async function loadReadinessSummary() {
  try {
    const supabase = await createClient();
    return summarizeReadiness(await loadReadinessIssues(supabase));
  } catch {
    return null;
  }
}

async function DasborContent() {
  const readiness = await loadReadinessSummary();
  const readinessDetail = readiness
    ? (
        [
          "product",
          "material",
          "payment",
          "settings",
        ] as const
      )
        .filter((category) => readiness.byCategory[category] > 0)
        .map(
          (category) =>
            `${readiness.byCategory[category]} ${READINESS_CATEGORY_META[category].label.toLowerCase()}`,
        )
        .join(" · ")
    : "";

  return (
    <div className="space-y-5">
      <PageBanner
        eyebrow="Ringkasan Pemilik"
        title="Dasbor Determined Studio"
        description="Pantau pesanan aktif, bahan menipis, persetujuan tertunda, dan akurasi pengemasan."
        highlightLabel="Persetujuan menunggu keputusan pemilik"
        highlightValue="2 permintaan (1 override stok · 1 selisih opname)"
        action={
          <Link
            href="/persetujuan"
            className="inline-flex min-h-12 items-center gap-1.5 rounded-[var(--radius-control)] bg-orchid-700 px-4 text-sm font-semibold text-surface hover:bg-orchid-800"
          >
            <CheckSquare className="h-4 w-4" aria-hidden="true" />
            <span>Buka Persetujuan</span>
          </Link>
        }
      />

      {readiness ? (
        <Card
          variant={readiness.isReady ? "default" : "warning"}
          data-testid="dashboard-readiness"
        >
          <CardBody className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <span
                aria-hidden="true"
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] ${
                  readiness.isReady
                    ? "bg-success-bg text-success-fg"
                    : "bg-warning-bg text-warning-fg"
                }`}
              >
                {readiness.isReady ? (
                  <CheckCircle2 className="h-5 w-5" />
                ) : (
                  <AlertTriangle className="h-5 w-5" />
                )}
              </span>
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-semibold text-ink">
                  {MESSAGES.master.readinessCountLabel}:{" "}
                  {readiness.isReady ? "siap" : `${readiness.total} masalah`}
                </p>
                <p className="text-xs leading-5 text-muted">
                  {readiness.isReady
                    ? MESSAGES.master.readinessReadyDescription
                    : `${readinessDetail}. Perbaiki sebelum pesanan nyata diterima.`}
                </p>
              </div>
            </div>
            <Link
              href="/master/kesiapan"
              className={`${buttonVariants({ variant: "secondary", size: "sm" })} shrink-0`}
            >
              Buka Kesiapan Data
            </Link>
          </CardBody>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          tone="violet"
          label="CONTOH Pesanan Aktif"
          value="4"
          caption="2 mendekati tenggat minggu ini"
          icon={<ClipboardList className="h-5 w-5" />}
        />
        <StatCard
          tone="steel"
          label="CONTOH Volume Produksi"
          value="162 potong"
          caption="Kaos, korsa, PDH, PDL"
          icon={<Scissors className="h-5 w-5" />}
        />
        <StatCard
          tone="orchid"
          label="CONTOH Persetujuan Tertunda"
          value="2"
          caption="Override & selisih opname"
          icon={<AlertTriangle className="h-5 w-5" />}
        />
        <StatCard
          tone="success"
          label="CONTOH DP Settled"
          value={rupiah(8245000)}
          caption="Tervalidasi mutasi bank"
          icon={<Wallet className="h-5 w-5" />}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Pesanan Mendekati Tenggat"
            action={
              <Link
                href="/pesanan"
                className="text-sm font-semibold text-violet-700 underline underline-offset-2"
              >
                Semua pesanan
              </Link>
            }
          />
          <CardBody>
            <ul className="divide-y divide-line text-sm">
              {SAMPLE_ORDERS.map((order) => (
                <li
                  key={order.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3"
                >
                  <div>
                    <Link
                      href={`/pesanan/${order.id}`}
                      className="font-semibold tabular-nums text-violet-700 underline underline-offset-2"
                    >
                      {order.orderNumber}
                    </Link>
                    <p className="text-xs text-muted">
                      {order.customer} · Tenggat {order.deadline}
                    </p>
                  </div>
                  <StatusBadge status={order.status} />
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Ringkasan Kapasitas dan Stok (CONTOH)"
            action={
              <Link
                href="/stok"
                className="text-sm font-semibold text-violet-700 underline underline-offset-2"
              >
                Lihat stok
              </Link>
            }
          />
          <CardBody className="space-y-4">
            <div className="space-y-2.5 text-sm">
              <div>
                <div className="flex justify-between font-medium text-ink">
                  <span>CONTOH Combed 30s Hitam</span>
                  <span className="tabular-nums">{meter(32)}</span>
                </div>
                <div className="mt-1 h-3 w-full overflow-hidden rounded-[var(--radius-control)] bg-steel-100">
                  <div className="h-full w-4/5 bg-violet-500" />
                </div>
              </div>
              <div>
                <div className="flex justify-between font-medium text-ink">
                  <span>CONTOH Ripstop Olive</span>
                  <span className="tabular-nums">{meter(24.5)}</span>
                </div>
                <div className="mt-1 h-3 w-full overflow-hidden rounded-[var(--radius-control)] bg-steel-100">
                  <div className="h-full w-3/5 bg-steel-500" />
                </div>
              </div>
              <div>
                <div className="flex justify-between font-medium text-ink">
                  <span>CONTOH American Drill Navy (Menipis)</span>
                  <span className="tabular-nums text-danger-fg">{meter(10)}</span>
                </div>
                <div className="mt-1 h-3 w-full overflow-hidden rounded-[var(--radius-control)] bg-steel-100">
                  <div className="h-full w-1/3 bg-orchid-500" />
                </div>
              </div>
            </div>
            <p className="text-xs text-muted">
              Data contoh sementara untuk verifikasi tata letak dan proporsi warna Fase 1.
            </p>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

export default function DasborPage() {
  return (
    <RoleGuard roles={["pemilik"]}>
      <DasborContent />
    </RoleGuard>
  );
}
