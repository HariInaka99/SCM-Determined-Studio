import { describe, expect, it } from "vitest";
import { formatLineDiff, summarizeSizeDiffs } from "@/lib/domain/size-diff";

describe("lib/domain/size-diff", () => {
  it("memformat selisih kaos massal sesuai §12 (L kurang 2, XL lebih 2)", () => {
    const summary = summarizeSizeDiffs([
      { id: "1", size: "M", ordered: 10, packed: 10 },
      { id: "2", size: "L", ordered: 10, packed: 8 },
      { id: "3", size: "XL", ordered: 0, packed: 2 },
    ]);

    expect(summary.hasMismatch).toBe(true);
    expect(summary.texts).toEqual(["L kurang 2", "XL lebih 2"]);
    expect(summary.summary).toBe("L kurang 2, XL lebih 2");
  });

  it("memformat selisih baris personal PDH dan PDL dengan nama penerima", () => {
    const belumTerkemas = formatLineDiff({
      id: "p1",
      size: "M",
      ordered: 1,
      packed: 0,
      recipientLabel: "Budi",
    });
    expect(belumTerkemas.status).toBe("short");
    expect(belumTerkemas.label).toBe("Budi (M) belum terkemas");

    const lebih = formatLineDiff({
      id: "p2",
      size: "L",
      ordered: 1,
      packed: 2,
      recipientLabel: "Sari",
    });
    expect(lebih.status).toBe("excess");
    expect(lebih.label).toBe("Sari (L) terkemas 2, dipesan 1");
  });

  it("mengembalikan cocok tanpa selisih saat seluruh baris tepat", () => {
    const summary = summarizeSizeDiffs([
      { id: "1", size: "M", ordered: 5, packed: 5 },
      {
        id: "2",
        size: "KHUSUS",
        ordered: 1,
        packed: 1,
        recipientLabel: "Raka",
        sizeNote: "LD 118",
      },
    ]);

    expect(summary.hasMismatch).toBe(false);
    expect(summary.texts).toEqual([]);
    expect(summary.summary).toBe("");
  });
});
