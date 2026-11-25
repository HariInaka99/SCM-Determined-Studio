import { PNG } from "pngjs";
import { describe, expect, it } from "vitest";
import { classify, shareOfPng, verdict } from "@/scripts/check-color-share.mjs";

function makeSyntheticPng(parts: Array<[string, number]>): Buffer {
  const width = 200;
  const height = 100;
  const png = new PNG({ width, height });
  const total = parts.reduce((acc, [, weight]) => acc + weight, 0);
  const order: string[] = [];

  for (const [hex, weight] of parts) {
    const count = Math.round((weight / total) * width * height);
    for (let i = 0; i < count; i++) order.push(hex);
  }
  while (order.length < width * height) order.push("#FFFFFF");

  for (let i = 0; i < width * height; i++) {
    const num = parseInt(order[i].slice(1), 16);
    png.data[i * 4] = (num >> 16) & 255;
    png.data[i * 4 + 1] = (num >> 8) & 255;
    png.data[i * 4 + 2] = num & 255;
    png.data[i * 4 + 3] = 255;
  }

  return PNG.sync.write(png);
}

describe("scripts/check-color-share.mjs", () => {
  it("mengelompokkan piksel warna merek ke steel, violet, dan orchid serta mengabaikan netral dan status", () => {
    expect(classify(0x8c, 0xa9, 0xbc)).toBe("steel");
    expect(classify(0x8b, 0x7c, 0xc7)).toBe("violet");
    expect(classify(0xa6, 0x78, 0xb9)).toBe("orchid");

    expect(classify(0xff, 0xff, 0xff)).toBeNull();
    expect(classify(0xf7, 0xf5, 0xfb)).toBeNull();
    expect(classify(0x1f, 0x1b, 0x2e)).toBeNull();
    expect(classify(0x14, 0x63, 0x3f)).toBeNull();
    expect(classify(0xa4, 0x20, 0x18)).toBeNull();
    expect(classify(0xff, 0xf3, 0xd6)).toBeNull();
  });

  it("meluluskan komposisi sintetis ideal 40/40/20 walau bercampur piksel netral dan status", () => {
    const buf = makeSyntheticPng([
      ["#A678B9", 10],
      ["#8CA9BC", 20],
      ["#8B7CC7", 20],
      ["#FFFFFF", 30],
      ["#F7F5FB", 10],
      ["#1F1B2E", 5],
      ["#B3261E", 3],
      ["#14633F", 2],
    ]);
    const share = shareOfPng(buf);
    expect(share).not.toBeNull();
    expect(share!.steel).toBeCloseTo(40, 1);
    expect(share!.violet).toBeCloseTo(40, 1);
    expect(share!.orchid).toBeCloseTo(20, 1);
    expect(verdict(share).ok).toBe(true);
  });

  it("menggagalkan komposisi sintetis yang didominasi orchid", () => {
    const buf = makeSyntheticPng([
      ["#A678B9", 50],
      ["#8CA9BC", 10],
      ["#8B7CC7", 10],
      ["#FFFFFF", 30],
    ]);
    const share = shareOfPng(buf);
    const result = verdict(share);
    expect(share).not.toBeNull();
    expect(result.ok).toBe(false);
    expect(result.bad?.length).toBeGreaterThan(0);
  });

  it("mengembalikan null dan gagal bila gambar hanya berisi piksel netral", () => {
    const buf = makeSyntheticPng([
      ["#FFFFFF", 60],
      ["#F7F5FB", 40],
    ]);
    const share = shareOfPng(buf);
    expect(share).toBeNull();
    expect(verdict(share).ok).toBe(false);
  });
});
