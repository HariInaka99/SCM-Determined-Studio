"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Info,
  Package,
  Pencil,
  Plus,
  Save,
  Search,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { angka } from "@/lib/format";
import { MESSAGES } from "@/lib/messages";
import {
  createMaterialSchema,
  MATERIAL_KIND_META,
  MATERIAL_KIND_VALUES,
  parseDecimalQty,
  updateMaterialSchema,
  type MaterialKind,
} from "@/lib/validation/master";
import {
  createMaterialAction,
  updateMaterialAction,
} from "@/app/(app)/master/bahan/actions";
import {
  MaterialRelationsSection,
  type ConsumptionRuleView,
  type MaterialAlternativeView,
  type MaterialSummaryItem,
  type ProductOptionForRule,
} from "@/app/(app)/master/bahan/material-relations-section";

type MaterialFormDraft = {
  name: string;
  kind: MaterialKind;
  unit: string;
  min_stock: string;
  track_per_order: boolean;
  blocks_acceptance: boolean;
  is_active: boolean;
  notes: string;
};

type TrackingFilter = "all" | "tracked" | "min_only";

const FILTER_CONTROL_CLASS =
  "min-h-12 w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3.5 text-sm text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700";

function buildDefaultDraft(kind: MaterialKind = "fabric"): MaterialFormDraft {
  const meta = MATERIAL_KIND_META[kind];
  return {
    name: "",
    kind,
    unit: meta.suggestedUnit,
    min_stock: "0",
    track_per_order: meta.defaultTrackPerOrder,
    blocks_acceptance: meta.defaultBlocksAcceptance,
    is_active: true,
    notes: "",
  };
}

function buildEditDraft(material: MaterialSummaryItem): MaterialFormDraft {
  return {
    name: material.name,
    kind: material.kind,
    unit: material.unit,
    min_stock: String(material.min_stock).replace(".", ","),
    track_per_order: material.track_per_order,
    blocks_acceptance: material.blocks_acceptance,
    is_active: material.is_active,
    notes: material.notes ?? "",
  };
}

function slugTestId(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const KIND_SELECT_OPTIONS = MATERIAL_KIND_VALUES.map((kind) => ({
  value: kind,
  label: MATERIAL_KIND_META[kind].label,
}));

type MaterialsClientProps = {
  materials: MaterialSummaryItem[];
  alternatives: MaterialAlternativeView[];
  products: ProductOptionForRule[];
  consumptionRules: ConsumptionRuleView[];
};

export function MaterialsClient({
  materials,
  alternatives,
  products,
  consumptionRules,
}: MaterialsClientProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [isPending, startTransition] = useTransition();

  const [kindFilter, setKindFilter] = useState<"all" | MaterialKind>("all");
  const [trackingFilter, setTrackingFilter] = useState<TrackingFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Form tambah bahan
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createDraft, setCreateDraft] = useState<MaterialFormDraft>(() =>
    buildDefaultDraft("fabric"),
  );
  const [createErrors, setCreateErrors] = useState<Record<string, string>>({});

  // Form ubah bahan inline
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<MaterialFormDraft | null>(null);
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});

  const alternativesCountByMaterial = useMemo(() => {
    const counts = new Map<string, number>();
    for (const alt of alternatives) {
      counts.set(alt.material_id, (counts.get(alt.material_id) ?? 0) + 1);
    }
    return counts;
  }, [alternatives]);

  const rulesCountByMaterial = useMemo(() => {
    const counts = new Map<string, number>();
    for (const rule of consumptionRules) {
      counts.set(rule.material_id, (counts.get(rule.material_id) ?? 0) + 1);
    }
    return counts;
  }, [consumptionRules]);

  const filteredMaterials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return materials.filter((item) => {
      if (kindFilter !== "all" && item.kind !== kindFilter) return false;
      if (trackingFilter === "tracked" && !item.track_per_order) return false;
      if (trackingFilter === "min_only" && item.track_per_order) return false;
      if (q) {
        const hay = `${item.name} ${item.unit} ${item.notes ?? ""} ${MATERIAL_KIND_META[item.kind].label}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [materials, kindFilter, trackingFilter, searchQuery]);

  function handleCreateKindChange(nextKind: MaterialKind) {
    const prevMeta = MATERIAL_KIND_META[createDraft.kind];
    const nextMeta = MATERIAL_KIND_META[nextKind];
    setCreateDraft((prev) => ({
      ...prev,
      kind: nextKind,
      unit:
        !prev.unit.trim() || prev.unit === prevMeta.suggestedUnit
          ? nextMeta.suggestedUnit
          : prev.unit,
      track_per_order: nextMeta.defaultTrackPerOrder,
      blocks_acceptance: nextMeta.defaultBlocksAcceptance,
    }));
    setCreateErrors((prev) => ({ ...prev, kind: "", blocks_acceptance: "" }));
  }

  function handleCreateSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateErrors({});

    const parsedMin = parseDecimalQty(createDraft.min_stock, {
      allowZero: true,
      fieldLabel: "Batas minimum stok",
    });
    if (parsedMin.kind !== "valid") {
      setCreateErrors({
        min_stock:
          parsedMin.kind === "empty"
            ? "Batas minimum stok wajib diisi (isi 0 bila belum ditentukan)."
            : parsedMin.message,
      });
      return;
    }

    const payload = {
      name: createDraft.name,
      kind: createDraft.kind,
      unit: createDraft.unit,
      min_stock: parsedMin.value,
      track_per_order: createDraft.track_per_order,
      blocks_acceptance: createDraft.track_per_order ? createDraft.blocks_acceptance : false,
      is_active: createDraft.is_active,
      notes: createDraft.notes,
    };

    const checked = createMaterialSchema.safeParse(payload);
    if (!checked.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of checked.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setCreateErrors(nextErrors);
      return;
    }

    startTransition(async () => {
      const res = await createMaterialAction(checked.data);
      if (!res.ok) {
        setCreateErrors(res.fieldErrors ?? { form: res.message });
        notify({ variant: "error", title: "Gagal menambah bahan", description: res.message });
        return;
      }

      setShowCreateForm(false);
      setCreateDraft(buildDefaultDraft("fabric"));
      setCreateErrors({});
      notify({ variant: "success", title: "Bahan ditambahkan", description: res.message });
      router.refresh();
    });
  }

  function startEdit(material: MaterialSummaryItem) {
    setEditingId(material.id);
    setEditDraft(buildEditDraft(material));
    setEditErrors({});
  }

  function cancelEdit() {
    setEditingId(null);
    setEditDraft(null);
    setEditErrors({});
  }

  function handleEditSubmit(event: React.FormEvent<HTMLFormElement>, materialId: string) {
    event.preventDefault();
    if (!editDraft) return;
    setEditErrors({});

    const parsedMin = parseDecimalQty(editDraft.min_stock, {
      allowZero: true,
      fieldLabel: "Batas minimum stok",
    });
    if (parsedMin.kind !== "valid") {
      setEditErrors({
        min_stock:
          parsedMin.kind === "empty"
            ? "Batas minimum stok wajib diisi (isi 0 bila belum ditentukan)."
            : parsedMin.message,
      });
      return;
    }

    const payload = {
      id: materialId,
      name: editDraft.name,
      kind: editDraft.kind,
      unit: editDraft.unit,
      min_stock: parsedMin.value,
      track_per_order: editDraft.track_per_order,
      blocks_acceptance: editDraft.track_per_order ? editDraft.blocks_acceptance : false,
      is_active: editDraft.is_active,
      notes: editDraft.notes,
    };

    const checked = updateMaterialSchema.safeParse(payload);
    if (!checked.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of checked.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setEditErrors(nextErrors);
      return;
    }

    startTransition(async () => {
      const res = await updateMaterialAction(checked.data);
      if (!res.ok) {
        setEditErrors(res.fieldErrors ?? { form: res.message });
        notify({ variant: "error", title: "Gagal menyimpan bahan", description: res.message });
        return;
      }

      cancelEdit();
      notify({ variant: "success", title: "Bahan diperbarui", description: res.message });
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      {/* Panduan bahasa usaha untuk dua pengaturan penting */}
      <Card data-testid="material-policy-guide">
        <CardBody className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-violet-100 text-violet-700">
              <Info className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-ink">
                Arti &ldquo;Dilacak per pesanan&rdquo;
              </p>
              <p className="text-xs leading-relaxed text-muted">
                {MESSAGES.master.materialTrackPerOrderHelp}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-orchid-100 text-orchid-700">
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-ink">
                Arti &ldquo;Memblokir penerimaan pesanan&rdquo;
              </p>
              <p className="text-xs leading-relaxed text-muted">
                {MESSAGES.master.materialBlocksAcceptanceHelp}
              </p>
            </div>
          </div>
        </CardBody>
      </Card>

      {/* Baris kontrol filter + tombol Tambah Bahan */}
      <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <label htmlFor="filter-material-search" className="text-xs font-medium text-muted">
              Cari bahan
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="filter-material-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Nama bahan, satuan, catatan..."
                className={`${FILTER_CONTROL_CLASS} pl-9`}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="filter-material-kind" className="text-xs font-medium text-muted">
              Jenis bahan
            </label>
            <select
              id="filter-material-kind"
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value as "all" | MaterialKind)}
              className={FILTER_CONTROL_CLASS}
            >
              <option value="all">Semua jenis ({materials.length})</option>
              {MATERIAL_KIND_VALUES.map((kind) => (
                <option key={kind} value={kind}>
                  {MATERIAL_KIND_META[kind].label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="filter-material-tracking" className="text-xs font-medium text-muted">
              Mode pelacakan
            </label>
            <select
              id="filter-material-tracking"
              value={trackingFilter}
              onChange={(e) => setTrackingFilter(e.target.value as TrackingFilter)}
              className={FILTER_CONTROL_CLASS}
            >
              <option value="all">Semua mode</option>
              <option value="tracked">Dilacak per pesanan</option>
              <option value="min_only">Batas minimum &amp; opname saja</option>
            </select>
          </div>
        </div>

        <Button
          type="button"
          variant="primary"
          onClick={() => {
            setShowCreateForm((prev) => !prev);
            setCreateErrors({});
          }}
        >
          {showCreateForm ? (
            <>
              <X className="h-4 w-4" aria-hidden="true" />
              Tutup Formulir
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah Bahan
            </>
          )}
        </Button>
      </div>

      {/* Formulir Tambah Bahan */}
      {showCreateForm ? (
        <Card data-testid="create-material-card">
          <CardHeader
            title="Tambah Bahan Baku Baru"
            description="Isi data bahan sesuai catatan stok nyata studio. Pengaturan pelacakan otomatis menyesuaikan jenis bahan dan tetap bisa Anda ubah."
          />
          <CardBody>
            <form onSubmit={handleCreateSubmit} className="space-y-4" noValidate>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field.Text
                  id="create-material-name"
                  name="name"
                  label="Nama bahan"
                  required
                  value={createDraft.name}
                  onChange={(e) => {
                    setCreateDraft((prev) => ({ ...prev, name: e.target.value }));
                    setCreateErrors((prev) => ({ ...prev, name: "" }));
                  }}
                  placeholder="Contoh: Cotton Combed 30s Hitam"
                  maxLength={120}
                  error={createErrors.name}
                  disabled={isPending}
                />

                <Field.Select
                  id="create-material-kind"
                  name="kind"
                  label="Jenis bahan"
                  required
                  options={KIND_SELECT_OPTIONS}
                  value={createDraft.kind}
                  onChange={(e) => handleCreateKindChange(e.target.value as MaterialKind)}
                  hint={MATERIAL_KIND_META[createDraft.kind].usageHint}
                  error={createErrors.kind}
                  disabled={isPending}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field.Text
                  id="create-material-unit"
                  name="unit"
                  label="Satuan stok"
                  required
                  hint="Mis. meter, pcs, kg, lembar, roll."
                  value={createDraft.unit}
                  onChange={(e) => {
                    setCreateDraft((prev) => ({ ...prev, unit: e.target.value }));
                    setCreateErrors((prev) => ({ ...prev, unit: "" }));
                  }}
                  maxLength={30}
                  error={createErrors.unit}
                  disabled={isPending}
                />

                <Field.Text
                  id="create-material-min-stock"
                  name="min_stock"
                  label={`Batas minimum stok (${createDraft.unit || "satuan"})`}
                  required
                  hint="Peringatan stok rendah muncul bila stok utama berada di bawah angka ini."
                  inputMode="decimal"
                  value={createDraft.min_stock}
                  onChange={(e) => {
                    setCreateDraft((prev) => ({ ...prev, min_stock: e.target.value }));
                    setCreateErrors((prev) => ({ ...prev, min_stock: "" }));
                  }}
                  placeholder="Contoh: 20 atau 2,5"
                  error={createErrors.min_stock}
                  disabled={isPending}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <label
                  htmlFor="create-material-track"
                  className="flex min-h-12 cursor-pointer items-start gap-3 rounded-[var(--radius-control)] border border-line bg-steel-50 px-3.5 py-3"
                >
                  <input
                    id="create-material-track"
                    name="track_per_order"
                    type="checkbox"
                    checked={createDraft.track_per_order}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setCreateDraft((prev) => ({
                        ...prev,
                        track_per_order: checked,
                        blocks_acceptance: checked ? prev.blocks_acceptance : false,
                      }));
                      setCreateErrors((prev) => ({ ...prev, blocks_acceptance: "" }));
                    }}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-violet-700"
                    disabled={isPending}
                  />
                  <span className="space-y-0.5">
                    <span className="block text-sm font-semibold text-ink">
                      Dilacak per pesanan
                    </span>
                    <span className="block text-xs text-muted">
                      Stok dicadangkan saat pesanan diterima dan dikeluarkan saat pemotongan.
                    </span>
                  </span>
                </label>

                <label
                  htmlFor="create-material-blocks"
                  className={`flex min-h-12 items-start gap-3 rounded-[var(--radius-control)] border border-line bg-steel-50 px-3.5 py-3 ${
                    createDraft.track_per_order ? "cursor-pointer" : "cursor-not-allowed opacity-70"
                  }`}
                >
                  <input
                    id="create-material-blocks"
                    name="blocks_acceptance"
                    type="checkbox"
                    checked={createDraft.track_per_order && createDraft.blocks_acceptance}
                    onChange={(e) => {
                      setCreateDraft((prev) => ({
                        ...prev,
                        blocks_acceptance: e.target.checked,
                      }));
                      setCreateErrors((prev) => ({ ...prev, blocks_acceptance: "" }));
                    }}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-violet-700"
                    disabled={isPending || !createDraft.track_per_order}
                  />
                  <span className="space-y-0.5">
                    <span className="block text-sm font-semibold text-ink">
                      Memblokir penerimaan pesanan
                    </span>
                    <span className="block text-xs text-muted">
                      {createDraft.track_per_order
                        ? "Tombol Terima Pesanan dikunci jika stok kurang (butuh ganti bahan atau override pemilik)."
                        : "Aktifkan 'Dilacak per pesanan' terlebih dahulu agar bahan dapat memblokir penerimaan."}
                    </span>
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field.Text
                  id="create-material-notes"
                  name="notes"
                  label="Catatan bahan (opsional)"
                  value={createDraft.notes}
                  onChange={(e) =>
                    setCreateDraft((prev) => ({ ...prev, notes: e.target.value }))
                  }
                  placeholder="Supplier utama, gramasi, atau catatan penyimpanan"
                  maxLength={500}
                  error={createErrors.notes}
                  disabled={isPending}
                />

                <div className="flex items-end">
                  <label
                    htmlFor="create-material-active"
                    className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border border-line bg-steel-50 px-3.5 py-2.5 text-sm text-ink"
                  >
                    <input
                      id="create-material-active"
                      name="is_active"
                      type="checkbox"
                      checked={createDraft.is_active}
                      onChange={(e) =>
                        setCreateDraft((prev) => ({ ...prev, is_active: e.target.checked }))
                      }
                      className="h-5 w-5 accent-violet-700"
                      disabled={isPending}
                    />
                    <span>Bahan aktif (dapat dipilih pada pesanan &amp; catatan stok)</span>
                  </label>
                </div>
              </div>

              {createErrors.form ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-[var(--radius-control)] border border-danger-fg/40 bg-danger-bg px-3 py-2.5 text-sm text-danger-fg"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{createErrors.form}</span>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" variant="primary" disabled={isPending}>
                  <Save className="h-4 w-4" aria-hidden="true" />
                  Simpan Bahan Baru
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={isPending}
                  onClick={() => {
                    setShowCreateForm(false);
                    setCreateErrors({});
                  }}
                >
                  Batal
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>
      ) : null}

      {/* Daftar Bahan Baku */}
      {filteredMaterials.length === 0 ? (
        <Card>
          <CardBody>
            <EmptyState
              icon={<Package className="h-5 w-5" aria-hidden="true" />}
              title={materials.length === 0 ? "Belum ada bahan baku" : "Tidak ada bahan yang cocok"}
              description={
                materials.length === 0
                  ? "Tambahkan kain, aksesori (kancing, emblem), tinta, atau bahan lain yang dipakai di Determined Studio."
                  : "Ubah kata kunci pencarian atau filter jenis/pelacakan untuk melihat bahan lain."
              }
              action={
                materials.length === 0 ? (
                  <Button type="button" variant="primary" onClick={() => setShowCreateForm(true)}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Tambah Bahan Pertama
                  </Button>
                ) : undefined
              }
            />
          </CardBody>
        </Card>
      ) : (
        <div className="space-y-3" data-testid="materials-list">
          {filteredMaterials.map((material) => {
            const isEditing = editingId === material.id && editDraft !== null;
            const kindMeta = MATERIAL_KIND_META[material.kind];
            const altCount = alternativesCountByMaterial.get(material.id) ?? 0;
            const ruleCount = rulesCountByMaterial.get(material.id) ?? 0;
            const cardId = slugTestId(material.name);

            return (
              <Card key={material.id} data-testid={`material-card-${cardId}`}>
                <CardBody className="space-y-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-semibold text-ink">{material.name}</h2>
                        <Badge variant="steel">{kindMeta.shortLabel}</Badge>
                        {material.track_per_order ? (
                          <Badge variant="violet">Dilacak per pesanan</Badge>
                        ) : (
                          <Badge variant="neutral">Opname &amp; batas minimum</Badge>
                        )}
                        {material.blocks_acceptance ? (
                          <Badge variant="orchid">Memblokir penerimaan</Badge>
                        ) : (
                          <Badge variant="neutral">Tidak memblokir</Badge>
                        )}
                        {!material.is_active ? <Badge variant="warning">Nonaktif</Badge> : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                        <span>
                          Satuan: <strong className="text-ink">{material.unit}</strong>
                        </span>
                        <span>
                          Batas minimum:{" "}
                          <strong className="font-mono text-ink">
                            {angka(material.min_stock)} {material.unit}
                          </strong>
                        </span>
                        {altCount > 0 ? <span>{altCount} bahan pengganti</span> : null}
                        {ruleCount > 0 ? <span>{ruleCount} aturan produk</span> : null}
                      </div>

                      {material.notes ? (
                        <p className="text-xs text-muted">{material.notes}</p>
                      ) : null}
                    </div>

                    {!isEditing ? (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => startEdit(material)}
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                        Ubah
                      </Button>
                    ) : null}
                  </div>

                  {isEditing && editDraft ? (
                    <form
                      onSubmit={(e) => handleEditSubmit(e, material.id)}
                      className="space-y-4 border-t border-line pt-4"
                      noValidate
                    >
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field.Text
                          id={`edit-name-${material.id}`}
                          label="Nama bahan"
                          required
                          value={editDraft.name}
                          onChange={(e) =>
                            setEditDraft((prev) =>
                              prev ? { ...prev, name: e.target.value } : prev,
                            )
                          }
                          maxLength={120}
                          error={editErrors.name}
                          disabled={isPending}
                        />

                        <Field.Select
                          id={`edit-kind-${material.id}`}
                          label="Jenis bahan"
                          required
                          options={KIND_SELECT_OPTIONS}
                          value={editDraft.kind}
                          onChange={(e) =>
                            setEditDraft((prev) =>
                              prev ? { ...prev, kind: e.target.value as MaterialKind } : prev,
                            )
                          }
                          error={editErrors.kind}
                          disabled={isPending}
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field.Text
                          id={`edit-unit-${material.id}`}
                          label="Satuan stok"
                          required
                          value={editDraft.unit}
                          onChange={(e) =>
                            setEditDraft((prev) =>
                              prev ? { ...prev, unit: e.target.value } : prev,
                            )
                          }
                          maxLength={30}
                          error={editErrors.unit}
                          disabled={isPending}
                        />

                        <Field.Text
                          id={`edit-min-${material.id}`}
                          label={`Batas minimum stok (${editDraft.unit || "satuan"})`}
                          required
                          inputMode="decimal"
                          value={editDraft.min_stock}
                          onChange={(e) =>
                            setEditDraft((prev) =>
                              prev ? { ...prev, min_stock: e.target.value } : prev,
                            )
                          }
                          error={editErrors.min_stock}
                          disabled={isPending}
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        <label
                          htmlFor={`edit-track-${material.id}`}
                          className="flex min-h-12 cursor-pointer items-start gap-3 rounded-[var(--radius-control)] border border-line bg-steel-50 px-3.5 py-3"
                        >
                          <input
                            id={`edit-track-${material.id}`}
                            type="checkbox"
                            checked={editDraft.track_per_order}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setEditDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      track_per_order: checked,
                                      blocks_acceptance: checked ? prev.blocks_acceptance : false,
                                    }
                                  : prev,
                              );
                            }}
                            className="mt-0.5 h-5 w-5 shrink-0 accent-violet-700"
                            disabled={isPending}
                          />
                          <span className="space-y-0.5">
                            <span className="block text-sm font-semibold text-ink">
                              Dilacak per pesanan
                            </span>
                            <span className="block text-xs text-muted">
                              Dicadangkan saat pesanan diterima &amp; dikeluarkan saat pemotongan.
                            </span>
                          </span>
                        </label>

                        <label
                          htmlFor={`edit-blocks-${material.id}`}
                          className={`flex min-h-12 items-start gap-3 rounded-[var(--radius-control)] border border-line bg-steel-50 px-3.5 py-3 ${
                            editDraft.track_per_order
                              ? "cursor-pointer"
                              : "cursor-not-allowed opacity-70"
                          }`}
                        >
                          <input
                            id={`edit-blocks-${material.id}`}
                            type="checkbox"
                            checked={editDraft.track_per_order && editDraft.blocks_acceptance}
                            onChange={(e) =>
                              setEditDraft((prev) =>
                                prev ? { ...prev, blocks_acceptance: e.target.checked } : prev,
                              )
                            }
                            className="mt-0.5 h-5 w-5 shrink-0 accent-violet-700"
                            disabled={isPending || !editDraft.track_per_order}
                          />
                          <span className="space-y-0.5">
                            <span className="block text-sm font-semibold text-ink">
                              Memblokir penerimaan pesanan
                            </span>
                            <span className="block text-xs text-muted">
                              Mengunci tombol Terima Pesanan saat stok tidak mencukupi.
                            </span>
                          </span>
                        </label>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field.Text
                          id={`edit-notes-${material.id}`}
                          label="Catatan bahan (opsional)"
                          value={editDraft.notes}
                          onChange={(e) =>
                            setEditDraft((prev) =>
                              prev ? { ...prev, notes: e.target.value } : prev,
                            )
                          }
                          maxLength={500}
                          error={editErrors.notes}
                          disabled={isPending}
                        />

                        <div className="flex items-end">
                          <label
                            htmlFor={`edit-active-${material.id}`}
                            className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border border-line bg-steel-50 px-3.5 py-2.5 text-sm text-ink"
                          >
                            <input
                              id={`edit-active-${material.id}`}
                              type="checkbox"
                              checked={editDraft.is_active}
                              onChange={(e) =>
                                setEditDraft((prev) =>
                                  prev ? { ...prev, is_active: e.target.checked } : prev,
                                )
                              }
                              className="h-5 w-5 accent-violet-700"
                              disabled={isPending}
                            />
                            <span>Bahan aktif</span>
                          </label>
                        </div>
                      </div>

                      {editErrors.form ? (
                        <div
                          role="alert"
                          className="flex items-start gap-2 rounded-[var(--radius-control)] border border-danger-fg/40 bg-danger-bg px-3 py-2.5 text-sm text-danger-fg"
                        >
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>{editErrors.form}</span>
                        </div>
                      ) : null}

                      <div className="flex flex-wrap items-center gap-3">
                        <Button type="submit" variant="primary" disabled={isPending}>
                          <Save className="h-4 w-4" aria-hidden="true" />
                          Simpan Perubahan
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={isPending}
                          onClick={cancelEdit}
                        >
                          Batal
                        </Button>
                      </div>
                    </form>
                  ) : null}
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}

      {/* Bahan Pengganti & Aturan Konsumsi Non-Kain */}
      <MaterialRelationsSection
        materials={materials}
        alternatives={alternatives}
        products={products}
        consumptionRules={consumptionRules}
      />
    </div>
  );
}
