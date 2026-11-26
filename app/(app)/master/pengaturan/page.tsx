import { Suspense } from "react";
import { MasterNav } from "@/components/domain/master-nav";
import { PageBanner } from "@/components/domain/page-banner";
import { SkeletonCard } from "@/components/ui/skeleton";
import { requirePageRole } from "@/lib/auth/roles";
import { MESSAGES } from "@/lib/messages";
import { createClient } from "@/lib/supabase/server";
import { parseBankAccounts } from "@/lib/validation/master";
import {
  StudioSettingsClient,
  type SettingsAuditEntry,
  type StudioSettingsViewData,
} from "@/app/(app)/master/pengaturan/settings-client";

function summarizeSettingsChange(oldData: unknown, newData: unknown): string {
  if (!oldData || !newData || typeof oldData !== "object" || typeof newData !== "object") {
    return "Memperbarui pengaturan studio.";
  }
  const prev = oldData as Record<string, unknown>;
  const next = newData as Record<string, unknown>;
  const labels: Record<string, string> = {
    studio_name: "nama studio",
    contact_whatsapp: "WhatsApp",
    address: "alamat",
    bank_accounts: "rekening bank",
    dp_percent: "persen DP",
    waste_percent: "buangan kain",
    reservation_expiry_days: "kedaluwarsa reservasi",
    count_tolerance_pct: "toleransi opname",
    require_second_checker: "pemeriksa kedua",
  };

  const changed: string[] = [];
  for (const [key, label] of Object.entries(labels)) {
    if (JSON.stringify(prev[key]) !== JSON.stringify(next[key])) {
      changed.push(label);
    }
  }

  if (changed.length === 0) {
    return "Mengonfirmasi pengaturan studio saat ini.";
  }
  return `Mengubah ${changed.join(", ")}.`;
}

async function PengaturanContent() {
  await requirePageRole(["pemilik"]);
  const supabase = await createClient();

  const [{ data: settings }, { data: auditRows }, { data: profiles }] = await Promise.all([
    supabase
      .from("studio_settings")
      .select(
        "studio_name, contact_whatsapp, address, bank_accounts, dp_percent, waste_percent, reservation_expiry_days, count_tolerance_pct, require_second_checker, updated_at",
      )
      .eq("id", 1)
      .single(),
    supabase
      .from("audit_logs")
      .select("id, actor_id, old_data, new_data, created_at")
      .eq("table_name", "studio_settings")
      .eq("action", "UPDATE")
      .not("actor_id", "is", null)
      .order("id", { ascending: false })
      .limit(5),
    supabase.from("profiles").select("id, full_name"),
  ]);

  const nameById = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));

  const initialData: StudioSettingsViewData = {
    studio_name: settings?.studio_name ?? "Determined Studio",
    contact_whatsapp: settings?.contact_whatsapp ?? "",
    address: settings?.address ?? "",
    bank_accounts: parseBankAccounts(settings?.bank_accounts),
    dp_percent: Number(settings?.dp_percent ?? 50),
    waste_percent: Number(settings?.waste_percent ?? 5),
    reservation_expiry_days: Number(settings?.reservation_expiry_days ?? 3),
    count_tolerance_pct: Number(settings?.count_tolerance_pct ?? 2),
    require_second_checker: Boolean(settings?.require_second_checker ?? false),
    updated_at: settings?.updated_at ?? new Date().toISOString(),
  };

  const activeActorAuditRows = (auditRows ?? []).filter((row) =>
    Boolean(row.actor_id && nameById.has(row.actor_id)),
  );

  const auditEntries: SettingsAuditEntry[] = activeActorAuditRows.map((row) => ({
    id: row.id,
    actorName: (row.actor_id && nameById.get(row.actor_id)) || "Pemilik",
    createdAt: row.created_at,
    summary: summarizeSettingsChange(row.old_data, row.new_data),
  }));

  const hasOwnerConfirmed = auditEntries.length > 0;

  return (
    <div className="space-y-5">
      <PageBanner
        eyebrow="Master Data · Konfigurasi"
        title="Pengaturan Studio"
        description="Atur identitas cetak, rekening BCA dan Mandiri, persen DP, buangan kain, masa reservasi, toleransi opname, dan aturan pemeriksa kedua."
        highlightLabel="Status konfirmasi"
        highlightValue={hasOwnerConfirmed ? MESSAGES.master.confirmedByOwner : "Belum dikonfirmasi"}
      />
      <MasterNav />
      <StudioSettingsClient
        initialData={initialData}
        hasOwnerConfirmed={hasOwnerConfirmed}
        auditEntries={auditEntries}
      />
    </div>
  );
}

export default function MasterPengaturanPage() {
  return (
    <Suspense fallback={<SkeletonCard rows={5} label="Memuat pengaturan studio" />}>
      <PengaturanContent />
    </Suspense>
  );
}
