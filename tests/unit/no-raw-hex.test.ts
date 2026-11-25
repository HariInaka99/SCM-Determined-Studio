import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const RAW_HEX_PATTERN = /#[0-9a-fA-F]{3,8}\b/g;

function walk(dir: string, acc: string[] = []): string[] {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, acc);
    } else if (/\.(ts|tsx|css)$/.test(entry.name)) {
      acc.push(full);
    }
  }
  return acc;
}

describe("larangan warna heksa di luar app/globals.css", () => {
  it("tidak menemukan warna heksa liar di app/ dan components/", () => {
    const allowedFile = path.resolve("app/globals.css");
    const files = [...walk(path.resolve("app")), ...walk(path.resolve("components"))].filter(
      (file) => path.resolve(file) !== allowedFile,
    );

    const violations: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      const matches = content.match(RAW_HEX_PATTERN);
      if (matches && matches.length > 0) {
        violations.push(`${path.relative(process.cwd(), file)}: ${matches.join(", ")}`);
      }
    }

    expect(violations).toEqual([]);
  });
});
