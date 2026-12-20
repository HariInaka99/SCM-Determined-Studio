import { describe, expect, it } from "vitest";
import {
  buildOrderDetailHref,
  buildOrderOrFilter,
  buildOrderSearchPattern,
  buildOrdersHref,
  isOrderStatus,
  isUuid,
  normalizeOrderSearch,
  parseOrderListParams,
  reservationCountdown,
  resolveOrderDetailTab,
} from "@/lib/domain/orders";

const CUSTOMER_A = "11111111-1111-4111-8111-111111111111";

describe("pencarian daftar pesanan", () => {
  it("memangkas, membatasi 100 karakter, dan membuang karakter reserved", () => {
    const raw = `  ${"a".repeat(120)}  `;
    expect(normalizeOrderSearch(raw)).toHaveLength(100);
    expect(normalizeOrderSearch("DS-2612-0001, (Andi)")).toBe("DS-2612-0001 Andi");
    expect(normalizeOrderSearch("%_")).toBe("%_");
  });

  it("meloloskan wildcard ilike dan mengembalikan null untuk kueri kosong", () => {
    expect(buildOrderSearchPattern("   ")).toBeNull();
    expect(buildOrderSearchPattern("50%_off")).toBe("%50\\%\\_off%");
  });

  it("menyusun filter or nomor pesanan dan id pelanggan aman", () => {
    const filter = buildOrderOrFilter("%andi%", [CUSTOMER_A, "bukan-uuid"]);
    expect(filter).toBe(
      `order_number.ilike."%andi%",customer_id.in.(${CUSTOMER_A})`,
    );
    expect(buildOrderOrFilter("%andi%", [])).toBe('order_number.ilike."%andi%"');
  });

  it("memvalidasi status pesanan", () => {
    expect(isOrderStatus("draft")).toBe(true);
    expect(isOrderStatus("shipped")).toBe(true);
    expect(isOrderStatus("ngawur")).toBe(false);
    expect(isOrderStatus("")).toBe(false);
  });

  it("mengurai parameter daftar dengan nilai bawaan yang aman", () => {
    expect(parseOrderListParams({})).toEqual({ q: "", status: "", page: 1 });
    expect(
      parseOrderListParams({ q: ["Andi"], status: "draft", page: "3" }),
    ).toEqual({ q: "Andi", status: "draft", page: 3 });
    expect(parseOrderListParams({ status: "ngawur", page: "-2" })).toEqual({
      q: "",
      status: "",
      page: 1,
    });
  });

  it("menyusun tautan daftar tanpa parameter kosong", () => {
    expect(buildOrdersHref({})).toBe("/pesanan");
    expect(buildOrdersHref({ q: "Andi", status: "draft", page: 2 })).toBe(
      "/pesanan?q=Andi&status=draft&page=2",
    );
    expect(buildOrdersHref({ page: 1, status: "shipped" })).toBe(
      "/pesanan?status=shipped",
    );
  });
});

describe("detail pesanan", () => {
  it("mengenali UUID dan menolak teks lain", () => {
    expect(isUuid(CUSTOMER_A)).toBe(true);
    expect(isUuid("contoh-1")).toBe(false);
  });

  it("menentukan tab aktif dengan bawaan ringkasan", () => {
    expect(resolveOrderDetailTab("stok")).toBe("stok");
    expect(resolveOrderDetailTab(["riwayat"])).toBe("riwayat");
    expect(resolveOrderDetailTab("ngawur")).toBe("ringkasan");
    expect(resolveOrderDetailTab(undefined)).toBe("ringkasan");
  });

  it("menyusun tautan tab detail", () => {
    expect(buildOrderDetailHref(CUSTOMER_A, "ringkasan")).toBe(
      `/pesanan/${CUSTOMER_A}`,
    );
    expect(buildOrderDetailHref(CUSTOMER_A, "pengemasan")).toBe(
      `/pesanan/${CUSTOMER_A}?tab=pengemasan`,
    );
  });
});

describe("hitung mundur reservasi", () => {
  const NOW = Date.parse("2026-12-19T03:00:00.000Z");

  it("mengembalikan null untuk nilai tidak valid", () => {
    expect(reservationCountdown(null, NOW)).toBeNull();
    expect(reservationCountdown("bukan-tanggal", NOW)).toBeNull();
  });

  it("menandai reservasi kedaluwarsa saat batas sudah lewat", () => {
    const result = reservationCountdown("2026-12-19T02:59:59.000Z", NOW);
    expect(result).toEqual({
      expired: true,
      days: 0,
      hours: 0,
      minutes: 0,
      underOneMinute: false,
    });
  });

  it("memecah sisa waktu menjadi hari, jam, dan menit", () => {
    const target = new Date(NOW + ((2 * 24 + 5) * 60 + 30) * 60_000).toISOString();
    expect(reservationCountdown(target, NOW)).toEqual({
      expired: false,
      days: 2,
      hours: 5,
      minutes: 30,
      underOneMinute: false,
    });
  });

  it("menandai sisa di bawah satu menit", () => {
    const target = new Date(NOW + 42_000).toISOString();
    const result = reservationCountdown(target, NOW);
    expect(result?.expired).toBe(false);
    expect(result?.underOneMinute).toBe(true);
  });
});
