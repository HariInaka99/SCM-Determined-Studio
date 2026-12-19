"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { z } from "zod";
import {
  AlertCircle,
  ChevronDown,
  Info,
  Plus,
  Save,
  Search,
  Trash2,
  UserPlus,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { useDraft } from "@/lib/hooks/use-draft";
import { buildMatrixItems, groupOrderItems, totalPotong } from "@/lib/domain/items";
import { angka, parseAngkaId, rupiah, tanggalJamWib } from "@/lib/format";
import { ERROR_MESSAGES, MESSAGES } from "@/lib/messages";
import {
  DECORATION_TECHNIQUES,
  DECORATION_TECHNIQUE_LABELS,
  ORDER_ITEMS_MAX,
  SPECIAL_SIZE,
  createOrderSchema,
  validateOrderItemsAgainstCatalog,
  wibDateString,
  type DecorationTechnique,
  type OrderCatalog,
  type OrderItemInput,
} from "@/lib/validation/order";
import {
  searchCustomersAction,
  quickCreateCustomerAction,
} from "@/app/(app)/master/pelanggan/actions";
import { createDraftOrderAction } from "@/app/(app)/pesanan/baru/actions";

const COPY = MESSAGES.orders;
const VALIDATION_COPY = COPY.validation;

const CONTROL_CLASS =
  "min-h-12 w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3.5 py-2.5 text-base text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700 disabled:cursor-not-allowed disabled:bg-steel-50 disabled:text-muted";

const TECHNIQUE_OPTIONS = DECORATION_TECHNIQUES.map((technique) => ({
  value: technique,
  label: DECORATION_TECHNIQUE_LABELS[technique],
}));

const MATRIX_TECHNIQUE_OPTIONS = [
  { value: "", label: COPY.matrixDecorationTechniqueNone },
  ...TECHNIQUE_OPTIONS,
];

const CATALOG_ERROR_FIELD: Record<string, string> = {
  [ERROR_MESSAGES["INVALID_ITEM:SIZE_NOTE"]]: "size_note",
  [ERROR_MESSAGES["INVALID_ITEM:PERSONALIZATION"]]: "recipient_label",
  [ERROR_MESSAGES["INVALID_ITEM:SIZE"]]: "size",
  [ERROR_MESSAGES["INVALID_ITEM:PRODUCT"]]: "product_id",
  [ERROR_MESSAGES["INVALID_ITEM:FABRIC"]]: "fabric_material_id",
};

const decorationDraftSchema = z.object({
  technique: z.enum(DECORATION_TECHNIQUES),
  position: z.string(),
  text: z.string(),
  colors: z.string(),
  note: z.string(),
});

const itemDraftSchema = z.object({
  rowId: z.string().min(1),
  product_id: z.string(),
  size: z.string(),
  quantity: z.string(),
  fabric_material_id: z.string(),
  recipient_label: z.string(),
  size_note: z.string(),
  decorations: z.array(decorationDraftSchema),
});

const matrixDraftSchema = z.object({
  open: z.boolean(),
  product_id: z.string(),
  fabric_material_id: z.string(),
  quantities: z.record(z.string(), z.string()),
  khusus_quantity: z.string(),
  khusus_note: z.string(),
  decoration: z.object({
    technique: z.enum(DECORATION_TECHNIQUES).nullable(),
    position: z.string(),
    text: z.string(),
    colors: z.string(),
    note: z.string(),
  }),
});

const orderFormDraftSchema = z.object({
  customer_id: z.string(),
  customer_name: z.string(),
  deadline: z.string(),
  agreed_total: z.string(),
  chat_summary: z.string(),
  production_notes: z.string(),
  notes: z.string(),
  items: z.array(itemDraftSchema),
  matrix: matrixDraftSchema,
});

type DecorationDraft = z.infer<typeof decorationDraftSchema>;
type ItemDraft = z.infer<typeof itemDraftSchema>;
type MatrixDraft = z.infer<typeof matrixDraftSchema>;
type OrderFormDraft = z.infer<typeof orderFormDraftSchema>;

type RowFieldErrors = Record<number, Record<string, string>>;

export type OrderFormCustomer = {
  id: string;
  name: string;
};

export type OrderFormFabric = {
  id: string;
  name: string;
  unit: string;
};

export type OrderFormProps = {
  userId: string;
  catalog: OrderCatalog;
  fabrics: OrderFormFabric[];
  initialCustomers: OrderFormCustomer[];
};

const EMPTY_MATRIX: MatrixDraft = {
  open: false,
  product_id: "",
  fabric_material_id: "",
  quantities: {},
  khusus_quantity: "",
  khusus_note: "",
  decoration: {
    technique: null,
    position: "",
    text: "",
    colors: "",
    note: "",
  },
};

const INITIAL_DRAFT: OrderFormDraft = {
  customer_id: "",
  customer_name: "",
  deadline: "",
  agreed_total: "",
  chat_summary: "",
  production_notes: "",
  notes: "",
  items: [],
  matrix: EMPTY_MATRIX,
};

function newRowId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `baris-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createEmptyItem(rowId: string): ItemDraft {
  return {
    rowId,
    product_id: "",
    size: "",
    quantity: "",
    fabric_material_id: "",
    recipient_label: "",
    size_note: "",
    decorations: [],
  };
}

function parseQuantityInput(raw: string): number {
  const trimmed = raw.trim().replace(",", ".");
  if (!trimmed) return Number.NaN;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : Number.NaN;
}

function displayQuantity(raw: string): number {
  const value = parseQuantityInput(raw);
  return Number.isFinite(value) && value > 0 ? Math.trunc(value) : 0;
}

function toRawSubmission(draft: OrderFormDraft) {
  const agreedTotal = parseAngkaId(draft.agreed_total);
  return {
    customer_id: draft.customer_id,
    deadline: draft.deadline,
    agreed_total: agreedTotal === null ? Number.NaN : agreedTotal,
    chat_summary: draft.chat_summary,
    production_notes: draft.production_notes,
    notes: draft.notes,
    items: draft.items.map((item) => ({
      product_id: item.product_id,
      size: item.size,
      quantity: parseQuantityInput(item.quantity),
      fabric_material_id: item.fabric_material_id,
      recipient_label: item.recipient_label,
      size_note: item.size_note,
      spec: {
        decorations: item.decorations.map((decoration) => ({
          technique: decoration.technique,
          position: decoration.position,
          text: decoration.text,
          colors: decoration.colors,
          note: decoration.note,
        })),
      },
    })),
  };
}

function collectValidationErrors(issues: Array<{ path: PropertyKey[]; message: string }>) {
  const fieldErrors: Record<string, string> = {};
  const rowErrors: Record<number, string> = {};
  const rowFieldErrors: RowFieldErrors = {};

  for (const issue of issues) {
    const [first, second, third] = issue.path;
    if (first === "items" && typeof second === "number") {
      if (!rowErrors[second]) rowErrors[second] = issue.message;
      if (typeof third === "string") {
        const existing = rowFieldErrors[second] ?? {};
        if (!existing[third]) existing[third] = issue.message;
        rowFieldErrors[second] = existing;
      }
      continue;
    }
    const key = String(first ?? "form");
    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
  }

  return { fieldErrors, rowErrors, rowFieldErrors };
}

export function OrderForm({ userId, catalog, fabrics, initialCustomers }: OrderFormProps) {
  const { notify } = useToast();
  const [isPending, startTransition] = useTransition();
  const [isQuickPending, startQuickTransition] = useTransition();

  const {
    value: draft,
    setValue,
    pendingDraft,
    status: draftStatus,
    savedAt,
    restoreDraft,
    discardDraft,
    clearDraft,
  } = useDraft({
    key: `order-baru:${userId}`,
    schema: orderFormDraftSchema,
    initial: INITIAL_DRAFT,
  });

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [rowErrors, setRowErrors] = useState<Record<number, string>>({});
  const [rowFieldErrors, setRowFieldErrors] = useState<RowFieldErrors>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [matrixError, setMatrixError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ orderId: string; orderNumber: string } | null>(null);

  const [customerQuery, setCustomerQuery] = useState("");
  const [customerRows, setCustomerRows] = useState<OrderFormCustomer[]>(initialCustomers);
  const [customerSearching, setCustomerSearching] = useState(false);
  const [customerSearchError, setCustomerSearchError] = useState<string | null>(null);

  const [quickOpen, setQuickOpen] = useState(false);
  const [quickName, setQuickName] = useState("");
  const [quickError, setQuickError] = useState<string | null>(null);

  const categoryById = useMemo(
    () => new Map(catalog.categories.map((category) => [category.id, category])),
    [catalog.categories],
  );
  const productById = useMemo(
    () => new Map(catalog.products.map((product) => [product.id, product])),
    [catalog.products],
  );

  const productOptions = useMemo(
    () =>
      catalog.products
        .filter((product) => product.is_active)
        .filter((product) => {
          const category = categoryById.get(product.category_id);
          return Boolean(category?.is_active);
        })
        .map((product) => ({ value: product.id, label: product.name })),
    [catalog.products, categoryById],
  );

  const massalProductOptions = useMemo(
    () =>
      productOptions.filter((option) => {
        const product = productById.get(option.value);
        const category = product ? categoryById.get(product.category_id) : undefined;
        return Boolean(category && !category.supports_personalization);
      }),
    [productOptions, productById, categoryById],
  );

  const fabricOptions = useMemo(
    () => fabrics.map((fabric) => ({ value: fabric.id, label: `${fabric.name} (${fabric.unit})` })),
    [fabrics],
  );

  const visibleCustomers = useMemo(() => {
    if (!draft.customer_id) return customerRows;
    if (customerRows.some((customer) => customer.id === draft.customer_id)) return customerRows;
    return [
      {
        id: draft.customer_id,
        name: draft.customer_name || COPY.customerSelectFallback,
      },
      ...customerRows,
    ];
  }, [customerRows, draft.customer_id, draft.customer_name]);

  useEffect(() => {
    const trimmed = customerQuery.trim();
    if (!trimmed) return;

    let cancelled = false;
    const timer = setTimeout(() => {
      setCustomerSearching(true);
      void searchCustomersAction({ q: trimmed, status: "active" }).then((result) => {
        if (cancelled) return;
        setCustomerSearching(false);
        if (!result.ok) {
          setCustomerSearchError(result.message);
          return;
        }
        setCustomerSearchError(null);
        setCustomerRows(
          result.rows.map((customer) => ({ id: customer.id, name: customer.name })),
        );
      });
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [customerQuery]);

  function updateField<K extends keyof OrderFormDraft>(key: K, value: OrderFormDraft[K]) {
    setValue((previous) => ({ ...previous, [key]: value }));
    setFieldErrors((previous) => {
      const keyName = String(key);
      if (!previous[keyName]) return previous;
      const next = { ...previous };
      delete next[keyName];
      return next;
    });
  }

  function updateItem(rowId: string, updater: (item: ItemDraft) => ItemDraft) {
    setValue((previous) => ({
      ...previous,
      items: previous.items.map((item) => (item.rowId === rowId ? updater(item) : item)),
    }));
    setRowErrors({});
    setRowFieldErrors({});
  }

  function updateMatrix(patch: Partial<MatrixDraft>) {
    setValue((previous) => ({ ...previous, matrix: { ...previous.matrix, ...patch } }));
    setMatrixError(null);
  }

  function updateMatrixDecoration(patch: Partial<MatrixDraft["decoration"]>) {
    setValue((previous) => ({
      ...previous,
      matrix: {
        ...previous.matrix,
        decoration: { ...previous.matrix.decoration, ...patch },
      },
    }));
    setMatrixError(null);
  }

  function handleCustomerQueryChange(value: string) {
    setCustomerQuery(value);
    if (!value.trim()) {
      setCustomerRows(initialCustomers);
      setCustomerSearchError(null);
      setCustomerSearching(false);
    }
  }

  function handleSelectCustomer(customerId: string) {
    const customer = visibleCustomers.find((row) => row.id === customerId);
    setValue((previous) => ({
      ...previous,
      customer_id: customerId,
      customer_name: customer?.name ?? previous.customer_name,
    }));
    setFieldErrors((previous) => {
      if (!previous.customer_id) return previous;
      const next = { ...previous };
      delete next.customer_id;
      return next;
    });
  }

  function handleQuickCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setQuickError(null);
    const name = quickName.trim();
    if (!name) {
      setQuickError(COPY.quickAddError);
      return;
    }

    startQuickTransition(async () => {
      const result = await quickCreateCustomerAction({ name });
      if (!result.ok || !result.customerId) {
        setQuickError(result.ok ? COPY.quickAddError : (result.fieldErrors?.name ?? result.message));
        return;
      }
      const customer: OrderFormCustomer = { id: result.customerId, name };
      setCustomerRows((previous) => [
        customer,
        ...previous.filter((row) => row.id !== customer.id),
      ]);
      setCustomerQuery("");
      setValue((previous) => ({
        ...previous,
        customer_id: customer.id,
        customer_name: customer.name,
      }));
      setFieldErrors((previous) => {
        if (!previous.customer_id) return previous;
        const next = { ...previous };
        delete next.customer_id;
        return next;
      });
      setQuickOpen(false);
      setQuickName("");
      notify({
        variant: "success",
        title: COPY.quickAddSuccessTitle,
        description: result.message,
      });
    });
  }

  function addRow() {
    if (draft.items.length >= ORDER_ITEMS_MAX) return;
    setValue((previous) => ({
      ...previous,
      items: [...previous.items, createEmptyItem(newRowId())],
    }));
  }

  function removeRow(rowId: string) {
    setValue((previous) => ({
      ...previous,
      items: previous.items.filter((item) => item.rowId !== rowId),
    }));
    setRowErrors({});
    setRowFieldErrors({});
  }

  function handleProductChange(rowId: string, productId: string) {
    const product = productById.get(productId);
    const category = product ? categoryById.get(product.category_id) : undefined;
    updateItem(rowId, (item) => ({
      ...item,
      product_id: productId,
      size: "",
      size_note: "",
      recipient_label: category?.supports_personalization ? item.recipient_label : "",
    }));
  }

  function handleSizeChange(rowId: string, size: string) {
    updateItem(rowId, (item) => ({
      ...item,
      size,
      size_note: size === SPECIAL_SIZE ? item.size_note : "",
    }));
  }

  function addDecoration(rowId: string) {
    updateItem(rowId, (item) => ({
      ...item,
      decorations: [
        ...item.decorations,
        { technique: "plastisol", position: "", text: "", colors: "", note: "" },
      ],
    }));
  }

  function updateDecoration(
    rowId: string,
    decorationIndex: number,
    patch: Partial<DecorationDraft>,
  ) {
    updateItem(rowId, (item) => ({
      ...item,
      decorations: item.decorations.map((decoration, index) =>
        index === decorationIndex ? { ...decoration, ...patch } : decoration,
      ),
    }));
  }

  function removeDecoration(rowId: string, decorationIndex: number) {
    updateItem(rowId, (item) => ({
      ...item,
      decorations: item.decorations.filter((_, index) => index !== decorationIndex),
    }));
  }

  function handleMatrixAdd() {
    const matrix = draft.matrix;
    const product = productById.get(matrix.product_id);
    if (!product) {
      setMatrixError(COPY.matrixErrorProduct);
      return;
    }
    if (!matrix.fabric_material_id) {
      setMatrixError(COPY.matrixErrorFabric);
      return;
    }

    const category = categoryById.get(product.category_id);
    const khususQuantity = parseQuantityInput(matrix.khusus_quantity);
    const hasKhusus = Number.isFinite(khususQuantity) && khususQuantity > 0;
    if (hasKhusus && !matrix.khusus_note.trim()) {
      setMatrixError(COPY.matrixErrorKhususNote);
      return;
    }

    const technique = matrix.decoration.technique;
    const builtRows = buildMatrixItems({
      productId: product.id,
      fabricMaterialId: matrix.fabric_material_id,
      sizeOrder: category?.size_options ?? [],
      quantities: matrix.quantities,
      khususQuantity: matrix.khusus_quantity,
      khususNote: matrix.khusus_note,
      decorations: technique
        ? [
            {
              technique,
              position: matrix.decoration.position,
              text: matrix.decoration.text,
              colors: matrix.decoration.colors,
              note: matrix.decoration.note,
            },
          ]
        : [],
    });

    if (builtRows.length === 0) {
      setMatrixError(COPY.matrixNoQuantity);
      return;
    }

    if (draft.items.length + builtRows.length > ORDER_ITEMS_MAX) {
      setMatrixError(ERROR_MESSAGES["INVALID_ITEM:TOO_MANY"]);
      return;
    }

    const newItems: ItemDraft[] = builtRows.map((row) => ({
      rowId: newRowId(),
      product_id: row.product_id,
      size: row.size,
      quantity: String(row.quantity),
      fabric_material_id: row.fabric_material_id,
      recipient_label: row.recipient_label ?? "",
      size_note: row.size_note ?? "",
      decorations: (row.spec.decorations ?? []).map((decoration) => ({
        technique: decoration.technique,
        position: decoration.position ?? "",
        text: decoration.text ?? "",
        colors: decoration.colors ?? "",
        note: decoration.note ?? "",
      })),
    }));

    setValue((previous) => ({
      ...previous,
      items: [...previous.items, ...newItems],
      matrix: {
        ...previous.matrix,
        quantities: {},
        khusus_quantity: "",
        khusus_note: "",
        decoration: { ...EMPTY_MATRIX.decoration },
      },
    }));
    setRowErrors({});
    setRowFieldErrors({});
    setMatrixError(null);
    notify({
      variant: "success",
      title: COPY.matrixAddedTitle,
      description: COPY.matrixAddedDescription,
    });
  }

  const totalQuantity = totalPotong(
    draft.items.map((item) => ({ quantity: displayQuantity(item.quantity) })),
  );

  const groupedItems = useMemo(() => {
    const summaryInputs: OrderItemInput[] = draft.items.map((item) => ({
      product_id: item.product_id,
      size: item.size,
      quantity: displayQuantity(item.quantity),
      fabric_material_id: item.fabric_material_id,
      recipient_label: item.recipient_label,
      size_note: item.size_note,
      spec: { decorations: [] },
    }));
    return groupOrderItems(summaryInputs).filter(
      (group) => productById.has(group.product_id) && group.totalQuantity > 0,
    );
  }, [draft.items, productById]);

  const agreedTotalPreview = parseAngkaId(draft.agreed_total);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setActionError(null);
    setFieldErrors({});
    setRowErrors({});
    setRowFieldErrors({});

    const customErrors: Record<string, string> = {};
    if (!draft.customer_id) customErrors.customer_id = VALIDATION_COPY.customerRequired;
    if (!draft.deadline) customErrors.deadline = VALIDATION_COPY.deadlineRequired;
    if (!draft.agreed_total.trim()) {
      customErrors.agreed_total = VALIDATION_COPY.priceRequired;
    } else if (agreedTotalPreview === null) {
      customErrors.agreed_total = ERROR_MESSAGES.INVALID_PRICE;
    }
    if (draft.items.length === 0) customErrors.items = VALIDATION_COPY.itemsRequired;

    const parsed = createOrderSchema.safeParse(toRawSubmission(draft));
    if (!parsed.success) {
      const collected = collectValidationErrors(parsed.error.issues);
      setFieldErrors({ ...collected.fieldErrors, ...customErrors });
      setRowErrors(collected.rowErrors);
      setRowFieldErrors(collected.rowFieldErrors);
      notify({ variant: "error", title: COPY.saveErrorTitle, description: COPY.validationError });
      return;
    }

    const nextFieldErrors = { ...customErrors };
    const nextRowErrors: Record<number, string> = {};
    const nextRowFieldErrors: RowFieldErrors = {};
    const catalogErrors = validateOrderItemsAgainstCatalog(parsed.data.items, catalog);
    for (const [indexKey, message] of Object.entries(catalogErrors)) {
      const index = Number(indexKey);
      if (!nextRowErrors[index]) nextRowErrors[index] = message;
      const field = CATALOG_ERROR_FIELD[message];
      if (field) {
        const existing = nextRowFieldErrors[index] ?? {};
        if (!existing[field]) existing[field] = message;
        nextRowFieldErrors[index] = existing;
      }
    }

    if (
      Object.keys(nextFieldErrors).length > 0 ||
      Object.keys(nextRowErrors).length > 0
    ) {
      setFieldErrors(nextFieldErrors);
      setRowErrors(nextRowErrors);
      setRowFieldErrors(nextRowFieldErrors);
      notify({ variant: "error", title: COPY.saveErrorTitle, description: COPY.validationError });
      return;
    }

    startTransition(async () => {
      const result = await createDraftOrderAction(parsed.data);
      if (!result.ok) {
        setActionError(result.message);
        if (result.fieldErrors) setFieldErrors(result.fieldErrors);
        if (result.rowErrors) setRowErrors(result.rowErrors);
        notify({ variant: "error", title: COPY.saveErrorTitle, description: result.message });
        return;
      }

      setValue(INITIAL_DRAFT);
      clearDraft();
      setCustomerQuery("");
      setCustomerRows(initialCustomers);
      setCreated({ orderId: result.orderId, orderNumber: result.orderNumber });
      notify({
        variant: "success",
        title: COPY.createdToastTitle,
        description: result.orderNumber,
      });
    });
  }

  function handleCreateAnother() {
    setCreated(null);
    setFieldErrors({});
    setRowErrors({});
    setRowFieldErrors({});
    setActionError(null);
    setMatrixError(null);
  }

  if (created) {
    return (
      <Card data-testid="order-created-card">
        <CardHeader title={COPY.createdTitle} description={COPY.createdDescription} />
        <CardBody className="space-y-4">
          <div className="rounded-[var(--radius-control)] border border-violet-200 bg-violet-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">
              {COPY.orderNumberLabel}
            </p>
            <p
              className="mt-1 text-2xl font-semibold tabular-nums text-ink"
              data-testid="created-order-number"
            >
              {created.orderNumber}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/pesanan/${created.orderId}`}
              className={buttonVariants({ variant: "primary" })}
            >
              {COPY.viewDetail}
            </Link>
            <Button type="button" variant="secondary" onClick={handleCreateAnother}>
              {COPY.createAnother}
            </Button>
          </div>
        </CardBody>
      </Card>
    );
  }

  const draftStatusText =
    draftStatus === "pending"
      ? COPY.draftPending
      : draftStatus === "saved"
        ? savedAt
          ? `${COPY.draftSaved} ${tanggalJamWib(savedAt)}`
          : COPY.draftSaved
        : draftStatus === "unavailable"
          ? COPY.draftUnavailable
          : "";

  const hasErrors =
    Object.keys(fieldErrors).length > 0 ||
    Object.keys(rowErrors).length > 0 ||
    Boolean(actionError);
  const sortedRowErrors = Object.entries(rowErrors).sort(
    ([left], [right]) => Number(left) - Number(right),
  );

  return (
    <div className="space-y-5" data-testid="order-form-wrapper">
      {pendingDraft ? (
        <Card data-testid="draft-banner" className="border-violet-200">
          <CardBody className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-violet-100 text-violet-700">
                <Info className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-ink">{COPY.draftFoundTitle}</p>
                <p className="text-xs leading-5 text-muted">{COPY.draftFoundDescription}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="primary"
                data-testid="restore-draft-button"
                onClick={() => {
                  restoreDraft();
                  setFieldErrors({});
                  setRowErrors({});
                  setRowFieldErrors({});
                  setActionError(null);
                  notify({ variant: "success", title: COPY.draftRestored });
                }}
              >
                {COPY.restoreDraft}
              </Button>
              <Button
                type="button"
                variant="secondary"
                data-testid="discard-draft-button"
                onClick={() => {
                  discardDraft();
                  notify({ variant: "success", title: COPY.draftDiscarded });
                }}
              >
                {COPY.discardDraft}
              </Button>
            </div>
          </CardBody>
        </Card>
      ) : null}

      <form className="space-y-5" onSubmit={handleSubmit} noValidate data-testid="order-form">
        <p className="min-h-4 text-xs text-muted" data-testid="draft-status" aria-live="polite">
          {draftStatusText}
        </p>

        {hasErrors ? (
          <div
            role="alert"
            data-testid="order-error-summary"
            className="flex items-start gap-2 rounded-[var(--radius-card)] border border-warning-fg/30 bg-warning-bg px-4 py-3 text-sm text-warning-fg"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold">{COPY.summaryErrorTitle}</p>
              {actionError ? <p>{actionError}</p> : null}
              {!actionError && Object.keys(fieldErrors).length > 0 ? (
                <p>{COPY.validationError}</p>
              ) : null}
              {sortedRowErrors.length > 0 ? (
                <ul className="list-inside list-disc space-y-0.5 text-xs leading-5">
                  {sortedRowErrors.map(([index, message]) => (
                    <li key={index}>
                      {`${COPY.rowTitle} ${Number(index) + 1}: ${message}`}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>
        ) : null}

        <Card>
          <CardHeader title={COPY.customerSectionTitle} />
          <CardBody className="space-y-4">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <label
                  htmlFor="order-customer-search"
                  className="block text-sm font-semibold leading-5 text-ink"
                >
                  {COPY.customerSearchLabel}
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
                    aria-hidden="true"
                  />
                  <input
                    id="order-customer-search"
                    type="search"
                    value={customerQuery}
                    onChange={(event) => handleCustomerQueryChange(event.target.value)}
                    placeholder={COPY.customerSearchPlaceholder}
                    className={`${CONTROL_CLASS} pl-10 text-sm`}
                    data-testid="customer-search-input"
                  />
                </div>
                {customerSearching ? (
                  <p className="text-xs text-muted" aria-live="polite">
                    {COPY.customerSearchingButton}
                  </p>
                ) : null}
                {customerSearchError ? (
                  <p role="alert" className="text-xs font-medium text-danger-fg">
                    {customerSearchError}
                  </p>
                ) : null}
                {!customerSearching &&
                !customerSearchError &&
                customerQuery.trim() &&
                customerRows.length === 0 ? (
                  <p className="text-xs leading-5 text-muted">{COPY.customerSearchEmpty}</p>
                ) : null}
                {customerRows.length === 0 ? (
                  <p className="text-xs leading-5 text-muted">{COPY.noCustomersHint}</p>
                ) : null}
              </div>

              <div className="flex flex-col gap-2">
                <Field.Select
                  id="order-customer"
                  name="customer_id"
                  label={COPY.customerSelectLabel}
                  required
                  options={visibleCustomers.map((customer) => ({
                    value: customer.id,
                    label: customer.name,
                  }))}
                  placeholder={COPY.customerSelectPlaceholder}
                  value={draft.customer_id}
                  onChange={(event) => handleSelectCustomer(event.target.value)}
                  error={fieldErrors.customer_id}
                  disabled={isPending}
                  data-testid="customer-select"
                />
              </div>
            </div>

            <div>
              <Button
                type="button"
                variant="secondary"
                data-testid="quick-add-customer-button"
                onClick={() => {
                  setQuickError(null);
                  setQuickOpen(true);
                }}
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                <span>{COPY.quickAddButton}</span>
              </Button>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title={COPY.scheduleSectionTitle} />
          <CardBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field.Text
              id="order-deadline"
              name="deadline"
              type="date"
              label={COPY.deadlineLabel}
              required
              min={wibDateString()}
              value={draft.deadline}
              onChange={(event) => updateField("deadline", event.target.value)}
              hint={COPY.deadlineHint}
              error={fieldErrors.deadline}
              disabled={isPending}
              data-testid="deadline-input"
            />
            <Field.Text
              id="order-agreed-total"
              name="agreed_total"
              label={COPY.agreedTotalLabel}
              required
              inputMode="decimal"
              value={draft.agreed_total}
              onChange={(event) => updateField("agreed_total", event.target.value)}
              placeholder={COPY.agreedTotalPlaceholder}
              hint={
                agreedTotalPreview !== null
                  ? `${COPY.agreedTotalHintPrefix} ${rupiah(agreedTotalPreview)}`
                  : COPY.agreedTotalEmptyHint
              }
              error={fieldErrors.agreed_total}
              disabled={isPending}
              data-testid="agreed-total-input"
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title={COPY.notesSectionTitle} />
          <CardBody className="space-y-4">
            <Field.Textarea
              id="order-chat-summary"
              name="chat_summary"
              label={COPY.chatSummaryLabel}
              value={draft.chat_summary}
              onChange={(event) => updateField("chat_summary", event.target.value)}
              placeholder={COPY.chatSummaryPlaceholder}
              hint={COPY.chatSummaryHint}
              error={fieldErrors.chat_summary}
              maxLength={2000}
              rows={3}
              disabled={isPending}
              data-testid="chat-summary-input"
            />
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Field.Textarea
                id="order-production-notes"
                name="production_notes"
                label={COPY.productionNotesLabel}
                value={draft.production_notes}
                onChange={(event) => updateField("production_notes", event.target.value)}
                placeholder={COPY.productionNotesPlaceholder}
                hint={COPY.productionNotesHint}
                error={fieldErrors.production_notes}
                maxLength={2000}
                rows={3}
                disabled={isPending}
                data-testid="production-notes-input"
              />
              <Field.Textarea
                id="order-internal-notes"
                name="notes"
                label={COPY.internalNotesLabel}
                value={draft.notes}
                onChange={(event) => updateField("notes", event.target.value)}
                placeholder={COPY.internalNotesPlaceholder}
                hint={COPY.internalNotesHint}
                error={fieldErrors.notes}
                maxLength={2000}
                rows={3}
                disabled={isPending}
                data-testid="internal-notes-input"
              />
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title={COPY.itemsSectionTitle}
            description={COPY.itemsSectionDescription}
            action={
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={addRow}
                  disabled={isPending || draft.items.length >= ORDER_ITEMS_MAX}
                  data-testid="add-item-row"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>{COPY.addRow}</span>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  aria-expanded={draft.matrix.open}
                  aria-controls="matrix-panel"
                  onClick={() => updateMatrix({ open: !draft.matrix.open })}
                  data-testid="matrix-toggle"
                >
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${draft.matrix.open ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  />
                  <span>{COPY.matrixToggle}</span>
                </Button>
              </div>
            }
          />
          <CardBody className="space-y-4">
            {draft.matrix.open ? (
              <section
                id="matrix-panel"
                aria-label={COPY.matrixTitle}
                className="space-y-4 rounded-[var(--radius-control)] border border-violet-200 bg-violet-50 p-3.5"
                data-testid="matrix-panel"
              >
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-ink">{COPY.matrixTitle}</h3>
                  <p className="text-xs leading-5 text-muted">{COPY.matrixOpenHint}</p>
                </div>

                {massalProductOptions.length === 0 ? (
                  <p
                    role="alert"
                    className="rounded-[var(--radius-control)] border border-warning-fg/30 bg-warning-bg px-3.5 py-3 text-xs leading-5 text-warning-fg"
                  >
                    {COPY.matrixNoMassalProducts}
                  </p>
                ) : (
                  <>
                    <p className="text-xs leading-5 text-muted">{COPY.matrixOnlyMassal}</p>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <Field.Select
                        id="matrix-product"
                        label={COPY.matrixProductLabel}
                        options={massalProductOptions}
                        placeholder={COPY.matrixProductPlaceholder}
                        value={draft.matrix.product_id}
                        onChange={(event) => {
                          setValue((previous) => ({
                            ...previous,
                            matrix: {
                              ...previous.matrix,
                              product_id: event.target.value,
                              quantities: {},
                              khusus_quantity: "",
                              khusus_note: "",
                            },
                          }));
                          setMatrixError(null);
                        }}
                        disabled={isPending}
                      />
                      <Field.Select
                        id="matrix-fabric"
                        label={COPY.matrixFabricLabel}
                        options={fabricOptions}
                        placeholder={COPY.matrixFabricPlaceholder}
                        value={draft.matrix.fabric_material_id}
                        onChange={(event) =>
                          updateMatrix({ fabric_material_id: event.target.value })
                        }
                        disabled={isPending}
                      />
                    </div>

                    {draft.matrix.product_id ? (
                      <div className="space-y-2">
                        <p className="text-sm font-semibold text-ink">{COPY.matrixQuantityLabel}</p>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                          {(categoryById.get(
                            productById.get(draft.matrix.product_id)?.category_id ?? "",
                          )?.size_options ?? []).map((size) => (
                            <div key={size} className="space-y-1">
                              <label
                                htmlFor={`matrix-qty-${size}`}
                                className="block text-xs font-semibold text-ink"
                              >
                                {size}
                              </label>
                              <input
                                id={`matrix-qty-${size}`}
                                type="text"
                                inputMode="numeric"
                                value={draft.matrix.quantities[size] ?? ""}
                                onChange={(event) =>
                                  updateMatrix({
                                    quantities: {
                                      ...draft.matrix.quantities,
                                      [size]: event.target.value,
                                    },
                                  })
                                }
                                placeholder="0"
                                className={`${CONTROL_CLASS} py-2 text-sm tabular-nums`}
                                disabled={isPending}
                                data-testid={`matrix-qty-${size}`}
                              />
                            </div>
                          ))}
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <Field.Text
                            id="matrix-khusus-qty"
                            label={`${SPECIAL_SIZE} — ${COPY.matrixQuantityLabel}`}
                            inputMode="numeric"
                            value={draft.matrix.khusus_quantity}
                            onChange={(event) =>
                              updateMatrix({ khusus_quantity: event.target.value })
                            }
                            placeholder="0"
                            disabled={isPending}
                          />
                          <Field.Text
                            id="matrix-khusus-note"
                            label={COPY.matrixKhususNoteLabel}
                            value={draft.matrix.khusus_note}
                            onChange={(event) => updateMatrix({ khusus_note: event.target.value })}
                            placeholder={COPY.sizeNotePlaceholder}
                            disabled={isPending}
                          />
                        </div>
                      </div>
                    ) : null}

                    <div className="space-y-3 rounded-[var(--radius-control)] border border-line bg-surface p-3.5">
                      <Field.Select
                        id="matrix-decoration-technique"
                        label={COPY.matrixDecorationTechniqueLabel}
                        options={MATRIX_TECHNIQUE_OPTIONS}
                        value={draft.matrix.decoration.technique ?? ""}
                        onChange={(event) => {
                          const next = event.target.value;
                          if (!next) {
                            updateMatrixDecoration({
                              technique: null,
                              position: "",
                              text: "",
                              colors: "",
                              note: "",
                            });
                            return;
                          }
                          updateMatrixDecoration({ technique: next as DecorationTechnique });
                        }}
                        disabled={isPending}
                      />
                      {draft.matrix.decoration.technique ? (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <Field.Text
                            id="matrix-decoration-position"
                            label={COPY.matrixDecorationPositionLabel}
                            value={draft.matrix.decoration.position}
                            onChange={(event) =>
                              updateMatrixDecoration({ position: event.target.value })
                            }
                            placeholder={COPY.decorationPositionPlaceholder}
                            disabled={isPending}
                          />
                          <Field.Text
                            id="matrix-decoration-text"
                            label={COPY.matrixDecorationTextLabel}
                            value={draft.matrix.decoration.text}
                            onChange={(event) =>
                              updateMatrixDecoration({ text: event.target.value })
                            }
                            placeholder={COPY.decorationTextPlaceholder}
                            disabled={isPending}
                          />
                          <Field.Text
                            id="matrix-decoration-colors"
                            label={COPY.decorationColorsLabel}
                            value={draft.matrix.decoration.colors}
                            onChange={(event) =>
                              updateMatrixDecoration({ colors: event.target.value })
                            }
                            placeholder={COPY.decorationColorsPlaceholder}
                            disabled={isPending}
                          />
                          <Field.Text
                            id="matrix-decoration-note"
                            label={COPY.decorationNoteLabel}
                            value={draft.matrix.decoration.note}
                            onChange={(event) =>
                              updateMatrixDecoration({ note: event.target.value })
                            }
                            placeholder={COPY.decorationNotePlaceholder}
                            disabled={isPending}
                          />
                        </div>
                      ) : null}
                    </div>

                    {matrixError ? (
                      <p
                        role="alert"
                        data-testid="matrix-error"
                        className="flex items-start gap-1.5 text-xs font-medium text-danger-fg"
                      >
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{matrixError}</span>
                      </p>
                    ) : null}

                    <div>
                      <Button
                        type="button"
                        variant="accent"
                        onClick={handleMatrixAdd}
                        disabled={isPending}
                        data-testid="matrix-add"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        <span>{COPY.matrixAdd}</span>
                      </Button>
                    </div>
                  </>
                )}
              </section>
            ) : null}

            {draft.items.length === 0 ? (
              <div className="rounded-[var(--radius-control)] border border-dashed border-line-strong bg-canvas px-4 py-6 text-center text-sm leading-6 text-muted">
                {COPY.summaryEmpty}
              </div>
            ) : (
              <div className="space-y-4">
                {draft.items.map((item, index) => {
                  const product = productById.get(item.product_id);
                  const category = product ? categoryById.get(product.category_id) : undefined;
                  const sizeOptions = product
                    ? [
                        ...(category?.size_options ?? []).map((size) => ({
                          value: size,
                          label: size,
                        })),
                        { value: SPECIAL_SIZE, label: COPY.sizeKhususOption },
                      ]
                    : [];
                  const supportsPersonalization = Boolean(category?.supports_personalization);
                  const rowField = rowFieldErrors[index] ?? {};
                  const hasRowFieldError = Object.values(rowField).some(Boolean);
                  const errorId = `item-row-error-${index}`;

                  return (
                    <div
                      key={item.rowId}
                      role="group"
                      aria-label={`${COPY.rowTitle} ${index + 1}`}
                      aria-describedby={rowErrors[index] ? errorId : undefined}
                      data-testid={`item-row-${index}`}
                      className="space-y-4 rounded-[var(--radius-card)] border border-line bg-canvas p-3.5 sm:p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-ink">
                          {`${COPY.rowTitle} ${index + 1}`}
                        </h3>
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          onClick={() => removeRow(item.rowId)}
                          disabled={isPending}
                          aria-label={`${COPY.removeRow} ${COPY.rowTitle} ${index + 1}`}
                          data-testid={`remove-item-row-${index}`}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                          <span>{COPY.removeRow}</span>
                        </Button>
                      </div>

                      {rowErrors[index] && !hasRowFieldError ? (
                        <p
                          id={errorId}
                          role="alert"
                          className="flex items-start gap-1.5 text-xs font-medium text-danger-fg"
                        >
                          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{rowErrors[index]}</span>
                        </p>
                      ) : null}

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <Field.Select
                          label={COPY.productLabel}
                          required
                          options={productOptions}
                          placeholder={COPY.productPlaceholder}
                          value={item.product_id}
                          onChange={(event) => handleProductChange(item.rowId, event.target.value)}
                          error={rowField.product_id}
                          disabled={isPending}
                        />
                        <Field.Select
                          label={COPY.sizeLabel}
                          required
                          options={sizeOptions}
                          placeholder={product ? COPY.sizeLabel : COPY.sizePlaceholder}
                          value={item.size}
                          onChange={(event) => handleSizeChange(item.rowId, event.target.value)}
                          error={rowField.size}
                          disabled={isPending || !product}
                        />
                        <Field.Text
                          label={COPY.quantityLabel}
                          required
                          inputMode="numeric"
                          value={item.quantity}
                          onChange={(event) =>
                            updateItem(item.rowId, (current) => ({
                              ...current,
                              quantity: event.target.value,
                            }))
                          }
                          hint={COPY.potongUnit}
                          error={rowField.quantity}
                          disabled={isPending}
                        />
                        <Field.Select
                          label={COPY.fabricLabel}
                          required
                          options={fabricOptions}
                          placeholder={COPY.fabricPlaceholder}
                          value={item.fabric_material_id}
                          onChange={(event) =>
                            updateItem(item.rowId, (current) => ({
                              ...current,
                              fabric_material_id: event.target.value,
                            }))
                          }
                          error={rowField.fabric_material_id}
                          disabled={isPending}
                        />
                      </div>

                      {item.size === SPECIAL_SIZE ? (
                        <Field.Text
                          label={COPY.sizeNoteLabel}
                          required
                          value={item.size_note}
                          onChange={(event) =>
                            updateItem(item.rowId, (current) => ({
                              ...current,
                              size_note: event.target.value,
                            }))
                          }
                          placeholder={COPY.sizeNotePlaceholder}
                          error={rowField.size_note}
                          maxLength={200}
                          disabled={isPending}
                        />
                      ) : null}

                      <div className="space-y-1">
                        <Field.Text
                          label={COPY.recipientLabel}
                          value={item.recipient_label}
                          onChange={(event) =>
                            updateItem(item.rowId, (current) => ({
                              ...current,
                              recipient_label: event.target.value,
                            }))
                          }
                          placeholder={
                            supportsPersonalization ? COPY.recipientPlaceholder : COPY.recipientUnsupported
                          }
                          hint={
                            product && !supportsPersonalization
                              ? COPY.recipientUnsupported
                              : supportsPersonalization
                                ? COPY.recipientHint
                                : undefined
                          }
                          error={rowField.recipient_label}
                          maxLength={120}
                          disabled={isPending || !supportsPersonalization}
                        />
                      </div>

                      <details className="rounded-[var(--radius-control)] border border-line bg-surface">
                        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2.5 text-sm font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700">
                          <span className="inline-flex items-center gap-2">
                            <ChevronDown className="h-4 w-4 text-muted" aria-hidden="true" />
                            <span>{`${COPY.decorationsSummary} (${item.decorations.length})`}</span>
                          </span>
                        </summary>
                        <div className="space-y-3 border-t border-line p-3.5">
                          {item.decorations.length === 0 ? (
                            <p className="text-xs leading-5 text-muted">{COPY.decorationEmpty}</p>
                          ) : (
                            item.decorations.map((decoration, decorationIndex) => (
                              <div
                                key={decorationIndex}
                                className="space-y-3 rounded-[var(--radius-control)] border border-line bg-canvas p-3"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p className="text-xs font-semibold text-muted">
                                    {`${COPY.decorationTitle} ${decorationIndex + 1}`}
                                  </p>
                                  <Button
                                    type="button"
                                    variant="danger"
                                    size="sm"
                                    onClick={() => removeDecoration(item.rowId, decorationIndex)}
                                    disabled={isPending}
                                  >
                                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                                    <span>{COPY.decorationRemove}</span>
                                  </Button>
                                </div>
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                  <Field.Select
                                    label={COPY.decorationTechniqueLabel}
                                    required
                                    options={TECHNIQUE_OPTIONS}
                                    value={decoration.technique}
                                    onChange={(event) =>
                                      updateDecoration(item.rowId, decorationIndex, {
                                        technique: event.target.value as DecorationTechnique,
                                      })
                                    }
                                    disabled={isPending}
                                  />
                                  <Field.Text
                                    label={COPY.decorationPositionLabel}
                                    value={decoration.position}
                                    onChange={(event) =>
                                      updateDecoration(item.rowId, decorationIndex, {
                                        position: event.target.value,
                                      })
                                    }
                                    placeholder={COPY.decorationPositionPlaceholder}
                                    maxLength={80}
                                    disabled={isPending}
                                  />
                                  <Field.Text
                                    label={COPY.decorationTextLabel}
                                    value={decoration.text}
                                    onChange={(event) =>
                                      updateDecoration(item.rowId, decorationIndex, {
                                        text: event.target.value,
                                      })
                                    }
                                    placeholder={COPY.decorationTextPlaceholder}
                                    maxLength={300}
                                    disabled={isPending}
                                  />
                                  <Field.Text
                                    label={COPY.decorationColorsLabel}
                                    value={decoration.colors}
                                    onChange={(event) =>
                                      updateDecoration(item.rowId, decorationIndex, {
                                        colors: event.target.value,
                                      })
                                    }
                                    placeholder={COPY.decorationColorsPlaceholder}
                                    maxLength={120}
                                    disabled={isPending}
                                  />
                                </div>
                                <Field.Text
                                  label={COPY.decorationNoteLabel}
                                  value={decoration.note}
                                  onChange={(event) =>
                                    updateDecoration(item.rowId, decorationIndex, {
                                      note: event.target.value,
                                    })
                                  }
                                  placeholder={COPY.decorationNotePlaceholder}
                                  maxLength={300}
                                  disabled={isPending}
                                />
                              </div>
                            ))
                          )}
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => addDecoration(item.rowId)}
                            disabled={isPending}
                          >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                            <span>{COPY.decorationAdd}</span>
                          </Button>
                        </div>
                      </details>
                    </div>
                  );
                })}
              </div>
            )}

            <p className="text-xs leading-5 text-muted">{COPY.missingSpecHint}</p>
          </CardBody>
        </Card>

        <Card data-testid="order-summary">
          <CardHeader title={COPY.summaryTitle} />
          <CardBody className="space-y-4">
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-[var(--radius-control)] border border-line bg-canvas p-3">
                <dt className="text-xs text-muted">{COPY.summaryTotalLabel}</dt>
                <dd
                  className="mt-1 text-lg font-semibold tabular-nums text-ink"
                  data-testid="order-total-pieces"
                >
                  {`${angka(totalQuantity)} ${COPY.potongUnit}`}
                </dd>
              </div>
              <div className="rounded-[var(--radius-control)] border border-line bg-canvas p-3">
                <dt className="text-xs text-muted">{COPY.summaryLinesLabel}</dt>
                <dd className="mt-1 text-lg font-semibold tabular-nums text-ink">
                  {angka(draft.items.length)}
                </dd>
              </div>
              <div className="rounded-[var(--radius-control)] border border-line bg-canvas p-3">
                <dt className="text-xs text-muted">{COPY.summaryValueLabel}</dt>
                <dd className="mt-1 text-lg font-semibold tabular-nums text-ink">
                  {agreedTotalPreview !== null ? rupiah(agreedTotalPreview) : COPY.summaryNotSet}
                </dd>
              </div>
            </dl>

            {groupedItems.length > 0 ? (
              <ul className="space-y-2">
                {groupedItems.map((group) => {
                  const productName = productById.get(group.product_id)?.name ?? "";
                  const noteText = group.size_note
                    ? ` (${COPY.summaryGroupKhususNote}: ${group.size_note})`
                    : "";
                  return (
                    <li
                      key={group.key}
                      className="flex flex-wrap items-baseline justify-between gap-2 rounded-[var(--radius-control)] border border-line bg-surface px-3.5 py-2.5 text-sm"
                    >
                      <span className="font-medium text-ink">
                        {`${productName} — ${COPY.summaryGroupSize} ${group.size}${noteText}`}
                      </span>
                      <span className="tabular-nums text-muted">
                        {`${angka(group.totalQuantity)} ${COPY.potongUnit}`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : null}

            {actionError ? (
              <p
                role="alert"
                data-testid="order-action-error"
                className="flex items-start gap-1.5 rounded-[var(--radius-control)] border border-danger-fg/30 bg-danger-bg px-3.5 py-3 text-sm text-danger-fg"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{actionError}</span>
              </p>
            ) : null}
          </CardBody>
        </Card>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <Link href="/pesanan" className={buttonVariants({ variant: "secondary" })}>
            {COPY.cancelLink}
          </Link>
          <Button
            type="submit"
            variant="primary"
            loading={isPending}
            loadingLabel={COPY.savingButton}
            data-testid="save-draft-button"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{COPY.saveButton}</span>
          </Button>
        </div>
      </form>

      <Dialog
        open={quickOpen}
        onClose={() => {
          if (isQuickPending) return;
          setQuickOpen(false);
          setQuickError(null);
        }}
        title={COPY.quickAddTitle}
        description={COPY.quickAddDescription}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setQuickOpen(false);
                setQuickError(null);
              }}
              disabled={isQuickPending}
            >
              {COPY.quickAddCancel}
            </Button>
            <Button
              type="submit"
              form="quick-add-customer-form"
              variant="primary"
              loading={isQuickPending}
            >
              {COPY.quickAddSubmit}
            </Button>
          </>
        }
      >
        <form id="quick-add-customer-form" onSubmit={handleQuickCreate} noValidate>
          <Field.Text
            id="quick-add-customer-name"
            label={COPY.quickAddNameLabel}
            required
            value={quickName}
            onChange={(event) => {
              setQuickName(event.target.value);
              if (quickError) setQuickError(null);
            }}
            error={quickError ?? undefined}
            maxLength={120}
            disabled={isQuickPending}
          />
        </form>
      </Dialog>
    </div>
  );
}
