import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PAIRS, TOKENS, ratio } from "@/scripts/check-contrast.mjs";

const TOKEN_TO_CSS_VAR: Record<keyof typeof TOKENS, string> = {
  ink: "--color-ink",
  muted: "--color-muted",
  white: "--color-surface",
  canvas: "--color-canvas",
  violet500: "--color-violet-500",
  violet600: "--color-violet-600",
  violet700: "--color-violet-700",
  violet100: "--color-violet-100",
  steel500: "--color-steel-500",
  steel700: "--color-steel-700",
  steel100: "--color-steel-100",
  orchid500: "--color-orchid-500",
  orchid700: "--color-orchid-700",
  orchid100: "--color-orchid-100",
  successBg: "--color-success-bg",
  successFg: "--color-success-fg",
  warningBg: "--color-warning-bg",
  warningFg: "--color-warning-fg",
  dangerBg: "--color-danger-bg",
  dangerFg: "--color-danger-fg",
};

function readCssTokens(): Map<string, string> {
  const css = fs.readFileSync(path.resolve("app/globals.css"), "utf8");
  const tokens = new Map<string, string>();
  const regex = /(--color-[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g;
  for (const match of css.matchAll(regex)) {
    tokens.set(match[1], match[2].toUpperCase());
  }
  return tokens;
}

describe("sinkronisasi token app/globals.css dan scripts/check-contrast.mjs", () => {
  it("memastikan seluruh TOKENS di skrip identik dengan nilai di app/globals.css", () => {
    const cssTokens = readCssTokens();

    for (const [key, cssVar] of Object.entries(TOKEN_TO_CSS_VAR)) {
      const scriptValue = TOKENS[key as keyof typeof TOKENS].toUpperCase();
      expect(cssTokens.get(cssVar), `${key} (${cssVar}) harus sinkron`).toBe(scriptValue);
    }
  });

  it("memastikan seluruh PAIRS memenuhi ambang kontras dan pasangan terlarang tetap di bawah 4,5:1", () => {
    for (const [fg, bg, min] of PAIRS) {
      const value = ratio(TOKENS[fg as keyof typeof TOKENS], TOKENS[bg as keyof typeof TOKENS]);
      expect(value, `${fg} di atas ${bg}`).toBeGreaterThanOrEqual(min as number);
    }

    expect(ratio(TOKENS.white, TOKENS.violet500)).toBeLessThan(4.5);
    expect(ratio(TOKENS.white, TOKENS.steel500)).toBeLessThan(4.5);
    expect(ratio(TOKENS.white, TOKENS.orchid500)).toBeLessThan(4.5);
    expect(ratio(TOKENS.steel500, TOKENS.white)).toBeLessThan(4.5);
  });
});
