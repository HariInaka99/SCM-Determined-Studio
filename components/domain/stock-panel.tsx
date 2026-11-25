import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/cn";
import { angka } from "@/lib/format";

export type StockCheckRow = {
  materialId: string;
  materialName: string;
  unit: string;
  needed: number;
  available: number;
  shortage: number;
  blocksAcceptance?: boolean;
};

export type MissingConsumptionSpec = {
  productName: string;
  size: string;
};

export type StockPanelProps = {
  title?: string;
  rows: StockCheckRow[];
  missingSpecs?: MissingConsumptionSpec[];
  onRefresh?: () => void;
  refreshing?: boolean;
  actions?: ReactNode;
  className?: string;
};

function formatQty(value: number, unit: string): string {
  const formatted = angka(value, { minFractionDigits: 1, maxFractionDigits: 3 });
  return `${formatted} ${unit}`;
}

export function formatShortageSentence(row: StockCheckRow): string {
  const unitLabel = row.unit === "m" ? "m" : row.unit;
  return `${row.materialName} kurang ${formatQty(row.shortage, unitLabel)} (butuh ${formatQty(row.needed, unitLabel)}, tersedia ${formatQty(row.available, unitLabel)})`;
}

export function StockPanel({
  title = "Cek Ketersediaan Bahan",
  rows,
  missingSpecs = [],
  onRefresh,
  refreshing = false,
  actions,
  className,
}: StockPanelProps) {
  const shortageRows = rows.filter((row) => row.shortage > 0);
  const hasMissingSpecs = missingSpecs.length > 0;
  const hasBlockingShortage = shortageRows.some((row) => row.blocksAcceptance !== false);
  const isBlocked = hasMissingSpecs || hasBlockingShortage;

  return (
    <Card variant={isBlocked ? "danger" : "default"} className={className}>
      <CardHeader
        variant={isBlocked ? "danger" : "default"}
        title={title}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {isBlocked ? (
              <Badge variant="danger" icon={<AlertTriangle className="h-3.5 w-3.5" />}>
                {hasMissingSpecs ? "Aturan kain belum lengkap" : "Stok kurang"}
              </Badge>
            ) : rows.length > 0 ? (
              <Badge variant="success" icon={<CheckCircle2 className="h-3.5 w-3.5" />}>
                Stok cukup
              </Badge>
            ) : null}
            {onRefresh ? (
              <Button
                variant="secondary"
                size="sm"
                loading={refreshing}
                loadingLabel="Memeriksa..."
                onClick={onRefresh}
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Perbarui
              </Button>
            ) : null}
          </div>
        }
      />

      <CardBody className="space-y-4">
        {hasMissingSpecs ? (
          <div
            role="alert"
            className="rounded-[var(--radius-control)] border border-danger-fg/30 bg-danger-bg p-3.5 text-sm text-danger-fg"
          >
            <p className="font-semibold">
              Kebutuhan kain belum diatur untuk produk dan ukuran berikut:
            </p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5">
              {missingSpecs.map((spec) => (
                <li key={`${spec.productName}-${spec.size}`}>
                  {spec.productName} — ukuran {spec.size}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs">
              Minta pemilik melengkapi spesifikasi kain di Master Data.
            </p>
          </div>
        ) : null}

        {shortageRows.length > 0 ? (
          <div
            role="alert"
            className="space-y-1 rounded-[var(--radius-control)] border border-danger-fg/30 bg-danger-bg p-3.5 text-sm text-danger-fg"
          >
            <p className="font-semibold">Bahan tidak mencukupi untuk menerima pesanan:</p>
            <ul className="list-disc space-y-1 pl-5">
              {shortageRows.map((row) => (
                <li key={row.materialId}>{formatShortageSentence(row)}</li>
              ))}
            </ul>
            <p className="pt-1 text-xs">
              Pilihan tindakan: ganti bahan atau warna, ubah tenggat, atau ajukan override pemilik.
            </p>
          </div>
        ) : null}

        {rows.length === 0 && !hasMissingSpecs ? (
          <EmptyState
            title="Belum ada perhitungan bahan"
            description="Isi produk, ukuran, kain, dan jumlah pada formulir pesanan untuk melihat ketersediaan stok langsung."
          />
        ) : null}

        {rows.length > 0 ? (
          <>
            <div className="space-y-2.5 md:hidden">
              {rows.map((row) => {
                const isShort = row.shortage > 0;
                return (
                  <div
                    key={row.materialId}
                    className={cn(
                      "rounded-[var(--radius-control)] border p-3.5",
                      isShort ? "border-danger-fg/40 bg-danger-bg/30" : "border-line bg-surface",
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-ink">{row.materialName}</p>
                      <Badge
                        variant={isShort ? "danger" : "success"}
                        icon={
                          isShort ? (
                            <AlertTriangle className="h-3.5 w-3.5" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )
                        }
                      >
                        {isShort ? `Kurang ${formatQty(row.shortage, row.unit)}` : "Cukup"}
                      </Badge>
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-2.5 text-sm tabular-nums">
                      <div>
                        <dt className="text-xs text-muted">Butuh</dt>
                        <dd className="font-semibold text-ink">
                          {formatQty(row.needed, row.unit)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted">Tersedia</dt>
                        <dd className="font-semibold text-ink">
                          {formatQty(row.available, row.unit)}
                        </dd>
                      </div>
                    </dl>
                  </div>
                );
              })}
            </div>

            <div className="hidden overflow-x-auto rounded-[var(--radius-control)] border border-line md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-line bg-steel-100 text-steel-700">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-semibold">
                      Bahan
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right font-semibold">
                      Butuh
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right font-semibold">
                      Tersedia
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">
                      Kurang / Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((row) => {
                    const isShort = row.shortage > 0;
                    return (
                      <tr key={row.materialId} className={cn(isShort && "bg-danger-bg/30")}>
                        <td className="px-4 py-2.5 font-medium text-ink">{row.materialName}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-ink">
                          {formatQty(row.needed, row.unit)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-ink">
                          {formatQty(row.available, row.unit)}
                        </td>
                        <td className="px-4 py-2.5">
                          <Badge
                            variant={isShort ? "danger" : "success"}
                            icon={
                              isShort ? (
                                <AlertTriangle className="h-3.5 w-3.5" />
                              ) : (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              )
                            }
                          >
                            {isShort ? `Kurang ${formatQty(row.shortage, row.unit)}` : "Cukup"}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
      </CardBody>

      {actions ? <CardFooter>{actions}</CardFooter> : null}
    </Card>
  );
}
