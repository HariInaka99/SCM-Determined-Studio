/**
 * Uji konkurensi dan kedaluwarsa reservasi langsung terhadap Supabase DEV (P2-11).
 * 1. Membuat akun uji admin sementara lewat Auth Admin API dan login lewat Auth nyata (JWT).
 * 2. Menjalankan 8 panggilan paralel `accept_order` via PostgREST RPC pada stok 10 m (3 m/pesanan):
 *    tepat 3 diterima, 5 ditolak (STOCK_SHORTAGE), total reservasi aktif 9 m.
 * 3. Menggeser `expires_at` 1 pesanan diterima (tanpa DP) ke masa lampau, menjalankan
 *    `private.release_expired_reservations()`, dan memverifikasi pembatalan otomatis + pelepasan reservasi.
 * 4. Membersihkan seluruh data uji dan akun uji pada blok finally.
 */
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.resolve(".env.local");
  if (!fs.existsSync(envPath)) {
    throw new Error(".env.local tidak ditemukan.");
  }
  const map = {};
  for (const raw of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const t = raw.trim();
    if (!t || t.startsWith("#")) continue;
    const eq = t.indexOf("=");
    if (eq > 0) map[t.slice(0, eq).trim()] = t.slice(eq + 1).trim();
  }
  return map;
}

function runRemoteSql(sql, label) {
  const tmpFile = path.join(os.tmpdir(), `p211-${label}-${Date.now()}.sql`);
  fs.writeFileSync(tmpFile, sql, "utf8");
  try {
    const bin = process.platform === "win32" ? "cmd.exe" : "npx";
    const supaArgs = ["supabase", "db", "query", "--remote", "--yes", "-f", tmpFile];
    const args = process.platform === "win32" ? ["/c", "npx", ...supaArgs] : supaArgs;
    const res = spawnSync(bin, args, { encoding: "utf8", maxBuffer: 10 * 1024 * 1024 });
    if (res.status !== 0) {
      throw new Error(`SQL ${label} gagal: ${res.stderr || res.stdout}`);
    }
    const start = res.stdout.indexOf("{");
    const end = res.stdout.lastIndexOf("}");
    return start !== -1 && end !== -1 ? JSON.parse(res.stdout.slice(start, end + 1)) : null;
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
}

async function main() {
  const env = loadEnvLocal();
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const pubKey = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const secretKey = env.SUPABASE_SECRET_KEY;

  if (!url || !pubKey || !secretKey) {
    throw new Error("Variabel Supabase di .env.local belum lengkap.");
  }

  const adminClient = createClient(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const testEmail = `conc.dev.${Date.now()}@contoh.test`;
  const testPassword = `CONTOH-Uji-${crypto.randomBytes(8).toString("hex")}!9`;
  const matId = "b0000000-0000-0000-0000-0000000000e1";
  const prodId = "d0000000-0000-0000-0000-0000000000e1";
  const custId = "c0000000-0000-0000-0000-0000000000e1";
  let userId = null;

  try {
    const createdUser = await adminClient.auth.admin.createUser({
      email: testEmail,
      password: testPassword,
      email_confirm: true,
      user_metadata: { full_name: "CONTOH Admin Uji P2-11" },
    });
    if (createdUser.error || !createdUser.data.user) {
      throw new Error(`Gagal membuat akun uji: ${createdUser.error?.message}`);
    }
    userId = createdUser.data.user.id;

    // Siapkan peran admin + master data fiktif CONTOH + stok awal 10 m (waste_percent = 0)
    runRemoteSql(
      `
      insert into public.user_roles (user_id, role) values ('${userId}', 'admin') on conflict do nothing;
      insert into public.customers (id, name, group_type)
        values ('${custId}', 'CONTOH Pelanggan P2-11', 'community') on conflict (id) do nothing;
      insert into public.materials (id, name, kind, unit, min_stock)
        values ('${matId}', 'CONTOH Kain Konkurensi P2-11', 'fabric', 'meter', 0) on conflict (id) do nothing;
      insert into public.products (id, category_id, name, slug)
        select '${prodId}', id, 'CONTOH Kaos P2-11', 'contoh-kaos-p211'
          from public.product_categories where slug = 'kaos-sablon'
        on conflict (id) do nothing;
      insert into public.product_size_specs (product_id, size, fabric_per_unit)
        values ('${prodId}', 'S', 1.0)
        on conflict (product_id, size) do update set fabric_per_unit = 1.0;
      update public.studio_settings set waste_percent = 0 where id = 1;
      delete from public.stock_reservations where material_id = '${matId}';
      delete from public.stock_movements where material_id = '${matId}';
      delete from public.orders where customer_id = '${custId}';
      insert into public.stock_movements (material_id, pool, movement_type, quantity_delta, reason)
        values ('${matId}', 'main', 'purchase_in', 10, 'CONTOH stok awal 10 m uji P2-11');
      `,
      "setup",
    );

    // Login sungguhan via Supabase Auth (JWT PostgREST nyata)
    const userClient = createClient(url, pubKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const signIn = await userClient.auth.signInWithPassword({
      email: testEmail,
      password: testPassword,
    });
    if (signIn.error || !signIn.data.session) {
      throw new Error(`Login akun uji gagal: ${signIn.error?.message}`);
    }

    // Buat 8 draf pesanan @ 3 potong S (= 3 m) lewat PostgREST RPC
    const deadline = new Date(Date.now() + 10 * 86400 * 1000).toISOString().slice(0, 10);
    const orderIds = [];
    for (let i = 0; i < 8; i++) {
      const draft = await userClient.rpc("create_draft_order", {
        p_customer_id: custId,
        p_deadline: deadline,
        p_agreed_total: 300000,
        p_chat_summary: null,
        p_production_notes: "CONTOH uji paralel P2-11",
        p_notes: null,
        p_items: [
          {
            product_id: prodId,
            size: "S",
            quantity: 3,
            fabric_material_id: matId,
          },
        ],
      });
      if (draft.error || !draft.data?.order_id) {
        throw new Error(`create_draft_order #${i + 1} gagal: ${draft.error?.message}`);
      }
      orderIds.push(draft.data.order_id);
    }

    // 1) Kirim 8 accept_order serentak (paralel penuh via PostgREST + JWT)
    const parallelResults = await Promise.all(
      orderIds.map((orderId) =>
        userClient.rpc("accept_order", { p_order_id: orderId }).then((r) => ({
          orderId,
          error: r.error,
          data: r.data,
        })),
      ),
    );

    const rpcErrors = parallelResults.filter((r) => r.error);
    if (rpcErrors.length > 0) {
      throw new Error(`Ada galat transport/RPC tak terduga: ${JSON.stringify(rpcErrors)}`);
    }

    const accepted = parallelResults.filter((r) => r.data?.ok === true);
    const rejected = parallelResults.filter(
      (r) => r.data?.ok === false && r.data?.code === "STOCK_SHORTAGE",
    );

    const sumQuery = runRemoteSql(
      `select coalesce(sum(quantity), 0)::numeric as reserved_sum from public.stock_reservations where material_id = '${matId}' and status = 'active';`,
      "sum",
    );
    const reservedSum = Number(sumQuery?.rows?.[0]?.reserved_sum ?? -1);

    console.log(
      `P2-11 Konkurensi DEV (JWT PostgREST, 8 serentak pada stok 10 m, 3 m/pesanan): diterima=${accepted.length}, ditolak=${rejected.length}, total_reservasi=${reservedSum} m`,
    );

    if (accepted.length !== 3 || rejected.length !== 5 || reservedSum !== 9) {
      throw new Error(
        `GAGAL konkurensi DEV: diterima=${accepted.length}, ditolak=${rejected.length}, reservasi=${reservedSum}`,
      );
    }
    console.log("LULUS: Konkurensi 8 serentak di DEV — tepat 3 diterima, 5 ditolak, reservasi 9 m");

    // 2) Uji kedaluwarsa reservasi: geser expires_at 1 pesanan diterima ke masa lampau
    const targetOrderId = accepted[0].orderId;
    const otherAcceptedIds = accepted.slice(1).map((x) => x.orderId);

    const releaseQuery = runRemoteSql(
      `
      update public.stock_reservations
         set expires_at = now() - interval '1 hour'
       where order_id = '${targetOrderId}' and status = 'active';
      select private.release_expired_reservations() as released_orders;
      `,
      "expiry-run",
    );
    const releasedOrders = Number(releaseQuery?.rows?.[0]?.released_orders ?? 0);

    const expiryQuery = runRemoteSql(
      `
      select
        (select status::text from public.orders where id = '${targetOrderId}') as target_status,
        (select cancel_reason from public.orders where id = '${targetOrderId}') as cancel_reason,
        (select count(*)::int from public.stock_reservations where order_id = '${targetOrderId}' and status = 'released') as target_released_res,
        (select count(*)::int from public.orders where id in ('${otherAcceptedIds.join("','")}') and status = 'accepted') as others_still_accepted,
        (select coalesce(sum(quantity), 0)::numeric from public.stock_reservations where material_id = '${matId}' and status = 'active') as remaining_reserved;
      `,
      "expiry-check",
    );

    const row = expiryQuery?.rows?.[0];
    console.log(
      "P2-11 Kedaluwarsa DEV:",
      JSON.stringify({ released_orders: releasedOrders, ...row }),
    );

    if (
      !row ||
      releasedOrders < 1 ||
      row.target_status !== "cancelled" ||
      Number(row.target_released_res) !== 1 ||
      Number(row.others_still_accepted) !== 2 ||
      Number(row.remaining_reserved) !== 6
    ) {
      throw new Error(
        `GAGAL uji kedaluwarsa reservasi: ${JSON.stringify({ released_orders: releasedOrders, ...row })}`,
      );
    }
    console.log(
      "LULUS: Kedaluwarsa reservasi di DEV — pesanan tanpa DP dibatalkan otomatis, reservasi dilepas (sisa reservasi 6 m)",
    );
  } finally {
    runRemoteSql(
      `
      delete from public.stock_reservations where material_id = '${matId}';
      delete from public.stock_movements where material_id = '${matId}';
      delete from public.orders where customer_id = '${custId}';
      delete from public.product_size_specs where product_id = '${prodId}';
      delete from public.products where id = '${prodId}';
      delete from public.materials where id = '${matId}';
      delete from public.customers where id = '${custId}';
      delete from public.order_counters;
      delete from public.audit_logs;
      ${userId ? `delete from public.user_roles where user_id = '${userId}';` : ""}
      update public.studio_settings set waste_percent = 5 where id = 1;
      `,
      "cleanup",
    );
    if (userId) {
      await adminClient.auth.admin.deleteUser(userId);
    }
  }
}

await main();
