create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references public.materials(id) on delete restrict,
  pool public.stock_pool not null default 'main',
  movement_type public.stock_movement_type not null,
  quantity_delta numeric(14,3) not null check (quantity_delta <> 0),
  order_id uuid references public.orders(id) on delete restrict,
  ref_movement_id uuid references public.stock_movements(id),   -- koreksi menunjuk pergerakan asal
  reason text,
  actor_id uuid default auth.uid(),
  created_at timestamptz not null default now(),
  constraint chk_movement_sign check (
       (movement_type = 'purchase_in'  and quantity_delta > 0 and pool = 'main')
    or (movement_type = 'cutting_out'  and quantity_delta < 0 and pool = 'main'   and order_id is not null)
    or (movement_type = 'remnant_in'   and quantity_delta > 0 and pool = 'remnant' and order_id is not null)
    or (movement_type = 'remnant_used' and quantity_delta < 0 and pool = 'remnant' and order_id is not null)
    or (movement_type = 'adjustment' and nullif(trim(reason), '') is not null))
);
create index idx_movements_material_pool on public.stock_movements(material_id, pool);
create index idx_movements_order on public.stock_movements(order_id) where order_id is not null;

create table public.stock_reservations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  material_id uuid not null references public.materials(id) on delete restrict,
  quantity numeric(14,3) not null check (quantity > 0),
  status public.reservation_status not null default 'active',
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
create unique index uq_reservation_active on public.stock_reservations(order_id, material_id) where status = 'active';
create index idx_reservation_material_active on public.stock_reservations(material_id) where status = 'active';

create table public.stock_counts (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references public.materials(id) on delete restrict,
  pool public.stock_pool not null default 'main',
  counted_on date not null default (timezone('Asia/Jakarta', now()))::date,
  system_qty numeric(14,3) not null,
  counted_qty numeric(14,3) not null check (counted_qty >= 0),
  variance numeric(14,3) not null,
  reason text,
  status public.count_status not null,
  counted_by uuid default auth.uid(),
  decided_by uuid,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index idx_counts_material on public.stock_counts(material_id, counted_on desc);
