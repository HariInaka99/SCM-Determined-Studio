export type PackingLine = {
  id: string;
  size: string;
  ordered: number;
  packed: number;
  recipientLabel?: string | null;
  sizeNote?: string | null;
  productName?: string;
};

export type LineDiffResult = {
  status: "match" | "short" | "excess";
  delta: number;
  label: string;
  mismatchText: string | null;
};

export function formatLineDiff(line: PackingLine): LineDiffResult {
  const delta = line.packed - line.ordered;
  const recipient = line.recipientLabel?.trim();

  if (delta === 0) {
    return {
      status: "match",
      delta: 0,
      label: "Cocok",
      mismatchText: null,
    };
  }

  if (recipient) {
    const tag = `${recipient} (${line.size})`;
    if (line.packed === 0 && line.ordered > 0) {
      const text = `${tag} belum terkemas`;
      return { status: "short", delta, label: text, mismatchText: text };
    }
    const text = `${tag} terkemas ${line.packed}, dipesan ${line.ordered}`;
    return {
      status: delta < 0 ? "short" : "excess",
      delta,
      label: text,
      mismatchText: text,
    };
  }

  if (delta < 0) {
    const text = `${line.size} kurang ${Math.abs(delta)}`;
    return { status: "short", delta, label: text, mismatchText: text };
  }

  const text = `${line.size} lebih ${delta}`;
  return { status: "excess", delta, label: text, mismatchText: text };
}

export function summarizeSizeDiffs(lines: PackingLine[]): {
  hasMismatch: boolean;
  texts: string[];
  summary: string;
} {
  const texts: string[] = [];
  for (const line of lines) {
    const diff = formatLineDiff(line);
    if (diff.mismatchText) {
      texts.push(diff.mismatchText);
    }
  }
  return {
    hasMismatch: texts.length > 0,
    texts,
    summary: texts.join(", "),
  };
}
