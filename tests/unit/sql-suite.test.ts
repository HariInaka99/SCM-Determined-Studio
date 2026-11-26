import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildWrappedSuiteSql } from "@/scripts/db-test-dev.mjs";

describe("kelengkapan suite uji SQL Lampiran F (P2-09)", () => {
  it("memastikan tests/sql/ memuat tepat 119 assertion T01 sampai T24", () => {
    const flowFiles = ["tests/sql/01_flow.sql", "tests/sql/02_flow2.sql", "tests/sql/03_flow3.sql"];
    let total = 0;
    const names = new Set<string>();

    for (const rel of flowFiles) {
      const content = fs.readFileSync(path.resolve(rel), "utf8");
      const matches = [
        ...content.matchAll(/perform t\.(?:ok|raises)\([\s\S]*?'(T\d{2}[a-z][^']*)'\);/g),
      ];
      total += matches.length;
      for (const m of matches) {
        names.add(m[1]);
      }
    }

    expect(total).toBe(119);
    expect(names.size).toBe(119);
    expect([...names].some((n) => n.startsWith("T01a "))).toBe(true);
    expect([...names].some((n) => n.startsWith("T24e "))).toBe(true);
  });

  it("memastikan supabase/tests/t01_t24_flow.test.sql dan kompilasi savepoint sinkron", () => {
    const portPath = path.resolve("supabase/tests/t01_t24_flow.test.sql");
    expect(fs.existsSync(portPath)).toBe(true);
    const portSql = fs.readFileSync(portPath, "utf8");
    expect(portSql).toContain("T01a anon tidak dapat membaca orders");
    expect(portSql).toContain("T24e audit log mencatat perubahan orders");

    const wrapped = buildWrappedSuiteSql();
    expect(wrapped).toContain("pg_temp.run_scm_t01_t24");
    expect(wrapped).toContain("ROLLBACK_AFTER_SUITE");
  });
});
