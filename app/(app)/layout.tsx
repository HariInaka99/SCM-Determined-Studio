import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AppShell } from "@/components/domain/app-shell";
import { SkeletonCard } from "@/components/ui/skeleton";
import { getSessionUser } from "@/lib/auth/session";

async function AuthenticatedAppShell({ children }: { children: ReactNode }) {
  await connection();
  const session = await getSessionUser();

  if (!session) {
    redirect("/masuk");
  }
  if (!session.isActive || session.roles.length === 0) {
    redirect("/masuk?alasan=nonaktif");
  }
  if (session.mustChangePassword) {
    redirect("/atur-sandi");
  }

  return (
    <AppShell user={{ fullName: session.fullName, roles: session.roles }}>{children}</AppShell>
  );
}

function AppShellFallback() {
  return (
    <div className="min-h-screen bg-canvas p-4 lg:p-6">
      <div className="mx-auto max-w-5xl space-y-4">
        <SkeletonCard rows={2} label="Memuat sesi pengguna" />
        <SkeletonCard rows={4} label="Memuat halaman" />
      </div>
    </div>
  );
}

export default function AppGroupLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AppShellFallback />}>
      <AuthenticatedAppShell>{children}</AuthenticatedAppShell>
    </Suspense>
  );
}
