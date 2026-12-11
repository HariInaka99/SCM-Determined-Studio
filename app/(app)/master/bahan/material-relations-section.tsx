"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeftRight, Layers, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { angka } from "@/lib/format";
import {
  MATERIAL_KIND_META,
  parseDecimalQty,
  type MaterialKind,
} from "@/lib/validation/master";
import {
  addMaterialAlternativeAction,
  removeConsumptionRuleAction,
  removeMaterialAlternativeAction,
  upsertConsumptionRuleAction,
} from "@/app/(app)/master/bahan/actions";

export type MaterialSummaryItem = {
  id: string;
  name: string;
  kind: MaterialKind;
  unit: string;
  min_stock: number;
  track_per_order: boolean;
  blocks_acceptance: boolean;
  is_active: boolean;
  notes: string | null;
};

export type MaterialAlternativeView = {
  material_id: string;
  alternative_id: string;
  note: string | null;
};

export type ProductOptionForRule = {
  id: string;
  name: string;
  category_name: string;
  is_active: boolean;
};

export type ConsumptionRuleView = {
  product_id: string;
  material_id: string;
  qty_per_unit: number;
};

type MaterialRelationsSectionProps = {
  materials: MaterialSummaryItem[];
  alternatives: MaterialAlternativeView[];
  products: ProductOptionForRule[];
  consumptionRules: ConsumptionRuleView[];
};

export function MaterialRelationsSection({
  materials,
  alternatives,
  products,
  consumptionRules,
}: MaterialRelationsSectionProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [isPending, startTransition] = useTransition();

  const materialById = useMemo(
    () => new Map(materials.map((m) => [m.id, m])),
    [materials],
  );
  const productById = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products],
  );

  // Bahan pengganti state
  const [primaryMaterialId, setPrimaryMaterialId] = useState("");
  const [altMaterialId, setAltMaterialId] = useState("");
  const [altNote, setAltNote] = useState("");
  const [altBidirectional, setAltBidirectional] = useState(true);
  const [altError, setAltError] = useState<string | null>(null);

  // Aturan konsumsi non-kain state
  const [ruleProductId, setRuleProductId] = useState("");
  const [ruleMaterialId, setRuleMaterialId] = useState("");
  const [ruleQtyInput, setRuleQtyInput] = useState("");
  const [ruleError, setRuleError] = useState<string | null>(null);

  const nonFabricMaterials = useMemo(
    () => materials.filter((m) => m.kind !== "fabric"),
    [materials],
  );

  const selectedRuleMaterial = ruleMaterialId ? materialById.get(ruleMaterialId) : undefined;

  const primaryMaterialOptions = useMemo(
    () =>
      materials.map((m) => ({
        value: m.id,
        label: `${m.name} (${MATERIAL_KIND_META[m.kind].shortLabel})`,
      })),
    [materials],
  );

  const substituteMaterialOptions = useMemo(
    () =>
      materials
        .filter((m) => m.id !== primaryMaterialId)
        .map((m) => ({
          value: m.id,
          label: `${m.name} (${MATERIAL_KIND_META[m.kind].shortLabel})`,
        })),
    [materials, primaryMaterialId],
  );

  const productOptions = useMemo(
    () =>
      products.map((p) => ({
        value: p.id,
        label: `${p.name} — ${p.category_name}${p.is_active ? "" : " (Nonaktif)"}`,
      })),
    [products],
  );

  const nonFabricOptions = useMemo(
    () =>
      nonFabricMaterials.map((m) => ({
        value: m.id,
        label: `${m.name} (${m.unit})${m.track_per_order ? "" : " · Tidak dilacak per pesanan"}`,
      })),
    [nonFabricMaterials],
  );

  function handleAddAlternative(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAltError(null);

    if (!primaryMaterialId || !altMaterialId) {
      setAltError("Pilih bahan utama dan bahan penggantinya terlebih dahulu.");
      return;
    }
    if (primaryMaterialId === altMaterialId) {
      setAltError("Bahan pengganti harus berbeda dari bahan utama.");
      return;
    }

    startTransition(async () => {
      const res = await addMaterialAlternativeAction({
        material_id: primaryMaterialId,
        alternative_id: altMaterialId,
        note: altNote,
        bidirectional: altBidirectional,
      });

      if (!res.ok) {
        setAltError(res.message);
        notify({ variant: "error", title: "Gagal menyimpan pengganti", description: res.message });
        return;
      }

      setAltMaterialId("");
      setAltNote("");
      notify({ variant: "success", title: "Pengganti tersimpan", description: res.message });
      router.refresh();
    });
  }

  function handleRemoveAlternative(material_id: string, alternative_id: string) {
    startTransition(async () => {
      const res = await removeMaterialAlternativeAction({ material_id, alternative_id });
      if (!res.ok) {
        notify({ variant: "error", title: "Gagal menghapus pengganti", description: res.message });
        return;
      }
      notify({ variant: "success", title: "Pengganti dihapus", description: res.message });
      router.refresh();
    });
  }

  function handleSaveConsumptionRule(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRuleError(null);

    if (!ruleProductId || !ruleMaterialId) {
      setRuleError("Pilih produk dan bahan non-kain terlebih dahulu.");
      return;
    }

    const parsedQty = parseDecimalQty(ruleQtyInput, {
      allowZero: false,
      fieldLabel: "Jumlah per potong",
    });
    if (parsedQty.kind !== "valid") {
      setRuleError(
        parsedQty.kind === "empty"
          ? "Jumlah per potong wajib diisi."
          : parsedQty.message,
      );
      return;
    }

    startTransition(async () => {
      const res = await upsertConsumptionRuleAction({
        product_id: ruleProductId,
        material_id: ruleMaterialId,
        qty_per_unit: parsedQty.value,
      });

      if (!res.ok) {
        setRuleError(res.message);
        notify({ variant: "error", title: "Gagal menyimpan aturan", description: res.message });
        return;
      }

      setRuleQtyInput("");
      notify({ variant: "success", title: "Aturan tersimpan", description: res.message });
      router.refresh();
    });
  }

  function handleRemoveConsumptionRule(product_id: string, material_id: string) {
    startTransition(async () => {
      const res = await removeConsumptionRuleAction({ product_id, material_id });
      if (!res.ok) {
        notify({ variant: "error", title: "Gagal menghapus aturan", description: res.message });
        return;
      }
      notify({ variant: "success", title: "Aturan dihapus", description: res.message });
      router.refresh();
    });
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <Card data-testid="material-alternatives-card">
        <CardHeader
          title="Bahan Pengganti (Alternatif)"
          description="Ditampilkan pada panel kekurangan stok saat menerima pesanan agar admin bisa menawarkan alternatif kain atau warna."
          action={<Badge variant="steel">{alternatives.length} pasangan</Badge>}
        />
        <CardBody className="space-y-4">
          {materials.length < 2 ? (
            <EmptyState
              icon={<ArrowLeftRight className="h-5 w-5" aria-hidden="true" />}
              title="Minimal butuh 2 bahan"
              description="Tambahkan sedikitnya dua bahan baku terlebih dahulu sebelum memasangkan bahan pengganti."
            />
          ) : (
            <form onSubmit={handleAddAlternative} className="space-y-3" noValidate>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field.Select
                  id="alt-primary-material"
                  name="material_id"
                  label="Bahan utama"
                  required
                  placeholder="Pilih bahan utama..."
                  options={primaryMaterialOptions}
                  value={primaryMaterialId}
                  onChange={(e) => {
                    setPrimaryMaterialId(e.target.value);
                    setAltError(null);
                  }}
                  disabled={isPending}
                />

                <Field.Select
                  id="alt-substitute-material"
                  name="alternative_id"
                  label="Bahan pengganti"
                  required
                  placeholder="Pilih bahan pengganti..."
                  options={substituteMaterialOptions}
                  value={altMaterialId}
                  onChange={(e) => {
                    setAltMaterialId(e.target.value);
                    setAltError(null);
                  }}
                  disabled={isPending}
                />
              </div>

              <Field.Text
                id="alt-note"
                label="Catatan alternatif (opsional)"
                hint="Contoh: Gramasi setara, warna sedikit lebih gelap."
                value={altNote}
                onChange={(e) => setAltNote(e.target.value)}
                placeholder="Catatan untuk admin saat menawarkan alternatif"
                maxLength={200}
                disabled={isPending}
              />

              <label
                htmlFor="alt-bidirectional"
                className="flex min-h-12 cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border border-line bg-steel-50 px-3.5 py-2.5 text-sm text-ink"
              >
                <input
                  id="alt-bidirectional"
                  type="checkbox"
                  checked={altBidirectional}
                  onChange={(e) => setAltBidirectional(e.target.checked)}
                  className="h-5 w-5 accent-violet-700"
                  disabled={isPending}
                />
                <span>Berlaku dua arah (saling menggantikan saat salah satu habis)</span>
              </label>

              {altError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-[var(--radius-control)] border border-danger-fg/40 bg-danger-bg px-3 py-2.5 text-sm text-danger-fg"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{altError}</span>
                </div>
              ) : null}

              <Button type="submit" variant="primary" disabled={isPending}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Tambah Pasangan Pengganti
              </Button>
            </form>
          )}

          {alternatives.length > 0 ? (
            <ul
              data-testid="material-alternatives-list"
              className="divide-y divide-line rounded-[var(--radius-card)] border border-line"
            >
              {alternatives.map((item) => {
                const primary = materialById.get(item.material_id);
                const sub = materialById.get(item.alternative_id);
                return (
                  <li
                    key={`${item.material_id}-${item.alternative_id}`}
                    className="flex flex-col gap-2 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-semibold text-ink">
                        {primary?.name ?? "Bahan tidak ditemukan"}{" "}
                        <span className="font-normal text-muted">→</span>{" "}
                        {sub?.name ?? "Pengganti tidak ditemukan"}
                      </p>
                      {item.note ? <p className="text-xs text-muted">{item.note}</p> : null}
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={isPending}
                      onClick={() =>
                        handleRemoveAlternative(item.material_id, item.alternative_id)
                      }
                      aria-label={`Hapus pengganti ${sub?.name ?? ""} untuk ${primary?.name ?? ""}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      Hapus
                    </Button>
                  </li>
                );
              })}
            </ul>
          ) : materials.length >= 2 ? (
            <p className="text-sm text-muted">
              Belum ada pasangan bahan pengganti yang didaftarkan.
            </p>
          ) : null}
        </CardBody>
      </Card>

      <Card data-testid="consumption-rules-card">
        <CardHeader
          title="Aturan Konsumsi Non-Kain per Produk"
          description="Bahan selain kain yang ikut dicadangkan per potong pesanan (mis. 7 kancing atau 1 emblem per PDH). Kebutuhan kain tetap diatur di Master Produk."
          action={<Badge variant="violet">{consumptionRules.length} aturan</Badge>}
        />
        <CardBody className="space-y-4">
          {products.length === 0 || nonFabricMaterials.length === 0 ? (
            <EmptyState
              icon={<Layers className="h-5 w-5" aria-hidden="true" />}
              title="Belum siap menambahkan aturan konsumsi"
              description={
                products.length === 0
                  ? "Tambahkan produk di Master Produk terlebih dahulu sebelum mengatur kebutuhan aksesori per potong."
                  : "Tambahkan minimal satu bahan non-kain (mis. aksesori seperti kancing atau emblem) terlebih dahulu."
              }
            />
          ) : (
            <form onSubmit={handleSaveConsumptionRule} className="space-y-3" noValidate>
              <Field.Select
                id="rule-product"
                name="product_id"
                label="Produk"
                required
                placeholder="Pilih produk..."
                options={productOptions}
                value={ruleProductId}
                onChange={(e) => {
                  setRuleProductId(e.target.value);
                  setRuleError(null);
                }}
                disabled={isPending}
              />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field.Select
                  id="rule-material"
                  name="material_id"
                  label="Bahan non-kain"
                  required
                  placeholder="Pilih bahan non-kain..."
                  options={nonFabricOptions}
                  value={ruleMaterialId}
                  onChange={(e) => {
                    setRuleMaterialId(e.target.value);
                    setRuleError(null);
                  }}
                  disabled={isPending}
                />

                <Field.Text
                  id="rule-qty"
                  name="qty_per_unit"
                  label={`Jumlah per potong${selectedRuleMaterial ? ` (${selectedRuleMaterial.unit})` : ""}`}
                  required
                  hint="Boleh desimal koma/titik, contoh 7 atau 1,5."
                  inputMode="decimal"
                  value={ruleQtyInput}
                  onChange={(e) => {
                    setRuleQtyInput(e.target.value);
                    setRuleError(null);
                  }}
                  placeholder="Contoh: 7"
                  disabled={isPending}
                />
              </div>

              {selectedRuleMaterial && !selectedRuleMaterial.track_per_order ? (
                <div
                  role="status"
                  className="rounded-[var(--radius-control)] border border-steel-700/40 bg-steel-100 px-3 py-2.5 text-xs text-ink"
                >
                  Bahan <strong>{selectedRuleMaterial.name}</strong> saat ini tidak dilacak per
                  pesanan. Aturan tetap dapat disimpan, tetapi tidak akan ikut dicadangkan otomatis
                  sebelum opsi <strong>Dilacak per pesanan</strong> diaktifkan.
                </div>
              ) : null}

              {ruleError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-[var(--radius-control)] border border-danger-fg/40 bg-danger-bg px-3 py-2.5 text-sm text-danger-fg"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{ruleError}</span>
                </div>
              ) : null}

              <Button type="submit" variant="primary" disabled={isPending}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Simpan Aturan Konsumsi
              </Button>
            </form>
          )}

          {consumptionRules.length > 0 ? (
            <ul
              data-testid="consumption-rules-list"
              className="divide-y divide-line rounded-[var(--radius-card)] border border-line"
            >
              {consumptionRules.map((rule) => {
                const product = productById.get(rule.product_id);
                const mat = materialById.get(rule.material_id);
                return (
                  <li
                    key={`${rule.product_id}-${rule.material_id}`}
                    className="flex flex-col gap-2 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-semibold text-ink">
                        {product?.name ?? "Produk tidak ditemukan"}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                        <span className="font-mono text-ink">
                          {angka(rule.qty_per_unit)} {mat?.unit ?? ""} / potong
                        </span>
                        <span>· {mat?.name ?? "Bahan tidak ditemukan"}</span>
                        {mat && !mat.track_per_order ? (
                          <Badge variant="warning">Belum dilacak per pesanan</Badge>
                        ) : null}
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={isPending}
                      onClick={() =>
                        handleRemoveConsumptionRule(rule.product_id, rule.material_id)
                      }
                      aria-label={`Hapus aturan ${mat?.name ?? ""} untuk ${product?.name ?? ""}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      Hapus
                    </Button>
                  </li>
                );
              })}
            </ul>
          ) : products.length > 0 && nonFabricMaterials.length > 0 ? (
            <p className="text-sm text-muted">
              Belum ada aturan konsumsi non-kain yang ditambahkan.
            </p>
          ) : null}
        </CardBody>
      </Card>
    </div>
  );
}
