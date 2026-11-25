import Link from "next/link";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Button } from "@/components/ui/button";

export default function MasukPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md space-y-4">
        <div className="rounded-[var(--radius-card)] bg-violet-500 px-5 py-4 text-ink shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide">Sistem SCM Internal</p>
          <h1 className="mt-0.5 text-2xl font-semibold leading-8">Masuk Determined Studio</h1>
        </div>

        <Card>
          <CardHeader title="Akun Internal (Kerangka Fase 1)" />
          <CardBody className="space-y-4">
            <Field label="Email" type="email" placeholder="nama@studio.id" disabled />
            <Field label="Kata sandi" type="password" placeholder="Masukkan kata sandi" disabled />
            <Button variant="primary" fullWidth disabled>
              Masuk (diaktifkan di Fase 3)
            </Button>
            <div className="flex items-center justify-between text-sm">
              <Link href="/lupa-sandi" className="font-semibold text-violet-700 underline">
                Lupa sandi
              </Link>
              <Link href="/dasbor" className="font-semibold text-violet-700 underline">
                Buka Pratinjau Shell
              </Link>
            </div>
          </CardBody>
        </Card>
      </div>
    </main>
  );
}
