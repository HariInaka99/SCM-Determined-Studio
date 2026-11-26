import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { SkeletonCard } from "@/components/ui/skeleton";
import { getHomeForRoles } from "@/lib/auth/role-config";
import { getSessionUser } from "@/lib/auth/session";

async function RoleHomeRedirect() {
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
  redirect(getHomeForRoles(session.roles));
  return null;
}

export default function AppHomePage() {
  return (
    <Suspense fallback={<SkeletonCard rows={2} label="Mengalihkan ke beranda peran" />}>
      <RoleHomeRedirect />
    </Suspense>
  );
}
