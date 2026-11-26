"use client";

import { useState } from "react";
import { AlertCircle, ArrowDown, ArrowUp, Info, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MESSAGES } from "@/lib/messages";
import { normalizeSizeLabel, reorderList } from "@/lib/validation/master";

export type SizeListEditorProps = {
  idPrefix: string;
  sizes: string[];
  onChange: (nextSizes: string[]) => void;
  error?: string;
};

export function SizeListEditor({ idPrefix, sizes, onChange, error }: SizeListEditorProps) {
  const [draftSize, setDraftSize] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  function handleAddSize() {
    setLocalError(null);
    const normalized = normalizeSizeLabel(draftSize);

    if (!normalized) {
      setLocalError("Ketik label ukuran terlebih dahulu, misalnya XS atau 4XL.");
      return;
    }

    if (normalized.length > 20) {
      setLocalError("Label ukuran maksimal 20 karakter.");
      return;
    }

    if (normalized === "KHUSUS") {
      setLocalError(
        "Ukuran KHUSUS tidak perlu dimasukkan ke daftar ukuran baku; sistem mengizinkannya otomatis bila produk memiliki spesifikasi KHUSUS.",
      );
      return;
    }

    if (sizes.some((item) => item.toUpperCase() === normalized)) {
      setLocalError(`Ukuran "${normalized}" sudah ada dalam daftar.`);
      return;
    }

    if (sizes.length >= 20) {
      setLocalError("Maksimal 20 ukuran baku per kategori.");
      return;
    }

    onChange([...sizes, normalized]);
    setDraftSize("");
  }

  function handleMove(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= sizes.length) return;
    onChange(reorderList(sizes, index, target));
  }

  function handleRemove(index: number) {
    onChange(sizes.filter((_, idx) => idx !== index));
  }

  const displayedError = localError ?? error;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-ink">Ukuran baku terurut ({sizes.length})</p>
        <span className="text-xs text-muted">
          Urutan ini dipakai pada formulir pesanan &amp; SPK
        </span>
      </div>

      {sizes.length === 0 ? (
        <p className="rounded-[var(--radius-control)] border border-dashed border-line-strong bg-canvas px-3.5 py-3 text-sm text-muted">
          Belum ada ukuran baku. Tambahkan minimal satu ukuran di bawah.
        </p>
      ) : (
        <ol className="space-y-2" data-testid={`${idPrefix}-size-list`}>
          {sizes.map((size, index) => (
            <li
              key={`${size}-${index}`}
              data-testid={`${idPrefix}-size-item-${size}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2"
            >
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-control)] bg-steel-100 text-xs font-bold tabular-nums text-steel-700">
                  {index + 1}
                </span>
                <span className="text-sm font-semibold text-ink">{size}</span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() => handleMove(index, -1)}
                  aria-label={`Geser ukuran ${size} ke atas`}
                  className="inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-[var(--radius-control)] border border-line-strong bg-surface text-steel-700 transition-colors hover:bg-steel-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={index === sizes.length - 1}
                  onClick={() => handleMove(index, 1)}
                  aria-label={`Geser ukuran ${size} ke bawah`}
                  className="inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-[var(--radius-control)] border border-line-strong bg-surface text-steel-700 transition-colors hover:bg-steel-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => handleRemove(index)}
                  aria-label={`Hapus ukuran ${size}`}
                  className="inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-[var(--radius-control)] border border-danger-fg/30 bg-danger-bg text-danger-fg transition-colors hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label
            htmlFor={`${idPrefix}-new-size`}
            className="mb-1.5 block text-xs font-semibold text-ink"
          >
            Tambah ukuran baku
          </label>
          <input
            id={`${idPrefix}-new-size`}
            type="text"
            value={draftSize}
            placeholder="Mis. XS, 4XL, atau 5XL"
            onChange={(e) => {
              setDraftSize(e.target.value);
              if (localError) setLocalError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddSize();
              }
            }}
            className="min-h-12 w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3.5 py-2.5 text-base text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700"
          />
        </div>
        <Button type="button" variant="secondary" onClick={handleAddSize}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Tambah Ukuran</span>
        </Button>
      </div>

      {displayedError ? (
        <p role="alert" className="flex items-start gap-1.5 text-xs font-medium text-danger-fg">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{displayedError}</span>
        </p>
      ) : null}

      <div className="flex items-start gap-2 rounded-[var(--radius-control)] border border-steel-200 bg-steel-50 px-3.5 py-2.5 text-xs leading-5 text-steel-700">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{MESSAGES.master.specialSizeExplanation}</span>
      </div>
    </div>
  );
}
