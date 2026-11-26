create table public.order_counters (
  period text primary key,                                   -- YYMM (zona Asia/Jakarta)
  last_value integer not null default 0
);

create table public.status_transitions (
  from_status public.order_status not null,
  to_status public.order_status not null,
  is_rollback boolean not null default false,
  primary key (from_status, to_status)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_id uuid not null references public.customers(id) on delete restrict,
  status public.order_status not null default 'draft',
  deadline date not null,
  agreed_total integer not null default 0 check (agreed_total >= 0),     -- rupiah penuh (integer)
  dp_amount integer not null default 0 check (dp_amount >= 0),
  invoice_number text unique,
  invoice_issued_at timestamptz,
  current_version integer not null default 1,
  material_hold boolean not null default false,              -- true: diterima lewat override saat bahan kurang; tidak boleh mulai pemotongan
  material_hold_eta date,
  material_purchased_at timestamptz,                         -- dasar aturan DP hangus
  on_hold boolean not null default false,
  hold_reason text,
  packing_exception_ok boolean not null default false,
  dp_forfeited boolean not null default false,
  cancel_reason text,
  chat_summary text,                                         -- ringkasan kesepakatan WhatsApp (hanya admin dan pemilik)
  notes text,                                                -- catatan internal (hanya admin dan pemilik)
  production_notes text,                                     -- catatan untuk produksi (tanpa harga atau kontak)
  accepted_at timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_dp_not_above_total check (dp_amount <= agreed_total)
);
create index idx_orders_status_deadline on public.orders(status, deadline);
create index idx_orders_customer on public.orders(customer_id);
create index idx_orders_created on public.orders(created_at desc);
create trigger trg_orders_updated before update on public.orders
  for each row execute function public.set_updated_at();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  line_no integer not null,
  product_id uuid not null references public.products(id) on delete restrict,
  size text not null,
  quantity integer not null check (quantity between 1 and 5000),
  fabric_material_id uuid not null references public.materials(id) on delete restrict,
  recipient_label text,                                      -- nama atau jabatan penerima (personalisasi PDH/PDL), opsional
  size_note text,                                            -- ukuran badan untuk ukuran KHUSUS
  spec jsonb not null default '{}'::jsonb,                   -- teknik, posisi, teks, logo, warna benang
  unique (order_id, line_no)
);
create index idx_order_items_order on public.order_items(order_id);

create or replace function public.validate_order_item() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_cat public.product_categories%rowtype; v_kind public.material_kind;
begin
  select c.* into v_cat
    from public.products p join public.product_categories c on c.id = p.category_id
   where p.id = new.product_id and p.is_active;
  if not found or not v_cat.is_active then raise exception 'INVALID_ITEM:PRODUCT'; end if;
  if new.size <> 'KHUSUS' and not (new.size = any (v_cat.size_options)) then raise exception 'INVALID_ITEM:SIZE'; end if;
  if new.size = 'KHUSUS' and nullif(trim(new.size_note), '') is null then raise exception 'INVALID_ITEM:SIZE_NOTE'; end if;
  if new.recipient_label is not null and not v_cat.supports_personalization then raise exception 'INVALID_ITEM:PERSONALIZATION'; end if;
  select kind into v_kind from public.materials where id = new.fabric_material_id and is_active;
  if v_kind is distinct from 'fabric'::public.material_kind then raise exception 'INVALID_ITEM:FABRIC'; end if;
  return new;
end $$;
create trigger trg_order_items_validate before insert or update on public.order_items
  for each row execute function public.validate_order_item();

create table public.order_revisions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  version integer not null,
  summary text not null,
  snapshot jsonb not null,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  unique (order_id, version)
);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  from_status public.order_status,
  to_status public.order_status not null,
  reason text,
  actor_id uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index idx_status_history_order on public.order_status_history(order_id, created_at);

create table public.design_files (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  label text not null,
  url text,                                                  -- tautan ke file mentah (tidak disimpan di Supabase)
  thumbnail_path text,                                       -- path di bucket design-thumbnails (maks 2 MB)
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  check (url is not null or thumbnail_path is not null)
);
create index idx_design_files_order on public.design_files(order_id);
