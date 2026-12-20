import { ORDER_STATUS_MAP, type OrderStatus } from "@/lib/domain/status";

export const ORDER_LIST_PAGE_SIZE = 50;
export const ORDER_SEARCH_MAX_LENGTH = 100;

export const ORDER_STATUS_VALUES = Object.keys(ORDER_STATUS_MAP) as OrderStatus[];

const ORDER_SEARCH_RESERVED_CHARS = /[,.:()"'*\\]/g;

export function isOrderStatus(value: string | null | undefined): value is OrderStatus {
  return Boolean(value) && (ORDER_STATUS_VALUES as string[]).includes(value as string);
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export function normalizeOrderSearch(raw: string): string {
  return raw
    .trim()
    .slice(0, ORDER_SEARCH_MAX_LENGTH)
    .replace(ORDER_SEARCH_RESERVED_CHARS, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildOrderSearchPattern(raw: string): string | null {
  const cleaned = normalizeOrderSearch(raw);
  if (!cleaned) return null;
  const escaped = cleaned.replace(/%/g, "\\%").replace(/_/g, "\\_");
  return `%${escaped}%`;
}

export function buildOrderOrFilter(pattern: string, customerIds: string[]): string {
  const quotedPattern = `"${pattern.replace(/"/g, "")}"`;
  const filters = [`order_number.ilike.${quotedPattern}`];
  const safeIds = customerIds.filter(isUuid);
  if (safeIds.length > 0) {
    filters.push(`customer_id.in.(${safeIds.join(",")})`);
  }
  return filters.join(",");
}

export type OrderListParams = {
  q: string;
  status: OrderStatus | "";
  page: number;
};

export function parseOrderListParams(
  params: Record<string, string | string[] | undefined>,
): OrderListParams {
  const q = normalizeOrderSearch(firstParam(params.q));
  const rawStatus = firstParam(params.status).trim();
  const status = isOrderStatus(rawStatus) ? rawStatus : "";
  const parsedPage = Number.parseInt(firstParam(params.page), 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  return { q, status, page };
}

export function buildOrdersHref(input: {
  q?: string;
  status?: OrderStatus | "";
  page?: number;
}): string {
  const search = new URLSearchParams();
  if (input.q?.trim()) search.set("q", input.q.trim());
  if (input.status) search.set("status", input.status);
  if (input.page && input.page > 1) search.set("page", String(input.page));
  const query = search.toString();
  return query ? `/pesanan?${query}` : "/pesanan";
}

export const ORDER_DETAIL_TABS = [
  "ringkasan",
  "item",
  "stok",
  "pembayaran",
  "produksi",
  "pengemasan",
  "riwayat",
] as const;

export type OrderDetailTab = (typeof ORDER_DETAIL_TABS)[number];

export function resolveOrderDetailTab(raw: string | string[] | undefined): OrderDetailTab {
  const value = firstParam(raw);
  return (ORDER_DETAIL_TABS as readonly string[]).includes(value)
    ? (value as OrderDetailTab)
    : "ringkasan";
}

export function buildOrderDetailHref(orderId: string, tab: OrderDetailTab): string {
  return tab === "ringkasan" ? `/pesanan/${orderId}` : `/pesanan/${orderId}?tab=${tab}`;
}

export type ReservationCountdown = {
  expired: boolean;
  days: number;
  hours: number;
  minutes: number;
  underOneMinute: boolean;
};

export function reservationCountdown(
  expiresAt: string | null | undefined,
  nowMs: number,
): ReservationCountdown | null {
  if (!expiresAt) return null;
  const target = new Date(expiresAt).getTime();
  if (!Number.isFinite(target) || !Number.isFinite(nowMs)) return null;
  const diff = target - nowMs;
  if (diff <= 0) {
    return { expired: true, days: 0, hours: 0, minutes: 0, underOneMinute: false };
  }
  const totalMinutes = Math.floor(diff / 60_000);
  return {
    expired: false,
    days: Math.floor(totalMinutes / 1_440),
    hours: Math.floor((totalMinutes % 1_440) / 60),
    minutes: totalMinutes % 60,
    underOneMinute: totalMinutes < 1,
  };
}

export function orderStatusLabel(status: OrderStatus): string {
  return ORDER_STATUS_MAP[status].label;
}
