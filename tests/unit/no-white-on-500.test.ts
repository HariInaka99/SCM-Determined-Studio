import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const FORBIDDEN_500_BG = /\bbg-(?:violet|steel|orchid)-500\b/;
const WHITE_TEXT = /\btext-(?:white|surface)\b/;

function walk(dir: string, acc: string[] = []): string[] {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, acc);
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      acc.push(full);
    }
  }
  return acc;
}

describe("larangan teks putih di atas fill warna dasar 500 (§7.4)", () => {
  it("tidak menemukan kombinasi bg-(violet|steel|orchid)-500 dengan text-white atau text-surface", () => {
    const files = [...walk(path.resolve("app")), ...walk(path.resolve("components"))];
    const violations: string[] = [];

    for (const file of files) {
      const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
      lines.forEach((line, idx) => {
        if (FORBIDDEN_500_BG.test(line) && WHITE_TEXT.test(line)) {
          violations.push(`${path.relative(process.cwd(), file)}:${idx + 1}`);
        }
      });
    }

    expect(violations).toEqual([]);
  });
});
