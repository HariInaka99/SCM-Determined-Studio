"use client";

import Link from "next/link";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { StatusBadge } from "@/components/domain/status-badge";
import type { SampleOrder } from "@/lib/domain/sample-data";
import { rupiah } from "@/lib/format";

export function OrdersTable({ rows }: { rows: SampleOrder[] }) {
  const columns: DataTableColumn<SampleOrder>[] = [
    {
      id: "orderNumber",
      header: "Nomor Pesanan",
      priority: "primary",
      sortable: true,
      sortValue: (row) => row.orderNumber,
      cell: (row) => (
        <Link
          href={`/pesanan/${row.id}`}
          className="font-semibold tabular-nums text-violet-700 underline underline-offset-2 hover:text-violet-800"
        >
          {row.orderNumber}
        </Link>
      ),
    },
    {
      id: "customer",
      header: "Pelanggan",
      priority: "secondary",
      sortable: true,
      sortValue: (row) => row.customer,
      cell: (row) => (
        <div>
          <p className="font-medium text-ink">{row.customer}</p>
          <p className="text-xs text-muted">{row.category}</p>
        </div>
      ),
    },
    {
      id: "qty",
      header: "Jumlah",
      priority: "secondary",
      align: "right",
      sortable: true,
      sortValue: (row) => row.totalQty,
      cellClassName: "tabular-nums",
      cell: (row) => `${row.totalQty} potong`,
    },
    {
      id: "total",
      header: "Nilai",
      priority: "tertiary",
      align: "right",
      sortable: true,
      sortValue: (row) => row.agreedTotal,
      cellClassName: "tabular-nums",
      cell: (row) => rupiah(row.agreedTotal),
    },
    {
      id: "status",
      header: "Status",
      priority: "secondary",
      cell: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <StatusBadge status={row.status} />
          {row.materialHold ? (
            <StatusBadge kind="material_hold" eta={row.materialHold.eta} />
          ) : null}
        </div>
      ),
    },
    {
      id: "deadline",
      header: "Tenggat",
      priority: "secondary",
      sortable: true,
      sortValue: (row) => row.deadline,
      cellClassName: "tabular-nums",
      cell: (row) => row.deadline,
    },
  ];

  return (
    <DataTable
      rows={rows}
      columns={columns}
      getRowKey={(row) => row.id}
      caption="Daftar pesanan aktif Determined Studio"
      searchable
      searchPlaceholder="Cari nomor pesanan atau pelanggan..."
      filterPredicate={(row, q) =>
        row.orderNumber.toLowerCase().includes(q) ||
        row.customer.toLowerCase().includes(q) ||
        row.category.toLowerCase().includes(q)
      }
      emptyTitle="Belum ada pesanan cocok"
      emptyDescription="Buat pesanan baru dari formulir satu pintu atau ubah kata kunci pencarian."
    />
  );
}
