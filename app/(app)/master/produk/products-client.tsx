"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  Pencil,
  Plus,
  Ruler,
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
import { meter } from "@/lib/format";
import { MESSAGES } from "@/lib/messages";
import {
  computeProductReadiness,
  createProductSchema,
  parseFabricMeters,
  slugifyProductName,
  updateProductSchema,
  type ProductReadiness,
} from "@/lib/validation/master";
import { createProductAction, updateProductAction } from "@/app/(app)/master/produk/actions";
import {
  FabricSpecMatrixEditor,
  type SpecRowDraft,
} from "@/app/(app)/master/produk/fabric-spec-matrix-editor";

export type CategoryOptionItem = {
  id: string;
  name: string;
  slug: string;
  size_options: string[];
  supports_personalization: boolean;
  is_active: boolean;
};

export type ProductSpecView = {
  size: string;
  fabric_per_unit: number;
  note: string | null;
};

export type ProductListItem = {
  id: string;
  category_id: string;
  category_name: string;
  category_slug: string;
  category_size_options: string[];
  category_supports_personalization: boolean;
  name: string;
  slug: string;
  technique_notes: string | null;
  is_active: boolean;
  specs: ProductSpecView[];
  readiness: ProductReadiness;
};

type MatrixDraftState = {
  rows: Record<string, SpecRowDraft>;
  khususEnabled: boolean;
  khususMeters: string;
  khususNote: string;
};

type ProductEditDraft = {
  category_id: string;
  name: string;
  technique_notes: string;
  is_active: boolean;
  matrix: MatrixDraftState;
};

type ReadinessFilter = "all" | "unready" | "ready";

function formatMeterForInput(value: number): string {
  return String(value).replace(".", ",");
}

function buildEmptyMatrix(standardSizes: readonly string[]): MatrixDraftState {
  const rows: Record<string, SpecRowDraft> = {};
  for (const size of standardSizes) {
    rows[size] = { meters: "", note: "" };
  }
  return { rows, khususEnabled: false, khususMeters: "", khususNote: "" };
}

function buildMatrixFromSpecs(
  standardSizes: readonly string[],
  specs: readonly ProductSpecView[],
): MatrixDraftState {
  const bySize = new Map(specs.map((spec) => [spec.size.toUpperCase(), spec]));
  const rows: Record<string, SpecRowDraft> = {};

  for (const size of standardSizes) {
    const existing = bySize.get(size.toUpperCase());
    rows[size] = {
      meters: existing ? formatMeterForInput(existing.fabric_per_unit) : "",
      note: existing?.note ?? "",
    };
  }

  const khusus = bySize.get("KHUSUS");
  return {
    rows,
    khususEnabled: Boolean(khusus),
    khususMeters: khusus ? formatMeterForInput(khusus.fabric_per_unit) : "",
    khususNote: khusus?.note ?? "",
  };
}

function syncMatrixForCategory(
  prev: MatrixDraftState,
  nextSizes: readonly string[],
): MatrixDraftState {
  const rows: Record<string, SpecRowDraft> = {};
  for (const size of nextSizes) {
    rows[size] = prev.rows[size] ?? { meters: "", note: "" };
  }
  return { ...prev, rows };
}

function parseMatrixPayload(
  standardSizes: readonly string[],
  matrix: MatrixDraftState,
): {
  specs: Array<{ size: string; fabric_per_unit: number; note: string }>;
  rowErrors: Record<string, string>;
} {
  const specs: Array<{ size: string; fabric_per_unit: number; note: string }> = [];
  const rowErrors: Record<string, string> = {};

  for (const size of standardSizes) {
    const draft = matrix.rows[size] ?? { meters: "", note: "" };
    const parsed = parseFabricMeters(draft.meters);
    if (parsed.kind === "invalid") {
      rowErrors[size] = parsed.message;
    } else if (parsed.kind === "valid") {
      specs.push({
        size,
        fabric_per_unit: parsed.value,
        note: draft.note.trim(),
      });
    }
  }

  if (matrix.khususEnabled) {
    const parsedKhusus = parseFabricMeters(matrix.khususMeters);
    if (parsedKhusus.kind === "empty") {
      rowErrors.KHUSUS = "Isi kebutuhan kain untuk ukuran KHUSUS atau matikan centang KHUSUS.";
    } else if (parsedKhusus.kind === "invalid") {
      rowErrors.KHUSUS = parsedKhusus.message;
    } else {
      specs.push({
        size: "KHUSUS",
        fabric_per_unit: parsedKhusus.value,
        note: matrix.khususNote.trim(),
      });
    }
  }

  return { specs, rowErrors };
}

export function ProductsClient({
  categories,
  products,
  wastePercent,
}: {
  categories: CategoryOptionItem[];
  products: ProductListItem[];
  wastePercent: number;
}) {
  const router = useRouter();
  const { notify } = useToast();
  const [isPending, startTransition] = useTransition();

  const categoryById = useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories],
  );
  const defaultCategory = useMemo(
    () => categories.find((c) => c.is_active) ?? categories[0] ?? null,
    [categories],
  );

  // Filter daftar produk
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [readinessFilter, setReadinessFilter] = useState<ReadinessFilter>("all");

  // Formulir tambah produk baru
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newCategoryId, setNewCategoryId] = useState(defaultCategory?.id ?? "");
  const [newName, setNewName] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [newTechniqueNotes, setNewTechniqueNotes] = useState("");
  const [newActive, setNewActive] = useState(true);
  const [newMatrix, setNewMatrix] = useState<MatrixDraftState>(() =>
    buildEmptyMatrix(defaultCategory?.size_options ?? []),
  );
  const [createError, setCreateError] = useState<string | null>(null);
  const [createFieldErrors, setCreateFieldErrors] = useState<Record<string, string>>({});
  const [createRowErrors, setCreateRowErrors] = useState<Record<string, string>>({});

  // Formulir ubah produk
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<ProductEditDraft | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [editFieldErrors, setEditFieldErrors] = useState<Record<string, string>>({});
  const [editRowErrors, setEditRowErrors] = useState<Record<string, string>>({});

  const unreadyProducts = useMemo(
    () => products.filter((product) => !product.readiness.isReady),
    [products],
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((product) => {
      if (categoryFilter !== "all" && product.category_id !== categoryFilter) {
        return false;
      }
      if (readinessFilter === "unready" && product.readiness.isReady) {
        return false;
      }
      if (readinessFilter === "ready" && !product.readiness.isReady) {
        return false;
      }
      if (q) {
        const hay = [product.name, product.category_name, product.technique_notes ?? "", product.slug]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, searchQuery, categoryFilter, readinessFilter]);

  const selectedCreateCategory = categoryById.get(newCategoryId) ?? defaultCategory;
  const createStandardSizes = selectedCreateCategory?.size_options ?? [];

  const categorySelectOptions = useMemo(
    () =>
      categories.map((cat) => ({
        value: cat.id,
        label: cat.is_active ? cat.name : `${cat.name} (Nonaktif)`,
      })),
    [categories],
  );

  function resetCreateForm() {
    const fallbackCat = defaultCategory;
    setNewCategoryId(fallbackCat?.id ?? "");
    setNewName("");
    setNewSlug("");
    setSlugTouched(false);
    setNewTechniqueNotes("");
    setNewActive(true);
    setNewMatrix(buildEmptyMatrix(fallbackCat?.size_options ?? []));
    setCreateError(null);
    setCreateFieldErrors({});
    setCreateRowErrors({});
  }

  function handleChangeCreateCategory(categoryId: string) {
    setNewCategoryId(categoryId);
    const cat = categoryById.get(categoryId);
    setNewMatrix((prev) => syncMatrixForCategory(prev, cat?.size_options ?? []));
    setCreateRowErrors({});
  }

  function startEdit(product: ProductListItem) {
    setEditingId(product.id);
    setEditDraft({
      category_id: product.category_id,
      name: product.name,
      technique_notes: product.technique_notes ?? "",
      is_active: product.is_active,
      matrix: buildMatrixFromSpecs(product.category_size_options, product.specs),
    });
    setEditError(null);
    setEditFieldErrors({});
    setEditRowErrors({});
  }

  function cancelEdit() {
    setEditingId(null);
    setEditDraft(null);
    setEditError(null);
    setEditFieldErrors({});
    setEditRowErrors({});
  }

  function focusAndEditProduct(product: ProductListItem) {
    setReadinessFilter("all");
    setCategoryFilter("all");
    setSearchQuery("");
    startEdit(product);
    requestAnimationFrame(() => {
      const card = document.getElementById(`product-card-${product.id}`);
      card?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function handleCreateProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateError(null);
    setCreateFieldErrors({});
    setCreateRowErrors({});

    const { specs, rowErrors } = parseMatrixPayload(createStandardSizes, newMatrix);
    if (Object.keys(rowErrors).length > 0) {
      setCreateRowErrors(rowErrors);
      setCreateError("Periksa kembali angka kebutuhan kain pada baris yang ditandai.");
      return;
    }

    const payload = {
      category_id: newCategoryId,
      name: newName,
      slug: newSlug,
      technique_notes: newTechniqueNotes,
      is_active: newActive,
      specs,
    };

    const checked = createProductSchema.safeParse(payload);
    if (!checked.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of checked.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setCreateFieldErrors(nextErrors);
      setCreateError(MESSAGES.master.productSaveError);
      return;
    }

    startTransition(async () => {
      const res = await createProductAction(payload);
      if (!res.ok) {
        setCreateError(res.message);
        setCreateFieldErrors(res.fieldErrors ?? {});
        notify({ variant: "error", title: "Gagal menyimpan produk", description: res.message });
        return;
      }

      const readiness = computeProductReadiness(createStandardSizes, specs);
      notify({
        variant: "success",
        title: res.message,
        description: readiness.isReady
          ? "Seluruh ukuran baku sudah memiliki spesifikasi kain."
          : `Produk masuk daftar belum siap (${readiness.missingStandardSizes.length} ukuran baku belum diisi).`,
      });
      resetCreateForm();
      setShowCreateForm(false);
      router.refresh();
    });
  }

  function handleSaveEdit(productId: string, event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editDraft) return;
    setEditError(null);
    setEditFieldErrors({});
    setEditRowErrors({});

    const editCategory = categoryById.get(editDraft.category_id);
    const editStandardSizes = editCategory?.size_options ?? [];
    const { specs, rowErrors } = parseMatrixPayload(editStandardSizes, editDraft.matrix);

    if (Object.keys(rowErrors).length > 0) {
      setEditRowErrors(rowErrors);
      setEditError("Periksa kembali angka kebutuhan kain pada baris yang ditandai.");
      return;
    }

    const payload = {
      id: productId,
      category_id: editDraft.category_id,
      name: editDraft.name,
      technique_notes: editDraft.technique_notes,
      is_active: editDraft.is_active,
      specs,
    };

    const checked = updateProductSchema.safeParse(payload);
    if (!checked.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of checked.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setEditFieldErrors(nextErrors);
      setEditError(MESSAGES.master.productSaveError);
      return;
    }

    startTransition(async () => {
      const res = await updateProductAction(payload);
      if (!res.ok) {
        setEditError(res.message);
        setEditFieldErrors(res.fieldErrors ?? {});
        notify({ variant: "error", title: "Gagal memperbarui produk", description: res.message });
        return;
      }

      const readiness = computeProductReadiness(editStandardSizes, specs);
      notify({
        variant: "success",
        title: res.message,
        description: readiness.isReady
          ? "Seluruh ukuran baku produk sudah siap dipakai pada pesanan."
          : `Masih ada ${readiness.missingStandardSizes.length} ukuran baku yang belum memiliki spesifikasi kain.`,
      });
      cancelEdit();
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardBody className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Info className="h-4 w-4 text-steel-700" aria-hidden="true" />
              <span>Aturan Spesifikasi Kain per Ukuran (D-10)</span>
            </div>
            <p className="text-sm leading-6 text-muted">
              {MESSAGES.master.productNoFabricDefaultNote} Estimasi cadangan stok menambahkan{" "}
              <strong className="font-semibold text-ink">{wastePercent}% buangan potong kain</strong>{" "}
              dari Pengaturan Studio.
            </p>
          </div>
          <Button
            type="button"
            variant="accent"
            disabled={categories.length === 0}
            onClick={() => {
              if (showCreateForm) {
                setShowCreateForm(false);
              } else {
                resetCreateForm();
                setShowCreateForm(true);
              }
            }}
          >
            {showCreateForm ? (
              <>
                <X className="h-4 w-4" aria-hidden="true" />
                <span>Tutup Formulir</span>
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Tambah Produk</span>
              </>
            )}
          </Button>
        </CardBody>
      </Card>

      {unreadyProducts.length > 0 ? (
        <Card variant="warning" data-testid="unready-products-panel">
          <CardHeader
            variant="warning"
            title={`Daftar Produk Belum Siap (${unreadyProducts.length} produk)`}
            description="Ukuran baku berikut belum punya spesifikasi kain sehingga penerimaan pesanan untuk ukuran tersebut akan diblokir."
          />
          <CardBody className="space-y-3">
            <ul className="divide-y divide-line rounded-[var(--radius-control)] border border-warning-fg/25 bg-surface">
              {unreadyProducts.map((product) => (
                <li
                  key={product.id}
                  data-testid={`unready-product-row-${product.slug}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ink">{product.name}</span>
                      <Badge variant="steel">{product.category_name}</Badge>
                      {!product.is_active ? <Badge variant="neutral">Nonaktif</Badge> : null}
                    </div>
                    <p className="text-xs leading-5 text-warning-fg">
                      {product.readiness.totalStandardCount === 0
                        ? "Kategori belum memiliki ukuran baku."
                        : `Belum ada spesifikasi kain untuk: ${product.readiness.missingStandardSizes.join(", ")}.`}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => focusAndEditProduct(product)}
                  >
                    <Ruler className="h-4 w-4" aria-hidden="true" />
                    <span>Lengkapi Spesifikasi</span>
                  </Button>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      ) : products.length > 0 ? (
        <div
          data-testid="all-products-ready-banner"
          className="flex items-start gap-2.5 rounded-[var(--radius-card)] border border-success-fg/25 bg-success-bg px-4 py-3 text-sm font-medium text-success-fg"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Seluruh {products.length} produk terdaftar sudah memiliki spesifikasi kebutuhan kain
            untuk semua ukuran baku kategorinya.
          </span>
        </div>
      ) : null}

      {showCreateForm ? (
        <Card data-testid="create-product-card">
          <CardHeader
            title="Tambah Produk dan Kebutuhan Kain"
            description="Pilih kategori, isi detail model produk, lalu lengkapi kebutuhan kain bersih per ukuran dalam satuan meter."
          />
          <CardBody>
            <form onSubmit={handleCreateProduct} noValidate className="space-y-5">
              {createError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-[var(--radius-control)] border border-danger-fg/30 bg-danger-bg px-3.5 py-3 text-sm font-medium text-danger-fg"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{createError}</span>
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <Field.Select
                  name="create_category_id"
                  label="Kategori produk"
                  value={newCategoryId}
                  options={categorySelectOptions}
                  onChange={(e) => handleChangeCreateCategory(e.target.value)}
                  error={createFieldErrors.category_id}
                  required
                />
                <Field
                  name="create_name"
                  label="Nama produk"
                  placeholder="Mis. PDH Lengan Panjang American Drill"
                  value={newName}
                  onChange={(e) => {
                    const value = e.target.value;
                    setNewName(value);
                    if (!slugTouched) setNewSlug(slugifyProductName(value));
                    if (createFieldErrors.name) {
                      setCreateFieldErrors((prev) => ({ ...prev, name: "" }));
                    }
                  }}
                  error={createFieldErrors.name || undefined}
                  required
                />
                <Field
                  name="create_slug"
                  label="Slug kode"
                  placeholder="pdh-lengan-panjang-american-drill"
                  hint="Huruf kecil, angka, dan tanda hubung."
                  value={newSlug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setNewSlug(e.target.value.toLowerCase());
                    if (createFieldErrors.slug) {
                      setCreateFieldErrors((prev) => ({ ...prev, slug: "" }));
                    }
                  }}
                  error={createFieldErrors.slug || undefined}
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <Field.Textarea
                  name="create_technique_notes"
                  label="Catatan teknik produksi (opsional)"
                  placeholder="Mis. Bordir dada kanan, emblem lengan kiri, 7 kancing depan, atau sablon Plastisol"
                  rows={2}
                  value={newTechniqueNotes}
                  onChange={(e) => setNewTechniqueNotes(e.target.value)}
                  error={createFieldErrors.technique_notes}
                  containerClassName="md:col-span-2"
                />

                <div className="flex items-end">
                  <label className="inline-flex min-h-12 w-full cursor-pointer items-start gap-3 rounded-[var(--radius-control)] border border-line bg-canvas p-3.5">
                    <input
                      type="checkbox"
                      name="create_is_active"
                      checked={newActive}
                      onChange={(e) => setNewActive(e.target.checked)}
                      className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-violet-600"
                    />
                    <span className="space-y-0.5">
                      <span className="block text-sm font-semibold text-ink">Produk aktif</span>
                      <span className="block text-xs text-muted">
                        Dapat dipilih admin saat membuat pesanan baru.
                      </span>
                    </span>
                  </label>
                </div>
              </div>

              <FabricSpecMatrixEditor
                idPrefix="create-product"
                standardSizes={createStandardSizes}
                wastePercent={wastePercent}
                rows={newMatrix.rows}
                khususEnabled={newMatrix.khususEnabled}
                khususMeters={newMatrix.khususMeters}
                khususNote={newMatrix.khususNote}
                rowErrors={createRowErrors}
                onChangeRow={(size, field, value) => {
                  setNewMatrix((prev) => ({
                    ...prev,
                    rows: {
                      ...prev.rows,
                      [size]: {
                        ...(prev.rows[size] ?? { meters: "", note: "" }),
                        [field]: value,
                      },
                    },
                  }));
                  if (createRowErrors[size]) {
                    setCreateRowErrors((prev) => {
                      const next = { ...prev };
                      delete next[size];
                      return next;
                    });
                  }
                }}
                onToggleKhusus={(enabled) => {
                  setNewMatrix((prev) => ({ ...prev, khususEnabled: enabled }));
                  if (!enabled && createRowErrors.KHUSUS) {
                    setCreateRowErrors((prev) => {
                      const next = { ...prev };
                      delete next.KHUSUS;
                      return next;
                    });
                  }
                }}
                onChangeKhusus={(field, value) => {
                  setNewMatrix((prev) => ({
                    ...prev,
                    khususMeters: field === "meters" ? value : prev.khususMeters,
                    khususNote: field === "note" ? value : prev.khususNote,
                  }));
                  if (createRowErrors.KHUSUS) {
                    setCreateRowErrors((prev) => {
                      const next = { ...prev };
                      delete next.KHUSUS;
                      return next;
                    });
                  }
                }}
              />

              <div className="flex flex-wrap gap-2 border-t border-line pt-4">
                <Button
                  type="submit"
                  variant="primary"
                  loading={isPending}
                  loadingLabel="Menyimpan produk..."
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>Simpan Produk Baru</span>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setShowCreateForm(false)}
                >
                  Batal
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>
      ) : null}

      {products.length > 0 ? (
        <Card>
          <CardBody className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_220px_auto] md:items-end">
            <div className="space-y-1.5">
              <label htmlFor="product-search" className="block text-sm font-semibold text-ink">
                Cari produk
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <input
                  id="product-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama produk atau catatan teknik..."
                  className="min-h-12 w-full rounded-[var(--radius-control)] border border-line-strong bg-surface py-2.5 pl-10 pr-3.5 text-base text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700"
                />
              </div>
            </div>

            <Field.Select
              id="product-filter-category"
              label="Filter kategori"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              options={[{ value: "all", label: "Semua kategori" }, ...categorySelectOptions]}
            />

            <div className="space-y-1.5">
              <span className="block text-sm font-semibold text-ink">Status kesiapan</span>
              <div
                role="group"
                aria-label="Filter status kesiapan produk"
                className="flex flex-wrap gap-2"
              >
                {(
                  [
                    { id: "all", label: `Semua (${products.length})` },
                    { id: "unready", label: `Belum siap (${unreadyProducts.length})` },
                    {
                      id: "ready",
                      label: `Siap (${products.length - unreadyProducts.length})`,
                    },
                  ] as const
                ).map((item) => {
                  const active = readinessFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setReadinessFilter(item.id)}
                      className={`inline-flex min-h-12 cursor-pointer items-center rounded-[var(--radius-control)] border px-3.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700 ${
                        active
                          ? "border-violet-600 bg-violet-600 text-surface"
                          : "border-line-strong bg-surface text-steel-700 hover:bg-steel-50"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </CardBody>
        </Card>
      ) : null}

      {products.length === 0 ? (
        <EmptyState
          title="Belum ada produk terdaftar"
          description="Tambahkan model produk pertama (misalnya Kaos Sablon, Kemeja Korsa, PDH, atau PDL) beserta kebutuhan kain per ukuran agar pesanan dapat dihitung stoknya."
          action={
            categories.length > 0 ? (
              <Button
                type="button"
                variant="primary"
                onClick={() => {
                  resetCreateForm();
                  setShowCreateForm(true);
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Tambah Produk Pertama</span>
              </Button>
            ) : undefined
          }
        />
      ) : filteredProducts.length === 0 ? (
        <EmptyState
          title="Tidak ada produk yang cocok dengan filter"
          description="Ubah kata kunci pencarian, kategori, atau filter kesiapan untuk melihat produk lainnya."
          action={
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setSearchQuery("");
                setCategoryFilter("all");
                setReadinessFilter("all");
              }}
            >
              Reset Filter
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {filteredProducts.map((product) => {
            const isEditing = editingId === product.id && editDraft !== null;
            const specBySize = new Map(
              product.specs.map((spec) => [spec.size.toUpperCase(), spec]),
            );
            const editCategory = editDraft ? categoryById.get(editDraft.category_id) : null;
            const editStandardSizes = editCategory?.size_options ?? product.category_size_options;

            return (
              <Card
                key={product.id}
                id={`product-card-${product.id}`}
                variant={product.readiness.isReady ? "default" : "warning"}
                data-testid={`product-card-${product.slug}`}
              >
                <CardBody className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-semibold text-ink">{product.name}</h2>
                        <Badge variant="steel">{product.category_name}</Badge>
                        <Badge variant={product.is_active ? "success" : "danger"}>
                          {product.is_active ? "Aktif" : "Nonaktif"}
                        </Badge>
                        {product.readiness.isReady ? (
                          <Badge variant="success" icon={<CheckCircle2 className="h-3.5 w-3.5" />}>
                            Siap dipesan
                          </Badge>
                        ) : (
                          <Badge variant="warning" icon={<AlertTriangle className="h-3.5 w-3.5" />}>
                            Belum siap ({product.readiness.missingStandardSizes.length} ukuran
                            kosong)
                          </Badge>
                        )}
                        {product.readiness.hasKhusus ? (
                          <Badge variant="violet">KHUSUS tersedia</Badge>
                        ) : null}
                      </div>

                      <p className="text-xs text-muted">
                        Slug: <span className="font-mono text-ink">{product.slug}</span>
                        {product.category_supports_personalization
                          ? " · Mendukung personalisasi per potong"
                          : " · Pesanan massal tanpa nama penerima"}
                      </p>

                      {product.technique_notes ? (
                        <p className="text-sm text-ink">
                          <span className="font-semibold text-muted">Catatan teknik: </span>
                          {product.technique_notes}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {isEditing ? (
                        <Button type="button" variant="secondary" size="sm" onClick={cancelEdit}>
                          <X className="h-4 w-4" aria-hidden="true" />
                          <span>Tutup</span>
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={isPending}
                          onClick={() => startEdit(product)}
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                          <span>Ubah &amp; Atur Kain</span>
                        </Button>
                      )}
                    </div>
                  </div>

                  {!isEditing ? (
                    <div className="space-y-3 border-t border-line pt-3">
                      {!product.readiness.isReady ? (
                        <div className="flex items-start gap-2 rounded-[var(--radius-control)] border border-warning-fg/30 bg-warning-bg px-3.5 py-2.5 text-xs leading-5 text-warning-fg">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>
                            Ukuran baku tanpa spesifikasi kain:{" "}
                            <strong className="font-semibold">
                              {product.readiness.missingStandardSizes.join(", ")}
                            </strong>
                            . Pesanan untuk ukuran ini akan ditolak sampai kebutuhan kain diisi.
                          </span>
                        </div>
                      ) : null}

                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-muted">
                          Kebutuhan kain per ukuran (bersih per potong)
                        </p>
                        <div
                          className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7"
                          data-testid={`product-specs-${product.slug}`}
                        >
                          {product.category_size_options.map((size) => {
                            const spec = specBySize.get(size.toUpperCase());
                            return (
                              <div
                                key={size}
                                className={`rounded-[var(--radius-control)] border px-3 py-2 ${
                                  spec
                                    ? "border-steel-200 bg-steel-50"
                                    : "border-warning-fg/35 bg-warning-bg"
                                }`}
                              >
                                <p className="text-xs font-semibold text-muted">{size}</p>
                                <p
                                  className={`mt-0.5 text-sm font-bold tabular-nums ${
                                    spec ? "text-ink" : "text-warning-fg"
                                  }`}
                                >
                                  {spec
                                    ? meter(spec.fabric_per_unit, { maxFractionDigits: 3 })
                                    : "Belum diisi"}
                                </p>
                                {spec?.note ? (
                                  <p className="mt-0.5 truncate text-xs text-muted" title={spec.note}>
                                    {spec.note}
                                  </p>
                                ) : null}
                              </div>
                            );
                          })}

                          {specBySize.has("KHUSUS") ? (
                            <div className="rounded-[var(--radius-control)] border border-violet-200 bg-violet-50 px-3 py-2">
                              <p className="text-xs font-semibold text-violet-700">KHUSUS</p>
                              <p className="mt-0.5 text-sm font-bold tabular-nums text-ink">
                                {meter(specBySize.get("KHUSUS")!.fabric_per_unit, {
                                  maxFractionDigits: 3,
                                })}
                              </p>
                              {specBySize.get("KHUSUS")?.note ? (
                                <p
                                  className="mt-0.5 truncate text-xs text-muted"
                                  title={specBySize.get("KHUSUS")!.note ?? undefined}
                                >
                                  {specBySize.get("KHUSUS")!.note}
                                </p>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => handleSaveEdit(product.id, e)}
                      noValidate
                      className="space-y-5 border-t border-line pt-4"
                    >
                      {editError ? (
                        <div
                          role="alert"
                          className="flex items-start gap-2 rounded-[var(--radius-control)] border border-danger-fg/30 bg-danger-bg px-3.5 py-3 text-sm font-medium text-danger-fg"
                        >
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>{editError}</span>
                        </div>
                      ) : null}

                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <Field.Select
                          name={`edit-category-${product.slug}`}
                          label="Kategori produk"
                          value={editDraft.category_id}
                          options={categorySelectOptions}
                          onChange={(e) => {
                            const nextCatId = e.target.value;
                            const nextCat = categoryById.get(nextCatId);
                            setEditDraft((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    category_id: nextCatId,
                                    matrix: syncMatrixForCategory(
                                      prev.matrix,
                                      nextCat?.size_options ?? [],
                                    ),
                                  }
                                : prev,
                            );
                            setEditRowErrors({});
                          }}
                          error={editFieldErrors.category_id}
                          required
                        />
                        <Field
                          name={`edit-name-${product.slug}`}
                          label="Nama produk"
                          value={editDraft.name}
                          onChange={(e) =>
                            setEditDraft((prev) =>
                              prev ? { ...prev, name: e.target.value } : prev,
                            )
                          }
                          error={editFieldErrors.name}
                          required
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                        <Field.Textarea
                          name={`edit-technique-${product.slug}`}
                          label="Catatan teknik produksi (opsional)"
                          rows={2}
                          value={editDraft.technique_notes}
                          onChange={(e) =>
                            setEditDraft((prev) =>
                              prev ? { ...prev, technique_notes: e.target.value } : prev,
                            )
                          }
                          error={editFieldErrors.technique_notes}
                          containerClassName="md:col-span-2"
                        />

                        <div className="flex items-end">
                          <label className="inline-flex min-h-12 w-full cursor-pointer items-start gap-3 rounded-[var(--radius-control)] border border-line bg-canvas p-3.5">
                            <input
                              type="checkbox"
                              name={`edit-active-${product.slug}`}
                              checked={editDraft.is_active}
                              onChange={(e) =>
                                setEditDraft((prev) =>
                                  prev ? { ...prev, is_active: e.target.checked } : prev,
                                )
                              }
                              className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-violet-600"
                            />
                            <span className="space-y-0.5">
                              <span className="block text-sm font-semibold text-ink">
                                Produk aktif
                              </span>
                              <span className="block text-xs text-muted">
                                Nonaktifkan bila model tidak lagi menerima pesanan baru.
                              </span>
                            </span>
                          </label>
                        </div>
                      </div>

                      <FabricSpecMatrixEditor
                        idPrefix={`edit-${product.slug}`}
                        standardSizes={editStandardSizes}
                        wastePercent={wastePercent}
                        rows={editDraft.matrix.rows}
                        khususEnabled={editDraft.matrix.khususEnabled}
                        khususMeters={editDraft.matrix.khususMeters}
                        khususNote={editDraft.matrix.khususNote}
                        rowErrors={editRowErrors}
                        legacyExtraSizes={product.readiness.extraSpecSizes}
                        onChangeRow={(size, field, value) => {
                          setEditDraft((prev) => {
                            if (!prev) return prev;
                            return {
                              ...prev,
                              matrix: {
                                ...prev.matrix,
                                rows: {
                                  ...prev.matrix.rows,
                                  [size]: {
                                    ...(prev.matrix.rows[size] ?? { meters: "", note: "" }),
                                    [field]: value,
                                  },
                                },
                              },
                            };
                          });
                          if (editRowErrors[size]) {
                            setEditRowErrors((prev) => {
                              const next = { ...prev };
                              delete next[size];
                              return next;
                            });
                          }
                        }}
                        onToggleKhusus={(enabled) => {
                          setEditDraft((prev) =>
                            prev
                              ? { ...prev, matrix: { ...prev.matrix, khususEnabled: enabled } }
                              : prev,
                          );
                          if (!enabled && editRowErrors.KHUSUS) {
                            setEditRowErrors((prev) => {
                              const next = { ...prev };
                              delete next.KHUSUS;
                              return next;
                            });
                          }
                        }}
                        onChangeKhusus={(field, value) => {
                          setEditDraft((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  matrix: {
                                    ...prev.matrix,
                                    khususMeters:
                                      field === "meters" ? value : prev.matrix.khususMeters,
                                    khususNote: field === "note" ? value : prev.matrix.khususNote,
                                  },
                                }
                              : prev,
                          );
                          if (editRowErrors.KHUSUS) {
                            setEditRowErrors((prev) => {
                              const next = { ...prev };
                              delete next.KHUSUS;
                              return next;
                            });
                          }
                        }}
                      />

                      <div className="flex flex-wrap gap-2 border-t border-line pt-4">
                        <Button
                          type="submit"
                          variant="primary"
                          loading={isPending}
                          loadingLabel="Menyimpan..."
                        >
                          <Save className="h-4 w-4" aria-hidden="true" />
                          <span>Simpan Perubahan</span>
                        </Button>
                        <Button type="button" variant="secondary" onClick={cancelEdit}>
                          Batal
                        </Button>
                      </div>
                    </form>
                  )}
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
