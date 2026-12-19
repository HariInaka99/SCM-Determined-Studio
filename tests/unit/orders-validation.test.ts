import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  buildMatrixItems,
  groupOrderItems,
  toOrderItemsJson,
  totalPotong,
} from "@/lib/domain/items";
import {
  createDraftSaver,
  draftStorageKey,
  readDraft,
  removeDraft,
  writeDraft,
  type DraftStorage,
} from "@/lib/hooks/use-draft";
import { ERROR_MESSAGES } from "@/lib/messages";
import {
  createOrderSchema,
  orderItemSchema,
  validateOrderItemsAgainstCatalog,
  wibDateString,
  type OrderCatalog,
  type OrderItemInput,
} from "@/lib/validation/order";

const PRODUCT_KAOS = "11111111-1111-4111-8111-111111111111";
const PRODUCT_PDH = "22222222-2222-4222-8222-222222222222";
const PRODUCT_NONAKTIF = "33333333-3333-4333-8333-333333333333";
const CAT_KAOS = "44444444-4444-4444-8444-444444444444";
const CAT_PDH = "55555555-5555-4555-8555-555555555555";
const FABRIC_A = "66666666-6666-4666-8666-666666666666";
const FABRIC_NONAKTIF = "77777777-7777-4777-8777-777777777777";
const CUSTOMER = "88888888-8888-4888-8888-888888888888";

const CATALOG: OrderCatalog = {
  categories: [
    {
      id: CAT_KAOS,
      name: "Kaos Sablon",
      size_options: ["S", "M", "L"],
      supports_personalization: false,
      is_active: true,
    },
    {
      id: CAT_PDH,
      name: "PDH",
      size_options: ["S", "M", "L"],
      supports_personalization: true,
      is_active: true,
    },
  ],
  products: [
    { id: PRODUCT_KAOS, name: "CONTOH Kaos", category_id: CAT_KAOS, is_active: true },
    { id: PRODUCT_PDH, name: "CONTOH PDH", category_id: CAT_PDH, is_active: true },
    {
      id: PRODUCT_NONAKTIF,
      name: "CONTOH Nonaktif",
      category_id: CAT_KAOS,
      is_active: false,
    },
  ],
  fabricIds: [FABRIC_A],
};

function baseItem(overrides: Partial<OrderItemInput> = {}): OrderItemInput {
  return {
    product_id: PRODUCT_KAOS,
    size: "S",
    quantity: 14,
    fabric_material_id: FABRIC_A,
    recipient_label: "",
    size_note: "",
    spec: { decorations: [] },
    ...overrides,
  };
}

function shiftDate(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const value = new Date(Date.UTC(year, month - 1, day + days));
  return value.toISOString().slice(0, 10);
}

describe("P5-01 validasi pesanan", () => {
  it("menerima baris kaos valid dan menolak jumlah di luar 1-5000 atau pecahan", () => {
    expect(orderItemSchema.safeParse(baseItem()).success).toBe(true);

    expect(orderItemSchema.safeParse(baseItem({ quantity: 0 })).success).toBe(false);
    expect(orderItemSchema.safeParse(baseItem({ quantity: 5001 })).success).toBe(false);
    expect(
      orderItemSchema.safeParse(baseItem({ quantity: 2.5 as unknown as number })).success,
    ).toBe(false);
  });

  it("menolak ukuran KHUSUS tanpa catatan ukuran dan menerimanya bila catatan ada", () => {
    const missingNote = orderItemSchema.safeParse(
      baseItem({ size: "KHUSUS", size_note: "   " }),
    );
    expect(missingNote.success).toBe(false);
    if (!missingNote.success) {
      expect(missingNote.error.issues[0]?.message).toBe(
        ERROR_MESSAGES["INVALID_ITEM:SIZE_NOTE"],
      );
    }

    const withNote = orderItemSchema.safeParse(
      baseItem({ size: "KHUSUS", size_note: "LD 112, panjang 72" }),
    );
    expect(withNote.success).toBe(true);
  });

  it("menolak teknik dekorasi di luar daftar dan menerima lima teknik resmi", () => {
    for (const technique of ["plastisol", "dtf", "bordir", "emblem", "patch"] as const) {
      const parsed = orderItemSchema.safeParse(
        baseItem({
          spec: { decorations: [{ technique, position: "dada_kiri", text: "CONTOH" }] },
        }),
      );
      expect(parsed.success).toBe(true);
    }
    const invalid = orderItemSchema.safeParse(
      baseItem({
        spec: {
          decorations: [{ technique: "sablon_liar" as unknown as "plastisol" }],
        },
      }),
    );
    expect(invalid.success).toBe(false);
  });

  it("menolak personalisasi pada kategori yang tidak mendukung", () => {
    const kaosPersonal = validateOrderItemsAgainstCatalog(
      [baseItem({ recipient_label: "CONTOH Budi" })],
      CATALOG,
    );
    expect(kaosPersonal[0]).toBe(ERROR_MESSAGES["INVALID_ITEM:PERSONALIZATION"]);

    const pdhPersonal = validateOrderItemsAgainstCatalog(
      [baseItem({ product_id: PRODUCT_PDH, recipient_label: "CONTOH Budi", quantity: 1 })],
      CATALOG,
    );
    expect(pdhPersonal[0]).toBeUndefined();
  });

  it("menolak ukuran di luar kategori, produk nonaktif, dan kain nonaktif", () => {
    const wrongSize = validateOrderItemsAgainstCatalog(
      [baseItem({ size: "XXXL" })],
      CATALOG,
    );
    expect(wrongSize[0]).toBe(ERROR_MESSAGES["INVALID_ITEM:SIZE"]);

    const inactiveProduct = validateOrderItemsAgainstCatalog(
      [baseItem({ product_id: PRODUCT_NONAKTIF })],
      CATALOG,
    );
    expect(inactiveProduct[0]).toBe(ERROR_MESSAGES["INVALID_ITEM:PRODUCT"]);

    const inactiveFabric = validateOrderItemsAgainstCatalog(
      [baseItem({ fabric_material_id: FABRIC_NONAKTIF })],
      CATALOG,
    );
    expect(inactiveFabric[0]).toBe(ERROR_MESSAGES["INVALID_ITEM:FABRIC"]);
  });

  it("menolak tenggat sebelum hari ini WIB dan tanggal yang tidak ada", () => {
    const today = wibDateString();
    const yesterday = shiftDate(today, -1);
    const tomorrow = shiftDate(today, 1);

    const base = {
      customer_id: CUSTOMER,
      agreed_total: 1_500_000,
      chat_summary: "CONTOH kesepakatan",
      production_notes: "",
      notes: "",
      items: [baseItem()],
    };

    expect(createOrderSchema.safeParse({ ...base, deadline: today }).success).toBe(true);
    expect(createOrderSchema.safeParse({ ...base, deadline: tomorrow }).success).toBe(true);

    const past = createOrderSchema.safeParse({ ...base, deadline: yesterday });
    expect(past.success).toBe(false);
    if (!past.success) {
      expect(past.error.issues.some((issue) => issue.message === ERROR_MESSAGES.INVALID_DEADLINE)).toBe(
        true,
      );
    }

    expect(createOrderSchema.safeParse({ ...base, deadline: "2026-02-31" }).success).toBe(false);
    expect(createOrderSchema.safeParse({ ...base, deadline: tomorrow, agreed_total: -1 }).success).toBe(
      false,
    );
    expect(createOrderSchema.safeParse({ ...base, deadline: tomorrow, items: [] }).success).toBe(
      false,
    );
  });
});

describe("P5-01 domain item", () => {
  it("menghitung total potong dan mengelompokkan baris per produk, ukuran, dan catatan", () => {
    const items: OrderItemInput[] = [
      baseItem({ size: "S", quantity: 10 }),
      baseItem({ size: "S", quantity: 4 }),
      baseItem({
        product_id: PRODUCT_PDH,
        size: "KHUSUS",
        quantity: 1,
        recipient_label: "CONTOH Budi",
        size_note: "LD 112",
      }),
      baseItem({
        product_id: PRODUCT_PDH,
        size: "KHUSUS",
        quantity: 1,
        recipient_label: "CONTOH Sari",
        size_note: "LD 112",
      }),
    ];

    expect(totalPotong(items)).toBe(16);
    const groups = groupOrderItems(items);
    expect(groups).toHaveLength(2);
    expect(groups[0]).toMatchObject({ size: "S", totalQuantity: 14, lineCount: 2 });
    expect(groups[1]).toMatchObject({
      size: "KHUSUS",
      size_note: "LD 112",
      totalQuantity: 2,
      recipientCount: 2,
    });
  });

  it("mengonversi baris ke JSON RPC dengan pemangkasan spasi dan dekorasi bersih", () => {
    const [row] = toOrderItemsJson([
      baseItem({
        recipient_label: "  CONTOH Budi  ",
        size_note: "   ",
        spec: {
          decorations: [
            {
              technique: "bordir",
              position: " dada_kanan ",
              text: "  ",
              colors: "emas",
              note: "",
            },
          ],
        },
      }),
    ]);

    expect(row).toEqual({
      product_id: PRODUCT_KAOS,
      size: "S",
      quantity: 14,
      fabric_material_id: FABRIC_A,
      recipient_label: "CONTOH Budi",
      size_note: null,
      spec: {
        decorations: [{ technique: "bordir", position: "dada_kanan", colors: "emas" }],
      },
    });
  });

  it("membangun baris matriks ukuran dari kuantitas per ukuran dan KHUSUS", () => {
    const rows = buildMatrixItems({
      productId: PRODUCT_KAOS,
      fabricMaterialId: FABRIC_A,
      sizeOrder: ["S", "M", "L"],
      quantities: { S: "14", M: 0, L: 3 },
      khususQuantity: 1,
      khususNote: "LD 120",
      decorations: [{ technique: "plastisol", position: "punggung" }],
    });

    expect(rows.map((row) => [row.size, row.quantity])).toEqual([
      ["S", 14],
      ["L", 3],
      ["KHUSUS", 1],
    ]);
    expect(rows[2]?.size_note).toBe("LD 120");
    expect(rows[0]?.recipient_label).toBe("");
    expect(rows[0]?.spec.decorations[0]?.technique).toBe("plastisol");
  });
});

function memoryStorage(): DraftStorage {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

const draftSchema = z.object({
  customer_id: z.string(),
  customer_name: z.string(),
  deadline: z.string(),
});

describe("P5-01 draf lokal", () => {
  it("menyimpan, memulihkan, dan menghapus draf dengan kunci berawalan pengguna", () => {
    const storage = memoryStorage();
    const key = `order-baru:user-1`;
    const draft = {
      customer_id: CUSTOMER,
      customer_name: "CONTOH Kampus",
      deadline: "2026-12-31",
    };

    expect(writeDraft(key, draft, storage)).toBe(true);
    expect(storage.getItem(draftStorageKey(key))).not.toBeNull();
    expect(draftStorageKey(key)).toBe("ds:draft:order-baru:user-1");
    expect(readDraft(key, draftSchema, storage)).toEqual(draft);

    expect(removeDraft(key, storage)).toBe(true);
    expect(readDraft(key, draftSchema, storage)).toBeNull();
  });

  it("mengabaikan draf rusak atau tidak sesuai skema tanpa melempar galat", () => {
    const storage = memoryStorage();
    storage.setItem(draftStorageKey("rusak"), "{bukan json");
    expect(readDraft("rusak", draftSchema, storage)).toBeNull();

    storage.setItem(draftStorageKey("asing"), JSON.stringify({ customer_id: 1 }));
    expect(readDraft("asing", draftSchema, storage)).toBeNull();
  });

  it("menunda penulisan draf selama 1 detik tanpa tindakan dan membatalkan jadwal sebelumnya", () => {
    vi.useFakeTimers();
    try {
      const storage = memoryStorage();
      const statuses: string[] = [];
      const saver = createDraftSaver({
        key: "order-baru:user-1",
        storage,
        delayMs: 1000,
        onStatus: (status) => statuses.push(status),
      });

      saver.schedule({ step: 1 });
      vi.advanceTimersByTime(600);
      saver.schedule({ step: 2 });
      vi.advanceTimersByTime(999);
      expect(storage.getItem(draftStorageKey("order-baru:user-1"))).toBeNull();

      vi.advanceTimersByTime(1);
      expect(storage.getItem(draftStorageKey("order-baru:user-1"))).toBe(
        JSON.stringify({ step: 2 }),
      );
      expect(statuses).toEqual(["saved"]);

      saver.schedule({ step: 3 });
      saver.cancel();
      vi.advanceTimersByTime(2000);
      expect(storage.getItem(draftStorageKey("order-baru:user-1"))).toBe(
        JSON.stringify({ step: 2 }),
      );
    } finally {
      vi.useRealTimers();
    }
  });
});
