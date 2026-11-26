"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  BarChart3,
  Boxes,
  CheckSquare,
  ClipboardCheck,
  ClipboardList,
  Database,
  LayoutDashboard,
  Scissors,
  Users,
} from "lucide-react";
import {
  parseAppRole,
  ROLE_HOME,
  ROLE_LABELS,
  ROLE_NAV_ITEMS,
  type AppRole,
  type NavItem,
} from "@/lib/auth/roles";
import { cn } from "@/lib/cn";
import { ToastProvider } from "@/components/ui/toast";

function NavIcon({ icon }: { icon: NavItem["icon"] }) {
  const cls = "h-5 w-5 shrink-0";
  switch (icon) {
    case "dashboard":
      return <LayoutDashboard className={cls} aria-hidden="true" />;
    case "orders":
      return <ClipboardList className={cls} aria-hidden="true" />;
    case "production":
      return <Scissors className={cls} aria-hidden="true" />;
    case "stock":
      return <Boxes className={cls} aria-hidden="true" />;
    case "opname":
      return <ClipboardCheck className={cls} aria-hidden="true" />;
    case "customers":
      return <Users className={cls} aria-hidden="true" />;
    case "approvals":
      return <CheckSquare className={cls} aria-hidden="true" />;
    case "reports":
      return <BarChart3 className={cls} aria-hidden="true" />;
    case "master":
      return <Database className={cls} aria-hidden="true" />;
  }
}

function isItemActive(pathname: string, item: NavItem): boolean {
  if (item.href === "/stok" && pathname.startsWith("/stok/opname")) {
    return false;
  }
  return pathname === item.href || pathname.startsWith(`${item.matchPrefix}/`);
}

function readCookieRole(): AppRole | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|;\s*)ds_dev_role=([^;]+)/);
  if (!match) return null;
  const value = decodeURIComponent(match[1]);
  return value === "admin" || value === "produksi" || value === "pemilik" ? value : null;
}

function RouteAndRoleSync({
  onRole,
  onPathname,
}: {
  onRole: (role: AppRole) => void;
  onPathname: (pathname: string) => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const peranParam = searchParams.get("peran");

  useEffect(() => {
    onPathname(pathname);
  }, [pathname, onPathname]);

  useEffect(() => {
    if (peranParam === "admin" || peranParam === "produksi" || peranParam === "pemilik") {
      document.cookie = `ds_dev_role=${peranParam}; path=/; max-age=86400; SameSite=Lax`;
      onRole(peranParam);
      return;
    }
    const fromCookie = readCookieRole();
    if (fromCookie) {
      onRole(fromCookie);
    }
  }, [peranParam, onRole]);

  return null;
}

export type AppShellProps = {
  initialRole?: AppRole;
  children: ReactNode;
};

export function AppShell({ initialRole = "pemilik", children }: AppShellProps) {
  const router = useRouter();
  const [role, setRole] = useState<AppRole>(() => parseAppRole(initialRole));
  const [pathname, setPathname] = useState("");
  const navItems = ROLE_NAV_ITEMS[role];

  function handleRoleChange(nextRole: AppRole) {
    setRole(nextRole);
    document.cookie = `ds_dev_role=${nextRole}; path=/; max-age=86400; SameSite=Lax`;
    router.push(ROLE_HOME[nextRole]);
  }

  return (
    <ToastProvider>
      <Suspense fallback={null}>
        <RouteAndRoleSync onRole={setRole} onPathname={setPathname} />
      </Suspense>
      <div className="flex min-h-screen flex-col bg-canvas text-ink">
        <header
          data-app-shell-nav
          className="sticky top-0 z-30 border-b border-violet-600/30 bg-violet-500 text-ink print:hidden"
        >
          <div className="mx-auto flex min-h-16 max-w-screen-2xl items-center justify-between gap-3 px-4 py-2">
            <div className="flex min-w-0 items-center gap-3">
              <Link
                href={ROLE_HOME[role]}
                className="truncate text-base font-bold leading-6 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700"
              >
                Determined Studio
              </Link>
              <span className="hidden rounded-[var(--radius-control)] bg-violet-100 px-2.5 py-0.5 text-xs font-semibold text-violet-700 sm:inline-flex">
                SCM Internal
              </span>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="dev-role-select"
                className="hidden text-xs font-semibold text-ink sm:inline"
              >
                Peran
              </label>
              <select
                id="dev-role-select"
                aria-label="Pilih peran tampilan sementara"
                value={role}
                onChange={(event) => handleRoleChange(event.target.value as AppRole)}
                className="min-h-11 rounded-[var(--radius-control)] border border-violet-700/40 bg-surface px-3 text-sm font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700"
              >
                {(Object.keys(ROLE_LABELS) as AppRole[]).map((key) => (
                  <option key={key} value={key}>
                    {ROLE_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </header>

        <div className="mx-auto flex w-full max-w-screen-2xl flex-1">
          <aside
            data-app-shell-nav
            aria-label="Navigasi utama"
            className="hidden w-[260px] shrink-0 border-r border-steel-700/25 bg-steel-500 p-4 text-ink lg:flex lg:flex-col lg:justify-between print:hidden"
          >
            <nav className="space-y-1.5">
              <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wide text-ink">
                Menu {ROLE_LABELS[role]}
              </p>
              {navItems.map((item) => {
                const active = isItemActive(pathname, item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-12 items-center gap-3 rounded-[var(--radius-control)] px-3.5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700",
                      active
                        ? "border-l-4 border-violet-600 bg-violet-100 text-violet-700"
                        : "text-ink hover:bg-steel-400/60",
                    )}
                  >
                    <NavIcon icon={item.icon} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="rounded-[var(--radius-control)] bg-steel-100 p-3 text-xs text-steel-700">
              <p className="font-semibold text-ink">Mode Pratinjau Peran</p>
              <p className="mt-0.5 leading-4">
                Autentikasi dan izin basis data diaktifkan di Fase 3.
              </p>
            </div>
          </aside>

          <main className="min-w-0 flex-1 px-4 py-5 pb-24 lg:px-6 lg:py-6 lg:pb-8 print:p-0 print:pb-0">
            <div className="mx-auto max-w-[1200px] print:max-w-none">{children}</div>
          </main>
        </div>

        <nav
          data-app-shell-nav
          aria-label="Navigasi bawah"
          className="fixed right-0 bottom-0 left-0 z-30 border-t border-steel-700/25 bg-steel-500 text-ink lg:hidden print:hidden"
        >
          <ul className={cn("grid", navItems.length === 3 ? "grid-cols-3" : "grid-cols-5")}>
            {navItems.map((item) => {
              const active = isItemActive(pathname, item);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-16 flex-col items-center justify-center gap-1 px-1 py-2 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700",
                      active
                        ? "border-t-2 border-violet-600 bg-violet-100 text-violet-700"
                        : "text-ink",
                    )}
                  >
                    <NavIcon icon={item.icon} />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </ToastProvider>
  );
}
