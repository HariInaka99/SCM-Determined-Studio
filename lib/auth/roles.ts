export type AppRole = "admin" | "produksi" | "pemilik";

export type NavItem = {
  href: string;
  label: string;
  matchPrefix: string;
  icon:
    | "dashboard"
    | "orders"
    | "production"
    | "stock"
    | "opname"
    | "customers"
    | "approvals"
    | "reports"
    | "master";
};

export const ROLE_LABELS: Record<AppRole, string> = {
  admin: "Admin",
  produksi: "Produksi",
  pemilik: "Pemilik",
};

export const ROLE_HOME: Record<AppRole, string> = {
  admin: "/pesanan",
  produksi: "/produksi",
  pemilik: "/dasbor",
};

export const ROLE_NAV_ITEMS: Record<AppRole, NavItem[]> = {
  admin: [
    { href: "/pesanan", label: "Pesanan", matchPrefix: "/pesanan", icon: "orders" },
    { href: "/stok", label: "Stok", matchPrefix: "/stok", icon: "stock" },
    {
      href: "/master/pelanggan",
      label: "Pelanggan",
      matchPrefix: "/master/pelanggan",
      icon: "customers",
    },
  ],
  produksi: [
    { href: "/produksi", label: "Antrean", matchPrefix: "/produksi", icon: "production" },
    { href: "/stok", label: "Stok", matchPrefix: "/stok", icon: "stock" },
    { href: "/stok/opname", label: "Opname", matchPrefix: "/stok/opname", icon: "opname" },
  ],
  pemilik: [
    { href: "/dasbor", label: "Dasbor", matchPrefix: "/dasbor", icon: "dashboard" },
    { href: "/pesanan", label: "Pesanan", matchPrefix: "/pesanan", icon: "orders" },
    { href: "/persetujuan", label: "Persetujuan", matchPrefix: "/persetujuan", icon: "approvals" },
    { href: "/laporan", label: "Laporan", matchPrefix: "/laporan", icon: "reports" },
    { href: "/master/kategori", label: "Master", matchPrefix: "/master", icon: "master" },
  ],
};

export function parseAppRole(value: string | null | undefined): AppRole {
  if (value === "admin" || value === "produksi" || value === "pemilik") {
    return value;
  }
  return "pemilik";
}
