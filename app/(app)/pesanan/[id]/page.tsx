import { Suspense } from "react";
import Link from "next/link";
import { Printer } from "lucide-react";
import { PageBanner } from "@/components/domain/page-banner";
import { StatusBadge } from "@/components/domain/status-badge";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonCard } from "@/components/ui/skeleton";
import { requirePageRole } from "@/lib/auth/roles";
import { cn } from "@/lib/cn";
import {
  buildOrderDetailHref,
  isUuid,
  ORDER_DETAIL_TABS,
  resolveOrderDetailTab,
  type OrderDetailTab,
} from "@/lib/domain/orders";
import { ORDER_STATUS_MAP, type OrderStatus } from "@/lib/domain/status";
import { angka, rupiah, tanggalJamWib, tanggalWib } from "@/lib/format";
import { MESSAGES } from "@/lib/messages";
import { createClient } from "@/lib/supabase/server";
import type { Database, Json } from "@/lib/supabase/types";
import { DECORATION_TECHNIQUE_LABELS } from "@/lib/validation/order";
import { OrderItemsTable, ReservationCountdown, type OrderItemView } from "./order-detail-client";

const COPY = MESSAGES.orderDetail;

type DetailSearchParams = Record<string, string | string[] | undefined>;
type OrderRow = Database["public"]["Tables"]["orders"]["Row"];
type OrderItemRow = Database["public"]["Tables"]["order_items"]["Row"];
type PaymentRow = Database["public"]["Tables"]["payments"]["Row"];
type ReservationRow = Database["public"]["Tables"]["stock_reservations"]["Row"];
type StageLogRow = Database["public"]["Tables"]["production_stage_logs"]["Row"];
type PackageRow = Database["public"]["Tables"]["packages"]["Row"];
type PackageItemRow = Database["public"]["Tables"]["package_items"]["Row"];
type PackingCheckRow = Database["public"]["Tables"]["packing_checks"]["Row"];
type ShipmentRow = Database["public"]["Tables"]["shipments"]["Row"];
type HistoryRow = Database["public"]["Tables"]["order_status_history"]["Row"];
type RevisionRow = Database["public"]["Tables"]["order_revisions"]["Row"];

function valueOrEmpty(value: string | null | undefined): string {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : COPY.textEmpty;
}

function extractDecorationLines(spec: Json): string[] {
  if (!spec || typeof spec !== "object" || Array.isArray(spec)) return [];
  const decorations = (spec as Record<string, Json | undefined>).decorations;
  if (!Array.isArray(decorations)) return [];

  const lines: string[] = [];
  for (const decoration of decorations) {
    if (!decoration || typeof decoration !== "object" || Array.isArray(decoration)) continue;
    const record = decoration as Record<string, Json | undefined>;
    const technique = typeof record.technique === "string" ? record.technique : "";
    const knownLabel =
      technique in DECORATION_TECHNIQUE_LABELS
        ? DECORATION_TECHNIQUE_LABELS[technique as keyof typeof DECORATION_TECHNIQUE_LABELS]
        : null;
    const parts: string[] = [knownLabel ?? (technique || COPY.emptyValue)];
    for (const key of ["position", "text", "colors", "note"] as const) {
      const value = record[key];
      if (typeof value === "string" && value.trim()) parts.push(value.trim());
    }
    lines.push(parts.join(" · "));
  }
  return lines;
}

function reservationStatusDisplay(status: ReservationRow["status"]): {
  label: string;
  variant: NonNullable<BadgeProps["variant"]>;
} {
  switch (status) {
    case "active":
      return { label: COPY.stockReservationActive, variant: "violet" };
    case "released":
      return { label: COPY.stockReservationReleased, variant: "neutral" };
    case "consumed":
      return { label: COPY.stockReservationConsumed, variant: "steel" };
  }
}

function paymentKindLabel(kind: PaymentRow["kind"]): string {
  return kind === "dp" ? COPY.paymentKindDp : COPY.paymentKindFinal;
}

function stageLabel(stage: StageLogRow["stage"]): string {
  switch (stage) {
    case "cutting":
      return COPY.stageCutting;
    case "decorating":
      return COPY.stageDecorating;
    case "sewing":
      return COPY.stageSewing;
    case "qc_packing":
      return COPY.stageQcPacking;
  }
}

function delayReasonLabel(reason: NonNullable<StageLogRow["delay_reason"]>): string {
  switch (reason) {
    case "seamstress_capacity":
      return COPY.delaySeamstressCapacity;
    case "drying_weather":
      return COPY.delayDryingWeather;
    case "waiting_material":
      return COPY.delayWaitingMaterial;
    case "revision":
      return COPY.delayRevision;
    case "other":
      return COPY.delayOther;
  }
}

function packingResultDisplay(result: PackingCheckRow["result"]): {
  label: string;
  variant: NonNullable<BadgeProps["variant"]>;
} {
  switch (result) {
    case "match":
      return { label: COPY.packingResultMatch, variant: "success" };
    case "mismatch":
      return { label: COPY.packingResultMismatch, variant: "danger" };
    case "exception":
      return { label: COPY.packingResultException, variant: "warning" };
  }
}

function shipmentMethodLabel(method: ShipmentRow["method"]): string {
  switch (method) {
    case "cargo":
      return COPY.shipmentMethodCargo;
    case "lalamove":
      return COPY.shipmentMethodLalamove;
    case "gocar":
      return COPY.shipmentMethodGocar;
    case "hand_delivery":
      return COPY.shipmentMethodHandDelivery;
    case "customer_pickup":
      return COPY.shipmentMethodCustomerPickup;
  }
}

function statusLabel(status: OrderStatus): string {
  return ORDER_STATUS_MAP[status].label;
}

function DetailShell({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="space-y-5" data-testid="order-detail-page">
      <PageBanner
        eyebrow={COPY.eyebrow}
        title={title}
        description={description}
        action={
          <Link
            href="/pesanan"
            className={buttonVariants({ variant: "secondary" })}
            data-testid="back-to-orders"
          >
            {COPY.backToList}
          </Link>
        }
      />
      {children}
    </div>
  );
}

type DetailData = {
  order: OrderRow;
  customerName: string;
  items: OrderItemView[];
  totalQuantity: number;
  payments: PaymentRow[];
  settledTotal: number;
  reservations: Array<ReservationRow & { materialName: string; materialUnit: string }>;
  stageLogs: StageLogRow[];
  packages: Array<PackageRow & { totalQuantity: number; lineCount: number }>;
  packingChecks: PackingCheckRow[];
  shipments: ShipmentRow[];
  historyEvents: Array<HistoryRow & { actorName: string }>;
  revisions: Array<RevisionRow & { actorName: string }>;
};

function TabNavigation({
  orderId,
  activeTab,
}: {
  orderId: string;
  activeTab: OrderDetailTab;
}) {
  return (
    <nav
      aria-label={COPY.tabsLabel}
      data-testid="order-detail-tabs"
      className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7"
    >
      {ORDER_DETAIL_TABS.map((tab) => {
        const active = tab === activeTab;
        return (
          <Link
            key={tab}
            href={buildOrderDetailHref(orderId, tab)}
            aria-current={active ? "page" : undefined}
            data-testid={`order-tab-${tab}`}
            className={cn(
              "inline-flex min-h-12 items-center justify-center rounded-[var(--radius-control)] border px-3 py-2 text-center text-sm font-semibold leading-5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700",
              active
                ? "border-violet-200 bg-violet-100 text-violet-700"
                : "border-line bg-surface text-steel-700 hover:bg-steel-50",
            )}
          >
            {COPY.tabs[tab]}
          </Link>
        );
      })}
    </nav>
  );
}

function RingkasanTab({ data, orderId }: { data: DetailData; orderId: string }) {
  const { order } = data;
  const holdCard = order.material_hold || order.on_hold || order.cancel_reason;
  const docLinks = [
    { href: `/pesanan/${orderId}/ubah`, label: COPY.revise },
    { href: `/pesanan/${orderId}/spk`, label: COPY.printSpk },
    { href: `/pesanan/${orderId}/invoice`, label: COPY.invoice },
    { href: `/pesanan/${orderId}/rincian`, label: COPY.detailSheet },
  ];

  return (
    <div className="space-y-4" data-testid="order-tabpanel-ringkasan">
      <Card>
        <CardHeader
          title={COPY.ringkasanTitle}
          description={COPY.ringkasanDescription}
          action={
            <div className="flex flex-wrap gap-1.5">
              <StatusBadge status={order.status} />
              {order.material_hold ? (
                <StatusBadge kind="material_hold" eta={order.material_hold_eta} />
              ) : null}
              {order.on_hold ? (
                <StatusBadge kind="on_hold" reason={order.hold_reason} />
              ) : null}
            </div>
          }
        />
        <CardBody className="space-y-4">
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-[var(--radius-control)] border border-line bg-canvas p-3">
              <dt className="text-xs text-muted">{COPY.fieldCustomer}</dt>
              <dd className="mt-1 font-semibold text-ink">{data.customerName}</dd>
            </div>
            <div className="rounded-[var(--radius-control)] border border-line bg-canvas p-3">
              <dt className="text-xs text-muted">{COPY.fieldDeadline}</dt>
              <dd className="mt-1 font-semibold tabular-nums text-ink">
                {tanggalWib(order.deadline)}
              </dd>
            </div>
            <div className="rounded-[var(--radius-control)] border border-line bg-canvas p-3">
              <dt className="text-xs text-muted">{COPY.fieldAgreedTotal}</dt>
              <dd className="mt-1 font-semibold tabular-nums text-ink">
                {rupiah(Number(order.agreed_total))}
              </dd>
            </div>
            <div className="rounded-[var(--radius-control)] border border-line bg-canvas p-3">
              <dt className="text-xs text-muted">{COPY.fieldDp}</dt>
              <dd className="mt-1 font-semibold tabular-nums text-ink">
                {rupiah(Number(order.dp_amount))}
              </dd>
            </div>
            <div className="rounded-[var(--radius-control)] border border-line bg-canvas p-3">
              <dt className="text-xs text-muted">{COPY.fieldStatus}</dt>
              <dd className="mt-1 font-semibold text-ink">{statusLabel(order.status)}</dd>
            </div>
            <div className="rounded-[var(--radius-control)] border border-line bg-canvas p-3">
              <dt className="text-xs text-muted">{COPY.fieldVersion}</dt>
              <dd className="mt-1 font-semibold tabular-nums text-ink">
                {`${COPY.versionValuePrefix} ${order.current_version}`}
              </dd>
            </div>
            <div className="rounded-[var(--radius-control)] border border-line bg-canvas p-3">
              <dt className="text-xs text-muted">{COPY.fieldCreated}</dt>
              <dd className="mt-1 font-medium tabular-nums text-ink">
                {tanggalJamWib(order.created_at)}
              </dd>
            </div>
            <div className="rounded-[var(--radius-control)] border border-line bg-canvas p-3">
              <dt className="text-xs text-muted">{COPY.fieldUpdated}</dt>
              <dd className="mt-1 font-medium tabular-nums text-ink">
                {tanggalJamWib(order.updated_at)}
              </dd>
            </div>
            <div className="rounded-[var(--radius-control)] border border-line bg-canvas p-3">
              <dt className="text-xs text-muted">{COPY.fieldAccepted}</dt>
              <dd className="mt-1 font-medium tabular-nums text-ink">
                {order.accepted_at ? tanggalJamWib(order.accepted_at) : COPY.textEmpty}
              </dd>
            </div>
            <div className="rounded-[var(--radius-control)] border border-line bg-canvas p-3">
              <dt className="text-xs text-muted">{COPY.fieldInvoice}</dt>
              <dd className="mt-1 font-medium text-ink">
                {order.invoice_number
                  ? `${order.invoice_number}${
                      order.invoice_issued_at
                        ? ` · ${tanggalJamWib(order.invoice_issued_at)}`
                        : ""
                    }`
                  : COPY.fieldInvoiceEmpty}
              </dd>
            </div>
          </dl>

          <div className="grid grid-cols-1 gap-3">
            <div className="rounded-[var(--radius-control)] border border-line bg-surface p-3.5">
              <h3 className="text-sm font-semibold text-ink">{COPY.sectionChatSummary}</h3>
              <p className="mt-1 whitespace-pre-line text-sm leading-6 text-muted">
                {valueOrEmpty(order.chat_summary)}
              </p>
            </div>
            <div className="rounded-[var(--radius-control)] border border-line bg-surface p-3.5">
              <h3 className="text-sm font-semibold text-ink">{COPY.sectionProductionNotes}</h3>
              <p className="mt-1 whitespace-pre-line text-sm leading-6 text-muted">
                {valueOrEmpty(order.production_notes)}
              </p>
            </div>
            <div className="rounded-[var(--radius-control)] border border-line bg-surface p-3.5">
              <h3 className="text-sm font-semibold text-ink">{COPY.sectionNotes}</h3>
              <p className="mt-1 whitespace-pre-line text-sm leading-6 text-muted">
                {valueOrEmpty(order.notes)}
              </p>
            </div>
          </div>
        </CardBody>
      </Card>

      {holdCard ? (
        <Card variant={order.on_hold ? "danger" : "warning"} data-testid="order-hold-card">
          <CardHeader
            variant={order.on_hold ? "danger" : "warning"}
            title={COPY.holdsTitle}
          />
          <CardBody>
            <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              {order.material_hold ? (
                <>
                  <div>
                    <dt className="text-xs text-muted">{COPY.materialHoldLabel}</dt>
                    <dd className="mt-0.5 font-semibold text-ink">
                      {order.material_hold_eta
                        ? `${COPY.materialHoldEta}: ${tanggalWib(order.material_hold_eta)}`
                        : `${COPY.materialHoldEta}: ${COPY.materialHoldEtaEmpty}`}
                    </dd>
                  </div>
                </>
              ) : null}
              {order.on_hold ? (
                <div>
                  <dt className="text-xs text-muted">{COPY.onHoldReason}</dt>
                  <dd className="mt-0.5 font-semibold text-ink">
                    {valueOrEmpty(order.hold_reason)}
                  </dd>
                </div>
              ) : null}
              {order.cancel_reason ? (
                <div>
                  <dt className="text-xs text-muted">{COPY.cancelReasonLabel}</dt>
                  <dd className="mt-0.5 font-semibold text-ink">{order.cancel_reason}</dd>
                </div>
              ) : null}
            </dl>
          </CardBody>
        </Card>
      ) : null}

      <Card>
        <CardHeader title={COPY.documentsTitle} description={COPY.documentsDescription} />
        <CardBody>
          <div className="flex flex-wrap gap-2">
            {docLinks.map((doc) => (
              <Link
                key={doc.href}
                href={doc.href}
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                {doc.label}
              </Link>
            ))}
          </div>
        </CardBody>
      </Card>
    </div>
  );
}

function ItemTab({ data }: { data: DetailData }) {
  return (
    <Card data-testid="order-tabpanel-item">
      <CardHeader
        title={COPY.itemsTitle}
        description={COPY.itemsDescription}
        action={
          <span className="text-sm font-semibold tabular-nums text-ink">
            {`${COPY.itemsTotalLabel}: ${angka(data.totalQuantity)} ${COPY.descriptionPiece}`}
          </span>
        }
      />
      <CardBody>
        <OrderItemsTable items={data.items} />
      </CardBody>
    </Card>
  );
}

function StokTab({ data }: { data: DetailData }) {
  return (
    <Card data-testid="order-tabpanel-stok">
      <CardHeader title={COPY.stockTitle} description={COPY.stockDescription} />
      <CardBody className="space-y-4">
        {data.order.material_hold ? (
          <p className="rounded-[var(--radius-control)] border border-warning-fg/25 bg-warning-bg px-3.5 py-3 text-sm leading-6 text-warning-fg">
            {data.order.material_hold_eta
              ? `${COPY.materialHoldLabel} · ${COPY.materialHoldEta}: ${tanggalWib(data.order.material_hold_eta)}`
              : `${COPY.materialHoldLabel} · ${COPY.materialHoldEta}: ${COPY.materialHoldEtaEmpty}`}
          </p>
        ) : null}

        {data.reservations.length === 0 ? (
          <EmptyState
            title={COPY.stockEmptyTitle}
            description={COPY.stockEmptyDescription}
          />
        ) : (
          <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2" data-testid="stock-reservation-list">
            {data.reservations.map((reservation) => {
              const status = reservationStatusDisplay(reservation.status);
              return (
                <li
                  key={reservation.id}
                  className="space-y-2 rounded-[var(--radius-control)] border border-line bg-canvas p-3.5"
                  data-testid="stock-reservation-item"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-ink">{reservation.materialName}</p>
                      <p className="text-xs tabular-nums text-muted">
                        {`${angka(Number(reservation.quantity), { maxFractionDigits: 3 })} ${reservation.materialUnit}`}
                      </p>
                    </div>
                    <Badge variant={status.variant}>{status.label}</Badge>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs leading-5">
                    <span className="text-muted">{COPY.stockColExpires}</span>
                    {reservation.expires_at ? (
                      <span className="text-right">
                        <span className="block tabular-nums text-muted">
                          {tanggalJamWib(reservation.expires_at)}
                        </span>
                        <ReservationCountdown expiresAt={reservation.expires_at} />
                      </span>
                    ) : (
                      <span className="text-muted">{COPY.stockExpiresNone}</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}

function PembayaranTab({ data }: { data: DetailData }) {
  return (
    <Card data-testid="order-tabpanel-pembayaran">
      <CardHeader
        title={COPY.paymentsTitle}
        description={COPY.paymentsDescription}
        action={
          <span className="text-sm font-semibold tabular-nums text-ink">
            {`${COPY.settledTotalLabel}: ${rupiah(data.settledTotal)} ${COPY.settledTotalFrom} ${rupiah(Number(data.order.agreed_total))}`}
          </span>
        }
      />
      <CardBody>
        {data.payments.length === 0 ? (
          <EmptyState
            title={COPY.paymentsEmptyTitle}
            description={COPY.paymentsEmptyDescription}
          />
        ) : (
          <ul className="space-y-3" data-testid="payment-list">
            {data.payments.map((payment) => (
              <li
                key={payment.id}
                className="space-y-3 rounded-[var(--radius-control)] border border-line bg-canvas p-3.5"
                data-testid="payment-item"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={payment.kind === "dp" ? "violet" : "orchid"}>
                      {paymentKindLabel(payment.kind)}
                    </Badge>
                    <StatusBadge kind="payment" status={payment.status} />
                  </div>
                  <p className="text-lg font-semibold tabular-nums text-ink">
                    {rupiah(Number(payment.amount))}
                  </p>
                </div>
                <dl className="grid grid-cols-1 gap-2 text-xs leading-5 sm:grid-cols-2">
                  <div>
                    <dt className="text-muted">{COPY.paymentsColBank}</dt>
                    <dd className="font-medium text-ink">{valueOrEmpty(payment.bank)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">{COPY.paymentsColReceived}</dt>
                    <dd className="font-medium tabular-nums text-ink">
                      {tanggalJamWib(payment.received_at)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">{COPY.paymentsColSettled}</dt>
                    <dd className="font-medium tabular-nums text-ink">
                      {payment.settled_at ? tanggalJamWib(payment.settled_at) : COPY.emptyValue}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">{COPY.paymentsColNote}</dt>
                    <dd className="font-medium text-ink">{valueOrEmpty(payment.note)}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}

function ProduksiTab({ data }: { data: DetailData }) {
  return (
    <div className="space-y-4" data-testid="order-tabpanel-produksi">
      <Card>
        <CardHeader title={COPY.productionTitle} description={COPY.productionDescription} />
        <CardBody className="space-y-4">
          <div className="rounded-[var(--radius-control)] border border-line bg-canvas p-3.5">
            <h3 className="text-sm font-semibold text-ink">{COPY.productionNotesTitle}</h3>
            <p className="mt-1 whitespace-pre-line text-sm leading-6 text-muted">
              {valueOrEmpty(data.order.production_notes)}
            </p>
          </div>

          {data.stageLogs.length === 0 ? (
            <EmptyState
              title={COPY.productionEmptyTitle}
              description={COPY.productionEmptyDescription}
            />
          ) : (
            <ul className="space-y-3" data-testid="production-stage-list">
              {data.stageLogs.map((log) => (
                <li
                  key={log.id}
                  className="space-y-2 rounded-[var(--radius-control)] border border-line bg-surface p-3.5"
                  data-testid="production-stage-item"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-ink">{stageLabel(log.stage)}</p>
                    {log.delay_reason ? (
                      <Badge variant="warning">
                        {`${COPY.productionColDelay}: ${delayReasonLabel(log.delay_reason)}`}
                      </Badge>
                    ) : (
                      <Badge variant="success">{COPY.productionNoDelay}</Badge>
                    )}
                  </div>
                  <dl className="grid grid-cols-1 gap-2 text-xs leading-5 sm:grid-cols-2">
                    <div>
                      <dt className="text-muted">{COPY.productionColStarted}</dt>
                      <dd className="font-medium tabular-nums text-ink">
                        {tanggalJamWib(log.started_at)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted">{COPY.productionColFinished}</dt>
                      <dd className="font-medium tabular-nums text-ink">
                        {log.finished_at ? tanggalJamWib(log.finished_at) : COPY.productionOngoing}
                      </dd>
                    </div>
                    {log.delay_note ? (
                      <div className="sm:col-span-2">
                        <dt className="text-muted">{COPY.productionColDelay}</dt>
                        <dd className="font-medium text-ink">{log.delay_note}</dd>
                      </div>
                    ) : null}
                  </dl>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}

function PengemasanTab({ data }: { data: DetailData }) {
  return (
    <div className="space-y-4" data-testid="order-tabpanel-pengemasan">
      <Card>
        <CardHeader
          title={COPY.packingTitle}
          description={COPY.packingDescription}
        />
        <CardBody className="space-y-5">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-ink">{COPY.packagesListTitle}</h3>
            {data.packages.length === 0 ? (
              <EmptyState
                title={COPY.packingEmptyTitle}
                description={COPY.packingEmptyDescription}
              />
            ) : (
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2" data-testid="package-list">
                {data.packages.map((item) => (
                  <li
                    key={item.id}
                    className="space-y-1 rounded-[var(--radius-control)] border border-line bg-canvas p-3.5"
                    data-testid="package-item"
                  >
                    <p className="text-sm font-semibold text-ink">
                      {`${COPY.packageLabel} ${item.package_no}`}
                    </p>
                    <p className="text-xs tabular-nums text-muted">
                      {`${angka(item.totalQuantity)} ${COPY.packageUnit} · ${angka(item.lineCount)} ${COPY.packageLineUnit}`}
                    </p>
                    <p className="text-xs tabular-nums text-muted">
                      {tanggalJamWib(item.updated_at)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-ink">{COPY.packingChecksTitle}</h3>
            {data.packingChecks.length === 0 ? (
              <p className="text-sm text-muted">{COPY.packingChecksEmpty}</p>
            ) : (
              <ul className="space-y-2" data-testid="packing-check-list">
                {data.packingChecks.map((check) => {
                  const result = packingResultDisplay(check.result);
                  return (
                    <li
                      key={check.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-control)] border border-line bg-canvas p-3"
                    >
                      <Badge variant={result.variant}>{result.label}</Badge>
                      <span className="text-xs tabular-nums text-muted">
                        {`${COPY.packingCheckedAt}: ${tanggalJamWib(check.checked_at)}`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-ink">{COPY.shipmentsTitle}</h3>
            {data.shipments.length === 0 ? (
              <p className="text-sm text-muted">{COPY.shipmentsEmpty}</p>
            ) : (
              <ul className="space-y-3" data-testid="shipment-list">
                {data.shipments.map((shipment) => (
                  <li
                    key={shipment.id}
                    className="space-y-2 rounded-[var(--radius-control)] border border-line bg-canvas p-3.5"
                  >
                    <p className="text-sm font-semibold text-ink">
                      {shipmentMethodLabel(shipment.method)}
                    </p>
                    <dl className="grid grid-cols-1 gap-2 text-xs leading-5 sm:grid-cols-2">
                      <div>
                        <dt className="text-muted">{COPY.shipmentShippedAt}</dt>
                        <dd className="font-medium tabular-nums text-ink">
                          {tanggalJamWib(shipment.shipped_at)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted">{COPY.shipmentDeliveredAt}</dt>
                        <dd className="font-medium tabular-nums text-ink">
                          {shipment.delivered_at
                            ? tanggalJamWib(shipment.delivered_at)
                            : COPY.shipmentNotDelivered}
                        </dd>
                      </div>
                      {shipment.tracking_note ? (
                        <div>
                          <dt className="text-muted">{COPY.shipmentTracking}</dt>
                          <dd className="font-medium text-ink">{shipment.tracking_note}</dd>
                        </div>
                      ) : null}
                      {shipment.note ? (
                        <div>
                          <dt className="text-muted">{COPY.shipmentNote}</dt>
                          <dd className="font-medium text-ink">{shipment.note}</dd>
                        </div>
                      ) : null}
                    </dl>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </CardBody>
      </Card>
    </div>
  );
}

function RiwayatTab({ data }: { data: DetailData }) {
  return (
    <div className="space-y-4" data-testid="order-tabpanel-riwayat">
      <Card>
        <CardHeader title={COPY.historyTitle} description={COPY.historyDescription} />
        <CardBody>
          {data.historyEvents.length === 0 ? (
            <EmptyState
              title={COPY.historyEmptyTitle}
              description={COPY.historyEmptyDescription}
            />
          ) : (
            <ol className="space-y-3" data-testid="status-history-list">
              {data.historyEvents.map((event) => (
                <li
                  key={event.id}
                  className="space-y-2 rounded-[var(--radius-control)] border border-line bg-canvas p-3.5"
                  data-testid="status-history-item"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="text-muted">{COPY.historyColFrom}</span>
                      {event.from_status ? (
                        <StatusBadge status={event.from_status} />
                      ) : (
                        <Badge variant="neutral">{COPY.historyStartStatus}</Badge>
                      )}
                      <span className="text-muted">{COPY.historyColTo}</span>
                      <StatusBadge status={event.to_status} />
                    </div>
                    <p className="text-xs tabular-nums text-muted">
                      {tanggalJamWib(event.created_at)}
                    </p>
                  </div>
                  <dl className="grid grid-cols-1 gap-2 text-xs leading-5 sm:grid-cols-2">
                    <div>
                      <dt className="text-muted">{COPY.historyColActor}</dt>
                      <dd className="font-medium text-ink">{event.actorName}</dd>
                    </div>
                    {event.reason ? (
                      <div>
                        <dt className="text-muted">{COPY.historyColReason}</dt>
                        <dd className="font-medium text-ink">{event.reason}</dd>
                      </div>
                    ) : null}
                  </dl>
                </li>
              ))}
            </ol>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title={COPY.revisionsTitle}
          description={COPY.revisionsDescription}
        />
        <CardBody>
          {data.revisions.length === 0 ? (
            <EmptyState
              title={COPY.revisionsEmptyTitle}
              description={COPY.revisionsEmptyDescription}
            />
          ) : (
            <ul className="space-y-3" data-testid="order-revision-list">
              {data.revisions.map((revision) => (
                <li
                  key={revision.id}
                  className="space-y-2 rounded-[var(--radius-control)] border border-line bg-canvas p-3.5"
                  data-testid="order-revision-item"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="violet">
                        {`${COPY.revisionsVersionLabel} ${revision.version}`}
                      </Badge>
                      {revision.version === data.order.current_version ? (
                        <Badge variant="success">{COPY.revisionsCurrentBadge}</Badge>
                      ) : null}
                    </div>
                    <p className="text-xs tabular-nums text-muted">
                      {tanggalJamWib(revision.created_at)}
                    </p>
                  </div>
                  <p className="text-sm text-ink">
                    <span className="text-muted">{`${COPY.revisionsSummaryLabel}: `}</span>
                    {valueOrEmpty(revision.summary)}
                  </p>
                  <p className="text-xs text-muted">
                    {`${COPY.historyColActor}: ${revision.actorName}`}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}

async function PesananDetailContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<DetailSearchParams>;
}) {
  await requirePageRole(["admin", "pemilik"]);
  const { id } = await params;
  const query = await searchParams;
  const activeTab = resolveOrderDetailTab(query.tab);

  if (!isUuid(id)) {
    return (
      <DetailShell title={COPY.notFoundTitle} description={COPY.notFoundDescription} />
    );
  }

  const supabase = await createClient();
  const { data: order, error: orderError } = await supabase
    .from("orders")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (orderError) {
    return (
      <DetailShell title={COPY.notFoundTitle} description={COPY.loadErrorDescription}>
        <ErrorState title={COPY.loadErrorTitle} description={COPY.loadErrorDescription} />
      </DetailShell>
    );
  }

  if (!order) {
    return (
      <DetailShell title={COPY.notFoundTitle} description={COPY.notFoundDescription} />
    );
  }

  const [
    customerRes,
    itemsRes,
    paymentsRes,
    reservationsRes,
    stageLogsRes,
    packagesRes,
    packingChecksRes,
    shipmentsRes,
    historyRes,
    revisionsRes,
    categoriesRes,
  ] = await Promise.all([
    supabase.from("customers").select("id, name").eq("id", order.customer_id).maybeSingle(),
    supabase
      .from("order_items")
      .select("*")
      .eq("order_id", order.id)
      .order("line_no", { ascending: true }),
    supabase
      .from("payments")
      .select("*")
      .eq("order_id", order.id)
      .order("received_at", { ascending: false }),
    supabase
      .from("stock_reservations")
      .select("*")
      .eq("order_id", order.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("production_stage_logs")
      .select("*")
      .eq("order_id", order.id)
      .order("started_at", { ascending: true }),
    supabase
      .from("packages")
      .select("*")
      .eq("order_id", order.id)
      .order("package_no", { ascending: true }),
    supabase
      .from("packing_checks")
      .select("*")
      .eq("order_id", order.id)
      .order("checked_at", { ascending: false }),
    supabase
      .from("shipments")
      .select("*")
      .eq("order_id", order.id)
      .order("shipped_at", { ascending: false }),
    supabase
      .from("order_status_history")
      .select("*")
      .eq("order_id", order.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("order_revisions")
      .select("*")
      .eq("order_id", order.id)
      .order("version", { ascending: false }),
    supabase.from("product_categories").select("id, name"),
  ]);

  const waveOneError =
    customerRes.error ??
    itemsRes.error ??
    paymentsRes.error ??
    reservationsRes.error ??
    stageLogsRes.error ??
    packagesRes.error ??
    packingChecksRes.error ??
    shipmentsRes.error ??
    historyRes.error ??
    revisionsRes.error ??
    categoriesRes.error;

  if (waveOneError) {
    return (
      <DetailShell title={COPY.notFoundTitle} description={COPY.loadErrorDescription}>
        <ErrorState title={COPY.loadErrorTitle} description={COPY.loadErrorDescription} />
      </DetailShell>
    );
  }

  const items: OrderItemRow[] = itemsRes.data ?? [];
  const payments: PaymentRow[] = paymentsRes.data ?? [];
  const reservations: ReservationRow[] = reservationsRes.data ?? [];
  const stageLogs: StageLogRow[] = stageLogsRes.data ?? [];
  const rawPackages: PackageRow[] = packagesRes.data ?? [];
  const packingChecks: PackingCheckRow[] = packingChecksRes.data ?? [];
  const shipments: ShipmentRow[] = shipmentsRes.data ?? [];
  const history: HistoryRow[] = historyRes.data ?? [];
  const revisions: RevisionRow[] = revisionsRes.data ?? [];

  const categoryNameById = new Map(
    (categoriesRes.data ?? []).map((category) => [category.id, category.name]),
  );

  const productIds = Array.from(new Set(items.map((item) => item.product_id)));
  const materialIds = Array.from(
    new Set([
      ...items.map((item) => item.fabric_material_id),
      ...reservations.map((reservation) => reservation.material_id),
    ]),
  );
  const packageIds = rawPackages.map((pkg) => pkg.id);
  const actorIds = Array.from(
    new Set(
      [
        ...history.map((entry) => entry.actor_id),
        ...revisions.map((revision) => revision.created_by),
      ].filter((value): value is string => Boolean(value)),
    ),
  );

  const [productsRes, materialsRes, packageItemsRes, actorsRes] = await Promise.all([
    productIds.length > 0
      ? supabase.from("products").select("id, name, category_id").in("id", productIds)
      : Promise.resolve({ data: [], error: null }),
    materialIds.length > 0
      ? supabase.from("materials").select("id, name, unit").in("id", materialIds)
      : Promise.resolve({ data: [], error: null }),
    packageIds.length > 0
      ? supabase
          .from("package_items")
          .select("id, package_id, order_item_id, quantity")
          .in("package_id", packageIds)
      : Promise.resolve({ data: [], error: null }),
    actorIds.length > 0
      ? supabase.from("profiles").select("id, full_name").in("id", actorIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const waveTwoError =
    productsRes.error ?? materialsRes.error ?? packageItemsRes.error ?? actorsRes.error;

  if (waveTwoError) {
    return (
      <DetailShell title={COPY.notFoundTitle} description={COPY.loadErrorDescription}>
        <ErrorState title={COPY.loadErrorTitle} description={COPY.loadErrorDescription} />
      </DetailShell>
    );
  }

  const productById = new Map(
    (productsRes.data ?? []).map((product) => [product.id, product]),
  );
  const materialById = new Map(
    (materialsRes.data ?? []).map((material) => [material.id, material]),
  );
  const actorNameById = new Map(
    (actorsRes.data ?? []).map((actor) => [actor.id, actor.full_name]),
  );

  const orderItems: OrderItemView[] = items.map((item) => {
    const product = productById.get(item.product_id);
    return {
      id: item.id,
      line_no: item.line_no,
      product_name: product?.name ?? COPY.emptyValue,
      category_name: product ? (categoryNameById.get(product.category_id) ?? COPY.emptyValue) : COPY.emptyValue,
      size: item.size,
      recipient_label: item.recipient_label,
      size_note: item.size_note,
      quantity: Number(item.quantity),
      fabric_name: materialById.get(item.fabric_material_id)?.name ?? COPY.emptyValue,
      decorations: extractDecorationLines(item.spec),
    };
  });

  const packageSummary = new Map<string, { totalQuantity: number; lineCount: number }>();
  for (const packageItem of (packageItemsRes.data ?? []) as PackageItemRow[]) {
    const current = packageSummary.get(packageItem.package_id) ?? {
      totalQuantity: 0,
      lineCount: 0,
    };
    current.totalQuantity += Number(packageItem.quantity);
    current.lineCount += 1;
    packageSummary.set(packageItem.package_id, current);
  }

  const data: DetailData = {
    order,
    customerName: customerRes.data?.name ?? COPY.emptyValue,
    items: orderItems,
    totalQuantity: orderItems.reduce((sum, item) => sum + item.quantity, 0),
    payments,
    settledTotal: payments
      .filter((payment) => payment.status === "settled")
      .reduce((sum, payment) => sum + Number(payment.amount), 0),
    reservations: reservations.map((reservation) => {
      const material = materialById.get(reservation.material_id);
      return {
        ...reservation,
        materialName: material?.name ?? COPY.emptyValue,
        materialUnit: material?.unit ?? "",
      };
    }),
    stageLogs,
    packages: rawPackages.map((pkg) => ({
      ...pkg,
      totalQuantity: packageSummary.get(pkg.id)?.totalQuantity ?? 0,
      lineCount: packageSummary.get(pkg.id)?.lineCount ?? 0,
    })),
    packingChecks,
    shipments,
    historyEvents: history.map((entry) => ({
      ...entry,
      actorName: entry.actor_id
        ? (actorNameById.get(entry.actor_id) ?? COPY.actorUnknown)
        : COPY.actorUnknown,
    })),
    revisions: revisions.map((revision) => ({
      ...revision,
      actorName: revision.created_by
        ? (actorNameById.get(revision.created_by) ?? COPY.actorUnknown)
        : COPY.actorUnknown,
    })),
  };

  return (
    <div className="space-y-5" data-testid="order-detail-page">
      <PageBanner
        eyebrow={COPY.eyebrow}
        title={order.order_number}
        description={`${data.customerName} · ${angka(data.totalQuantity)} ${COPY.descriptionPiece} · ${angka(orderItems.length)} ${COPY.descriptionLine} · ${COPY.fieldDeadline} ${tanggalWib(order.deadline)}`}
        highlightLabel={COPY.highlightLabel}
        highlightValue={rupiah(Number(order.agreed_total))}
        action={
          <>
            <Link
              href="/pesanan"
              className={buttonVariants({ variant: "secondary" })}
              data-testid="back-to-orders"
            >
              {COPY.backToList}
            </Link>
            <Link
              href={`/pesanan/${order.id}/spk`}
              className={buttonVariants({ variant: "primary" })}
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>{COPY.printSpk}</span>
            </Link>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-1.5" data-testid="order-status-badges">
        <StatusBadge status={order.status} />
        {order.material_hold ? (
          <StatusBadge kind="material_hold" eta={order.material_hold_eta} />
        ) : null}
        {order.on_hold ? (
          <StatusBadge kind="on_hold" reason={order.hold_reason} />
        ) : null}
      </div>

      <TabNavigation orderId={order.id} activeTab={activeTab} />

      {activeTab === "ringkasan" ? <RingkasanTab data={data} orderId={order.id} /> : null}
      {activeTab === "item" ? <ItemTab data={data} /> : null}
      {activeTab === "stok" ? <StokTab data={data} /> : null}
      {activeTab === "pembayaran" ? <PembayaranTab data={data} /> : null}
      {activeTab === "produksi" ? <ProduksiTab data={data} /> : null}
      {activeTab === "pengemasan" ? <PengemasanTab data={data} /> : null}
      {activeTab === "riwayat" ? <RiwayatTab data={data} /> : null}
    </div>
  );
}

export default function PesananDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<DetailSearchParams>;
}) {
  return (
    <Suspense fallback={<SkeletonCard rows={8} label={COPY.loadingLabel} />}>
      <PesananDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
