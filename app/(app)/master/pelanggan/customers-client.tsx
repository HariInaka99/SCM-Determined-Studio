"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Info, Pencil, Plus, Save, Search, UserSquare2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { MESSAGES } from "@/lib/messages";
import {
  CUSTOMER_GROUP_META,
  CUSTOMER_GROUP_VALUES,
  buildCustomerSearchPattern,
  createCustomerSchema,
  updateCustomerSchema,
  type CustomerGroup,
} from "@/lib/validation/master";
import {
  createCustomerAction,
  searchCustomersAction,
  setCustomerActiveAction,
  updateCustomerAction,
  type CustomerRow,
} from "@/app/(app)/master/pelanggan/actions";

const FILTER_CONTROL_CLASS =
  "min-h-12 w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3.5 text-sm text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700";

const GROUP_SELECT_OPTIONS = CUSTOMER_GROUP_VALUES.map((group) => ({
  value: group,
  label: CUSTOMER_GROUP_META[group].label,
}));

type CustomerFormDraft = {
  name: string;
  group_type: CustomerGroup;
  phone: string;
  address: string;
  notes: string;
  is_active: boolean;
};

type StatusFilter = "all" | "active" | "inactive";

const EMPTY_DRAFT: CustomerFormDraft = {
  name: "",
  group_type: "other",
  phone: "",
  address: "",
  notes: "",
  is_active: true,
};

function buildEditDraft(customer: CustomerRow): CustomerFormDraft {
  return {
    name: customer.name,
    group_type: customer.group_type,
    phone: customer.phone ?? "",
    address: customer.address ?? "",
    notes: customer.notes ?? "",
    is_active: customer.is_active,
  };
}

function collectFieldErrors(issues: Array<{ path: PropertyKey[]; message: string }>) {
  const result: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    if (!result[key]) result[key] = issue.message;
  }
  return result;
}

type CustomersClientProps = {
  initialCustomers: CustomerRow[];
  totalCount: number;
  loadedLimit: number;
};

export function CustomersClient({
  initialCustomers,
  totalCount,
  loadedLimit,
}: CustomersClientProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [isPending, startTransition] = useTransition();

  const [query, setQuery] = useState("");
  const [groupFilter, setGroupFilter] = useState<"all" | CustomerGroup>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchRows, setSearchRows] = useState<CustomerRow[] | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [refreshToken, setRefreshToken] = useState(0);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createDraft, setCreateDraft] = useState<CustomerFormDraft>(EMPTY_DRAFT);
  const [createErrors, setCreateErrors] = useState<Record<string, string>>({});

  const [editTarget, setEditTarget] = useState<CustomerRow | null>(null);
  const [editDraft, setEditDraft] = useState<CustomerFormDraft>(EMPTY_DRAFT);
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});

  const [confirmDeactivate, setConfirmDeactivate] = useState<CustomerRow | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const hasFilter =
    Boolean(buildCustomerSearchPattern(query)) || groupFilter !== "all" || statusFilter !== "all";

  useEffect(() => {
    if (!hasFilter) return;

    let cancelled = false;

    const timer = setTimeout(() => {
      setIsSearching(true);
      void searchCustomersAction({
        q: query,
        group: groupFilter === "all" ? undefined : groupFilter,
        status: statusFilter === "all" ? "all" : statusFilter,
      }).then((res) => {
        if (cancelled) return;
        setIsSearching(false);
        if (!res.ok) {
          setSearchError(res.message);
          setSearchRows([]);
          return;
        }
        setSearchError(null);
        setSearchRows(res.rows);
      });
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, groupFilter, statusFilter, hasFilter, refreshToken]);

  const rows = hasFilter ? (searchRows ?? initialCustomers) : initialCustomers;

  function refreshData() {
    router.refresh();
    setRefreshToken((value) => value + 1);
  }

  function handleCreateSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateErrors({});

    const checked = createCustomerSchema.safeParse(createDraft);
    if (!checked.success) {
      setCreateErrors(collectFieldErrors(checked.error.issues));
      return;
    }

    startTransition(async () => {
      const res = await createCustomerAction(checked.data);
      if (!res.ok) {
        setCreateErrors(res.fieldErrors ?? { form: res.message });
        notify({ variant: "error", title: "Gagal menambah pelanggan", description: res.message });
        return;
      }

      setShowCreateForm(false);
      setCreateDraft(EMPTY_DRAFT);
      setCreateErrors({});
      notify({ variant: "success", title: "Pelanggan ditambahkan", description: res.message });
      refreshData();
    });
  }

  function startEdit(customer: CustomerRow) {
    setActionError(null);
    setEditTarget(customer);
    setEditDraft(buildEditDraft(customer));
    setEditErrors({});
  }

  function cancelEdit() {
    setEditTarget(null);
    setEditDraft(EMPTY_DRAFT);
    setEditErrors({});
  }

  function handleEditSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editTarget) return;
    setEditErrors({});

    const checked = updateCustomerSchema.safeParse({ ...editDraft, id: editTarget.id });
    if (!checked.success) {
      setEditErrors(collectFieldErrors(checked.error.issues));
      return;
    }

    startTransition(async () => {
      const res = await updateCustomerAction(checked.data);
      if (!res.ok) {
        setEditErrors(res.fieldErrors ?? { form: res.message });
        notify({ variant: "error", title: "Gagal menyimpan pelanggan", description: res.message });
        return;
      }

      cancelEdit();
      notify({ variant: "success", title: "Pelanggan diperbarui", description: res.message });
      refreshData();
    });
  }

  function handleSetActive(customer: CustomerRow, isActive: boolean) {
    setActionError(null);
    startTransition(async () => {
      const res = await setCustomerActiveAction({ id: customer.id, is_active: isActive });
      setConfirmDeactivate(null);
      if (!res.ok) {
        setActionError(res.message);
        notify({ variant: "error", title: "Tindakan ditolak", description: res.message });
        return;
      }
      notify({ variant: "success", title: isActive ? "Pelanggan aktif" : "Pelanggan nonaktif", description: res.message });
      refreshData();
    });
  }

  const columns: DataTableColumn<CustomerRow>[] = [
    {
      id: "name",
      header: "Nama pelanggan",
      priority: "primary",
      cell: (customer) => (
        <div className="space-y-0.5">
          <span className="font-semibold text-ink">{customer.name}</span>
          <p className="text-xs font-normal text-muted">
            {customer.address ?? "Alamat belum diisi"}
          </p>
          {customer.notes ? (
            <p className="text-xs font-normal text-muted">{customer.notes}</p>
          ) : null}
        </div>
      ),
      sortable: true,
      sortValue: (customer) => customer.name,
    },
    {
      id: "group",
      header: "Kelompok",
      cell: (customer) => (
        <Badge variant="steel">{CUSTOMER_GROUP_META[customer.group_type].label}</Badge>
      ),
    },
    {
      id: "phone",
      header: "Telepon",
      cell: (customer) => <span className="tabular-nums">{customer.phone ?? "Belum diisi"}</span>,
    },
    {
      id: "status",
      header: "Status",
      cell: (customer) =>
        customer.is_active ? (
          <Badge variant="success">Aktif</Badge>
        ) : (
          <Badge variant="neutral">Nonaktif</Badge>
        ),
    },
    {
      id: "actions",
      header: "Tindakan",
      align: "right",
      cell: (customer) => (
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={() => startEdit(customer)}>
            <Pencil className="h-4 w-4" aria-hidden="true" />
            <span>Ubah</span>
          </Button>
          {customer.is_active ? (
            <Button
              type="button"
              variant="danger"
              size="sm"
              disabled={isPending}
              onClick={() => setConfirmDeactivate(customer)}
            >
              Nonaktifkan
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isPending}
              onClick={() => handleSetActive(customer, true)}
            >
              Aktifkan
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <Card data-testid="customer-policy-guide">
        <CardBody className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-violet-100 text-violet-700">
              <Info className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-ink">Siapa yang melihat kontak</p>
              <p className="text-xs leading-relaxed text-muted">
                {MESSAGES.master.customerContactAccessNote}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-orchid-100 text-orchid-700">
              <Search className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-ink">Cara mencari nama</p>
              <p className="text-xs leading-relaxed text-muted">
                {MESSAGES.master.customerSearchHint}
              </p>
            </div>
          </div>
        </CardBody>
      </Card>

      <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <label htmlFor="filter-customer-search" className="text-xs font-medium text-muted">
              Cari pelanggan
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="filter-customer-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Potongan nama, mis. BEM"
                className={`${FILTER_CONTROL_CLASS} pl-9`}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="filter-customer-group" className="text-xs font-medium text-muted">
              Kelompok
            </label>
            <select
              id="filter-customer-group"
              value={groupFilter}
              onChange={(event) => setGroupFilter(event.target.value as "all" | CustomerGroup)}
              className={FILTER_CONTROL_CLASS}
            >
              <option value="all">Semua kelompok</option>
              {GROUP_SELECT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="filter-customer-status" className="text-xs font-medium text-muted">
              Status
            </label>
            <select
              id="filter-customer-status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
              className={FILTER_CONTROL_CLASS}
            >
              <option value="all">Aktif dan nonaktif</option>
              <option value="active">Hanya aktif</option>
              <option value="inactive">Hanya nonaktif</option>
            </select>
          </div>
        </div>

        <Button
          type="button"
          variant="primary"
          onClick={() => {
            setShowCreateForm((value) => !value);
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
              Tambah Pelanggan
            </>
          )}
        </Button>
      </div>

      {showCreateForm ? (
        <Card data-testid="create-customer-card">
          <CardHeader
            title="Tambah Pelanggan Baru"
            description="Isi nama dan kelompok. Nomor telepon, alamat, dan catatan boleh dikosongkan bila belum diketahui."
          />
          <CardBody>
            <form onSubmit={handleCreateSubmit} className="space-y-4" noValidate>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field.Text
                  id="create-customer-name"
                  name="name"
                  label="Nama pelanggan"
                  required
                  value={createDraft.name}
                  onChange={(event) => {
                    setCreateDraft((prev) => ({ ...prev, name: event.target.value }));
                    setCreateErrors((prev) => ({ ...prev, name: "" }));
                  }}
                  placeholder="Contoh: CONTOH BEM FKOM UNIKU"
                  maxLength={120}
                  error={createErrors.name}
                  disabled={isPending}
                />

                <Field.Select
                  id="create-customer-group"
                  name="group_type"
                  label="Kelompok"
                  required
                  options={GROUP_SELECT_OPTIONS}
                  value={createDraft.group_type}
                  onChange={(event) =>
                    setCreateDraft((prev) => ({
                      ...prev,
                      group_type: event.target.value as CustomerGroup,
                    }))
                  }
                  hint={MESSAGES.master.customerGroupHint}
                  error={createErrors.group_type}
                  disabled={isPending}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field.Text
                  id="create-customer-phone"
                  name="phone"
                  label="Nomor telepon (opsional)"
                  type="tel"
                  inputMode="tel"
                  value={createDraft.phone}
                  onChange={(event) => {
                    setCreateDraft((prev) => ({ ...prev, phone: event.target.value }));
                    setCreateErrors((prev) => ({ ...prev, phone: "" }));
                  }}
                  placeholder="Contoh: 0812-3456-7890"
                  maxLength={30}
                  error={createErrors.phone}
                  disabled={isPending}
                />

                <Field.Text
                  id="create-customer-address"
                  name="address"
                  label="Alamat (opsional)"
                  value={createDraft.address}
                  onChange={(event) => {
                    setCreateDraft((prev) => ({ ...prev, address: event.target.value }));
                    setCreateErrors((prev) => ({ ...prev, address: "" }));
                  }}
                  placeholder="Contoh: CONTOH Kampus UNIKU, Kuningan"
                  maxLength={300}
                  error={createErrors.address}
                  disabled={isPending}
                />
              </div>

              <Field.Textarea
                id="create-customer-notes"
                name="notes"
                label="Catatan (opsional)"
                value={createDraft.notes}
                onChange={(event) =>
                  setCreateDraft((prev) => ({ ...prev, notes: event.target.value }))
                }
                placeholder="Contoh: CONTOH biasa memesan kaos kegiatan tahunan"
                maxLength={500}
                error={createErrors.notes}
                disabled={isPending}
              />

              <label
                htmlFor="create-customer-active"
                className="flex min-h-12 cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border border-line bg-steel-50 px-3.5 py-2.5 text-sm text-ink"
              >
                <input
                  id="create-customer-active"
                  name="is_active"
                  type="checkbox"
                  checked={createDraft.is_active}
                  onChange={(event) =>
                    setCreateDraft((prev) => ({ ...prev, is_active: event.target.checked }))
                  }
                  className="h-5 w-5 accent-violet-700"
                  disabled={isPending}
                />
                <span>Pelanggan aktif dan dapat dipilih pada pesanan baru</span>
              </label>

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
                <Button type="submit" variant="primary" loading={isPending} loadingLabel="Menyimpan...">
                  <Save className="h-4 w-4" aria-hidden="true" />
                  Simpan Pelanggan Baru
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

      {editTarget ? (
        <Card data-testid="edit-customer-card">
          <CardHeader
            title={`Ubah Pelanggan: ${editTarget.name}`}
            description="Perubahan berlaku untuk pesanan baru. Riwayat pesanan lama tetap memakai nama saat pesanan dibuat."
            action={
              <Button type="button" variant="secondary" size="sm" onClick={cancelEdit}>
                <X className="h-4 w-4" aria-hidden="true" />
                <span>Tutup</span>
              </Button>
            }
          />
          <CardBody>
            <form onSubmit={handleEditSubmit} className="space-y-4" noValidate>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field.Text
                  id="edit-customer-name"
                  name="name"
                  label="Nama pelanggan"
                  required
                  value={editDraft.name}
                  onChange={(event) => {
                    setEditDraft((prev) => ({ ...prev, name: event.target.value }));
                    setEditErrors((prev) => ({ ...prev, name: "" }));
                  }}
                  maxLength={120}
                  error={editErrors.name}
                  disabled={isPending}
                />

                <Field.Select
                  id="edit-customer-group"
                  name="group_type"
                  label="Kelompok"
                  required
                  options={GROUP_SELECT_OPTIONS}
                  value={editDraft.group_type}
                  onChange={(event) =>
                    setEditDraft((prev) => ({
                      ...prev,
                      group_type: event.target.value as CustomerGroup,
                    }))
                  }
                  error={editErrors.group_type}
                  disabled={isPending}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field.Text
                  id="edit-customer-phone"
                  name="phone"
                  label="Nomor telepon (opsional)"
                  type="tel"
                  inputMode="tel"
                  value={editDraft.phone}
                  onChange={(event) => {
                    setEditDraft((prev) => ({ ...prev, phone: event.target.value }));
                    setEditErrors((prev) => ({ ...prev, phone: "" }));
                  }}
                  maxLength={30}
                  error={editErrors.phone}
                  disabled={isPending}
                />

                <Field.Text
                  id="edit-customer-address"
                  name="address"
                  label="Alamat (opsional)"
                  value={editDraft.address}
                  onChange={(event) => {
                    setEditDraft((prev) => ({ ...prev, address: event.target.value }));
                    setEditErrors((prev) => ({ ...prev, address: "" }));
                  }}
                  maxLength={300}
                  error={editErrors.address}
                  disabled={isPending}
                />
              </div>

              <Field.Textarea
                id="edit-customer-notes"
                name="notes"
                label="Catatan (opsional)"
                value={editDraft.notes}
                onChange={(event) =>
                  setEditDraft((prev) => ({ ...prev, notes: event.target.value }))
                }
                maxLength={500}
                error={editErrors.notes}
                disabled={isPending}
              />

              <label
                htmlFor="edit-customer-active"
                className="flex min-h-12 cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border border-line bg-steel-50 px-3.5 py-2.5 text-sm text-ink"
              >
                <input
                  id="edit-customer-active"
                  name="is_active"
                  type="checkbox"
                  checked={editDraft.is_active}
                  onChange={(event) =>
                    setEditDraft((prev) => ({ ...prev, is_active: event.target.checked }))
                  }
                  className="h-5 w-5 accent-violet-700"
                  disabled={isPending}
                />
                <span>Pelanggan aktif</span>
              </label>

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
                <Button type="submit" variant="primary" loading={isPending} loadingLabel="Menyimpan...">
                  <Save className="h-4 w-4" aria-hidden="true" />
                  Simpan Perubahan
                </Button>
                <Button type="button" variant="secondary" disabled={isPending} onClick={cancelEdit}>
                  Batal
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[var(--radius-control)] border border-danger-fg/40 bg-danger-bg px-3 py-2.5 text-sm text-danger-fg"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      ) : null}

      <p role="status" aria-live="polite" className="text-xs text-muted">
        {isSearching && hasFilter
          ? "Mencari pelanggan..."
          : hasFilter
            ? `${rows.length} pelanggan cocok dengan filter.`
            : `${totalCount} pelanggan terdaftar.`}
      </p>

      {totalCount > loadedLimit && !hasFilter ? (
        <p className="text-xs text-muted">
          Hanya {loadedLimit} nama pertama yang dimuat. Ketik nama pada kolom pencarian untuk
          menemukan pelanggan lain.
        </p>
      ) : null}

      {hasFilter && searchError ? (
        <p role="alert" className="text-sm font-medium text-danger-fg">
          {searchError}
        </p>
      ) : null}

      {rows.length === 0 ? (
        <Card>
          <CardBody>
            <EmptyState
              icon={<UserSquare2 className="h-5 w-5" aria-hidden="true" />}
              title={hasFilter ? "Tidak ada pelanggan yang cocok" : "Belum ada pelanggan"}
              description={
                hasFilter
                  ? "Ubah kata kunci atau filter kelompok dan status untuk melihat pelanggan lain."
                  : "Tambahkan pelanggan pertama agar pesanan baru dapat dibuat atas nama mereka."
              }
              action={
                !hasFilter && !showCreateForm ? (
                  <Button type="button" variant="primary" onClick={() => setShowCreateForm(true)}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Tambah Pelanggan Pertama
                  </Button>
                ) : undefined
              }
            />
          </CardBody>
        </Card>
      ) : (
        <div data-testid="customers-list">
          <DataTable
            rows={rows}
            columns={columns}
            getRowKey={(customer) => customer.id}
            caption="Daftar pelanggan Determined Studio"
            emptyTitle="Belum ada pelanggan"
            emptyDescription="Tambahkan pelanggan lewat tombol Tambah Pelanggan."
          />
        </div>
      )}

      <Dialog
        open={Boolean(confirmDeactivate)}
        onClose={() => setConfirmDeactivate(null)}
        title="Nonaktifkan Pelanggan"
        description={
          confirmDeactivate
            ? `Pelanggan ${confirmDeactivate.name} tidak akan muncul pada pilihan pesanan baru. Riwayat pesanan lamanya tetap tersimpan.`
            : undefined
        }
        variant="danger"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDeactivate(null)}>
              Batal
            </Button>
            <Button
              variant="danger"
              loading={isPending}
              loadingLabel="Memproses..."
              onClick={() => confirmDeactivate && handleSetActive(confirmDeactivate, false)}
            >
              Ya, Nonaktifkan
            </Button>
          </>
        }
      />
    </div>
  );
}
