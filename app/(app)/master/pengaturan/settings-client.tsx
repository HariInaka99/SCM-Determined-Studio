"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Landmark,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { tanggalJamWib } from "@/lib/format";
import { MESSAGES } from "@/lib/messages";
import {
  DEFAULT_BANK_TEMPLATES,
  STUDIO_SETTINGS_DEFAULTS,
  studioSettingsSchema,
  type BankAccount,
} from "@/lib/validation/master";
import {
  updateStudioSettingsAction,
  type StudioSettingsFieldErrors,
} from "@/app/(app)/master/pengaturan/actions";

export type StudioSettingsViewData = {
  studio_name: string;
  contact_whatsapp: string;
  address: string;
  bank_accounts: BankAccount[];
  dp_percent: number;
  waste_percent: number;
  reservation_expiry_days: number;
  count_tolerance_pct: number;
  require_second_checker: boolean;
  updated_at: string;
};

export type SettingsAuditEntry = {
  id: number;
  actorName: string;
  createdAt: string;
  summary: string;
};

function buildInitialBankRows(saved: BankAccount[]): BankAccount[] {
  if (saved.length > 0) return saved;
  return DEFAULT_BANK_TEMPLATES.map((bank) => ({
    bank,
    account_number: "",
    account_name: "",
  }));
}

function parseNumberInput(raw: string): number {
  const normalized = raw.trim().replace(",", ".");
  if (!normalized) return Number.NaN;
  return Number(normalized);
}

export function StudioSettingsClient({
  initialData,
  hasOwnerConfirmed,
  auditEntries,
}: {
  initialData: StudioSettingsViewData;
  hasOwnerConfirmed: boolean;
  auditEntries: SettingsAuditEntry[];
}) {
  const router = useRouter();
  const { notify } = useToast();
  const [isPending, startTransition] = useTransition();

  const [studioName, setStudioName] = useState(initialData.studio_name);
  const [contactWhatsapp, setContactWhatsapp] = useState(initialData.contact_whatsapp);
  const [address, setAddress] = useState(initialData.address);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>(() =>
    buildInitialBankRows(initialData.bank_accounts),
  );
  const [dpPercent, setDpPercent] = useState(String(initialData.dp_percent));
  const [wastePercent, setWastePercent] = useState(String(initialData.waste_percent));
  const [reservationExpiryDays, setReservationExpiryDays] = useState(
    String(initialData.reservation_expiry_days),
  );
  const [countTolerancePct, setCountTolerancePct] = useState(
    String(initialData.count_tolerance_pct),
  );
  const [requireSecondChecker, setRequireSecondChecker] = useState(
    initialData.require_second_checker,
  );

  const [formStatus, setFormStatus] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<StudioSettingsFieldErrors>({});

  function clearFieldError(key: string) {
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    if (formStatus?.kind === "error") {
      setFormStatus(null);
    }
  }

  function updateBankRow(index: number, key: keyof BankAccount, value: string) {
    setBankAccounts((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [key]: value } : row)),
    );
    clearFieldError(`bank_accounts.${index}.${key}`);
  }

  function addBankRow() {
    if (bankAccounts.length >= 10) return;
    setBankAccounts((prev) => [...prev, { bank: "", account_number: "", account_name: "" }]);
  }

  function removeBankRow(index: number) {
    setBankAccounts((prev) => prev.filter((_, idx) => idx !== index));
    setFieldErrors((prev) => {
      const next: StudioSettingsFieldErrors = {};
      for (const [k, v] of Object.entries(prev)) {
        if (!k.startsWith("bank_accounts.")) {
          next[k] = v;
        }
      }
      return next;
    });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormStatus(null);
    setFieldErrors({});

    const payload = {
      studio_name: studioName,
      contact_whatsapp: contactWhatsapp,
      address,
      bank_accounts: bankAccounts,
      dp_percent: parseNumberInput(dpPercent),
      waste_percent: parseNumberInput(wastePercent),
      reservation_expiry_days: parseNumberInput(reservationExpiryDays),
      count_tolerance_pct: parseNumberInput(countTolerancePct),
      require_second_checker: requireSecondChecker,
    };

    const clientCheck = studioSettingsSchema.safeParse(payload);
    if (!clientCheck.success) {
      const nextErrors: StudioSettingsFieldErrors = {};
      for (const issue of clientCheck.error.issues) {
        const key = issue.path.join(".");
        if (key && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      setFormStatus({ kind: "error", text: MESSAGES.master.settingsSaveError });
      return;
    }

    startTransition(async () => {
      const res = await updateStudioSettingsAction(payload);
      if (!res.ok) {
        setFormStatus({ kind: "error", text: res.message });
        setFieldErrors(res.fieldErrors ?? {});
        notify({ variant: "error", title: "Gagal menyimpan pengaturan", description: res.message });
        return;
      }

      setFormStatus({ kind: "success", text: res.message });
      notify({ variant: "success", title: "Pengaturan tersimpan", description: res.message });
      router.refresh();
    });
  }

  const showDefaultBadge = !hasOwnerConfirmed;
  const noSavedBanks = initialData.bank_accounts.length === 0;

  return (
    <div className="space-y-5">
      {showDefaultBadge ? (
        <Card variant="warning">
          <CardBody className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="warning" data-testid="settings-default-badge">
                  {MESSAGES.master.defaultUnconfirmed}
                </Badge>
                <span className="text-xs font-medium text-warning-fg">
                  Rujukan Q-08 sampai Q-12 dan Q-17
                </span>
              </div>
              <p className="text-sm text-ink">
                Angka DP (50%), buangan kain (5%), masa reservasi (3 hari), toleransi opname (2%),
                dan rekening invoice masih memakai nilai awal. Periksa lalu simpan agar tercatat
                sebagai konfirmasi pemilik.
              </p>
            </div>
          </CardBody>
        </Card>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-card)] border border-success-fg/25 bg-success-bg px-4 py-3 text-sm text-success-fg">
          <div className="flex items-center gap-2 font-semibold">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span data-testid="settings-confirmed-badge">{MESSAGES.master.confirmedByOwner}</span>
          </div>
          <span className="text-xs font-medium">
            Terakhir diperbarui: {tanggalJamWib(initialData.updated_at)}
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {formStatus ? (
          <div
            role={formStatus.kind === "error" ? "alert" : "status"}
            data-testid="settings-form-status"
            className={
              formStatus.kind === "error"
                ? "flex items-start gap-2.5 rounded-[var(--radius-control)] border border-danger-fg/30 bg-danger-bg px-4 py-3 text-sm font-medium text-danger-fg"
                : "flex items-start gap-2.5 rounded-[var(--radius-control)] border border-success-fg/30 bg-success-bg px-4 py-3 text-sm font-medium text-success-fg"
            }
          >
            {formStatus.kind === "error" ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{formStatus.text}</span>
          </div>
        ) : null}

        <Card>
          <CardHeader
            title="Identitas Studio"
            description="Ditampilkan pada kop SPK, invoice, dan lembar rincian pengemasan."
          />
          <CardBody className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field
                name="studio_name"
                label="Nama studio"
                value={studioName}
                onChange={(e) => {
                  setStudioName(e.target.value);
                  clearFieldError("studio_name");
                }}
                error={fieldErrors.studio_name}
                required
              />
              <Field
                name="contact_whatsapp"
                type="tel"
                label="Nomor WhatsApp studio"
                placeholder="TODO(pemilik) — mis. 0812xxxxxxxx"
                hint={
                  !initialData.contact_whatsapp
                    ? "Belum diisi (TODO(pemilik)). Muncul di kop dokumen cetak."
                    : "Muncul di kop invoice dan SPK."
                }
                value={contactWhatsapp}
                onChange={(e) => {
                  setContactWhatsapp(e.target.value);
                  clearFieldError("contact_whatsapp");
                }}
                error={fieldErrors.contact_whatsapp}
              />
            </div>

            <Field.Textarea
              name="address"
              label="Alamat workshop"
              placeholder="TODO(pemilik) — alamat lengkap workshop Determined Studio"
              hint={
                !initialData.address
                  ? "Belum diisi (TODO(pemilik)). Muncul di kop invoice dan SPK."
                  : undefined
              }
              rows={2}
              value={address}
              onChange={(e) => {
                setAddress(e.target.value);
                clearFieldError("address");
              }}
              error={fieldErrors.address}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Rekening Bank untuk Invoice"
            description="Transfer pelanggan (BCA dan Mandiri) dicantumkan pada halaman cetak invoice."
            action={
              noSavedBanks ? (
                <Badge variant="warning">TODO(pemilik) · belum diisi</Badge>
              ) : (
                <Badge variant="steel">{initialData.bank_accounts.length} rekening tersimpan</Badge>
              )
            }
          />
          <CardBody className="space-y-4">
            {bankAccounts.map((row, index) => (
              <div
                key={`bank-row-${index}`}
                className="rounded-[var(--radius-card)] border border-line bg-canvas p-4"
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink">
                    <Landmark className="h-4 w-4 text-steel-700" aria-hidden="true" />
                    Rekening #{index + 1}
                  </span>
                  {bankAccounts.length > 1 ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => removeBankRow(index)}
                      aria-label={`Hapus rekening nomor ${index + 1}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      <span>Hapus</span>
                    </Button>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  <Field
                    name={`bank_accounts.${index}.bank`}
                    label="Nama bank"
                    placeholder="BCA atau Mandiri"
                    value={row.bank}
                    onChange={(e) => updateBankRow(index, "bank", e.target.value)}
                    error={fieldErrors[`bank_accounts.${index}.bank`]}
                  />
                  <Field
                    name={`bank_accounts.${index}.account_number`}
                    label="Nomor rekening"
                    placeholder="TODO(pemilik)"
                    value={row.account_number}
                    onChange={(e) => updateBankRow(index, "account_number", e.target.value)}
                    error={fieldErrors[`bank_accounts.${index}.account_number`]}
                  />
                  <Field
                    name={`bank_accounts.${index}.account_name`}
                    label="Atas nama"
                    placeholder="TODO(pemilik)"
                    value={row.account_name}
                    onChange={(e) => updateBankRow(index, "account_name", e.target.value)}
                    error={fieldErrors[`bank_accounts.${index}.account_name`]}
                  />
                </div>
              </div>
            ))}

            <div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={addBankRow}
                disabled={bankAccounts.length >= 10}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Tambah Rekening Lain</span>
              </Button>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Aturan Operasional Pesanan, Stok, dan Pengemasan"
            description="Dipakai langsung oleh fungsi database saat menghitung DP, kebutuhan kain, masa reservasi, opname, dan verifikasi paket."
          />
          <CardBody className="space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="text-xs font-medium text-muted">Batas: 1 sampai 100%</span>
                  {showDefaultBadge &&
                  initialData.dp_percent === STUDIO_SETTINGS_DEFAULTS.dpPercent ? (
                    <Badge variant="warning">{MESSAGES.master.defaultUnconfirmed}</Badge>
                  ) : null}
                </div>
                <Field
                  name="dp_percent"
                  type="number"
                  step={1}
                  min={1}
                  max={100}
                  label="Persen uang muka / DP (%)"
                  hint="Default 50% (Q-09). Digunakan saat menghitung nominal DP pesanan diterima."
                  value={dpPercent}
                  onChange={(e) => {
                    setDpPercent(e.target.value);
                    clearFieldError("dp_percent");
                  }}
                  error={fieldErrors.dp_percent}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="text-xs font-medium text-muted">Batas: 0 sampai 50%</span>
                  {showDefaultBadge &&
                  initialData.waste_percent === STUDIO_SETTINGS_DEFAULTS.wastePercent ? (
                    <Badge variant="warning">{MESSAGES.master.defaultUnconfirmed}</Badge>
                  ) : null}
                </div>
                <Field
                  name="waste_percent"
                  type="number"
                  step="0.01"
                  min={0}
                  max={50}
                  label="Persen buangan potong kain (%)"
                  hint="Default 5% (Q-08). Hanya berlaku untuk kain; tidak memengaruhi aksesori."
                  value={wastePercent}
                  onChange={(e) => {
                    setWastePercent(e.target.value);
                    clearFieldError("waste_percent");
                  }}
                  error={fieldErrors.waste_percent}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="text-xs font-medium text-muted">Batas: 1 sampai 60 hari</span>
                  {showDefaultBadge &&
                  initialData.reservation_expiry_days ===
                    STUDIO_SETTINGS_DEFAULTS.reservationExpiryDays ? (
                    <Badge variant="warning">{MESSAGES.master.defaultUnconfirmed}</Badge>
                  ) : null}
                </div>
                <Field
                  name="reservation_expiry_days"
                  type="number"
                  step={1}
                  min={1}
                  max={60}
                  label="Masa kedaluwarsa reservasi sebelum DP (hari)"
                  hint="Default 3 hari (Q-10). Reservasi dilepas otomatis bila DP belum settled melewati batas ini."
                  value={reservationExpiryDays}
                  onChange={(e) => {
                    setReservationExpiryDays(e.target.value);
                    clearFieldError("reservation_expiry_days");
                  }}
                  error={fieldErrors.reservation_expiry_days}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="text-xs font-medium text-muted">Batas: 0 sampai 100%</span>
                  {showDefaultBadge &&
                  initialData.count_tolerance_pct === STUDIO_SETTINGS_DEFAULTS.countTolerancePct ? (
                    <Badge variant="warning">{MESSAGES.master.defaultUnconfirmed}</Badge>
                  ) : null}
                </div>
                <Field
                  name="count_tolerance_pct"
                  type="number"
                  step="0.01"
                  min={0}
                  max={100}
                  label="Toleransi selisih opname mingguan (%)"
                  hint="Default 2% (Q-11). Selisih di atas batas ini menunggu persetujuan pemilik."
                  value={countTolerancePct}
                  onChange={(e) => {
                    setCountTolerancePct(e.target.value);
                    clearFieldError("count_tolerance_pct");
                  }}
                  error={fieldErrors.count_tolerance_pct}
                  required
                />
              </div>
            </div>

            <div className="rounded-[var(--radius-card)] border border-line bg-canvas p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <label className="inline-flex min-h-12 cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    name="require_second_checker"
                    checked={requireSecondChecker}
                    onChange={(e) => setRequireSecondChecker(e.target.checked)}
                    className="mt-1 h-5 w-5 shrink-0 accent-violet-600"
                  />
                  <span className="space-y-1">
                    <span className="block text-sm font-semibold text-ink">
                      Wajib pemeriksa kedua saat menyelesaikan pengemasan
                    </span>
                    <span className="block text-xs leading-5 text-muted">
                      Bila aktif, orang yang mengonfirmasi selesai pengemasan tidak boleh sama
                      dengan orang yang mengemas paket. Default nonaktif (Q-17).
                    </span>
                  </span>
                </label>
                {showDefaultBadge &&
                initialData.require_second_checker ===
                  STUDIO_SETTINGS_DEFAULTS.requireSecondChecker ? (
                  <Badge variant="warning">{MESSAGES.master.defaultUnconfirmed}</Badge>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <p className="text-xs text-muted">
                Setiap perubahan pengaturan studio otomatis tercatat pada tabel audit log.
              </p>
              <Button
                type="submit"
                variant="accent"
                loading={isPending}
                loadingLabel="Menyimpan pengaturan..."
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>Simpan Pengaturan Studio</span>
              </Button>
            </div>
          </CardBody>
        </Card>
      </form>

      <Card>
        <CardHeader
          title="Riwayat Perubahan Terakhir (Audit Log)"
          description="Menampilkan maksimal 5 pembaruan terakhir oleh pemilik pada pengaturan studio."
        />
        <CardBody>
          {auditEntries.length === 0 ? (
            <p className="text-sm text-muted">
              Belum ada catatan perubahan oleh pemilik. Simpan formulir di atas untuk mencatat
              konfirmasi pertama.
            </p>
          ) : (
            <ul className="divide-y divide-line" data-testid="settings-audit-list">
              {auditEntries.map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-wrap items-start justify-between gap-2 py-3"
                >
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-ink">{entry.actorName}</p>
                    <p className="text-xs text-muted">{entry.summary}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-muted">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {tanggalJamWib(entry.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
