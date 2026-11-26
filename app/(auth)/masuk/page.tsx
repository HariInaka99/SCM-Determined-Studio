import { Suspense } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { SkeletonCard } from "@/components/ui/skeleton";
import { MESSAGES } from "@/lib/messages";
import { LoginForm } from "@/app/(auth)/masuk/login-form";

export default function MasukPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md space-y-4">
        <header className="rounded-[var(--radius-card)] bg-violet-500 px-5 py-4 text-ink shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide">
            {MESSAGES.auth.loginEyebrow}
          </p>
          <h1 className="mt-0.5 text-2xl font-semibold leading-8">{MESSAGES.auth.loginTitle}</h1>
        </header>

        <Card>
          <CardHeader title={MESSAGES.auth.loginCardTitle} />
          <CardBody>
            <Suspense fallback={<SkeletonCard rows={3} label="Memuat formulir masuk" />}>
              <LoginForm />
            </Suspense>
          </CardBody>
        </Card>
      </div>
    </main>
  );
}
