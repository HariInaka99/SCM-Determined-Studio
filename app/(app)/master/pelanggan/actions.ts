"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ForbiddenError, requireRole } from "@/lib/auth/roles";
import { mapDbError } from "@/lib/errors";
import { MESSAGES } from "@/lib/messages";
import { createClient } from "@/lib/supabase/server";
import {
  buildCustomerSearchPattern,
  createCustomerSchema,
  isCustomerGroup,
  updateCustomerSchema,
  type CustomerGroup,
} from "@/lib/validation/master";

export type CustomerRow = {
  id: string;
  name: string;
  group_type: CustomerGroup;
  phone: string | null;
  address: string | null;
  notes: string | null;
  is_active: boolean;
  updated_at: string;
};

export type CustomerActionResult =
  | { ok: true; message: string; customerId?: string }
  | { ok: false; message: string; fieldErrors?: Record<string, string> };

export type CustomerSearchResult =
  | { ok: true; rows: CustomerRow[] }
  | { ok: false; message: string };

export type CustomerFormInput = {
  name: string;
  group_type: string;
  phone?: string;
  address?: string;
  notes?: string;
  is_active: boolean;
};

const CUSTOMER_SELECT = "id, name, group_type, phone, address, notes, is_active, updated_at";

function extractFieldErrors(
  issues: Array<{ path: PropertyKey[]; message: string }>,
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    if (!result[key]) {
      result[key] = issue.message;
    }
  }
  return result;
}

function nullIfEmpty(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : null;
}

async function guardCustomerWrite(): Promise<CustomerActionResult | null> {
  try {
    await requireRole(["admin", "pemilik"]);
    return null;
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return { ok: false, message: MESSAGES.errors.FORBIDDEN };
    }
    return { ok: false, message: MESSAGES.errors.UNKNOWN };
  }
}

export async function createCustomerAction(input: CustomerFormInput): Promise<CustomerActionResult> {
  const denied = await guardCustomerWrite();
  if (denied) return denied;

  const parsed = createCustomerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: MESSAGES.master.customerSaveError,
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { data: created, error } = await supabase
    .from("customers")
    .insert({
      name: parsed.data.name,
      group_type: parsed.data.group_type,
      phone: nullIfEmpty(parsed.data.phone),
      address: nullIfEmpty(parsed.data.address),
      notes: nullIfEmpty(parsed.data.notes),
      is_active: parsed.data.is_active,
    })
    .select("id")
    .single();

  if (error || !created) {
    return { ok: false, message: mapDbError(error?.message ?? "").message };
  }

  revalidatePath("/master/pelanggan");
  revalidatePath("/master/kesiapan");
  revalidatePath("/dasbor");

  return { ok: true, message: MESSAGES.master.customerCreated, customerId: created.id };
}

export async function updateCustomerAction(
  input: CustomerFormInput & { id: string },
): Promise<CustomerActionResult> {
  const denied = await guardCustomerWrite();
  if (denied) return denied;

  const parsed = updateCustomerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: MESSAGES.master.customerSaveError,
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("customers")
    .update({
      name: parsed.data.name,
      group_type: parsed.data.group_type,
      phone: nullIfEmpty(parsed.data.phone),
      address: nullIfEmpty(parsed.data.address),
      notes: nullIfEmpty(parsed.data.notes),
      is_active: parsed.data.is_active,
    })
    .eq("id", parsed.data.id);

  if (error) {
    return { ok: false, message: mapDbError(error.message).message };
  }

  revalidatePath("/master/pelanggan");
  revalidatePath("/master/kesiapan");
  revalidatePath("/dasbor");

  return { ok: true, message: MESSAGES.master.customerSaved, customerId: parsed.data.id };
}

const setActiveSchema = z.object({
  id: z.uuid("ID pelanggan tidak valid."),
  is_active: z.boolean(),
});

export async function setCustomerActiveAction(input: {
  id: string;
  is_active: boolean;
}): Promise<CustomerActionResult> {
  const denied = await guardCustomerWrite();
  if (denied) return denied;

  const parsed = setActiveSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: MESSAGES.errors.VALIDATION };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("customers")
    .update({ is_active: parsed.data.is_active })
    .eq("id", parsed.data.id);

  if (error) {
    return { ok: false, message: mapDbError(error.message).message };
  }

  revalidatePath("/master/pelanggan");
  revalidatePath("/master/kesiapan");
  revalidatePath("/dasbor");

  return {
    ok: true,
    message: parsed.data.is_active
      ? MESSAGES.master.customerActivated
      : MESSAGES.master.customerDeactivated,
    customerId: parsed.data.id,
  };
}

export type CustomerSearchInput = {
  q?: string;
  group?: string;
  status?: "active" | "inactive" | "all";
};

export async function searchCustomersAction(
  input: CustomerSearchInput = {},
): Promise<CustomerSearchResult> {
  try {
    await requireRole(["admin", "pemilik"]);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return { ok: false, message: MESSAGES.errors.FORBIDDEN };
    }
    return { ok: false, message: MESSAGES.errors.UNKNOWN };
  }

  const pattern = buildCustomerSearchPattern(input.q ?? "");
  const supabase = await createClient();

  let builder = supabase
    .from("customers")
    .select(CUSTOMER_SELECT)
    .order("name", { ascending: true })
    .limit(50);

  if (pattern) {
    builder = builder.ilike("name", pattern);
  }

  if (input.group && isCustomerGroup(input.group)) {
    builder = builder.eq("group_type", input.group);
  }

  if (input.status === "active") {
    builder = builder.eq("is_active", true);
  } else if (input.status === "inactive") {
    builder = builder.eq("is_active", false);
  }

  const { data, error } = await builder;

  if (error) {
    return { ok: false, message: MESSAGES.master.customerLoadError };
  }

  return { ok: true, rows: (data ?? []) as CustomerRow[] };
}

// Dipakai formulir pesanan (P5-02) untuk tambah pelanggan cepat tanpa meninggalkan halaman.
export async function quickCreateCustomerAction(input: {
  name: string;
}): Promise<CustomerActionResult> {
  const denied = await guardCustomerWrite();
  if (denied) return denied;

  const parsed = createCustomerSchema.safeParse({
    name: input.name,
    group_type: "other",
    is_active: true,
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: MESSAGES.master.customerSaveError,
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { data: created, error } = await supabase
    .from("customers")
    .insert({
      name: parsed.data.name,
      group_type: parsed.data.group_type,
      is_active: true,
    })
    .select("id")
    .single();

  if (error || !created) {
    return { ok: false, message: mapDbError(error?.message ?? "").message };
  }

  revalidatePath("/master/pelanggan");
  revalidatePath("/dasbor");

  return { ok: true, message: MESSAGES.master.customerCreated, customerId: created.id };
}
