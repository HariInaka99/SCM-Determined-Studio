"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  Copy,
  KeyRound,
  Shield,
  UserCheck,
  UserPlus,
  UserX,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { ROLE_LABELS, type AppRole } from "@/lib/auth/role-config";
import {
  createUserAction,
  resetTemporaryPasswordAction,
  setUserActiveAction,
  toggleUserRoleAction,
} from "@/app/(app)/master/pengguna/actions";

export type ManagedUser = {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  isActive: boolean;
  roles: AppRole[];
  mustChangePassword: boolean;
};

const ALL_ROLES: AppRole[] = ["admin", "produksi", "pemilik"];

export function UserManagementClient({
  users,
  currentUserId,
}: {
  users: ManagedUser[];
  currentUserId: string;
}) {
  const router = useRouter();
  const { notify } = useToast();
  const [isPending, startTransition] = useTransition();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<AppRole[]>(["admin"]);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<"fullName" | "email" | "roles", string>>
  >({});

  const [actionError, setActionError] = useState<string | null>(null);
  const [tempPasswordInfo, setTempPasswordInfo] = useState<{
    email: string;
    password: string;
    label: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const [confirmDeactivate, setConfirmDeactivate] = useState<ManagedUser | null>(null);
  const [confirmReset, setConfirmReset] = useState<ManagedUser | null>(null);

  function toggleNewRole(role: AppRole) {
    setSelectedRoles((prev) =>
      prev.includes(role) ? prev.filter((item) => item !== role) : [...prev, role],
    );
  }

  function handleCreateUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});
    setActionError(null);

    startTransition(async () => {
      const res = await createUserAction({
        fullName,
        email,
        roles: selectedRoles,
      });

      if (!res.ok) {
        setFormError(res.message);
        setFieldErrors(res.fieldErrors ?? {});
        return;
      }

      setFullName("");
      setEmail("");
      setSelectedRoles(["admin"]);
      setTempPasswordInfo({
        email: res.email,
        password: res.temporaryPassword,
        label: "Akun baru dibuat — serahkan kata sandi sementara ini sekali saja",
      });
      setCopied(false);
      notify({
        variant: "success",
        title: "Pengguna baru dibuat",
        description: `${res.fullName} wajib mengganti sandi saat login pertama.`,
      });
      router.refresh();
    });
  }

  function handleToggleRole(user: ManagedUser, role: AppRole) {
    setActionError(null);
    const currentlyHas = user.roles.includes(role);
    startTransition(async () => {
      const res = await toggleUserRoleAction({
        userId: user.id,
        role,
        grant: !currentlyHas,
      });

      if (!res.ok) {
        setActionError(res.message);
        notify({ variant: "error", title: "Gagal mengubah peran", description: res.message });
        return;
      }

      notify({ variant: "success", title: res.message });
      router.refresh();
    });
  }

  function handleToggleActive(user: ManagedUser, active: boolean) {
    setActionError(null);
    startTransition(async () => {
      const res = await setUserActiveAction({ userId: user.id, active });
      setConfirmDeactivate(null);

      if (!res.ok) {
        setActionError(res.message);
        notify({ variant: "error", title: "Tindakan ditolak", description: res.message });
        return;
      }

      notify({ variant: "success", title: res.message });
      router.refresh();
    });
  }

  function handleResetPassword(user: ManagedUser) {
    setActionError(null);
    startTransition(async () => {
      const res = await resetTemporaryPasswordAction({ userId: user.id });
      setConfirmReset(null);

      if (!res.ok) {
        setActionError(res.message);
        notify({ variant: "error", title: "Gagal reset sandi", description: res.message });
        return;
      }

      setTempPasswordInfo({
        email: user.email,
        password: res.temporaryPassword,
        label: "Kata sandi sementara baru — wajib diganti saat login berikutnya",
      });
      setCopied(false);
      notify({ variant: "success", title: "Kata sandi sementara diperbarui" });
      router.refresh();
    });
  }

  async function copyTempPassword() {
    if (!tempPasswordInfo) return;
    try {
      await navigator.clipboard.writeText(tempPasswordInfo.password);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="space-y-5">
      {tempPasswordInfo ? (
        <Card variant="warning">
          <CardHeader variant="warning" title={tempPasswordInfo.label} />
          <CardBody className="space-y-3">
            <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs text-muted">Email pengguna</p>
                <p className="font-semibold text-ink">{tempPasswordInfo.email}</p>
              </div>
              <div>
                <p className="text-xs text-muted">Kata sandi sementara</p>
                <p
                  data-testid="temporary-password"
                  className="font-mono text-base font-bold text-ink"
                >
                  {tempPasswordInfo.password}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={copyTempPassword}>
                {copied ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{copied ? "Tersalin" : "Salin Kata Sandi"}</span>
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setTempPasswordInfo(null)}>
                Tutup
              </Button>
            </div>
          </CardBody>
        </Card>
      ) : null}

      {actionError ? (
        <div
          role="alert"
          data-testid="user-action-error"
          className="flex items-start gap-2.5 rounded-[var(--radius-control)] border border-danger-fg/30 bg-danger-bg px-4 py-3 text-sm font-medium text-danger-fg"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      ) : null}

      <Card>
        <CardHeader
          title="Tambah Pengguna Baru"
          description="Kata sandi sementara acak dibuat otomatis dan wajib diganti pada login pertama."
        />
        <CardBody>
          <form onSubmit={handleCreateUser} noValidate className="space-y-4">
            {formError ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-[var(--radius-control)] border border-danger-fg/30 bg-danger-bg px-3.5 py-3 text-sm font-medium text-danger-fg"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field
                name="fullName"
                label="Nama lengkap"
                placeholder="Mis. Nama staf admin atau produksi"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (fieldErrors.fullName) {
                    setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
                  }
                  if (formError) setFormError(null);
                }}
                error={fieldErrors.fullName}
                required
              />
              <Field
                name="email"
                type="email"
                label="Email akun"
                placeholder="staf@studio.id"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  }
                  if (formError) setFormError(null);
                }}
                error={fieldErrors.email}
                required
              />
            </div>

            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold text-ink">
                Peran pengguna (boleh lebih dari satu)
              </legend>
              <div className="flex flex-wrap gap-3">
                {ALL_ROLES.map((role) => {
                  const checked = selectedRoles.includes(role);
                  return (
                    <label
                      key={role}
                      className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-line-strong bg-surface px-4 text-sm font-semibold text-ink"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleNewRole(role)}
                        className="h-4 w-4 accent-violet-600"
                      />
                      <span>{ROLE_LABELS[role]}</span>
                    </label>
                  );
                })}
              </div>
              {fieldErrors.roles ? (
                <p role="alert" className="text-xs font-medium text-danger-fg">
                  {fieldErrors.roles}
                </p>
              ) : null}
            </fieldset>

            <div>
              <Button
                type="submit"
                variant="accent"
                loading={isPending}
                loadingLabel="Membuat akun..."
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                <span>Buat Pengguna</span>
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title={`Daftar Pengguna (${users.length})`}
          description="Atur peran jamak, status aktif, atau buat kata sandi sementara baru."
        />
        <CardBody>
          {users.length === 0 ? (
            <EmptyState
              title="Belum ada pengguna terdaftar"
              description="Tambahkan pengguna baru menggunakan formulir di atas."
            />
          ) : (
            <div className="space-y-3">
              {users.map((user) => {
                const isSelf = user.id === currentUserId;
                return (
                  <article
                    key={user.id}
                    data-testid={`user-card-${user.email}`}
                    className="rounded-[var(--radius-card)] border border-line bg-canvas p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-semibold text-ink">{user.fullName}</h3>
                          {isSelf ? <Badge variant="violet">Akun Anda</Badge> : null}
                          <Badge variant={user.isActive ? "success" : "danger"}>
                            {user.isActive ? "Aktif" : "Nonaktif"}
                          </Badge>
                          {user.mustChangePassword ? (
                            <Badge variant="warning">Perlu ganti sandi</Badge>
                          ) : null}
                        </div>
                        <p className="mt-0.5 text-sm text-muted">{user.email}</p>
                        {user.phone ? (
                          <p className="text-xs text-muted">Telepon: {user.phone}</p>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={isPending}
                          onClick={() => setConfirmReset(user)}
                        >
                          <KeyRound className="h-4 w-4" aria-hidden="true" />
                          <span>Reset Sandi</span>
                        </Button>
                        {user.isActive ? (
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={isPending}
                            onClick={() => setConfirmDeactivate(user)}
                          >
                            <UserX className="h-4 w-4" aria-hidden="true" />
                            <span>Nonaktifkan</span>
                          </Button>
                        ) : (
                          <Button
                            variant="primary"
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleToggleActive(user, true)}
                          >
                            <UserCheck className="h-4 w-4" aria-hidden="true" />
                            <span>Aktifkan</span>
                          </Button>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted">
                        <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                        Peran:
                      </span>
                      {ALL_ROLES.map((role) => {
                        const active = user.roles.includes(role);
                        return (
                          <button
                            key={role}
                            type="button"
                            disabled={isPending}
                            aria-pressed={active}
                            onClick={() => handleToggleRole(user, role)}
                            className={
                              active
                                ? "inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] bg-violet-600 px-3 text-xs font-semibold text-surface transition-colors hover:bg-violet-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700 disabled:opacity-55"
                                : "inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-steel-700 bg-surface px-3 text-xs font-semibold text-steel-700 transition-colors hover:bg-steel-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700 disabled:opacity-55"
                            }
                          >
                            <span>{ROLE_LABELS[role]}</span>
                            <span className="sr-only">{active ? "(aktif)" : "(tidak aktif)"}</span>
                          </button>
                        );
                      })}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </CardBody>
      </Card>

      <Dialog
        open={Boolean(confirmDeactivate)}
        onClose={() => setConfirmDeactivate(null)}
        title="Nonaktifkan Pengguna"
        description={
          confirmDeactivate
            ? `Pengguna ${confirmDeactivate.fullName} (${confirmDeactivate.email}) tidak akan dapat masuk ke sistem sampai diaktifkan kembali.`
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
              onClick={() => confirmDeactivate && handleToggleActive(confirmDeactivate, false)}
            >
              Ya, Nonaktifkan
            </Button>
          </>
        }
      />

      <Dialog
        open={Boolean(confirmReset)}
        onClose={() => setConfirmReset(null)}
        title="Reset Kata Sandi Sementara"
        description={
          confirmReset
            ? `Kata sandi lama milik ${confirmReset.fullName} akan diganti dengan sandi sementara acak yang wajib diubah pada login berikutnya.`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmReset(null)}>
              Batal
            </Button>
            <Button
              variant="primary"
              loading={isPending}
              loadingLabel="Membuat sandi..."
              onClick={() => confirmReset && handleResetPassword(confirmReset)}
            >
              Buat Sandi Sementara
            </Button>
          </>
        }
      />
    </div>
  );
}
