import {
  SPECIAL_SIZE,
  type DecorationInput,
  type OrderItemInput,
} from "@/lib/validation/order";

export type OrderItemRpcRow = {
  product_id: string;
  size: string;
  quantity: number;
  fabric_material_id: string;
  recipient_label: string | null;
  size_note: string | null;
  spec: {
    decorations: Array<{
      technique: DecorationInput["technique"];
      position?: string;
      text?: string;
      colors?: string;
      note?: string;
    }>;
  };
};

export type OrderItemGroup = {
  key: string;
  product_id: string;
  size: string;
  size_note: string | null;
  totalQuantity: number;
  recipientCount: number;
  lineCount: number;
};

export function totalPotong(items: ReadonlyArray<{ quantity: number }>): number {
  return items.reduce((sum, item) => {
    const qty = Number.isFinite(item.quantity) ? Math.max(0, item.quantity) : 0;
    return sum + qty;
  }, 0);
}

function trimToNull(value: string | undefined | null): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : null;
}

function cleanDecorations(decorations: DecorationInput[] | undefined) {
  if (!decorations || decorations.length === 0) return [];
  return decorations
    .filter((decoration) => Boolean(decoration.technique))
    .map((decoration) => {
      const row: OrderItemRpcRow["spec"]["decorations"][number] = {
        technique: decoration.technique,
      };
      const position = trimToNull(decoration.position);
      const text = trimToNull(decoration.text);
      const colors = trimToNull(decoration.colors);
      const note = trimToNull(decoration.note);
      if (position) row.position = position;
      if (text) row.text = text;
      if (colors) row.colors = colors;
      if (note) row.note = note;
      return row;
    });
}

export function toOrderItemRpcRow(item: OrderItemInput): OrderItemRpcRow {
  return {
    product_id: item.product_id,
    size: item.size.trim(),
    quantity: item.quantity,
    fabric_material_id: item.fabric_material_id,
    recipient_label: trimToNull(item.recipient_label),
    size_note: trimToNull(item.size_note),
    spec: {
      decorations: cleanDecorations(item.spec?.decorations),
    },
  };
}

export function toOrderItemsJson(items: ReadonlyArray<OrderItemInput>): OrderItemRpcRow[] {
  return items.map(toOrderItemRpcRow);
}

export function groupOrderItems(items: ReadonlyArray<OrderItemInput>): OrderItemGroup[] {
  const groups = new Map<string, OrderItemGroup>();

  for (const item of items) {
    const size = item.size.trim();
    const sizeNote = trimToNull(item.size_note);
    const key = `${item.product_id}|${size}|${sizeNote ?? ""}`;
    const existing = groups.get(key);
    if (existing) {
      existing.totalQuantity += item.quantity;
      existing.lineCount += 1;
      if (trimToNull(item.recipient_label)) existing.recipientCount += 1;
      continue;
    }
    groups.set(key, {
      key,
      product_id: item.product_id,
      size,
      size_note: sizeNote,
      totalQuantity: item.quantity,
      recipientCount: trimToNull(item.recipient_label) ? 1 : 0,
      lineCount: 1,
    });
  }

  return Array.from(groups.values());
}

export type MatrixItemInput = {
  productId: string;
  fabricMaterialId: string;
  sizeOrder: ReadonlyArray<string>;
  quantities: Record<string, number | string | undefined>;
  khususQuantity?: number | string;
  khususNote?: string;
  decorations?: DecorationInput[];
};

function parseQuantity(value: number | string | undefined): number {
  if (typeof value === "number") return Number.isFinite(value) ? Math.trunc(value) : 0;
  if (typeof value !== "string") return 0;
  const normalized = value.trim().replace(",", ".");
  if (!normalized) return 0;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : 0;
}

export function buildMatrixItems(input: MatrixItemInput): OrderItemInput[] {
  const decorations = input.decorations ?? [];
  const rows: OrderItemInput[] = [];

  for (const size of input.sizeOrder) {
    if (size === SPECIAL_SIZE) continue;
    const quantity = parseQuantity(input.quantities[size]);
    if (quantity <= 0) continue;
    rows.push({
      product_id: input.productId,
      size,
      quantity,
      fabric_material_id: input.fabricMaterialId,
      recipient_label: "",
      size_note: "",
      spec: { decorations },
    });
  }

  const khususQuantity = parseQuantity(input.khususQuantity);
  if (khususQuantity > 0) {
    rows.push({
      product_id: input.productId,
      size: SPECIAL_SIZE,
      quantity: khususQuantity,
      fabric_material_id: input.fabricMaterialId,
      recipient_label: "",
      size_note: input.khususNote?.trim() ?? "",
      spec: { decorations },
    });
  }

  return rows;
}
