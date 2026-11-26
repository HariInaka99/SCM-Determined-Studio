import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { MESSAGES } from "@/lib/messages";
import { ForgotPasswordForm } from "@/app/(auth)/lupa-sandi/forgot-password-form";

export default function LupaSandiPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md space-y-4">
        <header className="rounded-[var(--radius-card)] bg-violet-500 px-5 py-4 text-ink shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide">
            {MESSAGES.auth.loginEyebrow}
          </p>
          <h1 className="mt-0.5 text-2xl font-semibold leading-8">{MESSAGES.auth.forgotTitle}</h1>
        </header>

        <Card>
          <CardHeader title="Pemulihan Akses" description={MESSAGES.auth.forgotDesc} />
          <CardBody>
            <ForgotPasswordForm />
          </CardBody>
        </Card>
      </div>
    </main>
  );
}
