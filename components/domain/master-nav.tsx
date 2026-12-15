"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Boxes,
  CheckCircle2,
  FolderKanban,
  Shirt,
  SlidersHorizontal,
  Users,
  UserSquare2,
} from "lucide-react";
import { cn } from "@/lib/cn";

const MASTER_LINKS = [
  { href: "/master/kategori", label: "Kategori", icon: FolderKanban, ownerOnly: true },
  { href: "/master/produk", label: "Produk", icon: Shirt, ownerOnly: true },
  { href: "/master/bahan", label: "Bahan", icon: Boxes, ownerOnly: true },
  { href: "/master/pelanggan", label: "Pelanggan", icon: UserSquare2, ownerOnly: false },
  { href: "/master/pengguna", label: "Pengguna", icon: Users, ownerOnly: true },
  { href: "/master/pengaturan", label: "Pengaturan", icon: SlidersHorizontal, ownerOnly: true },
  { href: "/master/kesiapan", label: "Kesiapan Data", icon: CheckCircle2, ownerOnly: true },
] as const;

export function MasterNav({ showOwnerOnly = true }: { showOwnerOnly?: boolean }) {
  const pathname = usePathname();
  const visibleLinks = MASTER_LINKS.filter((item) => showOwnerOnly || !item.ownerOnly);

  // Admin hanya membuka Pelanggan, jadi subnavigasi satu tautan tidak perlu ditampilkan.
  if (visibleLinks.length <= 1) {
    return null;
  }

  return (
    <nav aria-label="Navigasi Master Data" className="flex items-center gap-2 overflow-x-auto pb-1">
      {visibleLinks.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex min-h-12 shrink-0 items-center gap-2 rounded-[var(--radius-control)] border px-3.5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700",
              active
                ? "border-violet-600 bg-violet-600 text-surface"
                : "border-line-strong bg-surface text-steel-700 hover:bg-steel-50",
            )}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
