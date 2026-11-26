-- Saldo stok per bahan dan kolam. View ini dipanggil lewat fungsi atau view lain yang sudah memfilter peran.
create or replace view public.v_stock_overview with (security_invoker = true) as
select m.id as material_id, m.name, m.kind, m.unit, m.min_stock, m.track_per_order, m.blocks_acceptance, m.is_active,
       coalesce(b.main_qty, 0)    as on_hand_main,
       coalesce(b.remnant_qty, 0) as on_hand_remnant,
       coalesce(r.reserved, 0)    as reserved,
       coalesce(b.main_qty, 0) - coalesce(r.reserved, 0) as available,
       (coalesce(b.main_qty, 0) - coalesce(r.reserved, 0)) < m.min_stock as is_low
  from public.materials m
  left join (select material_id,
                    sum(quantity_delta) filter (where pool = 'main')    as main_qty,
                    sum(quantity_delta) filter (where pool = 'remnant') as remnant_qty
               from public.stock_movements group by material_id) b on b.material_id = m.id
  left join (select material_id, sum(quantity) as reserved
               from public.stock_reservations where status = 'active' group by material_id) r on r.material_id = m.id;

-- Tampilan pesanan untuk produksi: tanpa harga, kontak, dan catatan internal. Sengaja berjalan dengan hak pemilik view
-- (security definer) dan difilter peran di dalamnya; peran produksi tidak punya akses ke tabel orders atau customers.
create or replace view public.v_orders_production with (security_invoker = false) as
select o.id, o.order_number, o.status, o.deadline, c.name as customer_name, o.production_notes,
       o.material_hold, o.material_hold_eta, o.on_hold, o.hold_reason, o.current_version,
       (select coalesce(sum(i.quantity), 0) from public.order_items i where i.order_id = o.id)::integer as total_pieces,
       o.updated_at
  from public.orders o join public.customers c on c.id = o.customer_id
 where public.has_any_role(array['admin','produksi','pemilik']::public.app_role[]);

-- Antrean produksi: pesanan yang sudah punya SPK sampai pengemasan, menurut tenggat.
create or replace view public.v_production_queue with (security_invoker = false) as
select * from public.v_orders_production
 where status in ('spk_issued','cutting','decorating','sewing','qc_packing')
 order by deadline, order_number;

create or replace view public.v_packing_errors_monthly with (security_invoker = true) as
select date_trunc('month', timezone('Asia/Jakarta', checked_at))::date as month,
       count(*) filter (where result = 'mismatch')  as mismatch_attempts,
       count(*) filter (where result = 'exception') as exceptions,
       count(*) filter (where result = 'match')     as clean_completions
  from public.packing_checks group by 1;

create or replace view public.v_stage_durations with (security_invoker = true) as
select l.order_id, l.stage, l.started_at, l.finished_at,
       extract(epoch from (l.finished_at - l.started_at)) / 3600.0 as hours, l.delay_reason, l.delay_note
  from public.production_stage_logs l where l.finished_at is not null;

create or replace view public.v_monthly_volume with (security_invoker = true) as
select date_trunc('month', timezone('Asia/Jakarta', o.created_at))::date as month,
       count(distinct o.id) as orders, sum(i.quantity)::integer as pieces
  from public.orders o join public.order_items i on i.order_id = o.id
 where o.status <> 'cancelled' group by 1;
