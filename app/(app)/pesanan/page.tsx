import { Suspense } from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { PageBanner } from "@/components/domain/page-banner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonCard } from "@/components/ui/skeleton";
import { requirePageRole } from "@/lib/auth/roles";
import { ORDER_STATUS_MAP } from "@/lib/domain/status";
import {
  ORDER_LIST_PAGE_SIZE,
  ORDER_SEARCH_MAX_LENGTH,
  ORDER_STATUS_VALUES,
  buildOrderOrFilter,
  buildOrderSearchPattern,
  buildOrdersHref,
  parseOrderListParams,
} from "@/lib/domain/orders";
import { angka } from "@/lib/format";
import { MESSAGES } from "@/lib/messages";
import { createClient } from "@/lib/supabase/server";
import { OrdersTable, type OrderListRow } from "./orders-table";

const COPY = MESSAGES.ordersList;
const CONTROL_CLASS =
  "min-h-12 w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3.5 py-2.5 text-base text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700";

type OrderListSearchParams = Record<string, string | string[] | undefined>;

function LoadErrorState() {
  return (
    <div className="space-y-5">
      <PageBanner eyebrow={COPY.eyebrow} title={COPY.title} description={COPY.description} />
      <ErrorState
        title={COPY.loadErrorTitle}
        description={COPY.loadError}
      />
    </div>
  );
}

async function PesananListContent({ searchParams }: { searchParams: Promise<OrderListSearchParams> }) {
  await requirePageRole(["admin", "pemilik"]);
  const supabase = await createClient();
  const params = await searchParams;
  const { q, status, page } = parseOrderListParams(params);
  const pattern = buildOrderSearchPattern(q);
  const hasFilter = Boolean(q || status);
  const from = (page - 1) * ORDER_LIST_PAGE_SIZE;
  const to = from + ORDER_LIST_PAGE_SIZE - 1;

  let listQuery = supabase
    .from("orders")
    .select(
      "id, order_number, customer_id, deadline, agreed_total, status, material_hold, material_hold_eta, on_hold, hold_reason, created_at",
      { count: "exact" },
    )
    .order("deadline", { ascending: true })
    .order("created_at", { ascending: true })
    .order("id", { ascending: true })
    .range(from, to);

  if (status) {
    listQuery = listQuery.eq("status", status);
  }

  if (pattern) {
    const { data: matchingCustomers, error: customerError } = await supabase
      .from("customers")
      .select("id")
      .ilike("name", pattern)
      .limit(1000);

    if (customerError) {
      return <LoadErrorState />;
    }

    listQuery = listQuery.or(
      buildOrderOrFilter(
        pattern,
        (matchingCustomers ?? []).map((customer) => customer.id),
      ),
    );
  }

  const { data: orderRows, error: orderError, count } = await listQuery;

  if (orderError) {
    return <LoadErrorState />;
  }

  const rows = orderRows ?? [];
  const customerNames = new Map<string, string>();
  const quantities = new Map<string, number>();

  if (rows.length > 0) {
    const customerIds = Array.from(new Set(rows.map((row) => row.customer_id)));
    const orderIds = rows.map((row) => row.id);
    const [customersRes, itemsRes] = await Promise.all([
      supabase.from("customers").select("id, name").in("id", customerIds),
      supabase.from("order_items").select("order_id, quantity").in("order_id", orderIds),
    ]);

    if (customersRes.error || itemsRes.error) {
      return <LoadErrorState />;
    }

    for (const customer of customersRes.data ?? []) {
      customerNames.set(customer.id, customer.name);
    }
    for (const item of itemsRes.data ?? []) {
      quantities.set(item.order_id, (quantities.get(item.order_id) ?? 0) + Number(item.quantity));
    }
  }

  const listRows: OrderListRow[] = rows.map((row) => ({
    id: row.id,
    order_number: row.order_number,
    customer_name: customerNames.get(row.customer_id) ?? COPY.customerMissing,
    deadline: row.deadline,
    agreed_total: Number(row.agreed_total),
    total_quantity: quantities.get(row.id) ?? 0,
    status: row.status,
    material_hold: row.material_hold,
    material_hold_eta: row.material_hold_eta,
    on_hold: row.on_hold,
    hold_reason: row.hold_reason,
  }));

  const totalCount = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / ORDER_LIST_PAGE_SIZE));
  const hasPrev = page > 1;
  const hasNext = page < totalPages;

  return (
    <div className="space-y-5" data-testid="orders-list-page">
      <PageBanner
        eyebrow={COPY.eyebrow}
        title={COPY.title}
        description={COPY.description}
        highlightLabel={
          totalCount === 0
            ? COPY.highlightLabelEmpty
            : `${angka(totalCount)} ${COPY.highlightLabelCount}`
        }
        highlightValue={status ? ORDER_STATUS_MAP[status].label : COPY.highlightValueAll}
        action={
          <Link
            href="/pesanan/baru"
            className={buttonVariants({ variant: "accent" })}
            data-testid="new-order-link"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{COPY.newAction}</span>
          </Link>
        }
      />

      <Card>
        <CardHeader title={COPY.filterTitle} description={COPY.filterDescription} />
        <CardBody>
          <form
            key={`${q}|${status}|${page}`}
            method="get"
            action="/pesanan"
            role="search"
            data-testid="orders-filter-form"
            className="flex flex-col gap-3 lg:flex-row lg:items-end"
          >
            <div className="min-w-0 flex-1 space-y-1.5">
              <label
                htmlFor="orders-search"
                className="block text-sm font-semibold leading-5 text-ink"
              >
                {COPY.searchLabel}
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <input
                  id="orders-search"
                  name="q"
                  type="search"
                  defaultValue={q}
                  placeholder={COPY.searchPlaceholder}
                  maxLength={ORDER_SEARCH_MAX_LENGTH}
                  className={`${CONTROL_CLASS} pl-10`}
                  data-testid="orders-search-input"
                />
              </div>
            </div>

            <div className="w-full space-y-1.5 lg:w-64">
              <label
                htmlFor="orders-status"
                className="block text-sm font-semibold leading-5 text-ink"
              >
                {COPY.statusLabel}
              </label>
              <select
                id="orders-status"
                name="status"
                defaultValue={status}
                className={CONTROL_CLASS}
                data-testid="orders-status-select"
              >
                <option value="">{COPY.statusAll}</option>
                {ORDER_STATUS_VALUES.map((value) => (
                  <option key={value} value={value}>
                    {ORDER_STATUS_MAP[value].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant="primary" data-testid="orders-submit">
                <Search className="h-4 w-4" aria-hidden="true" />
                <span>{COPY.submit}</span>
              </Button>
              {hasFilter ? (
                <Link
                  href="/pesanan"
                  className={buttonVariants({ variant: "secondary" })}
                  data-testid="orders-reset-link"
                >
                  {COPY.reset}
                </Link>
              ) : null}
            </div>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p
              role="status"
              aria-live="polite"
              data-testid="orders-result-summary"
              className="text-sm font-semibold text-ink"
            >
              {`${COPY.resultSummaryPrefix} ${angka(totalCount)} ${COPY.resultSummarySuffix}`}
            </p>
            <p className="text-xs leading-5 text-muted">
              {hasFilter
                ? `${COPY.activeFilterLabel}: ${q ? `"${q}"` : "-"} · ${
                    status ? ORDER_STATUS_MAP[status].label : COPY.statusAll
                  }`
                : COPY.highlightValueAll}
            </p>
          </div>

          <OrdersTable rows={listRows} filtered={hasFilter} />

          {totalPages > 1 ? (
            <nav
              aria-label={COPY.paginationLabel}
              className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3"
            >
              {hasPrev ? (
                <Link
                  href={buildOrdersHref({ q, status, page: page - 1 })}
                  className={buttonVariants({ variant: "secondary", size: "sm" })}
                  data-testid="orders-prev-page"
                >
                  {COPY.prevPage}
                </Link>
              ) : (
                <span
                  aria-disabled="true"
                  className={`${buttonVariants({ variant: "secondary", size: "sm" })} pointer-events-none opacity-55`}
                >
                  {COPY.prevPage}
                </span>
              )}
              <p
                data-testid="orders-page-info"
                className="text-xs tabular-nums leading-5 text-muted"
              >
                {`${COPY.pageLabel} ${page} ${COPY.pageOfSeparator} ${totalPages}`}
              </p>
              {hasNext ? (
                <Link
                  href={buildOrdersHref({ q, status, page: page + 1 })}
                  className={buttonVariants({ variant: "secondary", size: "sm" })}
                  data-testid="orders-next-page"
                >
                  {COPY.nextPage}
                </Link>
              ) : (
                <span
                  aria-disabled="true"
                  className={`${buttonVariants({ variant: "secondary", size: "sm" })} pointer-events-none opacity-55`}
                >
                  {COPY.nextPage}
                </span>
              )}
            </nav>
          ) : null}
        </CardBody>
      </Card>
    </div>
  );
}

export default function PesananPage({
  searchParams,
}: {
  searchParams: Promise<OrderListSearchParams>;
}) {
  return (
    <Suspense fallback={<SkeletonCard rows={6} label={COPY.loadingLabel} />}>
      <PesananListContent searchParams={searchParams} />
    </Suspense>
  );
}
