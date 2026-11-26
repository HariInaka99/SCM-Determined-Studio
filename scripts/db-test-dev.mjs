import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const SQL_DIR = path.resolve("tests/sql");
const SUITE_FILES = ["00_setup.sql", "01_flow.sql", "02_flow2.sql", "03_flow3.sql"];

function supabaseCommand(args) {
  if (process.platform === "win32") {
    return { bin: "cmd.exe", args: ["/c", "npx", "supabase", ...args] };
  }
  return { bin: "npx", args: ["supabase", ...args] };
}

export function expandPsqlScript(rawSql) {
  const vars = new Map();
  const outputLines = [];

  for (const line of rawSql.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) {
      outputLines.push("");
      continue;
    }

    if (trimmed.startsWith("\\echo")) {
      continue;
    }

    if (trimmed.startsWith("\\set ")) {
      const rest = trimmed.slice(5).trim();
      const spaceIdx = rest.indexOf(" ");
      if (spaceIdx > 0) {
        const name = rest.slice(0, spaceIdx).trim();
        let val = rest.slice(spaceIdx + 1).trim();
        if (val.startsWith("'") && val.endsWith("'")) {
          val = val.slice(1, -1).replace(/''/g, "'");
        }
        vars.set(name, val);
      }
      continue;
    }

    const macroMatch = /^:([a-zA-Z_][a-zA-Z0-9_]*)$/.exec(trimmed);
    if (macroMatch && vars.has(macroMatch[1])) {
      const expanded = vars
        .get(macroMatch[1])
        .replace(/\bset role\b/gi, "set local role")
        .replace(/\bset request\.jwt\.claim\.sub to\b/gi, "set local request.jwt.claim.sub to");
      outputLines.push(expanded);
      continue;
    }

    outputLines.push(line);
  }

  return outputLines.join("\n");
}

function splitSqlStatements(sql) {
  const statements = [];
  let current = "";
  let i = 0;
  let inSingle = false;
  let inDouble = false;
  let dollarTag = null;

  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1];

    if (!inSingle && !inDouble && !dollarTag && ch === "-" && next === "-") {
      const nl = sql.indexOf("\n", i);
      if (nl === -1) break;
      current += sql.slice(i, nl + 1);
      i = nl + 1;
      continue;
    }

    if (!inDouble && !dollarTag && ch === "'") {
      current += ch;
      if (inSingle && next === "'") {
        current += next;
        i += 2;
        continue;
      }
      inSingle = !inSingle;
      i++;
      continue;
    }

    if (!inSingle && !dollarTag && ch === '"') {
      current += ch;
      inDouble = !inDouble;
      i++;
      continue;
    }

    if (!inSingle && !inDouble && ch === "$") {
      const rest = sql.slice(i);
      const m = /^\$([a-zA-Z_][a-zA-Z0-9_]*)?\$/.exec(rest);
      if (m) {
        const tag = m[0];
        if (!dollarTag) {
          dollarTag = tag;
        } else if (dollarTag === tag) {
          dollarTag = null;
        }
        current += tag;
        i += tag.length;
        continue;
      }
    }

    if (!inSingle && !inDouble && !dollarTag && ch === ";") {
      const stmt = current.trim();
      if (stmt) statements.push(stmt);
      current = "";
      i++;
      continue;
    }

    current += ch;
    i++;
  }

  const tail = current.trim();
  if (tail) statements.push(tail);
  return statements;
}

function quoteDollar(str, baseTag = "stmt") {
  let tag = baseTag;
  let n = 0;
  while (str.includes(`$${tag}$`)) {
    n++;
    tag = `${baseTag}${n}`;
  }
  return `$${tag}$${str}$${tag}$`;
}

export function buildWrappedSuiteSql() {
  const allStatements = [];

  for (const filename of SUITE_FILES) {
    const raw = fs.readFileSync(path.join(SQL_DIR, filename), "utf8");
    const expanded = expandPsqlScript(raw);
    const stmts = splitSqlStatements(expanded);
    for (const stmt of stmts) {
      allStatements.push({ filename, stmt });
    }
  }

  const trackedLines = [];
  let injectedTracker = false;

  for (const { filename, stmt } of allStatements) {
    trackedLines.push(`  execute ${quoteDollar(stmt, "s")};`);
    if (
      !injectedTracker &&
      filename === "00_setup.sql" &&
      stmt.toLowerCase().includes("grant execute on all functions in schema t")
    ) {
      injectedTracker = true;
      const trackerSql = `
        create table if not exists t.results (
          seq integer generated always as identity primary key,
          status text not null,
          name text not null
        );
        grant all on table t.results to public;
        grant usage, select on all sequences in schema t to public;
        create or replace function t.ok(p_cond boolean, p_name text) returns void
        language plpgsql security definer set search_path = t, public as $trk$
        begin
          if p_cond is not true then
            insert into t.results (status, name) values ('GAGAL', p_name);
            raise exception 'GAGAL: %', p_name;
          end if;
          insert into t.results (status, name) values ('LULUS', p_name);
        end $trk$;
        create or replace function t.raises(p_sql text, p_code text, p_name text) returns void
        language plpgsql as $trk$
        declare v_msg text;
        begin
          begin execute p_sql; exception when others then v_msg := sqlerrm; end;
          if v_msg is null then
            raise exception 'GAGAL (tidak ada galat): %', p_name;
          end if;
          if position(p_code in v_msg) = 0 then
            raise exception 'GAGAL (galat berbeda "%"): %', v_msg, p_name;
          end if;
          perform t.ok(true, p_name);
        end $trk$;
        grant execute on all functions in schema t to public;
      `.trim();
      trackedLines.push(`  execute ${quoteDollar(trackerSql, "trk")};`);
    }
  }

  return `create or replace function pg_temp.run_scm_t01_t24() returns jsonb language plpgsql as $suite$
declare
  v_summary jsonb;
begin
  begin
${trackedLines.join("\n")}
    execute 'reset role';
    execute 'select jsonb_build_object(
      ''total'', count(*),
      ''lulus'', count(*) filter (where status = ''LULUS''),
      ''gagal'', count(*) filter (where status = ''GAGAL''),
      ''first'', min(name),
      ''last'', max(name)
    ) from t.results' into v_summary;
    raise exception 'ROLLBACK_AFTER_SUITE' using errcode = 'P9999';
  exception when sqlstate 'P9999' then
    execute 'reset role';
    return v_summary;
  end;
end $suite$;

select pg_temp.run_scm_t01_t24() as summary;
`;
}

function runSupabaseQuery(sql, tempName) {
  const tmpFile = path.join(os.tmpdir(), tempName);
  fs.writeFileSync(tmpFile, sql, "utf8");
  try {
    const cmd = supabaseCommand(["db", "query", "--remote", "--yes", "-f", tmpFile]);
    return spawnSync(cmd.bin, cmd.args, {
      encoding: "utf8",
      maxBuffer: 10 * 1024 * 1024,
    });
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
}

function parseRows(stdout) {
  const start = stdout.indexOf("{");
  const end = stdout.lastIndexOf("}");
  if (start === -1 || end === -1) return null;
  try {
    return JSON.parse(stdout.slice(start, end + 1));
  } catch {
    return null;
  }
}

async function runConcurrencyTestOnDev() {
  const setupSql = `
    insert into auth.users (id, email, raw_user_meta_data)
    values ('00000000-0000-0000-0000-0000000000f2', 'conc_admin@contoh.test', '{"full_name":"CONTOH Konkurensi"}'::jsonb)
    on conflict (id) do nothing;
    insert into public.user_roles (user_id, role)
    values ('00000000-0000-0000-0000-0000000000f2', 'admin')
    on conflict do nothing;
    insert into public.customers (id, name, group_type)
    values ('c0000000-0000-0000-0000-0000000000f1', 'CONTOH Pelanggan Konkurensi', 'community')
    on conflict (id) do nothing;
    insert into public.materials (id, name, kind, unit, min_stock)
    values ('b0000000-0000-0000-0000-0000000000f1', 'CONTOH Kain Uji Konkurensi', 'fabric', 'meter', 0)
    on conflict (id) do nothing;
    insert into public.products (id, category_id, name, slug)
    select 'd0000000-0000-0000-0000-0000000000f1', id, 'CONTOH Kaos Konkurensi', 'contoh-kaos-konkurensi'
      from public.product_categories where slug = 'kaos-sablon'
    on conflict (id) do nothing;
    insert into public.product_size_specs (product_id, size, fabric_per_unit)
    values ('d0000000-0000-0000-0000-0000000000f1', 'S', 1.0)
    on conflict (product_id, size) do update set fabric_per_unit = 1.0;

    update public.studio_settings set waste_percent = 0 where id = 1;
    delete from public.stock_reservations where material_id = 'b0000000-0000-0000-0000-0000000000f1';
    delete from public.stock_movements where material_id = 'b0000000-0000-0000-0000-0000000000f1';
    delete from public.orders where customer_id = 'c0000000-0000-0000-0000-0000000000f1';

    insert into public.stock_movements (material_id, pool, movement_type, quantity_delta, reason)
    values ('b0000000-0000-0000-0000-0000000000f1', 'main', 'purchase_in', 10, 'CONTOH stok uji konkurensi 10 m');

    with created as (
      select
        (select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f2', true)) as _cfg,
        g.n
      from generate_series(1, 8) g(n)
    )
    select jsonb_agg(
      (public.create_draft_order(
        'c0000000-0000-0000-0000-0000000000f1',
        current_date + 9,
        300000,
        null,
        null,
        null,
        jsonb_build_array(jsonb_build_object(
          'product_id', 'd0000000-0000-0000-0000-0000000000f1',
          'size', 'S',
          'quantity', 3,
          'fabric_material_id', 'b0000000-0000-0000-0000-0000000000f1'
        ))
      )->>'order_id')
    ) as order_ids
    from created;
  `;

  const cleanupSql = `
    delete from public.stock_reservations where material_id = 'b0000000-0000-0000-0000-0000000000f1';
    delete from public.stock_movements where material_id = 'b0000000-0000-0000-0000-0000000000f1';
    delete from public.orders where customer_id = 'c0000000-0000-0000-0000-0000000000f1';
    delete from public.product_size_specs where product_id = 'd0000000-0000-0000-0000-0000000000f1';
    delete from public.products where id = 'd0000000-0000-0000-0000-0000000000f1';
    delete from public.materials where id = 'b0000000-0000-0000-0000-0000000000f1';
    delete from public.customers where id = 'c0000000-0000-0000-0000-0000000000f1';
    delete from public.order_counters;
    delete from public.audit_logs;
    delete from public.user_roles where user_id = '00000000-0000-0000-0000-0000000000f2';
    delete from auth.users where id = '00000000-0000-0000-0000-0000000000f2';
    update public.studio_settings set waste_percent = 5 where id = 1;
  `;

  const setupRes = runSupabaseQuery(setupSql, "conc-setup.sql");
  if (setupRes.status !== 0) {
    console.error("db:test:dev (konkurensi setup) GAGAL:", setupRes.stderr || setupRes.stdout);
    runSupabaseQuery(cleanupSql, "conc-cleanup.sql");
    process.exit(1);
  }

  const parsedSetup = parseRows(setupRes.stdout);
  const orderIds = parsedSetup?.rows?.[0]?.order_ids;
  if (!Array.isArray(orderIds) || orderIds.length !== 8) {
    console.error("db:test:dev: gagal membuat 8 draf pesanan konkurensi:", setupRes.stdout);
    runSupabaseQuery(cleanupSql, "conc-cleanup.sql");
    process.exit(1);
  }

  try {
    const runOne = (orderId, idx) =>
      new Promise((resolve) => {
        const tmpFile = path.join(os.tmpdir(), `conc-worker-${idx}.sql`);
        const workerSql = `
          set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000f2';
          set local role authenticated;
          select public.accept_order('${orderId}'::uuid) as res;
        `;
        fs.writeFileSync(tmpFile, workerSql, "utf8");
        const cmd = supabaseCommand(["db", "query", "--remote", "--yes", "-f", tmpFile]);
        const child = spawn(cmd.bin, cmd.args);
        let stdout = "";
        let stderr = "";
        child.stdout.on("data", (d) => (stdout += d.toString()));
        child.stderr.on("data", (d) => (stderr += d.toString()));
        child.on("close", (code) => {
          fs.rmSync(tmpFile, { force: true });
          const parsed = parseRows(stdout);
          resolve({ code, res: parsed?.rows?.[0]?.res ?? null, stderr });
        });
      });

    const results = await Promise.all(orderIds.map((id, idx) => runOne(id, idx)));
    const accepted = results.filter((r) => r.res?.ok === true).length;
    const rejected = results.filter(
      (r) => r.res?.ok === false && r.res?.code === "STOCK_SHORTAGE",
    ).length;

    const sumRes = runSupabaseQuery(
      "select coalesce(sum(quantity), 0)::numeric as reserved_sum from public.stock_reservations where material_id = 'b0000000-0000-0000-0000-0000000000f1' and status = 'active';",
      "conc-sum.sql",
    );
    const reservedSum = Number(parseRows(sumRes.stdout)?.rows?.[0]?.reserved_sum ?? -1);

    console.log(
      `db:test:dev (konkurensi 8 serentak pada stok 10 m, 3 m/pesanan): diterima=${accepted}, ditolak=${rejected}, total_reservasi=${reservedSum} m`,
    );

    if (accepted !== 3 || rejected !== 5 || reservedSum !== 9) {
      console.error(
        "GAGAL: hasil konkurensi tidak sesuai (harus diterima=3, ditolak=5, reservasi=9 m)",
      );
      process.exitCode = 1;
    } else {
      console.log(
        "LULUS: konkurensi 8 penerimaan serentak (tepat 3 diterima, 5 ditolak, total reservasi 9 m)",
      );
    }
  } finally {
    runSupabaseQuery(cleanupSql, "conc-cleanup.sql");
  }
}

export async function runDevSuite({ withConcurrency = true } = {}) {
  const wrappedSql = buildWrappedSuiteSql();
  console.log(
    "db:test:dev: menjalankan skenario T01 sampai T24 (119 assertion) dalam savepoint rollback pada Supabase DEV...",
  );
  const suiteRes = runSupabaseQuery(wrappedSql, "scm-suite-t01-t24.sql");
  if (suiteRes.status !== 0) {
    console.error("db:test:dev (T01..T24) GAGAL:\n", suiteRes.stderr || suiteRes.stdout);
    process.exit(1);
  }

  const parsed = parseRows(suiteRes.stdout);
  const summary = parsed?.rows?.[0]?.summary;
  if (!summary || summary.total !== 119 || summary.lulus !== 119 || summary.gagal !== 0) {
    console.error("db:test:dev: ringkasan assertion tidak lengkap:", summary, suiteRes.stdout);
    process.exit(1);
  }

  console.log(
    `LULUS: ${summary.lulus}/${summary.total} assertion T01 sampai T24 lulus (${summary.gagal} gagal)`,
  );

  if (withConcurrency) {
    await runConcurrencyTestOnDev();
  }
}

if (process.argv[1] && process.argv[1].endsWith("db-test-dev.mjs")) {
  await runDevSuite({ withConcurrency: !process.argv.includes("--no-concurrency") });
}
