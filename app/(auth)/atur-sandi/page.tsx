import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { SkeletonCard } from "@/components/ui/skeleton";
import { getSessionUser } from "@/lib/auth/session";
import { MESSAGES } from "@/lib/messages";
import { ChangePasswordForm } from "@/app/(auth)/atur-sandi/change-password-form";

async function GuardedChangePassword() {
  await connection();
  const session = await getSessionUser();
  if (!session) {
    redirect("/masuk");
  }
  return <ChangePasswordForm />;
}

export default function AturSandiPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md space-y-4">
        <header className="rounded-[var(--radius-card)] bg-violet-500 px-5 py-4 text-ink shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide">
            {MESSAGES.auth.loginEyebrow}
          </p>
          <h1 className="mt-0.5 text-2xl font-semibold leading-8">
            {MESSAGES.auth.changePasswordTitle}
          </h1>
        </header>

        <Card>
          <CardHeader title="Kata Sandi Baru" description={MESSAGES.auth.changePasswordDesc} />
          <CardBody>
            <Suspense fallback={<SkeletonCard rows={3} label="Memeriksa sesi pengguna" />}>
              <GuardedChangePassword />
            </Suspense>
          </CardBody>
        </Card>
      </div>
    </main>
  );
}
