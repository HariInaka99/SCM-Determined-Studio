"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Info,
  Pencil,
  Plus,
  Save,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { MESSAGES } from "@/lib/messages";
import {
  createCategorySchema,
  slugifyCategoryName,
  updateCategorySchema,
} from "@/lib/validation/master";
import {
  createCategoryAction,
  reorderCategoryAction,
  updateCategoryAction,
} from "@/app/(app)/master/kategori/actions";
import { SizeListEditor } from "@/app/(app)/master/kategori/size-list-editor";

export type CategoryItem = {
  id: string;
  name: string;
  slug: string;
  size_options: string[];
  supports_personalization: boolean;
  is_active: boolean;
  sort_order: number;
  productCount: number;
  isInitialDefault: boolean;
};

type CategoryFormDraft = {
  name: string;
  size_options: string[];
  supports_personalization: boolean;
  is_active: boolean;
  sort_order: string;
};

export function CategoriesClient({ categories }: { categories: CategoryItem[] }) {
  const router = useRouter();
  const { notify } = useToast();
  const [isPending, startTransition] = useTransition();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<CategoryFormDraft | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [editFieldErrors, setEditFieldErrors] = useState<Record<string, string>>({});

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [newSizes, setNewSizes] = useState<string[]>(["S", "M", "L", "XL", "XXL"]);
  const [newPersonalization, setNewPersonalization] = useState(false);
  const [newActive, setNewActive] = useState(true);
  const [newSortOrder, setNewSortOrder] = useState(String(categories.length + 1));
  const [createError, setCreateError] = useState<string | null>(null);
  const [createFieldErrors, setCreateFieldErrors] = useState<Record<string, string>>({});

  function startEdit(category: CategoryItem) {
    setEditingId(category.id);
    setEditDraft({
      name: category.name,
      size_options: [...category.size_options],
      supports_personalization: category.supports_personalization,
      is_active: category.is_active,
      sort_order: String(category.sort_order),
    });
    setEditError(null);
    setEditFieldErrors({});
  }

  function cancelEdit() {
    setEditingId(null);
    setEditDraft(null);
    setEditError(null);
    setEditFieldErrors({});
  }

  function handleSaveEdit(categoryId: string, event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editDraft) return;
    setEditError(null);
    setEditFieldErrors({});

    const payload = {
      id: categoryId,
      name: editDraft.name,
      size_options: editDraft.size_options,
      supports_personalization: editDraft.supports_personalization,
      is_active: editDraft.is_active,
      sort_order: Number(editDraft.sort_order),
    };

    const checked = updateCategorySchema.safeParse(payload);
    if (!checked.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of checked.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setEditFieldErrors(nextErrors);
      setEditError("Periksa kembali isian kategori.");
      return;
    }

    startTransition(async () => {
      const res = await updateCategoryAction(payload);
      if (!res.ok) {
        setEditError(res.message);
        setEditFieldErrors(res.fieldErrors ?? {});
        notify({ variant: "error", title: "Gagal memperbarui kategori", description: res.message });
        return;
      }
      notify({ variant: "success", title: res.message });
      cancelEdit();
      router.refresh();
    });
  }

  function handleReorder(categoryId: string, direction: "up" | "down") {
    startTransition(async () => {
      const res = await reorderCategoryAction({ id: categoryId, direction });
      if (!res.ok) {
        notify({ variant: "error", title: "Gagal mengubah urutan", description: res.message });
        return;
      }
      notify({ variant: "success", title: res.message });
      router.refresh();
    });
  }

  function handleCreateCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateError(null);
    setCreateFieldErrors({});

    const payload = {
      name: newName,
      slug: newSlug,
      size_options: newSizes,
      supports_personalization: newPersonalization,
      is_active: newActive,
      sort_order: Number(newSortOrder),
    };

    const checked = createCategorySchema.safeParse(payload);
    if (!checked.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of checked.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setCreateFieldErrors(nextErrors);
      setCreateError("Periksa kembali isian kategori baru.");
      return;
    }

    startTransition(async () => {
      const res = await createCategoryAction(payload);
      if (!res.ok) {
        setCreateError(res.message);
        setCreateFieldErrors(res.fieldErrors ?? {});
        notify({ variant: "error", title: "Gagal menambah kategori", description: res.message });
        return;
      }

      notify({ variant: "success", title: res.message });
      setNewName("");
      setNewSlug("");
      setSlugTouched(false);
      setNewSizes(["S", "M", "L", "XL", "XXL"]);
      setNewPersonalization(false);
      setNewActive(true);
      setNewSortOrder(String(categories.length + 2));
      setShowCreateForm(false);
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
              <span>Aturan Ukuran Baku, Ukuran KHUSUS, dan Personalisasi</span>
            </div>
            <p className="text-sm leading-6 text-muted">
              {MESSAGES.master.specialSizeExplanation} Kategori PDH dan PDL secara awal mendukung
              personalisasi (nama atau jabatan penerima per potong, Q-01), sedangkan Kaos Sablon dan
              Kemeja Korsa menolak pengisian nama penerima di database.
            </p>
          </div>
          <Button type="button" variant="accent" onClick={() => setShowCreateForm((prev) => !prev)}>
            {showCreateForm ? (
              <>
                <X className="h-4 w-4" aria-hidden="true" />
                <span>Tutup Formulir</span>
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Tambah Kategori</span>
              </>
            )}
          </Button>
        </CardBody>
      </Card>

      {showCreateForm ? (
        <Card>
          <CardHeader
            title="Tambah Kategori Produk Baru"
            description="Tentukan daftar ukuran baku serta apakah kategori ini mendukung nama/jabatan penerima per potong."
          />
          <CardBody>
            <form onSubmit={handleCreateCategory} noValidate className="space-y-4">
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
                <Field
                  name="new_name"
                  label="Nama kategori"
                  placeholder="Mis. Jaket Almamater"
                  value={newName}
                  onChange={(e) => {
                    const value = e.target.value;
                    setNewName(value);
                    if (!slugTouched) setNewSlug(slugifyCategoryName(value));
                    if (createFieldErrors.name) {
                      setCreateFieldErrors((prev) => ({ ...prev, name: "" }));
                    }
                  }}
                  error={createFieldErrors.name || undefined}
                  required
                />
                <Field
                  name="new_slug"
                  label="Slug kode"
                  placeholder="jaket-almamater"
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
                <Field
                  name="new_sort_order"
                  type="number"
                  step={1}
                  min={0}
                  max={999}
                  label="Urutan tampil"
                  value={newSortOrder}
                  onChange={(e) => setNewSortOrder(e.target.value)}
                  error={createFieldErrors.sort_order || undefined}
                  required
                />
              </div>

              <SizeListEditor
                idPrefix="create-cat"
                sizes={newSizes}
                onChange={setNewSizes}
                error={createFieldErrors.size_options || undefined}
              />

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <label className="inline-flex min-h-12 cursor-pointer items-start gap-3 rounded-[var(--radius-control)] border border-line bg-canvas p-3.5">
                  <input
                    type="checkbox"
                    checked={newPersonalization}
                    onChange={(e) => setNewPersonalization(e.target.checked)}
                    className="mt-1 h-5 w-5 shrink-0 accent-violet-600"
                  />
                  <span className="space-y-0.5">
                    <span className="block text-sm font-semibold text-ink">
                      Mendukung personalisasi per potong
                    </span>
                    <span className="block text-xs text-muted">
                      Izinkan pengisian nama/jabatan penerima pada tiap baris pesanan.
                    </span>
                  </span>
                </label>

                <label className="inline-flex min-h-12 cursor-pointer items-start gap-3 rounded-[var(--radius-control)] border border-line bg-canvas p-3.5">
                  <input
                    type="checkbox"
                    checked={newActive}
                    onChange={(e) => setNewActive(e.target.checked)}
                    className="mt-1 h-5 w-5 shrink-0 accent-violet-600"
                  />
                  <span className="space-y-0.5">
                    <span className="block text-sm font-semibold text-ink">Kategori aktif</span>
                    <span className="block text-xs text-muted">
                      Kategori nonaktif tidak dapat dipilih untuk pesanan baru.
                    </span>
                  </span>
                </label>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="submit"
                  variant="primary"
                  loading={isPending}
                  loadingLabel="Menyimpan kategori..."
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>Simpan Kategori Baru</span>
                </Button>
                <Button type="button" variant="secondary" onClick={() => setShowCreateForm(false)}>
                  Batal
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>
      ) : null}

      {categories.length === 0 ? (
        <EmptyState
          title="Belum ada kategori produk"
          description="Tambahkan kategori produk terlebih dahulu sebelum mengisi daftar produk."
        />
      ) : (
        <div className="space-y-4">
          {categories.map((category, index) => {
            const isEditing = editingId === category.id && editDraft !== null;

            return (
              <Card key={category.id} data-testid={`category-card-${category.slug}`}>
                <CardBody className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-[var(--radius-control)] bg-steel-100 px-2 text-xs font-bold tabular-nums text-steel-700">
                          #{category.sort_order}
                        </span>
                        <h2 className="text-lg font-semibold text-ink">{category.name}</h2>
                        <Badge variant={category.is_active ? "success" : "danger"}>
                          {category.is_active ? "Aktif" : "Nonaktif"}
                        </Badge>
                        {category.supports_personalization ? (
                          <Badge variant="violet" icon={<UserCheck className="h-3.5 w-3.5" />}>
                            Personalisasi aktif
                          </Badge>
                        ) : (
                          <Badge variant="steel" icon={<Users className="h-3.5 w-3.5" />}>
                            Massal (tolak nama penerima)
                          </Badge>
                        )}
                        {category.isInitialDefault ? (
                          <Badge variant="warning">{MESSAGES.master.defaultUnconfirmed}</Badge>
                        ) : null}
                      </div>

                      <p className="text-xs text-muted">
                        Slug: <span className="font-mono text-ink">{category.slug}</span> ·{" "}
                        {category.productCount} produk terdaftar
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isPending || index === 0}
                        onClick={() => handleReorder(category.id, "up")}
                        aria-label={`Naikkan urutan kategori ${category.name}`}
                        className="inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-[var(--radius-control)] border border-line-strong bg-surface text-steel-700 transition-colors hover:bg-steel-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <ArrowUp className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={isPending || index === categories.length - 1}
                        onClick={() => handleReorder(category.id, "down")}
                        aria-label={`Turunkan urutan kategori ${category.name}`}
                        className="inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-[var(--radius-control)] border border-line-strong bg-surface text-steel-700 transition-colors hover:bg-steel-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <ArrowDown className="h-4 w-4" aria-hidden="true" />
                      </button>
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
                          onClick={() => startEdit(category)}
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                          <span>Ubah</span>
                        </Button>
                      )}
                    </div>
                  </div>

                  {!isEditing ? (
                    <div className="space-y-2 border-t border-line pt-3">
                      <p className="text-xs font-semibold text-muted">Ukuran baku</p>
                      <div
                        className="flex flex-wrap items-center gap-1.5"
                        data-testid={`category-sizes-${category.slug}`}
                      >
                        {category.size_options.map((size) => (
                          <span
                            key={size}
                            className="inline-flex items-center rounded-[var(--radius-control)] border border-steel-200 bg-steel-50 px-2.5 py-1 text-xs font-semibold text-steel-700"
                          >
                            {size}
                          </span>
                        ))}
                        <span className="inline-flex items-center rounded-[var(--radius-control)] border border-dashed border-violet-300 bg-violet-50 px-2.5 py-1 text-xs font-medium text-violet-700">
                          + KHUSUS (otomatis bila ada spek)
                        </span>
                      </div>
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => handleSaveEdit(category.id, e)}
                      noValidate
                      className="space-y-4 border-t border-line pt-4"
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
                        <Field
                          name={`edit-name-${category.slug}`}
                          label="Nama kategori"
                          value={editDraft.name}
                          onChange={(e) =>
                            setEditDraft((prev) =>
                              prev ? { ...prev, name: e.target.value } : prev,
                            )
                          }
                          error={editFieldErrors.name}
                          required
                        />
                        <Field
                          name={`edit-sort-${category.slug}`}
                          type="number"
                          step={1}
                          min={0}
                          max={999}
                          label="Urutan tampil"
                          value={editDraft.sort_order}
                          onChange={(e) =>
                            setEditDraft((prev) =>
                              prev ? { ...prev, sort_order: e.target.value } : prev,
                            )
                          }
                          error={editFieldErrors.sort_order}
                          required
                        />
                      </div>

                      <SizeListEditor
                        idPrefix={`edit-${category.slug}`}
                        sizes={editDraft.size_options}
                        onChange={(nextSizes) =>
                          setEditDraft((prev) =>
                            prev ? { ...prev, size_options: nextSizes } : prev,
                          )
                        }
                        error={editFieldErrors.size_options}
                      />

                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        <label className="inline-flex min-h-12 cursor-pointer items-start gap-3 rounded-[var(--radius-control)] border border-line bg-canvas p-3.5">
                          <input
                            type="checkbox"
                            name={`edit-personalization-${category.slug}`}
                            checked={editDraft.supports_personalization}
                            onChange={(e) =>
                              setEditDraft((prev) =>
                                prev
                                  ? { ...prev, supports_personalization: e.target.checked }
                                  : prev,
                              )
                            }
                            className="mt-1 h-5 w-5 shrink-0 accent-violet-600"
                          />
                          <span className="space-y-0.5">
                            <span className="block text-sm font-semibold text-ink">
                              Mendukung personalisasi (`recipient_label`)
                            </span>
                            <span className="block text-xs text-muted">
                              Aktifkan untuk PDH/PDL. Bila nonaktif, database menolak nama penerima
                              per potong (`INVALID_ITEM:PERSONALIZATION`).
                            </span>
                          </span>
                        </label>

                        <label className="inline-flex min-h-12 cursor-pointer items-start gap-3 rounded-[var(--radius-control)] border border-line bg-canvas p-3.5">
                          <input
                            type="checkbox"
                            name={`edit-active-${category.slug}`}
                            checked={editDraft.is_active}
                            onChange={(e) =>
                              setEditDraft((prev) =>
                                prev ? { ...prev, is_active: e.target.checked } : prev,
                              )
                            }
                            className="mt-1 h-5 w-5 shrink-0 accent-violet-600"
                          />
                          <span className="space-y-0.5">
                            <span className="block text-sm font-semibold text-ink">
                              Kategori aktif
                            </span>
                            <span className="block text-xs text-muted">
                              Nonaktifkan jika lini produk sementara tidak menerima pesanan baru.
                            </span>
                          </span>
                        </label>
                      </div>

                      <div className="flex flex-wrap gap-2">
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
