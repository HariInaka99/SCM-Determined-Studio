import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const useLocal = process.argv.includes("--local");
const outPath = path.resolve("lib/supabase/types.ts");
const supaArgs = ["supabase", "gen", "types", "--lang=typescript", "--schema=public"];
if (!useLocal) {
  supaArgs.push("--remote");
}

const bin = process.platform === "win32" ? "cmd.exe" : "npx";
const args = process.platform === "win32" ? ["/c", "npx", ...supaArgs] : supaArgs;

const res = spawnSync(bin, args, {
  encoding: "utf8",
  maxBuffer: 10 * 1024 * 1024,
});

if (res.status !== 0) {
  console.error(res.stderr || res.stdout || "Gagal membangkitkan tipe TypeScript Supabase.");
  process.exit(res.status ?? 1);
}

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, res.stdout, "utf8");
console.log(`db:types: tipe Supabase ditulis ke ${path.relative(process.cwd(), outPath)}`);
