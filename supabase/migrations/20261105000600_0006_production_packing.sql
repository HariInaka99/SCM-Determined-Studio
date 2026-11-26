create table public.production_stage_logs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  stage public.production_stage not null,
  started_at timestamptz not null default now(),
  started_by uuid default auth.uid(),
  finished_at timestamptz,
  finished_by uuid,
  delay_reason public.delay_reason,
  delay_note text
);
create index idx_stage_logs_order on public.production_stage_logs(order_id, started_at);
create unique index uq_stage_log_open on public.production_stage_logs(order_id) where finished_at is null;

create table public.packages (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  package_no integer not null check (package_no > 0),
  packed_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  unique (order_id, package_no)
);
create table public.package_items (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.packages(id) on delete cascade,
  order_item_id uuid not null references public.order_items(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  unique (package_id, order_item_id)
);
create index idx_package_items_item on public.package_items(order_item_id);

create table public.packing_checks (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  result public.packing_result not null,
  diffs jsonb not null default '[]'::jsonb,
  checked_by uuid default auth.uid(),
  checked_at timestamptz not null default now()
);
create index idx_packing_checks_order on public.packing_checks(order_id, checked_at desc);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  kind public.payment_kind not null,
  amount integer not null check (amount > 0),
  bank text,
  note text,
  status public.payment_status not null default 'proof_received',
  received_at timestamptz not null default now(),
  recorded_by uuid default auth.uid(),
  settled_at timestamptz,
  validated_by uuid
);
create index idx_payments_order on public.payments(order_id);

create table public.shipments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  method public.shipment_method not null,
  tracking_note text,
  shipped_at timestamptz not null default now(),
  delivered_at timestamptz,
  note text,
  created_by uuid default auth.uid()
);
