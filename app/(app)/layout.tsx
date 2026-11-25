import type { ReactNode } from "react";
import { AppShell } from "@/components/domain/app-shell";

export default function AppGroupLayout({ children }: { children: ReactNode }) {
  return <AppShell initialRole="pemilik">{children}</AppShell>;
}
