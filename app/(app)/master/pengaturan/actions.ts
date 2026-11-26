"use server";

import { revalidatePath } from "next/cache";
import { ForbiddenError, requireRole } from "@/lib/auth/roles";
import { mapDbError } from "@/lib/errors";
import { MESSAGES } from "@/lib/messages";
import { createClient } from "@/lib/supabase/server";
import {
  extractValidBankAccounts,
  studioSettingsSchema,
  type BankAccount,
} from "@/lib/validation/master";

export type StudioSettingsActionInput = {
  studio_name: string;
  contact_whatsapp: string;
  address: string;
  bank_accounts: BankAccount[];
  dp_percent: number;
  waste_percent: number;
  reservation_expiry_days: number;
  count_tolerance_pct: number;
  require_second_checker: boolean;
};

export type StudioSettingsFieldErrors = Record<string, string>;

export type StudioSettingsActionResult =
  | { ok: true; message: string }
  | {
      ok: false;
      message: string;
      fieldErrors?: StudioSettingsFieldErrors;
    };

export async function updateStudioSettingsAction(
  input: StudioSettingsActionInput,
): Promise<StudioSettingsActionResult> {
  try {
    await requireRole(["pemilik"]);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return { ok: false, message: MESSAGES.errors.FORBIDDEN };
    }
    return { ok: false, message: MESSAGES.errors.UNKNOWN };
  }

  const parsed = studioSettingsSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: StudioSettingsFieldErrors = {};
    for (const issue of parsed.error.issues) {
      const pathKey = issue.path.join(".");
      if (pathKey && !fieldErrors[pathKey]) {
        fieldErrors[pathKey] = issue.message;
      }
    }
    return {
      ok: false,
      message: MESSAGES.master.settingsSaveError,
      fieldErrors,
    };
  }

  const validBanks = extractValidBankAccounts(parsed.data.bank_accounts);
  const supabase = await createClient();

  const { error } = await supabase
    .from("studio_settings")
    .update({
      studio_name: parsed.data.studio_name,
      contact_whatsapp: parsed.data.contact_whatsapp ? parsed.data.contact_whatsapp : null,
      address: parsed.data.address ? parsed.data.address : null,
      bank_accounts: validBanks,
      dp_percent: parsed.data.dp_percent,
      waste_percent: parsed.data.waste_percent,
      reservation_expiry_days: parsed.data.reservation_expiry_days,
      count_tolerance_pct: parsed.data.count_tolerance_pct,
      require_second_checker: parsed.data.require_second_checker,
    })
    .eq("id", 1);

  if (error) {
    if (error.code === "23514") {
      return { ok: false, message: MESSAGES.master.settingsConstraintError };
    }
    const mapped = mapDbError(error.message);
    return { ok: false, message: mapped.message };
  }

  revalidatePath("/master/pengaturan");
  revalidatePath("/master/kesiapan");
  revalidatePath("/dasbor");

  return {
    ok: true,
    message: MESSAGES.master.settingsSaved,
  };
}
