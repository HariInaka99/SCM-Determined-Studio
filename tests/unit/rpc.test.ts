import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const rpcMock = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({ rpc: rpcMock })),
}));

import { callRpc, type RpcFunctionName } from "@/lib/rpc";
import { ERROR_MESSAGES } from "@/lib/messages";

// Memastikan seluruh 27 fungsi publik Lampiran B bertipe pada Database["public"]["Functions"].
const APPENDIX_B_PUBLIC_RPCS: RpcFunctionName[] = [
  "create_draft_order",
  "revise_order",
  "check_stock",
  "preview_stock",
  "accept_order",
  "request_override",
  "decide_approval",
  "record_movement",
  "start_cutting",
  "submit_count",
  "mark_materials_purchased",
  "request_late_revision",
  "transition_status",
  "rollback_status",
  "record_payment",
  "settle_payment",
  "reject_payment",
  "save_package",
  "verify_packing",
  "complete_packing",
  "request_packing_exception",
  "ship_order",
  "complete_order",
  "cancel_order",
  "set_hold",
  "release_hold",
  "set_user_active",
];

describe("lib/rpc (P2-10)", () => {
  beforeEach(() => {
    rpcMock.mockReset();
  });

  it("mencakup seluruh 27 fungsi publik Lampiran B pada tipe RpcFunctionName", () => {
    expect(APPENDIX_B_PUBLIC_RPCS).toHaveLength(27);
  });

  it("mengembalikan ok:true dan data saat panggilan RPC berhasil", async () => {
    const payload = { ok: true, invoice_number: "INV-2611-0001", dp_amount: 1500000 };
    rpcMock.mockResolvedValue({ data: payload, error: null });

    const res = await callRpc("accept_order", {
      p_order_id: "00000000-0000-0000-0000-000000000001",
    });
    expect(rpcMock).toHaveBeenCalledWith("accept_order", {
      p_order_id: "00000000-0000-0000-0000-000000000001",
    });
    expect(res).toEqual({ ok: true, data: payload });
  });

  it("meneruskan detail saat hasil bisnis negatif ok:false (STOCK_SHORTAGE & PACKING_MISMATCH)", async () => {
    const shortageBody = {
      ok: false,
      code: "STOCK_SHORTAGE",
      shortages: [{ material_name: "CONTOH American Drill Navy", shortage: 4 }],
    };
    rpcMock.mockResolvedValue({ data: shortageBody, error: null });

    const res1 = await callRpc("accept_order", {
      p_order_id: "00000000-0000-0000-0000-000000000001",
    });
    expect(res1).toEqual({
      ok: false,
      code: "STOCK_SHORTAGE",
      message: ERROR_MESSAGES.STOCK_SHORTAGE,
      detail: shortageBody,
    });

    const packingBody = {
      ok: false,
      code: "PACKING_MISMATCH",
      lines: [{ size: "L", diff: -2 }],
    };
    rpcMock.mockResolvedValue({ data: packingBody, error: null });

    const res2 = await callRpc("complete_packing", {
      p_order_id: "00000000-0000-0000-0000-000000000001",
    });
    expect(res2).toEqual({
      ok: false,
      code: "PACKING_MISMATCH",
      message: ERROR_MESSAGES.PACKING_MISMATCH,
      detail: packingBody,
    });
  });

  it("memetakan exception Postgres menjadi kode dan pesan Bahasa Indonesia", async () => {
    rpcMock.mockResolvedValue({
      data: null,
      error: { message: "INVALID_TRANSITION:draft -> cutting" },
    });

    const res1 = await callRpc("transition_status", {
      p_order_id: "00000000-0000-0000-0000-000000000001",
      p_to: "sewing",
    });
    expect(res1).toEqual({
      ok: false,
      code: "INVALID_TRANSITION",
      message: ERROR_MESSAGES.INVALID_TRANSITION,
    });

    rpcMock.mockResolvedValue({
      data: null,
      error: { message: "FORBIDDEN" },
    });
    const res2 = await callRpc("release_hold", {
      p_order_id: "00000000-0000-0000-0000-000000000001",
    });
    expect(res2).toEqual({
      ok: false,
      code: "FORBIDDEN",
      message: ERROR_MESSAGES.FORBIDDEN,
    });

    rpcMock.mockResolvedValue({
      data: null,
      error: { message: "unexpected database error 9999" },
    });
    const res3 = await callRpc("complete_order", {
      p_order_id: "00000000-0000-0000-0000-000000000001",
    });
    expect(res3).toEqual({
      ok: false,
      code: "UNKNOWN",
      message: ERROR_MESSAGES.UNKNOWN,
    });
  });
});
