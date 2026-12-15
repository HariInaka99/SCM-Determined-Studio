import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import type { Page } from "@playwright/test";
import type { AppRole } from "@/lib/auth/role-config";
import type { Database } from "@/lib/supabase/types";

export type TestAccountSpec = {
  tag: string;
  fullName: string;
  roles: AppRole[];
  isActive?: boolean;
  mustChangePassword?: boolean;
};

export type TestAccount = {
  id: string;
  email: string;
  password: string;
  fullName: string;
  roles: AppRole[];
};

function loadEnvLocal(): Record<string, string> {
  const envPath = path.resolve(".env.local");
  if (!fs.existsSync(envPath)) {
    throw new Error(".env.local diperlukan untuk menjalankan uji E2E autentikasi.");
  }
  const map: Record<string, string> = {};
  for (const raw of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq > 0) map[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
  }
  return map;
}

function createTestAdminClient() {
  const env = loadEnvLocal();
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = env.SUPABASE_SECRET_KEY;
  if (!url || !secret) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL atau SUPABASE_SECRET_KEY belum terisi di .env.local.",
    );
  }
  return createClient<Database>(url, secret, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function runRemoteSql(sql: string, label: string): void {
  const tmpFile = path.join(os.tmpdir(), `e2e-auth-${label}-${Date.now()}.sql`);
  fs.writeFileSync(tmpFile, sql, "utf8");
  try {
    const bin = process.platform === "win32" ? "cmd.exe" : "npx";
    const supaArgs = ["supabase", "db", "query", "--remote", "--yes", "-f", tmpFile];
    const args = process.platform === "win32" ? ["/c", "npx", ...supaArgs] : supaArgs;
    const res = spawnSync(bin, args, { encoding: "utf8", maxBuffer: 10 * 1024 * 1024 });
    if (res.status !== 0) {
      throw new Error(`SQL fixture (${label}) gagal: ${res.stderr || res.stdout}`);
    }
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
}

export async function createTemporaryUsers(specs: TestAccountSpec[]): Promise<TestAccount[]> {
  const admin = createTestAdminClient();
  const createdAccounts: TestAccount[] = [];
  const sqlLines: string[] = [];

  try {
    for (const spec of specs) {
      const suffix = `${Date.now()}.${crypto.randomBytes(3).toString("hex")}`;
      const email = `e2e.${spec.tag}.${suffix}@contoh.test`;
      const password = `CONTOH-E2E-${crypto.randomBytes(6).toString("hex")}!9`;

      const created = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: spec.fullName,
          must_change_password: Boolean(spec.mustChangePassword),
        },
      });

      if (created.error || !created.data.user) {
        throw new Error(`Gagal membuat akun E2E (${spec.tag}): ${created.error?.message}`);
      }

      const userId = created.data.user.id;
      createdAccounts.push({
        id: userId,
        email,
        password,
        fullName: spec.fullName,
        roles: spec.roles,
      });

      for (const role of spec.roles) {
        sqlLines.push(
          `insert into public.user_roles (user_id, role) values ('${userId}', '${role}') on conflict do nothing;`,
        );
      }

      if (spec.isActive === false) {
        sqlLines.push(`update public.profiles set is_active = false where id = '${userId}';`);
      }
    }

    if (sqlLines.length > 0) {
      runRemoteSql(sqlLines.join("\n"), "setup");
    }

    return createdAccounts;
  } catch (err) {
    await deleteTemporaryUsers(createdAccounts.map((a) => a.id));
    throw err;
  }
}

export async function deleteTemporaryUsers(userIds: string[]): Promise<void> {
  if (userIds.length === 0) return;
  const admin = createTestAdminClient();
  const idList = userIds.map((id) => `'${id}'`).join(", ");

  // Matikan trigger sementara hanya untuk pembersihan akun uji E2E bila ini satu-satunya pemilik uji,
  // atau hapus lewat cascade auth.users (tetap aman karena bukan jalur produksi).
  try {
    runRemoteSql(
      `alter table public.user_roles disable trigger trg_guard_last_owner;
       delete from public.user_roles where user_id in (${idList});
       alter table public.user_roles enable trigger trg_guard_last_owner;
       delete from public.audit_logs where record_id in (${idList});`,
      "cleanup",
    );
  } catch {
    // Tetap lanjutkan hapus user auth agar tidak tertinggal.
  }

  for (const userId of userIds) {
    await admin.auth.admin.deleteUser(userId).catch(() => null);
  }
}

export async function loginViaUi(page: Page, email: string, password: string): Promise<void> {
  await page.context().clearCookies();
  await page.goto("/masuk", { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Kata sandi").fill(password);
  await page.getByRole("button", { name: "Masuk" }).click();
}
