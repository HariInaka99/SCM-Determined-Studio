-- ============ fungsi pembantu (schema private, tidak terbuka ke API) ============
create or replace function private.next_order_number() returns text
language plpgsql security definer set search_path = public as $$
declare v_period text := to_char(timezone('Asia/Jakarta', now()), 'YYMM'); v_n integer;
begin
  insert into public.order_counters as c (period, last_value) values (v_period, 1)
  on conflict (period) do update set last_value = c.last_value + 1
  returning last_value into v_n;
  return 'DS-' || v_period || '-' || lpad(v_n::text, 4, '0');
end $$;

create or replace function private.order_items_json(p_order_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'product_id', product_id, 'size', size, 'quantity', quantity,
           'fabric_material_id', fabric_material_id) order by line_no), '[]'::jsonb)
    from public.order_items where order_id = p_order_id;
$$;

create or replace function private.order_snapshot(p_order_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'deadline', o.deadline, 'agreed_total', o.agreed_total, 'production_notes', o.production_notes,
    'items', (select coalesce(jsonb_agg(jsonb_build_object(
                'id', i.id, 'line_no', i.line_no, 'product_id', i.product_id, 'size', i.size, 'quantity', i.quantity,
                'fabric_material_id', i.fabric_material_id, 'recipient_label', i.recipient_label,
                'size_note', i.size_note, 'spec', i.spec) order by i.line_no), '[]'::jsonb)
                from public.order_items i where i.order_id = o.id))
    from public.orders o where o.id = p_order_id;
$$;

-- Kebutuhan bahan per pesanan. Kain: jumlah x kebutuhan per ukuran x (1 + toleransi buangan).
-- Bahan lain: jumlah x kebutuhan per potong. Hanya bahan dengan track_per_order = true yang dihitung.
create or replace function private.compute_needs(p_items jsonb)
returns table (material_id uuid, needed numeric)
language sql stable security definer set search_path = public as $$
  with items as (
    select (e->>'product_id')::uuid as product_id, e->>'size' as size,
           (e->>'quantity')::integer as qty, (e->>'fabric_material_id')::uuid as fabric_id
      from jsonb_array_elements(p_items) e
  ), waste as (select waste_percent from public.studio_settings where id = 1),
  fabric as (
    select i.fabric_id as mid, sum(i.qty * s.fabric_per_unit) * (1 + (select waste_percent from waste) / 100.0) as qty
      from items i join public.product_size_specs s on s.product_id = i.product_id and s.size = i.size
     group by i.fabric_id
  ), others as (
    select r.material_id as mid, sum(i.qty * r.qty_per_unit) as qty
      from items i join public.consumption_rules r on r.product_id = i.product_id
     group by r.material_id
  ), merged as (select * from fabric union all select * from others)
  select m.mid, round(sum(m.qty), 3)
    from merged m join public.materials mat on mat.id = m.mid
   where mat.track_per_order
   group by m.mid;
$$;

create or replace function private.missing_specs(p_items jsonb) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(distinct jsonb_build_object('product_id', i.product_id, 'size', i.size)), '[]'::jsonb)
    from (select (e->>'product_id')::uuid as product_id, e->>'size' as size from jsonb_array_elements(p_items) e) i
    left join public.product_size_specs s on s.product_id = i.product_id and s.size = i.size
   where s.product_id is null;
$$;

-- Stok tersedia = stok fisik kolam utama - reservasi aktif (milik pesanan lain).
create or replace function private.material_available(p_material_id uuid, p_exclude_order uuid default null) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce((select sum(quantity_delta) from public.stock_movements where material_id = p_material_id and pool = 'main'), 0)
       - coalesce((select sum(quantity) from public.stock_reservations
                    where material_id = p_material_id and status = 'active'
                      and (p_exclude_order is null or order_id <> p_exclude_order)), 0);
$$;

-- Satu-satunya jalur perubahan status. Menjaga tabel transisi, riwayat, dan log tahap produksi.
create or replace function private.change_status(p_order_id uuid, p_to public.order_status, p_reason text default null,
                                                 p_delay public.delay_reason default null, p_delay_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_from public.order_status; v_hold boolean;
begin
  select status, on_hold into v_from, v_hold from public.orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if v_hold and p_to <> 'cancelled' then raise exception 'ORDER_ON_HOLD'; end if;
  if not exists (select 1 from public.status_transitions where from_status = v_from and to_status = p_to) then
    raise exception 'INVALID_TRANSITION:% -> %', v_from, p_to;
  end if;
  update public.production_stage_logs
     set finished_at = now(), finished_by = (select auth.uid()), delay_reason = p_delay, delay_note = p_delay_note
   where order_id = p_order_id and finished_at is null;
  if p_to in ('cutting','decorating','sewing','qc_packing') then
    insert into public.production_stage_logs (order_id, stage) values (p_order_id, p_to::text::public.production_stage);
  end if;
  update public.orders set status = p_to where id = p_order_id;
  insert into public.order_status_history (order_id, from_status, to_status, reason) values (p_order_id, v_from, p_to, p_reason);
end $$;

-- Inti penerimaan pesanan. Pemanggil sudah mengunci baris pesanan.
create or replace function private.accept_core(p_order public.orders, p_allow_shortage boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_items jsonb; v_missing jsonb; v_short jsonb; v_cfg public.studio_settings; v_dp integer; v_inv text;
begin
  select * into v_cfg from public.studio_settings where id = 1;
  v_items := private.order_items_json(p_order.id);
  if jsonb_array_length(v_items) = 0 then return jsonb_build_object('ok', false, 'code', 'EMPTY_ORDER'); end if;
  if p_order.agreed_total <= 0 then return jsonb_build_object('ok', false, 'code', 'PRICE_MISSING'); end if;
  v_missing := private.missing_specs(v_items);
  if jsonb_array_length(v_missing) > 0 then
    return jsonb_build_object('ok', false, 'code', 'CONSUMPTION_RULE_MISSING', 'missing', v_missing);
  end if;

  -- kunci baris bahan berurutan menurut id agar dua penerimaan bersamaan tidak saling menunggu (deadlock)
  perform 1 from public.materials
   where id in (select n.material_id from private.compute_needs(v_items) n) order by id for update;

  select jsonb_agg(jsonb_build_object('material_id', n.material_id, 'material_name', m.name, 'unit', m.unit,
                   'needed', n.needed, 'available', av.available, 'shortage', n.needed - av.available) order by m.name)
    into v_short
    from private.compute_needs(v_items) n
    join public.materials m on m.id = n.material_id
    cross join lateral (select private.material_available(n.material_id, p_order.id) as available) av
   where m.blocks_acceptance and n.needed > av.available;

  if v_short is not null and not p_allow_shortage then
    return jsonb_build_object('ok', false, 'code', 'STOCK_SHORTAGE', 'shortages', v_short);
  end if;

  insert into public.stock_reservations (order_id, material_id, quantity, expires_at)
  select p_order.id, n.material_id, n.needed, now() + make_interval(days => v_cfg.reservation_expiry_days)
    from private.compute_needs(v_items) n;

  v_dp := round(p_order.agreed_total * v_cfg.dp_percent / 100.0);
  v_inv := 'INV-' || substr(p_order.order_number, 4);
  update public.orders
     set accepted_at = now(), invoice_number = v_inv, invoice_issued_at = now(), dp_amount = v_dp,
         material_hold = (v_short is not null)
   where id = p_order.id;
  perform private.change_status(p_order.id, 'accepted', case when v_short is not null then 'Diterima dengan override stok' end);
  return jsonb_build_object('ok', true, 'invoice_number', v_inv, 'dp_amount', v_dp, 'material_hold', v_short is not null,
                            'shortages', coalesce(v_short, '[]'::jsonb));
end $$;

-- ============ fungsi publik ============
create or replace function public.create_draft_order(
  p_customer_id uuid, p_deadline date, p_agreed_total integer, p_chat_summary text,
  p_production_notes text, p_notes text, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_number text; v_item jsonb; v_line integer := 0;
begin
  if not public.has_any_role(array['admin','pemilik']::public.app_role[]) then raise exception 'FORBIDDEN'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'EMPTY_ORDER'; end if;
  if jsonb_array_length(p_items) > 200 then raise exception 'INVALID_ITEM:TOO_MANY'; end if;
  if p_deadline is null or p_deadline < (timezone('Asia/Jakarta', now()))::date then raise exception 'INVALID_DEADLINE'; end if;
  if p_agreed_total is null or p_agreed_total < 0 then raise exception 'INVALID_PRICE'; end if;
  if not exists (select 1 from public.customers where id = p_customer_id and is_active) then raise exception 'CUSTOMER_NOT_FOUND'; end if;

  v_number := private.next_order_number();
  insert into public.orders (order_number, customer_id, deadline, agreed_total, chat_summary, production_notes, notes)
  values (v_number, p_customer_id, p_deadline, p_agreed_total, p_chat_summary, p_production_notes, p_notes)
  returning id into v_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_line := v_line + 1;
    insert into public.order_items (order_id, line_no, product_id, size, quantity, fabric_material_id, recipient_label, size_note, spec)
    values (v_id, v_line, (v_item->>'product_id')::uuid, v_item->>'size', (v_item->>'quantity')::integer,
            (v_item->>'fabric_material_id')::uuid, nullif(trim(v_item->>'recipient_label'), ''),
            nullif(trim(v_item->>'size_note'), ''), coalesce(v_item->'spec', '{}'::jsonb));
  end loop;
  insert into public.order_revisions (order_id, version, summary, snapshot) values (v_id, 1, 'Versi awal', private.order_snapshot(v_id));
  insert into public.order_status_history (order_id, from_status, to_status) values (v_id, null, 'draft');
  return jsonb_build_object('order_id', v_id, 'order_number', v_number);
end $$;

-- Revisi sebelum pemotongan: mengganti seluruh item, menaikkan versi, memeriksa ulang stok bila pesanan sudah diterima.
create or replace function public.revise_order(
  p_order_id uuid, p_expected_version integer, p_items jsonb, p_deadline date,
  p_agreed_total integer, p_production_notes text, p_summary text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_o public.orders; v_item jsonb; v_line integer := 0; v_missing jsonb; v_short jsonb; v_cfg public.studio_settings; v_new_ver integer;
begin
  if not public.has_any_role(array['admin','pemilik']::public.app_role[]) then raise exception 'FORBIDDEN'; end if;
  if nullif(trim(p_summary), '') is null then raise exception 'SUMMARY_REQUIRED'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'EMPTY_ORDER'; end if;
  select * into v_o from public.orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if v_o.status not in ('draft','accepted','dp_received','spk_issued') then raise exception 'REVISION_LOCKED'; end if;
  if v_o.on_hold then raise exception 'ORDER_ON_HOLD'; end if;
  if v_o.current_version <> p_expected_version then raise exception 'VERSION_CONFLICT'; end if;
  select * into v_cfg from public.studio_settings where id = 1;

  if v_o.status <> 'draft' then
    v_missing := private.missing_specs(p_items);
    if jsonb_array_length(v_missing) > 0 then return jsonb_build_object('ok', false, 'code', 'CONSUMPTION_RULE_MISSING', 'missing', v_missing); end if;
    perform 1 from public.materials
     where id in (select n.material_id from private.compute_needs(p_items) n union
                  select r.material_id from public.stock_reservations r where r.order_id = p_order_id and r.status = 'active')
     order by id for update;
    select jsonb_agg(jsonb_build_object('material_id', n.material_id, 'material_name', m.name, 'unit', m.unit,
                     'needed', n.needed, 'available', av.available, 'shortage', n.needed - av.available))
      into v_short
      from private.compute_needs(p_items) n join public.materials m on m.id = n.material_id
      cross join lateral (select private.material_available(n.material_id, p_order_id) as available) av
     where m.blocks_acceptance and n.needed > av.available;
    if v_short is not null and not v_o.material_hold then
      return jsonb_build_object('ok', false, 'code', 'STOCK_SHORTAGE', 'shortages', v_short);
    end if;
    update public.stock_reservations set status = 'released', closed_at = now() where order_id = p_order_id and status = 'active';
    insert into public.stock_reservations (order_id, material_id, quantity, expires_at)
    select p_order_id, n.material_id, n.needed,
           case when v_o.status = 'accepted' then now() + make_interval(days => v_cfg.reservation_expiry_days) end
      from private.compute_needs(p_items) n;
  end if;

  delete from public.order_items where order_id = p_order_id;
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_line := v_line + 1;
    insert into public.order_items (order_id, line_no, product_id, size, quantity, fabric_material_id, recipient_label, size_note, spec)
    values (p_order_id, v_line, (v_item->>'product_id')::uuid, v_item->>'size', (v_item->>'quantity')::integer,
            (v_item->>'fabric_material_id')::uuid, nullif(trim(v_item->>'recipient_label'), ''),
            nullif(trim(v_item->>'size_note'), ''), coalesce(v_item->'spec', '{}'::jsonb));
  end loop;

  v_new_ver := v_o.current_version + 1;
  update public.orders
     set current_version = v_new_ver, deadline = coalesce(p_deadline, deadline),
         agreed_total = coalesce(p_agreed_total, agreed_total), production_notes = coalesce(p_production_notes, production_notes),
         dp_amount = case when status = 'accepted' and coalesce(p_agreed_total, agreed_total) > 0
                          then round(coalesce(p_agreed_total, agreed_total) * v_cfg.dp_percent / 100.0) else dp_amount end
   where id = p_order_id;
  insert into public.order_revisions (order_id, version, summary, snapshot) values (p_order_id, v_new_ver, trim(p_summary), private.order_snapshot(p_order_id));
  return jsonb_build_object('ok', true, 'version', v_new_ver);
end $$;

create or replace function public.check_stock(p_order_id uuid)
returns table (material_id uuid, material_name text, unit text, needed numeric, on_hand numeric,
               reserved_other numeric, available numeric, shortage numeric, blocks_acceptance boolean)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not public.has_any_role(array['admin','produksi','pemilik']::public.app_role[]) then raise exception 'FORBIDDEN'; end if;
  return query
  select n.material_id, m.name, m.unit, n.needed,
         coalesce((select sum(s.quantity_delta) from public.stock_movements s where s.material_id = n.material_id and s.pool = 'main'), 0),
         coalesce((select sum(r.quantity) from public.stock_reservations r
                    where r.material_id = n.material_id and r.status = 'active' and r.order_id <> p_order_id), 0),
         private.material_available(n.material_id, p_order_id),
         greatest(n.needed - private.material_available(n.material_id, p_order_id), 0),
         m.blocks_acceptance
    from private.compute_needs(private.order_items_json(p_order_id)) n
    join public.materials m on m.id = n.material_id
   order by m.name;
end $$;

create or replace function public.accept_order(p_order_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_o public.orders;
begin
  if not public.has_any_role(array['admin','pemilik']::public.app_role[]) then raise exception 'FORBIDDEN'; end if;
  select * into v_o from public.orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if v_o.status <> 'draft' then raise exception 'INVALID_TRANSITION:% -> accepted', v_o.status; end if;
  if v_o.on_hold then raise exception 'ORDER_ON_HOLD'; end if;
  return private.accept_core(v_o, false);
end $$;

create or replace function public.request_override(p_order_id uuid, p_reason text, p_eta date) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_status public.order_status; v_id uuid;
begin
  if not public.has_any_role(array['admin','pemilik']::public.app_role[]) then raise exception 'FORBIDDEN'; end if;
  if nullif(trim(p_reason), '') is null or p_eta is null then raise exception 'REASON_AND_ETA_REQUIRED'; end if;
  select status into v_status from public.orders where id = p_order_id;
  if v_status is distinct from 'draft' then raise exception 'INVALID_TRANSITION'; end if;
  insert into public.approvals (kind, order_id, reason, payload)
  values ('stock_override', p_order_id, trim(p_reason), jsonb_build_object('eta', p_eta)) returning id into v_id;
  return v_id;
exception when unique_violation then raise exception 'ALREADY_PENDING';
end $$;

-- Pratinjau ketersediaan untuk formulir yang belum disimpan (tidak menulis apa pun).
create or replace function public.preview_stock(p_items jsonb, p_order_id uuid default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_missing jsonb; v_rows jsonb;
begin
  if not public.has_any_role(array['admin','pemilik']::public.app_role[]) then raise exception 'FORBIDDEN'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    return jsonb_build_object('missing', '[]'::jsonb, 'rows', '[]'::jsonb, 'blocked', false);
  end if;
  v_missing := private.missing_specs(p_items);
  select coalesce(jsonb_agg(jsonb_build_object(
           'material_id', n.material_id, 'material_name', m.name, 'unit', m.unit, 'needed', n.needed,
           'available', av.available, 'shortage', greatest(n.needed - av.available, 0), 'blocks_acceptance', m.blocks_acceptance)
           order by m.name), '[]'::jsonb)
    into v_rows
    from private.compute_needs(p_items) n
    join public.materials m on m.id = n.material_id
    cross join lateral (select private.material_available(n.material_id, p_order_id) as available) av;
  return jsonb_build_object('missing', v_missing, 'rows', v_rows,
    'blocked', jsonb_array_length(v_missing) > 0 or exists (select 1 from jsonb_array_elements(v_rows) r where (r->>'shortage')::numeric > 0 and (r->>'blocks_acceptance')::boolean));
end $$;
