create extension if not exists pg_trgm with schema extensions;
create schema if not exists private;
revoke all on schema private from public;

create type public.app_role            as enum ('admin', 'produksi', 'pemilik');
create type public.order_status        as enum ('draft','accepted','dp_received','spk_issued','cutting','decorating','sewing',
                                                'qc_packing','awaiting_final_payment','ready_to_ship','shipped','completed','cancelled');
create type public.production_stage    as enum ('cutting','decorating','sewing','qc_packing');
create type public.payment_kind        as enum ('dp','final');
create type public.payment_status      as enum ('proof_received','settled','rejected');
create type public.stock_pool          as enum ('main','remnant');
create type public.stock_movement_type as enum ('purchase_in','cutting_out','remnant_in','remnant_used','adjustment');
create type public.material_kind       as enum ('fabric','ink','dtf_film','transfer_paper','thread','accessory','other');
create type public.shipment_method     as enum ('cargo','lalamove','gocar','hand_delivery','customer_pickup');
create type public.approval_kind       as enum ('stock_override','late_revision','count_variance','packing_exception');
create type public.approval_status     as enum ('pending','approved','rejected');
create type public.reservation_status  as enum ('active','released','consumed');
create type public.count_status        as enum ('applied','pending_approval','rejected');
create type public.delay_reason        as enum ('seamstress_capacity','drying_weather','waiting_material','revision','other');
create type public.customer_group      as enum ('community','campus','institution','brand','individual','other');
create type public.packing_result      as enum ('match','mismatch','exception');

create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create table public.studio_settings (
  id smallint primary key default 1 check (id = 1),                       -- satu baris saja
  studio_name text not null default 'Determined Studio',
  contact_whatsapp text,
  address text,
  bank_accounts jsonb not null default '[]'::jsonb,                       -- [{bank, account_number, account_name}]
  dp_percent smallint not null default 50 check (dp_percent between 1 and 100),
  waste_percent numeric(5,2) not null default 5 check (waste_percent between 0 and 50),   -- hanya untuk kain
  reservation_expiry_days smallint not null default 3 check (reservation_expiry_days between 1 and 60),
  count_tolerance_pct numeric(5,2) not null default 2 check (count_tolerance_pct between 0 and 100),
  require_second_checker boolean not null default false,
  updated_at timestamptz not null default now()
);
create trigger trg_studio_settings_updated before update on public.studio_settings
  for each row execute function public.set_updated_at();
