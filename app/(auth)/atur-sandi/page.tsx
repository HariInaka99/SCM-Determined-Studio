import Link from "next/link";
import { Card, CardBody, CardHeader } from "@/components/ui/card";

export default function AturSandiPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
      <Card className="w-full max-w-md">
        <CardHeader title="Ganti Kata Sandi Pertama" />
        <CardBody className="space-y-4 text-sm text-muted">
          <p>
            Penggantian kata sandi sementara pada login pertama akan diaktifkan pada Fase 3 (P3-02).
          </p>
          <Link href="/masuk" className="inline-block font-semibold text-violet-700 underline">
            Kembali ke halaman masuk
          </Link>
        </CardBody>
      </Card>
    </main>
  );
}
