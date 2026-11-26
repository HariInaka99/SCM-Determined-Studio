create table public.product_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  size_options text[] not null default '{}',                 -- ukuran baku; 'KHUSUS' selalu diizinkan bila produk punya spesifikasinya
  supports_personalization boolean not null default false,   -- nama atau label penerima per potong (mis. PDH/PDL)
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_categories_updated before update on public.product_categories
  for each row execute function public.set_updated_at();

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.product_categories(id) on delete restrict,
  name text not null,
  slug text not null unique,
  technique_notes text,                                      -- mis. Plastisol, DTF, bordir, emblem
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_products_category on public.products(category_id);
create index idx_products_name_trgm on public.products using gin (name extensions.gin_trgm_ops);
create trigger trg_products_updated before update on public.products
  for each row execute function public.set_updated_at();

-- Kebutuhan kain per potong menurut ukuran. Tanpa baris ini sebuah item tidak dapat dihitung dan pesanan tidak dapat diterima.
create table public.product_size_specs (
  product_id uuid not null references public.products(id) on delete cascade,
  size text not null check (length(trim(size)) > 0),
  fabric_per_unit numeric(10,3) not null check (fabric_per_unit > 0),
  note text,
  primary key (product_id, size)
);

create table public.materials (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  kind public.material_kind not null,
  unit text not null,                                        -- meter, kg, lembar, pcs, ...
  min_stock numeric(14,3) not null default 0 check (min_stock >= 0),
  track_per_order boolean not null default true,             -- true: dicadangkan dan dikeluarkan per pesanan; false: hanya batas minimum dan opname
  blocks_acceptance boolean not null default true,           -- true: stok kurang memblokir penerimaan pesanan
  is_active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_materials_updated before update on public.materials
  for each row execute function public.set_updated_at();

create table public.material_alternatives (
  material_id uuid not null references public.materials(id) on delete cascade,
  alternative_id uuid not null references public.materials(id) on delete cascade,
  note text,
  primary key (material_id, alternative_id),
  check (material_id <> alternative_id)
);

-- Bahan selain kain yang ikut dicadangkan per potong (mis. emblem, kancing).
create table public.consumption_rules (
  product_id uuid not null references public.products(id) on delete cascade,
  material_id uuid not null references public.materials(id) on delete restrict,
  qty_per_unit numeric(10,3) not null check (qty_per_unit > 0),
  primary key (product_id, material_id)
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  group_type public.customer_group not null default 'other',
  phone text,
  address text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_customers_name_trgm on public.customers using gin (name extensions.gin_trgm_ops);
create trigger trg_customers_updated before update on public.customers
  for each row execute function public.set_updated_at();
