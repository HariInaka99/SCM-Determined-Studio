"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonCard } from "@/components/ui/skeleton";

export type DataTableColumn<T> = {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  priority?: "primary" | "secondary" | "tertiary";
  align?: "left" | "right";
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  headerClassName?: string;
  cellClassName?: string;
};

export type DataTableProps<T> = {
  rows: T[];
  columns: DataTableColumn<T>[];
  getRowKey: (row: T) => string;
  caption?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  searchLabel?: string;
  filterPredicate?: (row: T, query: string) => boolean;
  toolbarExtra?: ReactNode;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  className?: string;
};

type SortState = {
  columnId: string;
  direction: "asc" | "desc";
} | null;

export function DataTable<T>({
  rows,
  columns,
  getRowKey,
  caption,
  searchable = false,
  searchPlaceholder = "Cari data...",
  searchLabel = "Cari data tabel",
  filterPredicate,
  toolbarExtra,
  loading = false,
  error,
  onRetry,
  emptyTitle = "Belum ada data",
  emptyDescription = "Tambahkan data baru atau ubah kata kunci pencarian.",
  emptyAction,
  className,
}: DataTableProps<T>) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortState>(null);

  const primaryCol = useMemo(
    () => columns.find((col) => col.priority === "primary") ?? columns[0],
    [columns],
  );
  const detailCols = useMemo(
    () => columns.filter((col) => col.id !== primaryCol?.id),
    [columns, primaryCol],
  );

  const processedRows = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    const filtered =
      searchable && trimmed && filterPredicate
        ? rows.filter((row) => filterPredicate(row, trimmed))
        : rows;

    if (!sort) return filtered;
    const col = columns.find((item) => item.id === sort.columnId);
    if (!col?.sortValue) return filtered;

    const extract = col.sortValue;
    return [...filtered].sort((a, b) => {
      const va = extract(a);
      const vb = extract(b);
      let cmp = 0;
      if (typeof va === "number" && typeof vb === "number") {
        cmp = va - vb;
      } else {
        cmp = String(va).localeCompare(String(vb), "id");
      }
      return sort.direction === "asc" ? cmp : -cmp;
    });
  }, [rows, query, searchable, filterPredicate, sort, columns]);

  function toggleSort(columnId: string) {
    setSort((prev) => {
      if (!prev || prev.columnId !== columnId) {
        return { columnId, direction: "asc" };
      }
      if (prev.direction === "asc") {
        return { columnId, direction: "desc" };
      }
      return null;
    });
  }

  if (loading) {
    return <SkeletonCard rows={4} label="Memuat tabel data" />;
  }

  if (error) {
    return <ErrorState description={error} onRetry={onRetry} />;
  }

  return (
    <div className={cn("space-y-3", className)}>
      {searchable || toolbarExtra ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          {searchable ? (
            <div className="relative w-full sm:max-w-xs">
              <label htmlFor="datatable-search" className="sr-only">
                {searchLabel}
              </label>
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="datatable-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={searchPlaceholder}
                className="min-h-12 w-full rounded-[var(--radius-control)] border border-line-strong bg-surface py-2.5 pr-3.5 pl-10 text-base text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700"
              />
            </div>
          ) : null}
          {toolbarExtra ? <div className="flex flex-wrap gap-2">{toolbarExtra}</div> : null}
        </div>
      ) : null}

      {processedRows.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {processedRows.map((row) => (
              <article
                key={getRowKey(row)}
                className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-sm"
              >
                {primaryCol ? (
                  <div className="border-b border-line bg-steel-100 px-4 py-3 text-sm font-semibold text-ink">
                    {primaryCol.cell(row)}
                  </div>
                ) : null}
                <dl className="divide-y divide-line px-4 py-1 text-sm">
                  {detailCols.map((col) => (
                    <div key={col.id} className="flex items-start justify-between gap-3 py-2.5">
                      <dt className="shrink-0 text-muted">{col.header}</dt>
                      <dd
                        className={cn("min-w-0 text-right font-medium text-ink", col.cellClassName)}
                      >
                        {col.cell(row)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </article>
            ))}
          </div>

          <div className="hidden overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-sm md:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                {caption ? <caption className="sr-only">{caption}</caption> : null}
                <thead className="border-b border-line bg-steel-100 text-steel-700">
                  <tr>
                    {columns.map((col) => {
                      const isSorted = sort?.columnId === col.id;
                      const ariaSort = isSorted
                        ? sort.direction === "asc"
                          ? "ascending"
                          : "descending"
                        : "none";

                      return (
                        <th
                          key={col.id}
                          scope="col"
                          aria-sort={col.sortable ? ariaSort : undefined}
                          className={cn(
                            "px-4 py-3 font-semibold",
                            col.align === "right" && "text-right",
                            col.headerClassName,
                          )}
                        >
                          {col.sortable && col.sortValue ? (
                            <button
                              type="button"
                              onClick={() => toggleSort(col.id)}
                              className={cn(
                                "inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] px-1 font-semibold text-steel-700 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700",
                                col.align === "right" && "flex-row-reverse",
                              )}
                            >
                              <span>{col.header}</span>
                              {isSorted ? (
                                sort.direction === "asc" ? (
                                  <ArrowUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                                ) : (
                                  <ArrowDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                                )
                              ) : (
                                <ArrowUpDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                              )}
                            </button>
                          ) : (
                            col.header
                          )}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {processedRows.map((row) => (
                    <tr key={getRowKey(row)} className="hover:bg-steel-50/70">
                      {columns.map((col) => (
                        <td
                          key={col.id}
                          className={cn(
                            "px-4 py-3 text-ink",
                            col.align === "right" && "text-right",
                            col.cellClassName,
                          )}
                        >
                          {col.cell(row)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
