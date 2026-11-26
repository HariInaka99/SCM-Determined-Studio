"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, KeyRound, Save } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { ROLE_LABELS, type AppRole } from "@/lib/auth/role-config";
import { updateOwnPasswordAction, updateProfileAction } from "@/app/(app)/profil/actions";

export type ProfileClientProps = {
  email: string;
  initialFullName: string;
  initialPhone: string;
  roles: AppRole[];
};

export function ProfileClient({ email, initialFullName, initialPhone, roles }: ProfileClientProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [isSavingProfile, startProfileSave] = useTransition();
  const [isSavingPassword, startPasswordSave] = useTransition();

  const [fullName, setFullName] = useState(initialFullName);
  const [phone, setPhone] = useState(initialPhone);
  const [profileStatus, setProfileStatus] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [profileFieldErrors, setProfileFieldErrors] = useState<
    Partial<Record<"fullName" | "phone", string>>
  >({});

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordStatus, setPasswordStatus] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [passwordFieldErrors, setPasswordFieldErrors] = useState<
    Partial<Record<"password" | "confirmPassword", string>>
  >({});

  function handleSaveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileStatus(null);
    setProfileFieldErrors({});

    startProfileSave(async () => {
      const res = await updateProfileAction({ fullName, phone });
      if (!res.ok) {
        setProfileStatus({ kind: "error", text: res.message });
        setProfileFieldErrors(res.fieldErrors ?? {});
        return;
      }
      setProfileStatus({ kind: "success", text: res.message });
      notify({ variant: "success", title: res.message });
      router.refresh();
    });
  }

  function handleSavePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordStatus(null);
    setPasswordFieldErrors({});

    startPasswordSave(async () => {
      const res = await updateOwnPasswordAction({ password, confirmPassword });
      if (!res.ok) {
        setPasswordStatus({ kind: "error", text: res.message });
        setPasswordFieldErrors(res.fieldErrors ?? {});
        return;
      }
      setPassword("");
      setConfirmPassword("");
      setPasswordStatus({ kind: "success", text: res.message });
      notify({ variant: "success", title: res.message });
    });
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <Card>
        <CardHeader
          title="Informasi Profil"
          description="Perbarui nama tampilan dan nomor telepon internal Anda."
          action={
            <div className="flex flex-wrap gap-1.5">
              {roles.map((role) => (
                <Badge key={role} variant="violet">
                  {ROLE_LABELS[role]}
                </Badge>
              ))}
            </div>
          }
        />
        <CardBody>
          <form onSubmit={handleSaveProfile} noValidate className="space-y-4">
            {profileStatus ? (
              <div
                role={profileStatus.kind === "error" ? "alert" : "status"}
                className={
                  profileStatus.kind === "error"
                    ? "flex items-start gap-2 rounded-[var(--radius-control)] border border-danger-fg/30 bg-danger-bg px-3.5 py-3 text-sm font-medium text-danger-fg"
                    : "flex items-start gap-2 rounded-[var(--radius-control)] border border-success-fg/30 bg-success-bg px-3.5 py-3 text-sm font-medium text-success-fg"
                }
              >
                {profileStatus.kind === "error" ? (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{profileStatus.text}</span>
              </div>
            ) : null}

            <Field label="Email akun" type="email" value={email} disabled />

            <Field
              name="fullName"
              label="Nama lengkap"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              error={profileFieldErrors.fullName}
              required
            />

            <Field
              name="phone"
              type="tel"
              label="Nomor telepon"
              placeholder="Mis. 0812xxxxxxxx"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              error={profileFieldErrors.phone}
            />

            <Button
              type="submit"
              variant="primary"
              loading={isSavingProfile}
              loadingLabel="Menyimpan profil..."
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>Simpan Profil</span>
            </Button>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Ganti Kata Sandi"
          description="Gunakan kata sandi kuat minimal 10 karakter."
        />
        <CardBody>
          <form onSubmit={handleSavePassword} noValidate className="space-y-4">
            {passwordStatus ? (
              <div
                role={passwordStatus.kind === "error" ? "alert" : "status"}
                className={
                  passwordStatus.kind === "error"
                    ? "flex items-start gap-2 rounded-[var(--radius-control)] border border-danger-fg/30 bg-danger-bg px-3.5 py-3 text-sm font-medium text-danger-fg"
                    : "flex items-start gap-2 rounded-[var(--radius-control)] border border-success-fg/30 bg-success-bg px-3.5 py-3 text-sm font-medium text-success-fg"
                }
              >
                {passwordStatus.kind === "error" ? (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{passwordStatus.text}</span>
              </div>
            ) : null}

            <Field
              name="password"
              type="password"
              label="Kata sandi baru"
              placeholder="Minimal 10 karakter"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={passwordFieldErrors.password}
              required
            />

            <Field
              name="confirmPassword"
              type="password"
              label="Ulangi kata sandi baru"
              placeholder="Ketik ulang kata sandi baru"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              error={passwordFieldErrors.confirmPassword}
              required
            />

            <Button
              type="submit"
              variant="secondary"
              loading={isSavingPassword}
              loadingLabel="Menyimpan sandi..."
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>Perbarui Kata Sandi</span>
            </Button>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}
