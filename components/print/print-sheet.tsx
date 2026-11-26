"use client";

import type { ReactNode } from "react";
import { ArrowLeft, Printer } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export type StudioLetterhead = {
  studioName: string;
  tagline?: string;
  address: string;
  phone: string;
};

export type PrintSheetProps = {
  studio: StudioLetterhead;
  documentTitle: string;
  documentNumber: string;
  documentMeta?: string;
  printedAt?: string;
  backHref?: string;
  backLabel?: string;
  children: ReactNode;
  footerNote?: string;
  className?: string;
};

export function PrintSheet({
  studio,
  documentTitle,
  documentNumber,
  documentMeta,
  printedAt,
  backHref,
  backLabel = "Kembali",
  children,
  footerNote = "Dokumen internal Determined Studio — dihasilkan langsung dari catatan satu pintu.",
  className,
}: PrintSheetProps) {
  return (
    <div className="space-y-4 print:space-y-0">
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3 shadow-sm print:hidden">
        <div className="flex items-center gap-2">
          {backHref ? (
            <Link
              href={backHref}
              className="inline-flex min-h-12 items-center gap-1.5 rounded-[var(--radius-control)] border border-steel-700 bg-surface px-3.5 text-sm font-semibold text-steel-700 hover:bg-steel-50"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>{backLabel}</span>
            </Link>
          ) : null}
          <p className="text-sm font-medium text-muted">Format cetak A4 potret</p>
        </div>
        <Button variant="primary" onClick={() => window.print()}>
          <Printer className="h-4 w-4" aria-hidden="true" />
          Cetak / Simpan PDF
        </Button>
      </div>

      <article
        data-print-sheet
        className={cn(
          "mx-auto w-full max-w-[210mm] rounded-[var(--radius-card)] border border-line bg-surface p-6 text-ink shadow-sm sm:p-8 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none",
          className,
        )}
      >
        <header className="print-avoid-break flex flex-wrap items-start justify-between gap-4 border-b-2 border-ink pb-4">
          <div>
            <p className="text-xl font-bold leading-7 text-ink">{studio.studioName}</p>
            {studio.tagline ? <p className="text-xs text-muted">{studio.tagline}</p> : null}
            <p className="mt-1 text-xs text-muted">{studio.address}</p>
            <p className="text-xs text-muted">{studio.phone}</p>
          </div>
          <div className="text-left sm:text-right">
            <h1 className="text-lg font-bold tracking-tight text-ink">{documentTitle}</h1>
            <p className="mt-0.5 text-sm font-semibold tabular-nums text-ink">{documentNumber}</p>
            {documentMeta ? <p className="text-xs text-muted">{documentMeta}</p> : null}
            {printedAt ? <p className="mt-1 text-xs text-muted">Dicetak: {printedAt}</p> : null}
          </div>
        </header>

        <div className="mt-6 space-y-5">{children}</div>

        <footer className="print-avoid-break mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-muted">
          <p>{footerNote}</p>
          <p className="tabular-nums">Halaman 1</p>
        </footer>
      </article>
    </div>
  );
}
