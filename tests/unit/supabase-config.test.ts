import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("konfigurasi Supabase CLI dan berkas uji SQL (P2-01)", () => {
  it("memastikan konfigurasi Supabase CLI (config.jsonc atau config.toml) memenuhi seluruh syarat §9.5", () => {
    const jsoncPath = path.resolve("supabase/config.jsonc");
    const tomlPath = path.resolve("supabase/config.toml");
    const activePath = fs.existsSync(jsoncPath) ? jsoncPath : tomlPath;

    expect(fs.existsSync(activePath)).toBe(true);

    const content = fs.readFileSync(activePath, "utf8");
    if (activePath.endsWith(".jsonc")) {
      expect(content).toMatch(/"enable_signup"\s*:\s*false/);
      expect(content).toMatch(/"minimum_password_length"\s*:\s*10/);
      expect(content).toMatch(/"enable_confirmations"\s*:\s*true/);
      expect(content).toMatch(/"schemas"\s*:\s*\[\s*"public"\s*\]/);
      expect(content).toMatch(/"auto_expose_new_tables"\s*:\s*false/);
    } else {
      expect(content).toMatch(/^\s*enable_signup\s*=\s*false\b/m);
      expect(content).toMatch(/^\s*minimum_password_length\s*=\s*10\b/m);
      expect(content).toMatch(/^\s*enable_confirmations\s*=\s*true\b/m);
      expect(content).toMatch(/^\s*schemas\s*=\s*\[\s*"public"\s*\]/m);
    }
  });

  it("memastikan stub dan 4 berkas uji SQL Lampiran F tersedia di tests/sql/", () => {
    const requiredFiles = [
      "tests/sql/stub_supabase.sql",
      "tests/sql/00_setup.sql",
      "tests/sql/01_flow.sql",
      "tests/sql/02_flow2.sql",
      "tests/sql/03_flow3.sql",
      "supabase/seed.sql",
    ];
    for (const rel of requiredFiles) {
      expect(fs.existsSync(path.resolve(rel)), `${rel} wajib ada`).toBe(true);
    }
  });
});
