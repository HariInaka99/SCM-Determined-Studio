"use server";

import { revalidatePath } from "next/cache";
import { ForbiddenError, requireRole } from "@/lib/auth/roles";
import { toOrderItemsJson } from "@/lib/domain/items";
import { MESSAGES } from "@/lib/messages";
import { callRpc } from "@/lib/rpc";
import type { AppErrorCode } from "@/lib/errors";
import type { Json } from "@/lib/supabase/types";
import { createOrderSchema, type OrderItemInput } from "@/lib/validation/order";

export type OrderFormCategory = {
  id: string;
  name: string;
  size_options: string[];
  supports_personalization: boolean;
  is_active: boolean;
};

export type OrderFormProduct = {
  id: string;
  name: string;
  category_id: string;
  is_active: boolean;
};

export type OrderFormFabric = {
  id: string;
  name: string;
  unit: string;
};

export type CreateDraftOrderResult =
  | { ok: true; orderId: string; orderNumber: string }
  | {
      ok: false;
      code: AppErrorCode;
      message: string;
      fieldErrors?: Record<string, string>;
      rowErrors?: Record<number, string>;
    };

function extractErrors(issues: Array<{ path: PropertyKey[]; message: string }>): {
  fieldErrors: Record<string, string>;
  rowErrors: Record<number, string>;
} {
  const fieldErrors: Record<string, string> = {};
  const rowErrors: Record<number, string> = {};
  for (const issue of issues) {
    const [first, second] = issue.path;
    if (first === "items" && typeof second === "number") {
      if (!rowErrors[second]) rowErrors[second] = issue.message;
      continue;
    }
    const key = String(first ?? "form");
    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return { fieldErrors, rowErrors };
}

export async function createDraftOrderAction(input: unknown): Promise<CreateDraftOrderResult> {
  try {
    await requireRole(["admin", "pemilik"]);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return { ok: false, code: "FORBIDDEN", message: MESSAGES.errors.FORBIDDEN };
    }
    return { ok: false, code: "UNKNOWN", message: MESSAGES.errors.UNKNOWN };
  }

  const parsed = createOrderSchema.safeParse(input);
  if (!parsed.success) {
    const { fieldErrors, rowErrors } = extractErrors(parsed.error.issues);
    return {
      ok: false,
      code: "VALIDATION",
      message: MESSAGES.orders.validationError,
      fieldErrors,
      rowErrors,
    };
  }

  const data = parsed.data;
  const items: OrderItemInput[] = data.items;
  const result = await callRpc("create_draft_order", {
    p_customer_id: data.customer_id,
    p_deadline: data.deadline,
    p_agreed_total: data.agreed_total,
    p_chat_summary: data.chat_summary ?? "",
    p_production_notes: data.production_notes ?? "",
    p_notes: data.notes ?? "",
    p_items: toOrderItemsJson(items) as unknown as Json,
  });

  if (!result.ok) {
    return { ok: false, code: result.code, message: result.message };
  }

  const payload = result.data as { order_id?: string; order_number?: string } | null;
  if (!payload?.order_id || !payload?.order_number) {
    return { ok: false, code: "UNKNOWN", message: MESSAGES.errors.UNKNOWN };
  }

  revalidatePath("/pesanan");
  revalidatePath(`/pesanan/${payload.order_id}`);
  return { ok: true, orderId: payload.order_id, orderNumber: payload.order_number };
}
