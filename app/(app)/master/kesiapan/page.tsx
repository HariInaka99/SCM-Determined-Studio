import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowRight,
  Boxes,
  CheckCircle2,
  Landmark,
  Shirt,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";
import { MasterNav } from "@/components/domain/master-nav";
import { PageBanner } from "@/components/domain/page-banner";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonCard } from "@/components/ui/skeleton";
import { requirePageRole } from "@/lib/auth/roles";
import {
  groupIssuesByCategory,
  READINESS_CATEGORY_META,
  READINESS_CATEGORY_VALUES,
  summarizeReadiness,
  type ReadinessCategory,
  type ReadinessIssue,
} from "@/lib/domain/readiness";
import { loadReadinessIssues } from "@/lib/master/readiness";
import { MESSAGES } from "@/lib/messages";
import { createClient } from "@/lib/supabase/server";

const CATEGORY_ICON: Record<ReadinessCategory, LucideIcon> = {
  product: Shirt,
  material: Boxes,
  payment: Landmark,
  settings: SlidersHorizontal,
};

async function KesiapanContent() {
  await requirePageRole(["pemilik"]);
  const supabase = await createClient();

  let issues: ReadinessIssue[];
  try {
    issues = await loadReadinessIssues(supabase);
  } catch {
    return (
      <div className="space-y-5">
        <PageBanner
          eyebrow="Pemeriksaan Pra-Operasional"
          title="Kesiapan Data Master"
          description="Daftar data master yang menghambat penerimaan pesanan baru."
        />
        <MasterNav />
        <ErrorState
          title="Gagal memuat status kesiapan"
          description="Muat ulang halaman ini. Bila tetap gagal, periksa koneksi basis data."
        />
      </div>
    );
  }

  const summary = summarizeReadiness(issues);
  const grouped = groupIssuesByCategory(issues);

  return (
    <div className="space-y-5">
      <PageBanner
        eyebrow="Pemeriksaan Pra-Operasional"
        title="Kesiapan Data Master"
        description="Periksa data yang membuat pesanan tidak dapat diterima atau invoice tidak lengkap. Setiap baris menautkan ke layar perbaikannya."
        highlightLabel="Status kesiapan"
        highlightValue={
          summary.isReady ? "Siap dipakai" : `${summary.total} masalah perlu diperbaiki`
        }
      />
      <MasterNav />

      <Card>
        <CardBody className="text-sm leading-6 text-muted">
          {MESSAGES.master.readinessPageNote}
        </CardBody>
      </Card>

      {summary.isReady ? (
        <EmptyState
          icon={<CheckCircle2 className="h-6 w-6" aria-hidden="true" />}
          title={MESSAGES.master.readinessReady}
          description={MESSAGES.master.readinessReadyDescription}
          action={
            <Link href="/master/produk" className={buttonVariants({ variant: "secondary" })}>
              Buka Master Produk
            </Link>
          }
        />
      ) : (
        <div className="space-y-4" data-testid="readiness-issue-list">
          {READINESS_CATEGORY_VALUES.map((category) => {
            const categoryIssues = grouped[category];
            if (categoryIssues.length === 0) return null;

            const meta = READINESS_CATEGORY_META[category];
            const Icon = CATEGORY_ICON[category];

            return (
              <Card key={category} data-testid={`readiness-section-${category}`}>
                <CardHeader
                  title={meta.label}
                  description={meta.description}
                  action={
                    <Badge variant="warning">
                      {categoryIssues.length} masalah
                    </Badge>
                  }
                />
                <CardBody className="p-0">
                  <ul className="divide-y divide-line">
                    {categoryIssues.map((issue) => (
                      <li
                        key={issue.id}
                        data-testid={`readiness-row-${issue.id}`}
                        className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:px-5"
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-warning-bg text-warning-fg">
                            <Icon className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0 space-y-1">
                            <p className="text-sm font-semibold text-ink">{issue.title}</p>
                            <p className="text-xs leading-5 text-muted">{issue.detail}</p>
                          </div>
                        </div>
                        <Link
                          href={issue.href}
                          className={`${buttonVariants({
                            variant: "secondary",
                            size: "sm",
                          })} shrink-0`}
                        >
                          <span>{issue.actionLabel}</span>
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function MasterKesiapanPage() {
  return (
    <Suspense fallback={<SkeletonCard rows={4} label="Memuat status kesiapan data" />}>
      <KesiapanContent />
    </Suspense>
  );
}
