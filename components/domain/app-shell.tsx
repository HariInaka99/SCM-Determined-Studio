"use client";

import { Suspense, useEffect, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Boxes,
  CheckSquare,
  ClipboardCheck,
  ClipboardList,
  Database,
  LayoutDashboard,
  LogOut,
  Scissors,
  Users,
} from "lucide-react";
import {
  getHomeForRoles,
  getNavItemsForRoles,
  ROLE_LABELS,
  type AppRole,
  type NavItem,
} from "@/lib/auth/role-config";
import { cn } from "@/lib/cn";
import { MESSAGES } from "@/lib/messages";
import { ToastProvider } from "@/components/ui/toast";
import { logoutAction } from "@/app/(app)/actions";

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

function PathnameSync({ onPathname }: { onPathname: (pathname: string) => void }) {
  const pathname = usePathname();
  useEffect(() => {
    onPathname(pathname);
  }, [pathname, onPathname]);
  return null;
}

export type AppShellUser = {
  fullName: string;
  roles: AppRole[];
};

export type AppShellProps = {
  user: AppShellUser;
  children: ReactNode;
};

export function AppShell({ user, children }: AppShellProps) {
  const [pathname, setPathname] = useState("");
  const [isLoggingOut, startLogout] = useTransition();

  const navItems = getNavItemsForRoles(user.roles);
  const homeHref = getHomeForRoles(user.roles);
  const roleSummary = user.roles.map((r) => ROLE_LABELS[r]).join(" · ");

  function handleLogout() {
    startLogout(async () => {
      await logoutAction();
    });
  }

  return (
    <ToastProvider>
      <Suspense fallback={null}>
        <PathnameSync onPathname={setPathname} />
      </Suspense>
      <div className="flex min-h-screen flex-col bg-canvas text-ink">
        <header
          data-app-shell-nav
          className="sticky top-0 z-30 border-b border-violet-600/30 bg-violet-500 text-ink print:hidden"
        >
          <div className="mx-auto flex min-h-16 max-w-screen-2xl items-center justify-between gap-3 px-4 py-2">
            <div className="flex min-w-0 items-center gap-3">
              <Link
                href={homeHref}
                className="truncate text-base font-bold leading-6 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700"
              >
                {MESSAGES.app.name}
              </Link>
              <span className="hidden rounded-[var(--radius-control)] bg-violet-100 px-2.5 py-0.5 text-xs font-semibold text-violet-700 sm:inline-flex">
                SCM Internal
              </span>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <Link
                href="/profil"
                className="inline-flex min-h-12 min-w-0 flex-col justify-center rounded-[var(--radius-control)] px-2.5 text-right transition-colors hover:bg-violet-400/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700"
              >
                <span className="truncate text-sm font-semibold leading-5 text-ink">
                  {user.fullName}
                </span>
                <span className="hidden truncate text-xs font-medium leading-4 text-ink sm:block">
                  {roleSummary}
                </span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                aria-busy={isLoggingOut || undefined}
                className="inline-flex min-h-12 cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-violet-700/40 bg-surface px-3.5 text-sm font-semibold text-violet-700 transition-colors duration-150 hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{isLoggingOut ? "Keluar..." : MESSAGES.auth.logoutButton}</span>
              </button>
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
                Menu {roleSummary}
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

            <Link
              href="/profil"
              className="block rounded-[var(--radius-control)] bg-steel-100 p-3 text-xs text-steel-700 transition-colors hover:bg-steel-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700"
            >
              <p className="truncate font-semibold text-ink">{user.fullName}</p>
              <p className="mt-0.5 leading-4">Peran: {roleSummary} · Profil</p>
            </Link>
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
          <ul
            className={cn(
              "grid",
              navItems.length <= 3
                ? "grid-cols-3"
                : navItems.length === 4
                  ? "grid-cols-4"
                  : "grid-cols-5",
            )}
          >
            {navItems.slice(0, 5).map((item) => {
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
