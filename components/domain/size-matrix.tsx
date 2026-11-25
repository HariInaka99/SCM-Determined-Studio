import { AlertTriangle, CheckCircle2, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/cn";
import { formatLineDiff, summarizeSizeDiffs, type PackingLine } from "@/lib/domain/size-diff";

export type SizeMatrixProps = {
  title?: string;
  lines: PackingLine[];
  className?: string;
};

export function SizeMatrix({
  title = "Matriks Ukuran dan Pengemasan",
  lines,
  className,
}: SizeMatrixProps) {
  if (lines.length === 0) {
    return (
      <EmptyState
        title="Belum ada baris ukuran"
        description="Tambahkan item pesanan untuk melihat perbandingan dipesan dan terkemas."
        className={className}
      />
    );
  }

  const summary = summarizeSizeDiffs(lines);
  const totalOrdered = lines.reduce((acc, item) => acc + item.ordered, 0);
  const totalPacked = lines.reduce((acc, item) => acc + item.packed, 0);
  const hasPersonal = lines.some((line) => Boolean(line.recipientLabel?.trim()));

  return (
    <Card variant={summary.hasMismatch ? "danger" : "default"} className={className}>
      <CardHeader
        variant={summary.hasMismatch ? "danger" : "default"}
        title={title}
        action={
          summary.hasMismatch ? (
            <Badge variant="danger" icon={<AlertTriangle className="h-3.5 w-3.5" />}>
              Ada selisih
            </Badge>
          ) : (
            <Badge variant="success" icon={<CheckCircle2 className="h-3.5 w-3.5" />}>
              Semua cocok
            </Badge>
          )
        }
      />
      <CardBody className="space-y-4">
        {summary.hasMismatch ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-[var(--radius-control)] border border-danger-fg/30 bg-danger-bg px-3.5 py-3 text-sm font-medium text-danger-fg"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Isi paket belum sama dengan pesanan</p>
              <p className="mt-0.5">{summary.summary}</p>
            </div>
          </div>
        ) : (
          <div
            role="status"
            className="flex items-center gap-2 rounded-[var(--radius-control)] border border-success-fg/25 bg-success-bg px-3.5 py-2.5 text-sm font-medium text-success-fg"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Semua baris pesanan sudah cocok ({totalPacked} potong).</span>
          </div>
        )}

        <div className="space-y-2.5 md:hidden">
          {lines.map((line) => {
            const diff = formatLineDiff(line);
            const isBad = diff.status !== "match";
            return (
              <div
                key={line.id}
                className={cn(
                  "rounded-[var(--radius-control)] border p-3.5",
                  isBad ? "border-danger-fg/40 bg-danger-bg/30" : "border-line bg-surface",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">
                      {line.recipientLabel?.trim() ? (
                        <span className="inline-flex items-center gap-1.5">
                          <User className="h-3.5 w-3.5 text-steel-700" aria-hidden="true" />
                          <span>{line.recipientLabel.trim()}</span>
                          <span className="text-muted">({line.size})</span>
                        </span>
                      ) : (
                        <span>Ukuran {line.size}</span>
                      )}
                    </p>
                    {line.productName ? (
                      <p className="text-xs text-muted">{line.productName}</p>
                    ) : null}
                    {line.size === "KHUSUS" && line.sizeNote ? (
                      <p className="mt-0.5 text-xs text-muted">Catatan ukuran: {line.sizeNote}</p>
                    ) : null}
                  </div>
                  <Badge
                    variant={isBad ? "danger" : "success"}
                    icon={
                      isBad ? (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )
                    }
                  >
                    {diff.label}
                  </Badge>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-2.5 text-sm tabular-nums">
                  <div>
                    <dt className="text-xs text-muted">Dipesan</dt>
                    <dd className="font-semibold text-ink">{line.ordered} potong</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Terkemas</dt>
                    <dd className="font-semibold text-ink">{line.packed} potong</dd>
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
                {hasPersonal ? (
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Penerima
                  </th>
                ) : null}
                <th scope="col" className="px-4 py-2.5 font-semibold">
                  Ukuran
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-semibold">
                  Dipesan
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-semibold">
                  Terkemas
                </th>
                <th scope="col" className="px-4 py-2.5 font-semibold">
                  Selisih
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {lines.map((line) => {
                const diff = formatLineDiff(line);
                const isBad = diff.status !== "match";
                return (
                  <tr key={line.id} className={cn(isBad && "bg-danger-bg/30")}>
                    {hasPersonal ? (
                      <td className="px-4 py-2.5 font-medium text-ink">
                        {line.recipientLabel?.trim() || "-"}
                      </td>
                    ) : null}
                    <td className="px-4 py-2.5 text-ink">
                      <p className="font-semibold">{line.size}</p>
                      {line.productName ? (
                        <p className="text-xs text-muted">{line.productName}</p>
                      ) : null}
                      {line.size === "KHUSUS" && line.sizeNote ? (
                        <p className="text-xs text-muted">Catatan: {line.sizeNote}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-ink">{line.ordered}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-ink">{line.packed}</td>
                    <td className="px-4 py-2.5">
                      <Badge
                        variant={isBad ? "danger" : "success"}
                        icon={
                          isBad ? (
                            <AlertTriangle className="h-3.5 w-3.5" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )
                        }
                      >
                        {diff.label}
                      </Badge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="border-t border-line bg-canvas font-semibold text-ink">
              <tr>
                <td colSpan={hasPersonal ? 2 : 1} className="px-4 py-2.5">
                  Total
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums">{totalOrdered}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{totalPacked}</td>
                <td className="px-4 py-2.5 text-sm">
                  {summary.hasMismatch ? (
                    <span className="text-danger-fg">{summary.summary}</span>
                  ) : (
                    <span className="text-success-fg">Cocok</span>
                  )}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </CardBody>
    </Card>
  );
}
