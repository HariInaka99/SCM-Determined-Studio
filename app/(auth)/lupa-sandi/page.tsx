import Link from "next/link";
import { Card, CardBody, CardHeader } from "@/components/ui/card";

export default function LupaSandiPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
      <Card className="w-full max-w-md">
        <CardHeader title="Atur Ulang Kata Sandi" />
        <CardBody className="space-y-4 text-sm text-muted">
          <p>
            Permintaan pemulihan kata sandi lewat email akan diaktifkan pada Fase 3 (Autentikasi
            Supabase).
          </p>
          <Link href="/masuk" className="inline-block font-semibold text-violet-700 underline">
            Kembali ke halaman masuk
          </Link>
        </CardBody>
      </Card>
    </main>
  );
}
