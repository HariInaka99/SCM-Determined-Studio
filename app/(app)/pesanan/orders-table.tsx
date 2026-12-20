"use client";

import Link from "next/link";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { StatusBadge } from "@/components/domain/status-badge";
import { angka, rupiah, tanggalWib } from "@/lib/format";
import { MESSAGES } from "@/lib/messages";
import type { OrderStatus } from "@/lib/domain/status";

const COPY = MESSAGES.ordersList;

export type OrderListRow = {
  id: string;
  order_number: string;
  customer_name: string;
  deadline: string;
  agreed_total: number;
  total_quantity: number;
  status: OrderStatus;
  material_hold: boolean;
  material_hold_eta: string | null;
  on_hold: boolean;
  hold_reason: string | null;
};

export function OrdersTable({
  rows,
  filtered,
}: {
  rows: OrderListRow[];
  filtered: boolean;
}) {
  const columns: DataTableColumn<OrderListRow>[] = [
    {
      id: "orderNumber",
      header: COPY.colNumber,
      priority: "primary",
      sortable: true,
      sortValue: (row) => row.order_number,
      cell: (row) => (
        <Link
          href={`/pesanan/${row.id}`}
          className="font-semibold tabular-nums text-violet-700 underline underline-offset-2 hover:text-violet-800"
        >
          {row.order_number}
        </Link>
      ),
    },
    {
      id: "customer",
      header: COPY.colCustomer,
      priority: "secondary",
      sortable: true,
      sortValue: (row) => row.customer_name,
      cell: (row) => <span className="font-medium text-ink">{row.customer_name}</span>,
    },
    {
      id: "qty",
      header: COPY.colQty,
      priority: "secondary",
      align: "right",
      sortable: true,
      sortValue: (row) => row.total_quantity,
      cellClassName: "tabular-nums",
      cell: (row) => `${angka(row.total_quantity)} ${COPY.qtyUnit}`,
    },
    {
      id: "total",
      header: COPY.colValue,
      priority: "tertiary",
      align: "right",
      sortable: true,
      sortValue: (row) => row.agreed_total,
      cellClassName: "tabular-nums",
      cell: (row) => rupiah(row.agreed_total),
    },
    {
      id: "status",
      header: COPY.colStatus,
      priority: "secondary",
      cell: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <StatusBadge status={row.status} />
          {row.material_hold ? (
            <StatusBadge kind="material_hold" eta={row.material_hold_eta} />
          ) : null}
          {row.on_hold ? (
            <StatusBadge kind="on_hold" reason={row.hold_reason} />
          ) : null}
        </div>
      ),
    },
    {
      id: "deadline",
      header: COPY.colDeadline,
      priority: "secondary",
      sortable: true,
      sortValue: (row) => row.deadline,
      cellClassName: "tabular-nums",
      cell: (row) => tanggalWib(row.deadline),
    },
  ];

  return (
    <div data-testid="orders-table">
      <DataTable
        rows={rows}
        columns={columns}
        getRowKey={(row) => row.id}
        caption={COPY.tableCaption}
        emptyTitle={filtered ? COPY.emptyFilteredTitle : COPY.emptyTitle}
        emptyDescription={filtered ? COPY.emptyFilteredDescription : COPY.emptyDescription}
        emptyAction={
          filtered ? null : (
            <Link
              href="/pesanan/baru"
              className="inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] bg-violet-600 px-4 text-sm font-semibold text-surface hover:bg-violet-700"
            >
              {COPY.emptyAction}
            </Link>
          )
        }
      />
    </div>
  );
}
