import { Suspense, type ReactNode } from "react";
import { SkeletonCard } from "@/components/ui/skeleton";
import { requirePageRole, type AppRole } from "@/lib/auth/roles";

async function GuardInner({ roles, children }: { roles: AppRole[]; children: ReactNode }) {
  await requirePageRole(roles);
  return <>{children}</>;
}

export function RoleGuard({ roles, children }: { roles: AppRole[]; children: ReactNode }) {
  return (
    <Suspense fallback={<SkeletonCard rows={3} label="Memeriksa hak akses halaman" />}>
      <GuardInner roles={roles}>{children}</GuardInner>
    </Suspense>
  );
}
