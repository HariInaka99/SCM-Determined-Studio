import { z } from "zod";
import { ERROR_MESSAGES } from "@/lib/messages";

export const ORDER_ITEMS_MAX = 200;
export const ORDER_ITEM_MAX_QUANTITY = 5000;
export const SPECIAL_SIZE = "KHUSUS";
export const ORDER_NOTES_MAX_LENGTH = 2000;

export const DECORATION_TECHNIQUES = [
  "plastisol",
  "dtf",
  "bordir",
  "emblem",
  "patch",
] as const;

export type DecorationTechnique = (typeof DECORATION_TECHNIQUES)[number];

export const DECORATION_TECHNIQUE_LABELS: Record<DecorationTechnique, string> = {
  plastisol: "Sablon plastisol",
  dtf: "Sablon DTF",
  bordir: "Bordir",
  emblem: "Emblem",
  patch: "Patch",
};

function optionalText(max: number, message: string) {
  return z
    .string()
    .trim()
    .max(max, message)
    .optional()
    .or(z.literal(""));
}

export const decorationSchema = z.object({
  technique: z.enum(DECORATION_TECHNIQUES, {
    error: "Pilih teknik dekorasi yang valid.",
  }),
  position: optionalText(80, "Posisi dekorasi maksimal 80 karakter."),
  text: optionalText(300, "Teks atau gambar dekorasi maksimal 300 karakter."),
  colors: optionalText(120, "Warna dekorasi maksimal 120 karakter."),
  note: optionalText(300, "Catatan dekorasi maksimal 300 karakter."),
});

export const orderItemSpecSchema = z.object({
  decorations: z
    .array(decorationSchema)
    .max(12, "Maksimal 12 dekorasi per baris.")
    .optional()
    .default([]),
});

export const orderItemSchema = z
  .object({
    product_id: z.uuid(ERROR_MESSAGES["INVALID_ITEM:PRODUCT"]),
    size: z
      .string()
      .trim()
      .min(1, "Ukuran wajib dipilih.")
      .max(30, "Ukuran maksimal 30 karakter."),
    quantity: z
      .number({ error: "Jumlah wajib berupa angka." })
      .int("Jumlah harus bilangan bulat.")
      .min(1, "Jumlah minimal 1 potong.")
      .max(ORDER_ITEM_MAX_QUANTITY, `Jumlah maksimal ${ORDER_ITEM_MAX_QUANTITY} potong per baris.`),
    fabric_material_id: z.uuid(ERROR_MESSAGES["INVALID_ITEM:FABRIC"]),
    recipient_label: optionalText(120, "Nama penerima maksimal 120 karakter."),
    size_note: optionalText(200, "Catatan ukuran maksimal 200 karakter."),
    spec: orderItemSpecSchema,
  })
  .superRefine((item, ctx) => {
    if (item.size === SPECIAL_SIZE && !item.size_note?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["size_note"],
        message: ERROR_MESSAGES["INVALID_ITEM:SIZE_NOTE"],
      });
    }
  });

export function isValidDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function wibDateString(now: Date = new Date()): string {
  // Locale en-CA menghasilkan format YYYY-MM-DD pada zona waktu Asia/Jakarta.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export const orderDeadlineSchema = z
  .string()
  .trim()
  .refine(isValidDateOnly, "Format tenggat tidak valid.")
  .refine((value) => value >= wibDateString(), ERROR_MESSAGES.INVALID_DEADLINE);

export const orderHeaderSchema = z.object({
  customer_id: z.uuid(ERROR_MESSAGES.CUSTOMER_NOT_FOUND),
  deadline: orderDeadlineSchema,
  agreed_total: z
    .number({ error: ERROR_MESSAGES.INVALID_PRICE })
    .int(ERROR_MESSAGES.INVALID_PRICE)
    .min(0, ERROR_MESSAGES.INVALID_PRICE)
    .max(2_000_000_000, ERROR_MESSAGES.INVALID_PRICE),
  chat_summary: optionalText(ORDER_NOTES_MAX_LENGTH, "Ringkasan chat maksimal 2.000 karakter."),
  production_notes: optionalText(
    ORDER_NOTES_MAX_LENGTH,
    "Catatan produksi maksimal 2.000 karakter.",
  ),
  notes: optionalText(2000, "Catatan internal maksimal 2.000 karakter."),
});

export const orderItemsSchema = z
  .array(orderItemSchema)
  .min(1, ERROR_MESSAGES.EMPTY_ORDER)
  .max(ORDER_ITEMS_MAX, ERROR_MESSAGES["INVALID_ITEM:TOO_MANY"]);

export const createOrderSchema = orderHeaderSchema.extend({
  items: orderItemsSchema,
});

export type DecorationInput = z.infer<typeof decorationSchema>;
export type OrderItemSpec = z.infer<typeof orderItemSpecSchema>;
export type OrderItemInput = z.infer<typeof orderItemSchema>;
export type OrderHeaderInput = z.infer<typeof orderHeaderSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export type OrderCatalogCategory = {
  id: string;
  name: string;
  size_options: string[];
  supports_personalization: boolean;
  is_active: boolean;
};

export type OrderCatalogProduct = {
  id: string;
  name: string;
  category_id: string;
  is_active: boolean;
};

export type OrderCatalog = {
  categories: OrderCatalogCategory[];
  products: OrderCatalogProduct[];
  fabricIds: string[];
};

export type OrderItemCatalogErrors = Record<number, string>;

export function validateOrderItemsAgainstCatalog(
  items: ReadonlyArray<{
    product_id: string;
    size: string;
    quantity: number;
    fabric_material_id: string;
    recipient_label?: string;
    size_note?: string;
  }>,
  catalog: OrderCatalog,
): OrderItemCatalogErrors {
  const categories = new Map(catalog.categories.map((category) => [category.id, category]));
  const products = new Map(catalog.products.map((product) => [product.id, product]));
  const fabrics = new Set(catalog.fabricIds);
  const errors: OrderItemCatalogErrors = {};

  items.forEach((item, index) => {
    const product = products.get(item.product_id);
    if (!product || !product.is_active) {
      errors[index] = ERROR_MESSAGES["INVALID_ITEM:PRODUCT"];
      return;
    }

    const category = categories.get(product.category_id);
    if (!category || !category.is_active) {
      errors[index] = ERROR_MESSAGES["INVALID_ITEM:PRODUCT"];
      return;
    }

    if (item.size === SPECIAL_SIZE) {
      if (!item.size_note?.trim()) {
        errors[index] = ERROR_MESSAGES["INVALID_ITEM:SIZE_NOTE"];
        return;
      }
    } else if (!category.size_options.includes(item.size)) {
      errors[index] = ERROR_MESSAGES["INVALID_ITEM:SIZE"];
      return;
    }

    if (item.recipient_label?.trim() && !category.supports_personalization) {
      errors[index] = ERROR_MESSAGES["INVALID_ITEM:PERSONALIZATION"];
      return;
    }

    if (!fabrics.has(item.fabric_material_id)) {
      errors[index] = ERROR_MESSAGES["INVALID_ITEM:FABRIC"];
    }
  });

  return errors;
}
