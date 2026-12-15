import { z } from "zod";

export const STUDIO_SETTINGS_DEFAULTS = {
  studioName: "Determined Studio",
  dpPercent: 50,
  wastePercent: 5,
  reservationExpiryDays: 3,
  countTolerancePct: 2,
  requireSecondChecker: false,
} as const;

export const DEFAULT_BANK_TEMPLATES = ["BCA", "Mandiri"] as const;

export type BankAccount = {
  bank: string;
  account_number: string;
  account_name: string;
};

export const bankAccountSchema = z.object({
  bank: z
    .string()
    .trim()
    .min(1, "Nama bank wajib diisi.")
    .max(40, "Nama bank maksimal 40 karakter."),
  account_number: z
    .string()
    .trim()
    .min(4, "Nomor rekening minimal 4 karakter.")
    .max(40, "Nomor rekening maksimal 40 karakter.")
    .regex(/^[0-9\s-]+$/, "Nomor rekening hanya boleh berisi angka, spasi, atau tanda hubung."),
  account_name: z
    .string()
    .trim()
    .min(2, "Nama pemilik rekening minimal 2 karakter.")
    .max(120, "Nama pemilik rekening maksimal 120 karakter."),
});

const rawBankAccountRowSchema = z.object({
  bank: z.string().trim().max(40),
  account_number: z.string().trim().max(40),
  account_name: z.string().trim().max(120),
});

function hasAtMostTwoDecimals(value: number): boolean {
  return Math.abs(Math.round(value * 100) - value * 100) < 1e-6;
}

export const studioSettingsSchema = z
  .object({
    studio_name: z
      .string()
      .trim()
      .min(2, "Nama studio minimal 2 karakter.")
      .max(120, "Nama studio maksimal 120 karakter."),
    contact_whatsapp: z
      .string()
      .trim()
      .max(30, "Nomor WhatsApp maksimal 30 karakter.")
      .optional()
      .or(z.literal("")),
    address: z
      .string()
      .trim()
      .max(500, "Alamat maksimal 500 karakter.")
      .optional()
      .or(z.literal("")),
    bank_accounts: z.array(rawBankAccountRowSchema).max(10, "Maksimal 10 rekening bank."),
    dp_percent: z
      .number({ error: "Persen DP wajib berupa angka." })
      .int("Persen DP harus bilangan bulat.")
      .min(1, "Persen DP minimal 1%.")
      .max(100, "Persen DP maksimal 100%."),
    waste_percent: z
      .number({ error: "Persen buangan kain wajib berupa angka." })
      .min(0, "Persen buangan kain minimal 0%.")
      .max(50, "Persen buangan kain maksimal 50%.")
      .refine(hasAtMostTwoDecimals, "Persen buangan kain maksimal 2 angka di belakang koma."),
    reservation_expiry_days: z
      .number({ error: "Masa kedaluwarsa reservasi wajib berupa angka." })
      .int("Masa kedaluwarsa reservasi harus bilangan bulat.")
      .min(1, "Masa kedaluwarsa reservasi minimal 1 hari.")
      .max(60, "Masa kedaluwarsa reservasi maksimal 60 hari."),
    count_tolerance_pct: z
      .number({ error: "Toleransi opname wajib berupa angka." })
      .min(0, "Toleransi opname minimal 0%.")
      .max(100, "Toleransi opname maksimal 100%.")
      .refine(hasAtMostTwoDecimals, "Toleransi opname maksimal 2 angka di belakang koma."),
    require_second_checker: z.boolean(),
  })
  .superRefine((data, ctx) => {
    data.bank_accounts.forEach((row, idx) => {
      const bank = row.bank.trim();
      const num = row.account_number.trim();
      const holder = row.account_name.trim();
      const anyFilled = Boolean(bank || num || holder);
      const isTemplateOnly =
        Boolean(bank) &&
        !num &&
        !holder &&
        DEFAULT_BANK_TEMPLATES.some((tpl) => tpl.toLowerCase() === bank.toLowerCase());

      if (!anyFilled || isTemplateOnly) {
        return;
      }

      const checked = bankAccountSchema.safeParse({
        bank,
        account_number: num,
        account_name: holder,
      });

      if (!checked.success) {
        for (const issue of checked.error.issues) {
          ctx.addIssue({
            code: "custom",
            path: ["bank_accounts", idx, ...issue.path],
            message: issue.message,
          });
        }
      }
    });
  });

export function extractValidBankAccounts(rows: BankAccount[]): BankAccount[] {
  return rows
    .map((row) => ({
      bank: row.bank.trim(),
      account_number: row.account_number.trim(),
      account_name: row.account_name.trim(),
    }))
    .filter(
      (row) => row.bank.length > 0 && row.account_number.length > 0 && row.account_name.length > 0,
    );
}

export function parseBankAccounts(raw: unknown): BankAccount[] {
  if (!Array.isArray(raw)) return [];
  const result: BankAccount[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const bank = typeof obj.bank === "string" ? obj.bank.trim() : "";
    const account_number = typeof obj.account_number === "string" ? obj.account_number.trim() : "";
    const account_name = typeof obj.account_name === "string" ? obj.account_name.trim() : "";
    if (bank || account_number || account_name) {
      result.push({ bank, account_number, account_name });
    }
  }
  return result;
}

export function normalizeSizeLabel(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").toUpperCase();
}

export function slugifyCategoryName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function reorderList<T>(items: readonly T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return [...items];
  }
  const copy = [...items];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

const sizeOptionsSchema = z
  .array(
    z
      .string()
      .transform(normalizeSizeLabel)
      .refine((v) => v.length > 0, "Label ukuran tidak boleh kosong.")
      .refine((v) => v.length <= 20, "Label ukuran maksimal 20 karakter."),
  )
  .min(1, "Minimal harus ada satu ukuran baku.")
  .max(20, "Maksimal 20 ukuran baku per kategori.")
  .superRefine((sizes, ctx) => {
    const seen = new Set<string>();
    sizes.forEach((size, idx) => {
      if (size === "KHUSUS") {
        ctx.addIssue({
          code: "custom",
          path: [idx],
          message:
            "Ukuran KHUSUS tidak perlu dimasukkan ke ukuran baku; sistem mengizinkannya otomatis bila produk memiliki spesifikasi KHUSUS.",
        });
      }
      if (seen.has(size)) {
        ctx.addIssue({
          code: "custom",
          path: [idx],
          message: `Ukuran "${size}" sudah ada dalam daftar.`,
        });
      }
      seen.add(size);
    });
  });

export const createCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama kategori minimal 2 karakter.")
    .max(80, "Nama kategori maksimal 80 karakter."),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Slug kategori minimal 2 karakter.")
    .max(60, "Slug kategori maksimal 60 karakter.")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung.",
    ),
  size_options: sizeOptionsSchema,
  supports_personalization: z.boolean(),
  is_active: z.boolean(),
  sort_order: z
    .number({ error: "Urutan wajib berupa angka." })
    .int("Urutan harus bilangan bulat.")
    .min(0, "Urutan minimal 0.")
    .max(999, "Urutan maksimal 999."),
});

export const updateCategorySchema = createCategorySchema.omit({ slug: true }).extend({
  id: z.uuid("ID kategori tidak valid."),
});

export const reorderCategorySchema = z.object({
  id: z.uuid("ID kategori tidak valid."),
  direction: z.enum(["up", "down"]),
});

export type FabricMetersParseResult =
  | { kind: "empty" }
  | { kind: "valid"; value: number }
  | { kind: "invalid"; message: string };

const DECIMAL_METER_PATTERN = /^\d+(?:[.,]\d+)?$/;

function hasAtMostThreeDecimals(value: number): boolean {
  return Math.abs(Math.round(value * 1000) - value * 1000) < 1e-6;
}

// Menerima format desimal koma (2,2) maupun titik (2.2) agar nyaman di keyboard Indonesia.
export function parseFabricMeters(raw: string): FabricMetersParseResult {
  const cleaned = raw.trim().replace(/\s*m$/i, "").trim();
  if (!cleaned) {
    return { kind: "empty" };
  }
  if (!DECIMAL_METER_PATTERN.test(cleaned)) {
    return {
      kind: "invalid",
      message: "Masukkan angka meter yang valid (contoh 2,2 atau 2.2).",
    };
  }
  const decimalPart = cleaned.split(/[.,]/)[1];
  if (decimalPart && decimalPart.length > 3) {
    return {
      kind: "invalid",
      message: "Kebutuhan kain maksimal 3 angka di belakang koma.",
    };
  }
  const value = Number(cleaned.replace(",", "."));
  if (!Number.isFinite(value) || value <= 0) {
    return {
      kind: "invalid",
      message: "Kebutuhan kain harus lebih dari 0 meter.",
    };
  }
  if (value > 999) {
    return {
      kind: "invalid",
      message: "Kebutuhan kain maksimal 999 meter per potong.",
    };
  }
  return { kind: "valid", value: Math.round(value * 1000) / 1000 };
}

export function slugifyProductName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export const productSizeSpecInputSchema = z.object({
  size: z
    .string()
    .transform(normalizeSizeLabel)
    .refine((v) => v.length > 0, "Label ukuran tidak boleh kosong.")
    .refine((v) => v.length <= 20, "Label ukuran maksimal 20 karakter."),
  fabric_per_unit: z
    .number({ error: "Kebutuhan kain wajib berupa angka." })
    .refine((v) => Number.isFinite(v) && v > 0, "Kebutuhan kain harus lebih dari 0 meter.")
    .refine((v) => v <= 999, "Kebutuhan kain maksimal 999 meter per potong.")
    .refine(hasAtMostThreeDecimals, "Kebutuhan kain maksimal 3 angka di belakang koma."),
  note: z
    .string()
    .trim()
    .max(200, "Catatan ukuran maksimal 200 karakter.")
    .optional()
    .or(z.literal("")),
});

const productSizeSpecsArraySchema = z
  .array(productSizeSpecInputSchema)
  .max(25, "Maksimal 25 baris spesifikasi ukuran per produk.")
  .superRefine((specs, ctx) => {
    const seen = new Set<string>();
    specs.forEach((spec, idx) => {
      if (seen.has(spec.size)) {
        ctx.addIssue({
          code: "custom",
          path: [idx, "size"],
          message: `Spesifikasi ukuran "${spec.size}" tidak boleh duplikat.`,
        });
      }
      seen.add(spec.size);
    });
  });

export const createProductSchema = z.object({
  category_id: z.uuid("Pilih kategori produk yang valid."),
  name: z
    .string()
    .trim()
    .min(2, "Nama produk minimal 2 karakter.")
    .max(120, "Nama produk maksimal 120 karakter."),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Slug produk minimal 2 karakter.")
    .max(80, "Slug produk maksimal 80 karakter.")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung.",
    ),
  technique_notes: z
    .string()
    .trim()
    .max(500, "Catatan teknik maksimal 500 karakter.")
    .optional()
    .or(z.literal("")),
  is_active: z.boolean(),
  specs: productSizeSpecsArraySchema,
});

export const updateProductSchema = createProductSchema.omit({ slug: true }).extend({
  id: z.uuid("ID produk tidak valid."),
});

export type ProductReadiness = {
  totalStandardCount: number;
  filledStandardCount: number;
  missingStandardSizes: string[];
  hasKhusus: boolean;
  extraSpecSizes: string[];
  isReady: boolean;
};

export function computeProductReadiness(
  standardSizes: readonly string[],
  specs: ReadonlyArray<{ size: string; fabric_per_unit: number }>,
): ProductReadiness {
  const normalizedStandard = standardSizes.map(normalizeSizeLabel);
  const standardSet = new Set(normalizedStandard);
  const validSpecSizes = new Set<string>();

  for (const spec of specs) {
    if (Number(spec.fabric_per_unit) > 0) {
      validSpecSizes.add(normalizeSizeLabel(spec.size));
    }
  }

  const missingStandardSizes = normalizedStandard.filter((size) => !validSpecSizes.has(size));
  const filledStandardCount = normalizedStandard.length - missingStandardSizes.length;
  const hasKhusus = validSpecSizes.has("KHUSUS");
  const extraSpecSizes = Array.from(validSpecSizes).filter(
    (size) => size !== "KHUSUS" && !standardSet.has(size),
  );

  return {
    totalStandardCount: normalizedStandard.length,
    filledStandardCount,
    missingStandardSizes,
    hasKhusus,
    extraSpecSizes,
    isReady: normalizedStandard.length > 0 && missingStandardSizes.length === 0,
  };
}

export type StudioSettingsInput = z.infer<typeof studioSettingsSchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type ProductSizeSpecInput = z.infer<typeof productSizeSpecInputSchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;

export const MATERIAL_KIND_VALUES = [
  "fabric",
  "accessory",
  "ink",
  "dtf_film",
  "transfer_paper",
  "thread",
  "other",
] as const;

export type MaterialKind = (typeof MATERIAL_KIND_VALUES)[number];

export type MaterialKindMeta = {
  value: MaterialKind;
  label: string;
  shortLabel: string;
  suggestedUnit: string;
  defaultTrackPerOrder: boolean;
  defaultBlocksAcceptance: boolean;
  usageHint: string;
};

export const MATERIAL_KIND_META: Record<MaterialKind, MaterialKindMeta> = {
  fabric: {
    value: "fabric",
    label: "Kain",
    shortLabel: "Kain",
    suggestedUnit: "meter",
    defaultTrackPerOrder: true,
    defaultBlocksAcceptance: true,
    usageHint: "Dicadangkan per pesanan berdasarkan matriks ukuran produk dan dipotong saat produksi.",
  },
  accessory: {
    value: "accessory",
    label: "Aksesori (kancing, emblem, resleting)",
    shortLabel: "Aksesori",
    suggestedUnit: "pcs",
    defaultTrackPerOrder: true,
    defaultBlocksAcceptance: true,
    usageHint: "Dapat dihubungkan ke aturan konsumsi per produk (mis. 7 kancing per PDH).",
  },
  ink: {
    value: "ink",
    label: "Tinta Sablon / DTF",
    shortLabel: "Tinta",
    suggestedUnit: "kg",
    defaultTrackPerOrder: false,
    defaultBlocksAcceptance: false,
    usageHint: "Umumnya cukup dipantau lewat batas minimum dan opname mingguan.",
  },
  dtf_film: {
    value: "dtf_film",
    label: "Film DTF",
    shortLabel: "Film DTF",
    suggestedUnit: "meter",
    defaultTrackPerOrder: false,
    defaultBlocksAcceptance: false,
    usageHint: "Dipantau lewat batas minimum dan opname mingguan.",
  },
  transfer_paper: {
    value: "transfer_paper",
    label: "Kertas Transfer",
    shortLabel: "Kertas Transfer",
    suggestedUnit: "lembar",
    defaultTrackPerOrder: false,
    defaultBlocksAcceptance: false,
    usageHint: "Dipantau lewat batas minimum dan opname mingguan.",
  },
  thread: {
    value: "thread",
    label: "Benang",
    shortLabel: "Benang",
    suggestedUnit: "roll",
    defaultTrackPerOrder: false,
    defaultBlocksAcceptance: false,
    usageHint: "Dipantau lewat batas minimum dan opname mingguan.",
  },
  other: {
    value: "other",
    label: "Lainnya",
    shortLabel: "Lainnya",
    suggestedUnit: "pcs",
    defaultTrackPerOrder: false,
    defaultBlocksAcceptance: false,
    usageHint: "Sesuaikan pelacakan per pesanan menurut kebutuhan bahan.",
  },
};

export type DecimalQtyParseResult =
  | { kind: "empty" }
  | { kind: "valid"; value: number }
  | { kind: "invalid"; message: string };

export function parseDecimalQty(
  raw: string,
  options: {
    allowZero?: boolean;
    max?: number;
    fieldLabel?: string;
  } = {},
): DecimalQtyParseResult {
  const { allowZero = false, max = 999_999, fieldLabel = "Angka" } = options;
  const cleaned = raw.trim();
  if (!cleaned) {
    return { kind: "empty" };
  }
  if (!DECIMAL_METER_PATTERN.test(cleaned)) {
    return {
      kind: "invalid",
      message: `${fieldLabel} harus berupa angka valid (contoh 2,5 atau 10).`,
    };
  }
  const decimalPart = cleaned.split(/[.,]/)[1];
  if (decimalPart && decimalPart.length > 3) {
    return {
      kind: "invalid",
      message: `${fieldLabel} maksimal 3 angka di belakang koma.`,
    };
  }
  const value = Number(cleaned.replace(",", "."));
  if (!Number.isFinite(value)) {
    return {
      kind: "invalid",
      message: `${fieldLabel} harus berupa angka valid.`,
    };
  }
  if (allowZero ? value < 0 : value <= 0) {
    return {
      kind: "invalid",
      message: allowZero
        ? `${fieldLabel} tidak boleh kurang dari 0.`
        : `${fieldLabel} harus lebih dari 0.`,
    };
  }
  if (value > max) {
    return {
      kind: "invalid",
      message: `${fieldLabel} maksimal ${max}.`,
    };
  }
  return { kind: "valid", value: Math.round(value * 1000) / 1000 };
}

const materialBaseSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama bahan minimal 2 karakter.")
    .max(120, "Nama bahan maksimal 120 karakter."),
  kind: z.enum(MATERIAL_KIND_VALUES, {
    error: "Pilih jenis bahan yang valid.",
  }),
  unit: z
    .string()
    .trim()
    .min(1, "Satuan bahan wajib diisi.")
    .max(30, "Satuan bahan maksimal 30 karakter."),
  min_stock: z
    .number({ error: "Batas minimum stok wajib berupa angka." })
    .refine((v) => Number.isFinite(v) && v >= 0, "Batas minimum stok tidak boleh kurang dari 0.")
    .refine((v) => v <= 999_999, "Batas minimum stok maksimal 999.999.")
    .refine(hasAtMostThreeDecimals, "Batas minimum stok maksimal 3 angka di belakang koma."),
  track_per_order: z.boolean(),
  blocks_acceptance: z.boolean(),
  is_active: z.boolean(),
  notes: z
    .string()
    .trim()
    .max(500, "Catatan bahan maksimal 500 karakter.")
    .optional()
    .or(z.literal("")),
});

function validateMaterialTracking(
  data: { track_per_order: boolean; blocks_acceptance: boolean },
  ctx: z.RefinementCtx,
) {
  if (!data.track_per_order && data.blocks_acceptance) {
    ctx.addIssue({
      code: "custom",
      path: ["blocks_acceptance"],
      message:
        "Memblokir penerimaan pesanan hanya dapat diaktifkan jika bahan dilacak per pesanan.",
    });
  }
}

export const createMaterialSchema = materialBaseSchema.superRefine(validateMaterialTracking);

export const updateMaterialSchema = materialBaseSchema
  .extend({
    id: z.uuid("ID bahan tidak valid."),
  })
  .superRefine(validateMaterialTracking);

export const createMaterialAlternativeSchema = z
  .object({
    material_id: z.uuid("Pilih bahan utama yang valid."),
    alternative_id: z.uuid("Pilih bahan pengganti yang valid."),
    note: z
      .string()
      .trim()
      .max(200, "Catatan pengganti maksimal 200 karakter.")
      .optional()
      .or(z.literal("")),
    bidirectional: z.boolean().optional().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.material_id === data.alternative_id) {
      ctx.addIssue({
        code: "custom",
        path: ["alternative_id"],
        message: "Bahan pengganti harus berbeda dari bahan utama.",
      });
    }
  });

export const deleteMaterialAlternativeSchema = z.object({
  material_id: z.uuid("ID bahan utama tidak valid."),
  alternative_id: z.uuid("ID bahan pengganti tidak valid."),
});

export const upsertConsumptionRuleSchema = z.object({
  product_id: z.uuid("Pilih produk yang valid."),
  material_id: z.uuid("Pilih bahan non-kain yang valid."),
  qty_per_unit: z
    .number({ error: "Jumlah per potong wajib berupa angka." })
    .refine((v) => Number.isFinite(v) && v > 0, "Jumlah per potong harus lebih dari 0.")
    .refine((v) => v <= 999_999, "Jumlah per potong maksimal 999.999.")
    .refine(hasAtMostThreeDecimals, "Jumlah per potong maksimal 3 angka di belakang koma."),
});

export const deleteConsumptionRuleSchema = z.object({
  product_id: z.uuid("ID produk tidak valid."),
  material_id: z.uuid("ID bahan tidak valid."),
});

export type CreateMaterialInput = z.infer<typeof createMaterialSchema>;
export type UpdateMaterialInput = z.infer<typeof updateMaterialSchema>;
export type CreateMaterialAlternativeInput = z.infer<typeof createMaterialAlternativeSchema>;
export type UpsertConsumptionRuleInput = z.infer<typeof upsertConsumptionRuleSchema>;

export const CUSTOMER_GROUP_VALUES = [
  "community",
  "campus",
  "institution",
  "brand",
  "individual",
  "other",
] as const;

export type CustomerGroup = (typeof CUSTOMER_GROUP_VALUES)[number];

export type CustomerGroupMeta = {
  value: CustomerGroup;
  label: string;
  hint: string;
};

export const CUSTOMER_GROUP_META: Record<CustomerGroup, CustomerGroupMeta> = {
  community: {
    value: "community",
    label: "Komunitas",
    hint: "Himpunan, komunitas hobi, atau kelompok warga.",
  },
  campus: {
    value: "campus",
    label: "Kampus",
    hint: "BEM, HMJ, atau unit kegiatan mahasiswa.",
  },
  institution: {
    value: "institution",
    label: "Instansi",
    hint: "Kantor, sekolah, atau lembaga.",
  },
  brand: {
    value: "brand",
    label: "Brand",
    hint: "Usaha atau merek yang memesan berulang.",
  },
  individual: {
    value: "individual",
    label: "Perorangan",
    hint: "Pesanan pribadi tanpa nama lembaga.",
  },
  other: {
    value: "other",
    label: "Lainnya",
    hint: "Kelompok yang belum masuk kategori lain.",
  },
};

export function isCustomerGroup(value: string): value is CustomerGroup {
  return (CUSTOMER_GROUP_VALUES as readonly string[]).includes(value);
}

const customerPhoneSchema = z
  .string()
  .trim()
  .max(30, "Nomor telepon maksimal 30 karakter.")
  .refine(
    (value) => value === "" || /^[0-9+()\-\s]+$/.test(value),
    "Nomor telepon hanya boleh berisi angka, spasi, tanda hubung, tanda kurung, atau tanda plus.",
  )
  .refine(
    (value) => value === "" || value.replace(/\D/g, "").length >= 6,
    "Nomor telepon minimal 6 angka.",
  );

const customerBaseSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama pelanggan minimal 2 karakter.")
    .max(120, "Nama pelanggan maksimal 120 karakter."),
  group_type: z.enum(CUSTOMER_GROUP_VALUES, {
    error: "Pilih kelompok pelanggan yang valid.",
  }),
  phone: customerPhoneSchema.optional().or(z.literal("")),
  address: z
    .string()
    .trim()
    .max(300, "Alamat pelanggan maksimal 300 karakter.")
    .optional()
    .or(z.literal("")),
  notes: z
    .string()
    .trim()
    .max(500, "Catatan pelanggan maksimal 500 karakter.")
    .optional()
    .or(z.literal("")),
  is_active: z.boolean(),
});

export const createCustomerSchema = customerBaseSchema;

export const updateCustomerSchema = customerBaseSchema.extend({
  id: z.uuid("ID pelanggan tidak valid."),
});

export const CUSTOMER_SEARCH_MAX_LENGTH = 60;

export function normalizeCustomerSearch(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").slice(0, CUSTOMER_SEARCH_MAX_LENGTH);
}

// PostgREST memakai koma, titik, titik dua, kurung, dan tanda kutip sebagai sintaks filter,
// jadi karakter itu dibuang dari kata kunci agar pencarian tidak menghasilkan galat 400.
const CUSTOMER_SEARCH_RESERVED_CHARS = /[,.:()"'*\\]/g;

// Karakter % dan _ adalah wildcard LIKE, jadi diloloskan agar pencarian literal tetap akurat.
export function buildCustomerSearchPattern(raw: string): string | null {
  const cleaned = normalizeCustomerSearch(raw)
    .replace(CUSTOMER_SEARCH_RESERVED_CHARS, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return null;

  const escaped = cleaned.replace(/%/g, "\\%").replace(/_/g, "\\_");
  return `%${escaped}%`;
}

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;

