import {
  computeProductReadiness,
  type BankAccount,
} from "@/lib/validation/master";

export const READINESS_CATEGORY_VALUES = ["product", "material", "payment", "settings"] as const;

export type ReadinessCategory = (typeof READINESS_CATEGORY_VALUES)[number];

export type ReadinessCategoryMeta = {
  value: ReadinessCategory;
  label: string;
  description: string;
};

export const READINESS_CATEGORY_META: Record<ReadinessCategory, ReadinessCategoryMeta> = {
  product: {
    value: "product",
    label: "Produk dan ukuran",
    description:
      "Produk atau ukuran yang belum punya kebutuhan kain akan memblokir penerimaan pesanan untuk ukuran tersebut.",
  },
  material: {
    value: "material",
    label: "Batas minimum kain",
    description:
      "Kain tanpa batas minimum tidak memicu peringatan stok menipis saat opname mingguan.",
  },
  payment: {
    value: "payment",
    label: "Rekening pembayaran",
    description: "Invoice membutuhkan minimal satu rekening bank lengkap.",
  },
  settings: {
    value: "settings",
    label: "Pengaturan studio",
    description:
      "Nilai bawaan perlu diperiksa dan disimpan oleh pemilik agar dipakai sebagai keputusan resmi.",
  },
};

export type ReadinessProductInput = {
  id: string;
  name: string;
  is_active: boolean;
  standardSizes: readonly string[];
  specs: ReadonlyArray<{ size: string; fabric_per_unit: number }>;
};

export type ReadinessFabricInput = {
  id: string;
  name: string;
  unit: string;
  min_stock: number;
};

export type ReadinessInput = {
  products: readonly ReadinessProductInput[];
  fabrics: readonly ReadinessFabricInput[];
  bankAccounts: readonly BankAccount[];
  settingsConfirmed: boolean;
};

export type ReadinessIssue = {
  id: string;
  category: ReadinessCategory;
  title: string;
  detail: string;
  href: string;
  actionLabel: string;
};

export function buildReadinessIssues(input: ReadinessInput): ReadinessIssue[] {
  const issues: ReadinessIssue[] = [];

  for (const product of input.products) {
    if (!product.is_active) continue;
    const readiness = computeProductReadiness(product.standardSizes, product.specs);
    if (readiness.isReady) continue;

    const detail =
      readiness.totalStandardCount === 0
        ? "Kategori produk ini belum punya ukuran baku, sehingga kebutuhan kain tidak dapat dihitung."
        : `Belum ada kebutuhan kain untuk ukuran ${readiness.missingStandardSizes.join(", ")}.`;

    issues.push({
      id: `product-${product.id}`,
      category: "product",
      title: product.name,
      detail,
      href: "/master/produk",
      actionLabel: "Lengkapi kebutuhan kain",
    });
  }

  for (const fabric of input.fabrics) {
    if (Number(fabric.min_stock) > 0) continue;
    issues.push({
      id: `material-${fabric.id}`,
      category: "material",
      title: fabric.name,
      detail: `Batas minimum stok belum diisi (satuan ${fabric.unit || "bahan"}).`,
      href: "/master/bahan",
      actionLabel: "Isi batas minimum",
    });
  }

  const completeBanks = input.bankAccounts.filter(
    (account) =>
      account.bank.trim().length > 0 &&
      account.account_number.trim().length > 0 &&
      account.account_name.trim().length > 0,
  );

  if (completeBanks.length === 0) {
    issues.push({
      id: "payment-bank-accounts",
      category: "payment",
      title: "Rekening bank invoice belum lengkap",
      detail:
        "Isi minimal satu rekening dengan nama bank, nomor rekening, dan nama pemilik agar invoice dapat dicetak.",
      href: "/master/pengaturan",
      actionLabel: "Lengkapi rekening",
    });
  }

  if (!input.settingsConfirmed) {
    issues.push({
      id: "settings-owner-confirmation",
      category: "settings",
      title: "Pengaturan studio masih memakai nilai bawaan",
      detail:
        "Periksa persen DP, buangan kain, masa reservasi, dan toleransi opname, lalu simpan sebagai konfirmasi pemilik.",
      href: "/master/pengaturan",
      actionLabel: "Konfirmasi pengaturan",
    });
  }

  return issues;
}

export type ReadinessSummary = {
  total: number;
  byCategory: Record<ReadinessCategory, number>;
  isReady: boolean;
};

export function summarizeReadiness(issues: readonly ReadinessIssue[]): ReadinessSummary {
  const byCategory: Record<ReadinessCategory, number> = {
    product: 0,
    material: 0,
    payment: 0,
    settings: 0,
  };

  for (const issue of issues) {
    byCategory[issue.category] += 1;
  }

  return {
    total: issues.length,
    byCategory,
    isReady: issues.length === 0,
  };
}

export function groupIssuesByCategory(
  issues: readonly ReadinessIssue[],
): Record<ReadinessCategory, ReadinessIssue[]> {
  const grouped: Record<ReadinessCategory, ReadinessIssue[]> = {
    product: [],
    material: [],
    payment: [],
    settings: [],
  };

  for (const issue of issues) {
    grouped[issue.category].push(issue);
  }

  return grouped;
}
