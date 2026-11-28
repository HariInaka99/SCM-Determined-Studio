"use client";

import { AlertCircle, AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { meter } from "@/lib/format";
import { MESSAGES } from "@/lib/messages";
import { parseFabricMeters } from "@/lib/validation/master";

export type SpecRowDraft = {
  meters: string;
  note: string;
};

export type FabricSpecMatrixEditorProps = {
  idPrefix: string;
  standardSizes: string[];
  wastePercent: number;
  rows: Record<string, SpecRowDraft>;
  khususEnabled: boolean;
  khususMeters: string;
  khususNote: string;
  rowErrors: Record<string, string>;
  legacyExtraSizes?: string[];
  onChangeRow: (size: string, field: "meters" | "note", value: string) => void;
  onToggleKhusus: (enabled: boolean) => void;
  onChangeKhusus: (field: "meters" | "note", value: string) => void;
};

function computeWithWaste(rawMeters: string, wastePercent: number): string | null {
  const parsed = parseFabricMeters(rawMeters);
  if (parsed.kind !== "valid") return null;
  const total = Math.round(parsed.value * (1 + wastePercent / 100) * 1000) / 1000;
  return meter(total, { maxFractionDigits: 3 });
}

export function FabricSpecMatrixEditor({
  idPrefix,
  standardSizes,
  wastePercent,
  rows,
  khususEnabled,
  khususMeters,
  khususNote,
  rowErrors,
  legacyExtraSizes = [],
  onChangeRow,
  onToggleKhusus,
  onChangeKhusus,
}: FabricSpecMatrixEditorProps) {
  const missingStandardSizes = standardSizes.filter((size) => {
    const parsed = parseFabricMeters(rows[size]?.meters ?? "");
    return parsed.kind !== "valid";
  });

  const filledStandardCount = standardSizes.length - missingStandardSizes.length;
  const khususWithWaste = khususEnabled ? computeWithWaste(khususMeters, wastePercent) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-ink">
            Matriks Kebutuhan Kain per Ukuran (meter per potong)
          </h3>
          <p className="text-xs text-muted">
            Isi kebutuhan kain bersih per potong. Perhitungan stok pesanan menambahkan buangan
            potong kain {wastePercent}% dari Pengaturan Studio.
          </p>
        </div>
        <span
          className={
            missingStandardSizes.length === 0 && standardSizes.length > 0
              ? "inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-success-fg/25 bg-success-bg px-2.5 py-1 text-xs font-semibold tabular-nums text-success-fg"
              : "inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-warning-fg/25 bg-warning-bg px-2.5 py-1 text-xs font-semibold tabular-nums text-warning-fg"
          }
        >
          {missingStandardSizes.length === 0 && standardSizes.length > 0 ? (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>
            {filledStandardCount} / {standardSizes.length} ukuran baku terisi
          </span>
        </span>
      </div>

      {standardSizes.length === 0 ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[var(--radius-control)] border border-warning-fg/30 bg-warning-bg px-3.5 py-3 text-sm text-warning-fg"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Kategori ini belum memiliki ukuran baku. Tambahkan ukuran baku di halaman Master
            Kategori terlebih dahulu.
          </span>
        </div>
      ) : (
        <>
          {missingStandardSizes.length > 0 ? (
            <div
              data-testid={`${idPrefix}-missing-warning`}
              className="flex items-start gap-2 rounded-[var(--radius-control)] border border-warning-fg/30 bg-warning-bg px-3.5 py-3 text-xs leading-5 text-warning-fg"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Ukuran baku belum punya spesifikasi kain:{" "}
                <strong className="font-semibold">{missingStandardSizes.join(", ")}</strong>. Produk
                tetap dapat disimpan sebagai belum siap, tetapi penerimaan pesanan untuk ukuran yang
                kosong akan diblokir.
              </span>
            </div>
          ) : null}

          <div
            className="overflow-hidden rounded-[var(--radius-control)] border border-line bg-surface"
            data-testid={`${idPrefix}-spec-matrix`}
          >
            <div className="hidden grid-cols-[88px_180px_140px_1fr] items-center gap-3 border-b border-line bg-steel-100 px-3.5 py-2.5 text-xs font-semibold text-steel-700 md:grid">
              <span>Ukuran</span>
              <span>Kebutuhan kain (m)</span>
              <span>Dengan buangan</span>
              <span>Catatan ukuran (opsional)</span>
            </div>

            <div className="divide-y divide-line">
              {standardSizes.map((size) => {
                const draft = rows[size] ?? { meters: "", note: "" };
                const error = rowErrors[size];
                const withWaste = computeWithWaste(draft.meters, wastePercent);
                const meterInputId = `${idPrefix}-spec-meter-${size}`;
                const noteInputId = `${idPrefix}-spec-note-${size}`;
                const errorId = error ? `${meterInputId}-error` : undefined;

                return (
                  <div
                    key={size}
                    data-testid={`${idPrefix}-spec-row-${size}`}
                    className="grid grid-cols-1 gap-3 px-3.5 py-3 md:grid-cols-[88px_180px_140px_1fr] md:items-start"
                  >
                    <div className="flex items-center justify-between gap-2 md:pt-2.5">
                      <span className="inline-flex min-w-12 items-center justify-center rounded-[var(--radius-control)] border border-steel-200 bg-steel-50 px-2.5 py-1 text-sm font-bold text-steel-700">
                        {size}
                      </span>
                      <span className="text-xs font-medium tabular-nums text-muted md:hidden">
                        {withWaste ? `Estimasi +${wastePercent}%: ${withWaste}` : "Belum diisi"}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor={meterInputId}
                        className="block text-xs font-semibold text-ink md:sr-only"
                      >
                        Kebutuhan kain ukuran {size} (meter)
                      </label>
                      <div className="relative flex items-center">
                        <input
                          id={meterInputId}
                          name={`spec_${size}_meters`}
                          type="text"
                          inputMode="decimal"
                          value={draft.meters}
                          placeholder="Contoh 2,2"
                          aria-invalid={error ? true : undefined}
                          aria-describedby={errorId}
                          onChange={(e) => onChangeRow(size, "meters", e.target.value)}
                          className={`min-h-12 w-full rounded-[var(--radius-control)] border bg-surface py-2.5 pl-3.5 pr-10 text-base tabular-nums text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700 ${
                            error ? "border-danger-fg" : "border-line-strong"
                          }`}
                        />
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute right-3 text-sm font-semibold text-muted"
                        >
                          m
                        </span>
                      </div>
                      {error ? (
                        <p
                          id={errorId}
                          role="alert"
                          className="flex items-start gap-1 text-xs font-medium text-danger-fg"
                        >
                          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{error}</span>
                        </p>
                      ) : null}
                    </div>

                    <div className="hidden pt-3 text-sm font-medium tabular-nums md:block">
                      {withWaste ? (
                        <span className="text-ink">{withWaste}</span>
                      ) : (
                        <span className="text-warning-fg">Belum diisi</span>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor={noteInputId}
                        className="mb-1 block text-xs font-semibold text-ink md:sr-only"
                      >
                        Catatan spesifikasi ukuran {size}
                      </label>
                      <input
                        id={noteInputId}
                        name={`spec_${size}_note`}
                        type="text"
                        maxLength={200}
                        value={draft.note}
                        placeholder="Catatan opsional (mis. lengan panjang)"
                        onChange={(e) => onChangeRow(size, "note", e.target.value)}
                        className="min-h-12 w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      <div
        className="space-y-3 rounded-[var(--radius-control)] border border-violet-200 bg-violet-50 p-3.5"
        data-testid={`${idPrefix}-khusus-section`}
      >
        <label className="inline-flex min-h-12 cursor-pointer items-start gap-3">
          <input
            id={`${idPrefix}-khusus-toggle`}
            type="checkbox"
            checked={khususEnabled}
            onChange={(e) => onToggleKhusus(e.target.checked)}
            className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-violet-600"
          />
          <span className="space-y-0.5">
            <span className="block text-sm font-semibold text-ink">
              Sertakan spesifikasi ukuran KHUSUS (ukur badan, opsional)
            </span>
            <span className="block text-xs leading-5 text-muted">
              {MESSAGES.master.productKhususHint}
            </span>
          </span>
        </label>

        {khususEnabled ? (
          <div className="grid grid-cols-1 gap-3 border-t border-violet-200 pt-3 md:grid-cols-[180px_140px_1fr] md:items-start">
            <div className="space-y-1">
              <label
                htmlFor={`${idPrefix}-spec-meter-KHUSUS`}
                className="block text-xs font-semibold text-ink"
              >
                Kebutuhan kain KHUSUS (meter)
                <span className="ml-1 text-danger-fg" aria-hidden="true">
                  *
                </span>
              </label>
              <div className="relative flex items-center">
                <input
                  id={`${idPrefix}-spec-meter-KHUSUS`}
                  name="spec_KHUSUS_meters"
                  type="text"
                  inputMode="decimal"
                  value={khususMeters}
                  placeholder="Contoh 2,6"
                  aria-invalid={rowErrors.KHUSUS ? true : undefined}
                  aria-describedby={
                    rowErrors.KHUSUS ? `${idPrefix}-spec-meter-KHUSUS-error` : undefined
                  }
                  onChange={(e) => onChangeKhusus("meters", e.target.value)}
                  className={`min-h-12 w-full rounded-[var(--radius-control)] border bg-surface py-2.5 pl-3.5 pr-10 text-base tabular-nums text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700 ${
                    rowErrors.KHUSUS ? "border-danger-fg" : "border-line-strong"
                  }`}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 text-sm font-semibold text-muted"
                >
                  m
                </span>
              </div>
              {rowErrors.KHUSUS ? (
                <p
                  id={`${idPrefix}-spec-meter-KHUSUS-error`}
                  role="alert"
                  className="flex items-start gap-1 text-xs font-medium text-danger-fg"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{rowErrors.KHUSUS}</span>
                </p>
              ) : null}
            </div>

            <div className="space-y-1">
              <span className="block text-xs font-semibold text-muted">Dengan buangan</span>
              <p className="pt-2.5 text-sm font-medium tabular-nums text-ink">
                {khususWithWaste ?? "Belum diisi"}
              </p>
            </div>

            <div className="space-y-1">
              <label
                htmlFor={`${idPrefix}-spec-note-KHUSUS`}
                className="block text-xs font-semibold text-ink"
              >
                Catatan ukuran KHUSUS (opsional)
              </label>
              <input
                id={`${idPrefix}-spec-note-KHUSUS`}
                name="spec_KHUSUS_note"
                type="text"
                maxLength={200}
                value={khususNote}
                placeholder="Mis. estimasi badan besar atau panjang khusus"
                onChange={(e) => onChangeKhusus("note", e.target.value)}
                className="min-h-12 w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700"
              />
            </div>
          </div>
        ) : null}
      </div>

      {legacyExtraSizes.length > 0 ? (
        <div className="flex items-start gap-2 rounded-[var(--radius-control)] border border-steel-200 bg-steel-50 px-3.5 py-2.5 text-xs leading-5 text-steel-700">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Produk ini sebelumnya memiliki spesifikasi ukuran lama di luar daftar baku kategori saat
            ini ({legacyExtraSizes.join(", ")}). Ukuran lama tersebut akan dibersihkan saat Anda
            menyimpan perubahan.
          </span>
        </div>
      ) : null}
    </div>
  );
}
