import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const useLocal = process.argv.includes("--local");
const outPath = path.resolve("lib/supabase/types.ts");
const args = ["supabase", "gen", "types", "--lang=typescript", "--schema=public"];
if (!useLocal) {
  args.push("--remote");
}

const res = spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", args, {
  encoding: "utf8",
  shell: process.platform === "win32",
});

if (res.status !== 0) {
  console.error(res.stderr || res.stdout || "Gagal membangkitkan tipe TypeScript Supabase.");
  process.exit(res.status ?? 1);
}

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, res.stdout, "utf8");
console.log(`db:types: tipe Supabase ditulis ke ${path.relative(process.cwd(), outPath)}`);
