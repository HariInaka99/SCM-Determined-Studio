"use client";

import { useSyncExternalStore } from "react";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { angka } from "@/lib/format";
import { MESSAGES } from "@/lib/messages";
import { reservationCountdown } from "@/lib/domain/orders";

const COPY = MESSAGES.orderDetail;
const COUNTDOWN_TICK_MS = 15_000;

type CountdownStore = {
  current: number;
  listeners: Set<() => void>;
  timer: ReturnType<typeof setInterval> | null;
};

const countdownStore: CountdownStore = {
  current: 0,
  listeners: new Set(),
  timer: null,
};

function readAlignedNow(): number {
  return Math.floor(Date.now() / COUNTDOWN_TICK_MS) * COUNTDOWN_TICK_MS;
}

function subscribeCountdown(listener: () => void): () => void {
  countdownStore.listeners.add(listener);
  if (countdownStore.listeners.size === 1) {
    countdownStore.current = readAlignedNow();
    countdownStore.timer = setInterval(() => {
      countdownStore.current = readAlignedNow();
      for (const notify of countdownStore.listeners) notify();
    }, COUNTDOWN_TICK_MS);
  }
  return () => {
    countdownStore.listeners.delete(listener);
    if (countdownStore.listeners.size === 0 && countdownStore.timer !== null) {
      clearInterval(countdownStore.timer);
      countdownStore.timer = null;
    }
  };
}

function getCountdownSnapshot(): number {
  return countdownStore.current;
}

function getCountdownServerSnapshot(): number {
  return 0;
}

export function ReservationCountdown({ expiresAt }: { expiresAt: string | null }) {
  const now = useSyncExternalStore(
    subscribeCountdown,
    getCountdownSnapshot,
    getCountdownServerSnapshot,
  );

  if (!expiresAt) {
    return <span className="text-muted">{COPY.stockExpiresNone}</span>;
  }

  if (now === 0) {
    return <span className="text-muted">{COPY.countdownLoading}</span>;
  }

  const countdown = reservationCountdown(expiresAt, now);
  if (!countdown) {
    return <span className="text-muted">{COPY.stockExpiresNone}</span>;
  }

  if (countdown.expired) {
    return <span className="font-semibold text-danger-fg">{COPY.countdownExpired}</span>;
  }

  let text: string = COPY.countdownUnderMinute;
  if (!countdown.underOneMinute) {
    const parts: string[] = [];
    if (countdown.days > 0) parts.push(`${countdown.days} ${COPY.countdownDay}`);
    if (countdown.hours > 0) parts.push(`${countdown.hours} ${COPY.countdownHour}`);
    if (countdown.minutes > 0 || parts.length === 0) {
      parts.push(`${countdown.minutes} ${COPY.countdownMinute}`);
    }
    text = parts.join(" ");
  }

  return (
    <span className="tabular-nums font-medium text-ink" data-testid="reservation-countdown">
      {`${COPY.countdownPrefix} ${text}`}
    </span>
  );
}

export type OrderItemView = {
  id: string;
  line_no: number;
  product_name: string;
  category_name: string;
  size: string;
  recipient_label: string | null;
  size_note: string | null;
  quantity: number;
  fabric_name: string;
  decorations: string[];
};

export function OrderItemsTable({ items }: { items: OrderItemView[] }) {
  const columns: DataTableColumn<OrderItemView>[] = [
    {
      id: "product",
      header: COPY.itemsColProduct,
      priority: "primary",
      sortable: true,
      sortValue: (item) => item.product_name,
      cell: (item) => (
        <div className="space-y-0.5">
          <p className="font-semibold text-ink">{item.product_name}</p>
          <p className="text-xs font-normal text-muted">
            {`${COPY.itemsColLine} ${item.line_no} · ${item.category_name}`}
          </p>
        </div>
      ),
    },
    {
      id: "size",
      header: COPY.itemsColSize,
      priority: "secondary",
      cell: (item) => item.size,
    },
    {
      id: "recipient",
      header: COPY.itemsColRecipient,
      priority: "secondary",
      cell: (item) =>
        item.recipient_label?.trim() ? item.recipient_label : COPY.emptyValue,
    },
    {
      id: "sizeNote",
      header: COPY.itemsColSizeNote,
      priority: "tertiary",
      cell: (item) => (item.size_note?.trim() ? item.size_note : COPY.emptyValue),
    },
    {
      id: "qty",
      header: COPY.itemsColQty,
      priority: "secondary",
      align: "right",
      sortable: true,
      sortValue: (item) => item.quantity,
      cellClassName: "tabular-nums",
      cell: (item) => `${angka(item.quantity)} ${COPY.descriptionPiece}`,
    },
    {
      id: "fabric",
      header: COPY.itemsColFabric,
      priority: "secondary",
      cell: (item) => item.fabric_name,
    },
    {
      id: "decoration",
      header: COPY.itemsColDecoration,
      priority: "secondary",
      cell: (item) =>
        item.decorations.length === 0 ? (
          COPY.decorationNone
        ) : (
          <ul className="space-y-1 text-xs leading-5">
            {item.decorations.map((decoration, index) => (
              <li key={index}>{decoration}</li>
            ))}
          </ul>
        ),
    },
  ];

  return (
    <div data-testid="order-items-table">
      <DataTable
        rows={items}
        columns={columns}
        getRowKey={(item) => item.id}
        caption={COPY.itemsTitle}
        emptyTitle={COPY.itemsEmptyTitle}
        emptyDescription={COPY.itemsEmptyDescription}
      />
    </div>
  );
}
