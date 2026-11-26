import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { runDevSuite } from "./db-test-dev.mjs";

const PG_URL = process.env.PG_TEST_URL || "postgresql://postgres:postgres@127.0.0.1:5432/postgres";
const TEST_DB = process.env.PG_TEST_DB || "determined_scm_test";
const MIGRATIONS_DIR = path.resolve("supabase/migrations");
const SQL_TESTS_DIR = path.resolve("tests/sql");

function runPsql(args, extraOpts = {}) {
  return spawnSync("psql", args, {
    encoding: "utf8",
    stdio: extraOpts.capture ? "pipe" : "inherit",
  });
}

function hasLocalPsql() {
  const res = runPsql(["--version"], { capture: true });
  if (res.error || res.status !== 0) {
    return false;
  }
  console.log(`db:test:pg: menggunakan ${res.stdout.trim()}`);
  return true;
}

function listLocalMigrations() {
  if (!fs.existsSync(MIGRATIONS_DIR)) return [];
  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((name) => name.endsWith(".sql"))
    .filter((name) => !name.includes("0014_cron") && !name.includes("0015_storage"))
    .sort()
    .map((name) => path.join(MIGRATIONS_DIR, name));
}

function dbUrlFor(baseUrl, dbName) {
  const parsed = new URL(baseUrl);
  parsed.pathname = `/${dbName}`;
  return parsed.toString();
}

if (!hasLocalPsql()) {
  const linkedRefPath = path.resolve("supabase/.temp/project-ref");
  if (fs.existsSync(linkedRefPath)) {
    console.log(
      "db:test:pg: PostgreSQL 16 lokal (psql) tidak ditemukan; menjalankan jalur uji otomatis pada Supabase DEV ter-link.",
    );
    await runDevSuite({ withConcurrency: !process.argv.includes("--no-concurrency") });
    process.exit(process.exitCode ?? 0);
  }
  console.log(
    "db:test:pg: PostgreSQL 16 (psql) tidak ditemukan di PATH dan proyek Supabase DEV belum ter-link.",
  );
  process.exit(0);
}

const migrations = listLocalMigrations();
if (migrations.length === 0) {
  console.log(
    "db:test:pg: belum ada berkas migrasi di supabase/migrations/. Stub dan berkas uji tests/sql/ sudah siap.",
  );
  process.exit(0);
}

const dropRes = runPsql([
  "-v",
  "ON_ERROR_STOP=1",
  PG_URL,
  "-c",
  `drop database if exists ${TEST_DB};`,
]);
if (dropRes.status !== 0) process.exit(dropRes.status ?? 1);

const createRes = runPsql(["-v", "ON_ERROR_STOP=1", PG_URL, "-c", `create database ${TEST_DB};`]);
if (createRes.status !== 0) process.exit(createRes.status ?? 1);

const targetUrl = dbUrlFor(PG_URL, TEST_DB);
const orderedFiles = [path.join(SQL_TESTS_DIR, "stub_supabase.sql"), ...migrations];

const hasFullSchema = migrations.some((f) => f.includes("0013_reference_data"));
if (hasFullSchema) {
  orderedFiles.push(
    path.join(SQL_TESTS_DIR, "00_setup.sql"),
    path.join(SQL_TESTS_DIR, "01_flow.sql"),
    path.join(SQL_TESTS_DIR, "02_flow2.sql"),
    path.join(SQL_TESTS_DIR, "03_flow3.sql"),
  );
}

for (const file of orderedFiles) {
  console.log(`db:test:pg: menjalankan ${path.relative(process.cwd(), file)}`);
  const res = runPsql(["-v", "ON_ERROR_STOP=1", targetUrl, "-f", file]);
  if (res.status !== 0) process.exit(res.status ?? 1);
}

console.log(
  hasFullSchema
    ? "db:test:pg: LULUS (stub + migrasi + seluruh skenario uji tests/sql/)"
    : `db:test:pg: LULUS (${migrations.length} berkas migrasi dimuat; skenario penuh dijalankan setelah 0013_reference_data tersedia).`,
);
