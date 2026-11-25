import type { BadgeProps } from "@/components/ui/badge";

export type OrderStatus =
  | "draft"
  | "accepted"
  | "dp_received"
  | "spk_issued"
  | "cutting"
  | "decorating"
  | "sewing"
  | "qc_packing"
  | "awaiting_final_payment"
  | "ready_to_ship"
  | "shipped"
  | "completed"
  | "cancelled";

export type PaymentStatus = "proof_received" | "settled" | "rejected";

export type StatusDisplay = {
  label: string;
  variant: NonNullable<BadgeProps["variant"]>;
};

export const ORDER_STATUS_MAP: Record<OrderStatus, StatusDisplay> = {
  draft: { label: "Draf", variant: "steel" },
  accepted: { label: "Diterima, menunggu DP", variant: "violet" },
  dp_received: { label: "DP diterima", variant: "violet" },
  spk_issued: { label: "SPK terbit", variant: "violet" },
  cutting: { label: "Pemotongan", variant: "orchid" },
  decorating: { label: "Sablon atau bordir", variant: "orchid" },
  sewing: { label: "Penjahitan", variant: "orchid" },
  qc_packing: { label: "QC dan pengemasan", variant: "orchid" },
  awaiting_final_payment: { label: "Menunggu pelunasan", variant: "warning" },
  ready_to_ship: { label: "Siap kirim", variant: "success" },
  shipped: { label: "Dikirim", variant: "success" },
  completed: { label: "Selesai", variant: "success" },
  cancelled: { label: "Dibatalkan", variant: "neutral" },
};

export const PAYMENT_STATUS_MAP: Record<PaymentStatus, StatusDisplay> = {
  proof_received: { label: "Bukti diterima", variant: "warning" },
  settled: { label: "Settled", variant: "success" },
  rejected: { label: "Ditolak", variant: "danger" },
};
