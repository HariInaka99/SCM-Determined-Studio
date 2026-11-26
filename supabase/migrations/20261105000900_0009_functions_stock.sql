-- Bila stok fisik sudah menutup seluruh reservasi aktif sebuah bahan, pesanan yang menunggu bahan dibebaskan.
create or replace function private.refresh_material_holds(p_material_ids uuid[]) returns void
language plpgsql security definer set search_path = public as $$
declare v_order uuid;
begin
  for v_order in
    select o.id from public.orders o
     where o.material_hold and o.status in ('accepted','dp_received','spk_issued')
       and exists (select 1 from public.stock_reservations r
                    where r.order_id = o.id and r.status = 'active' and r.material_id = any (p_material_ids))
  loop
    if not exists (
      select 1 from public.stock_reservations r
       where r.order_id = v_order and r.status = 'active'
         and (select coalesce(sum(s.quantity_delta), 0) from public.stock_movements s where s.material_id = r.material_id and s.pool = 'main')
           < (select coalesce(sum(r2.quantity), 0) from public.stock_reservations r2 where r2.material_id = r.material_id and r2.status = 'active')
    ) then
      update public.orders set material_hold = false, material_hold_eta = null where id = v_order;
    end if;
  end loop;
end $$;

-- Pergerakan stok manual. purchase_in dan remnant_used: p_quantity positif (tanda diberikan fungsi).
-- adjustment: p_quantity bertanda (hanya pemilik). cutting_out dan remnant_in hanya lewat start_cutting.
create or replace function public.record_movement(p_material_id uuid, p_type public.stock_movement_type, p_quantity numeric,
                                                 p_reason text default null, p_order_id uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_delta numeric; v_pool public.stock_pool := 'main'; v_bal numeric; v_id uuid;
begin
  if p_type in ('cutting_out','remnant_in') then raise exception 'USE_START_CUTTING'; end if;
  if p_type = 'adjustment' then
    if not public.has_role('pemilik') then raise exception 'FORBIDDEN'; end if;
  elsif not public.has_any_role(array['produksi','pemilik']::public.app_role[]) then raise exception 'FORBIDDEN'; end if;
  if p_quantity is null or p_quantity = 0 or (p_type <> 'adjustment' and p_quantity < 0) then raise exception 'INVALID_QUANTITY'; end if;

  perform 1 from public.materials where id = p_material_id and is_active for update;
  if not found then raise exception 'MATERIAL_NOT_FOUND'; end if;

  if p_type = 'purchase_in' then v_delta := p_quantity;
  elsif p_type = 'remnant_used' then
    if p_order_id is null then raise exception 'ORDER_REQUIRED'; end if;
    v_delta := -p_quantity; v_pool := 'remnant';
  else v_delta := p_quantity; end if;

  select coalesce(sum(quantity_delta), 0) into v_bal from public.stock_movements where material_id = p_material_id and pool = v_pool;
  if v_bal + v_delta < 0 then
    return jsonb_build_object('ok', false, 'code', case when v_pool = 'remnant' then 'REMNANT_INSUFFICIENT' else 'NEGATIVE_STOCK' end, 'balance', v_bal);
  end if;

  insert into public.stock_movements (material_id, pool, movement_type, quantity_delta, order_id, reason)
  values (p_material_id, v_pool, p_type, v_delta, p_order_id, nullif(trim(p_reason), '')) returning id into v_id;
  if v_delta > 0 and v_pool = 'main' then perform private.refresh_material_holds(array[p_material_id]); end if;
  return jsonb_build_object('ok', true, 'movement_id', v_id, 'balance', v_bal + v_delta);
end $$;

-- Mulai pemotongan: mewajibkan pemakaian aktual setiap bahan yang dicadangkan dan data sisa potongan.
create or replace function public.start_cutting(p_order_id uuid, p_usage jsonb, p_remnants jsonb default '[]'::jsonb,
                                                p_confirm_no_remnant boolean default false, p_allow_negative boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_o public.orders; v_rem jsonb := coalesce(p_remnants, '[]'::jsonb); v_missing jsonb; v_extra jsonb; v_short jsonb; v_over jsonb; r record;
begin
  if not public.has_any_role(array['produksi','pemilik']::public.app_role[]) then raise exception 'FORBIDDEN'; end if;
  if p_allow_negative and not public.has_role('pemilik') then raise exception 'FORBIDDEN'; end if;
  select * into v_o from public.orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if v_o.status <> 'spk_issued' then raise exception 'INVALID_TRANSITION:% -> cutting', v_o.status; end if;
  if v_o.on_hold then raise exception 'ORDER_ON_HOLD'; end if;
  if v_o.material_hold then return jsonb_build_object('ok', false, 'code', 'MATERIAL_HOLD', 'eta', v_o.material_hold_eta); end if;
  if p_usage is null or jsonb_typeof(p_usage) <> 'array' or jsonb_array_length(p_usage) = 0 or jsonb_typeof(v_rem) <> 'array' then
    return jsonb_build_object('ok', false, 'code', 'USAGE_REQUIRED');
  end if;
  if exists (select 1 from jsonb_to_recordset(p_usage) as u(material_id uuid, quantity numeric) where u.material_id is null or u.quantity is null or u.quantity < 0)
     or exists (select 1 from jsonb_to_recordset(v_rem) as m(material_id uuid, quantity numeric) where m.material_id is null or m.quantity is null or m.quantity <= 0) then
    return jsonb_build_object('ok', false, 'code', 'INVALID_QUANTITY');
  end if;

  select jsonb_agg(jsonb_build_object('material_id', rs.material_id, 'material_name', mt.name)) into v_missing
    from public.stock_reservations rs join public.materials mt on mt.id = rs.material_id
   where rs.order_id = p_order_id and rs.status = 'active'
     and rs.material_id not in (select u.material_id from jsonb_to_recordset(p_usage) as u(material_id uuid, quantity numeric));
  if v_missing is not null then return jsonb_build_object('ok', false, 'code', 'USAGE_MISSING', 'missing', v_missing); end if;

  select jsonb_agg(distinct u.material_id) into v_extra from jsonb_to_recordset(p_usage) as u(material_id uuid, quantity numeric)
   where u.material_id not in (select material_id from public.stock_reservations where order_id = p_order_id and status = 'active');
  if v_extra is not null then return jsonb_build_object('ok', false, 'code', 'USAGE_NOT_RESERVED', 'materials', v_extra); end if;

  if not p_confirm_no_remnant and jsonb_array_length(v_rem) = 0 then return jsonb_build_object('ok', false, 'code', 'REMNANT_REQUIRED'); end if;
  select jsonb_agg(jsonb_build_object('material_id', m.material_id)) into v_over
    from (select material_id, sum(quantity) as quantity from jsonb_to_recordset(v_rem) as x(material_id uuid, quantity numeric) group by material_id) m
    left join (select material_id, sum(quantity) as quantity from jsonb_to_recordset(p_usage) as x(material_id uuid, quantity numeric) group by material_id) u
           on u.material_id = m.material_id
   where u.material_id is null or m.quantity > u.quantity;
  if v_over is not null then return jsonb_build_object('ok', false, 'code', 'REMNANT_EXCEEDS_USAGE', 'materials', v_over); end if;

  perform 1 from public.materials
   where id in (select u.material_id from jsonb_to_recordset(p_usage) as u(material_id uuid, quantity numeric)) order by id for update;
  select jsonb_agg(jsonb_build_object('material_id', u.material_id, 'material_name', mt.name, 'on_hand', b.bal, 'usage', u.quantity)) into v_short
    from (select material_id, sum(quantity) as quantity from jsonb_to_recordset(p_usage) as x(material_id uuid, quantity numeric) group by material_id) u
    join public.materials mt on mt.id = u.material_id
    cross join lateral (select coalesce(sum(s.quantity_delta), 0) as bal from public.stock_movements s
                         where s.material_id = u.material_id and s.pool = 'main') b
   where b.bal < u.quantity;
  if v_short is not null and not p_allow_negative then
    return jsonb_build_object('ok', false, 'code', 'STOCK_PHYSICAL_SHORT', 'shortages', v_short);
  end if;

  for r in select material_id, sum(quantity) as quantity from jsonb_to_recordset(p_usage) as x(material_id uuid, quantity numeric) group by material_id having sum(quantity) > 0 loop
    insert into public.stock_movements (material_id, pool, movement_type, quantity_delta, order_id, reason)
    values (r.material_id, 'main', 'cutting_out', -r.quantity, p_order_id, 'Pemakaian pemotongan');
  end loop;
  for r in select material_id, sum(quantity) as quantity from jsonb_to_recordset(v_rem) as x(material_id uuid, quantity numeric) group by material_id loop
    insert into public.stock_movements (material_id, pool, movement_type, quantity_delta, order_id, reason)
    values (r.material_id, 'remnant', 'remnant_in', r.quantity, p_order_id, 'Sisa potongan');
  end loop;
  update public.stock_reservations set status = 'consumed', closed_at = now(), expires_at = null
   where order_id = p_order_id and status = 'active';
  perform private.change_status(p_order_id, 'cutting');
  return jsonb_build_object('ok', true);
end $$;

-- Opname: selisih kecil (<= toleransi) langsung diterapkan; selisih besar menunggu persetujuan pemilik.
create or replace function public.submit_count(p_material_id uuid, p_pool public.stock_pool, p_counted numeric, p_reason text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_sys numeric; v_var numeric; v_tol numeric; v_count uuid; v_status public.count_status; v_mv uuid;
begin
  if not public.has_any_role(array['produksi','pemilik']::public.app_role[]) then raise exception 'FORBIDDEN'; end if;
  if p_counted is null or p_counted < 0 then raise exception 'INVALID_QUANTITY'; end if;
  perform 1 from public.materials where id = p_material_id and is_active for update;
  if not found then raise exception 'MATERIAL_NOT_FOUND'; end if;
  select coalesce(sum(quantity_delta), 0) into v_sys from public.stock_movements where material_id = p_material_id and pool = p_pool;
  v_var := p_counted - v_sys;
  if v_var <> 0 and nullif(trim(p_reason), '') is null then raise exception 'REASON_REQUIRED'; end if;
  select abs(v_sys) * count_tolerance_pct / 100.0 into v_tol from public.studio_settings where id = 1;

  if v_var = 0 or abs(v_var) <= v_tol then
    v_status := 'applied';
    insert into public.stock_counts (material_id, pool, system_qty, counted_qty, variance, reason, status, decided_by, decided_at)
    values (p_material_id, p_pool, v_sys, p_counted, v_var, nullif(trim(p_reason), ''), v_status, (select auth.uid()), now()) returning id into v_count;
    if v_var <> 0 then
      insert into public.stock_movements (material_id, pool, movement_type, quantity_delta, reason)
      values (p_material_id, p_pool, 'adjustment', v_var, 'Opname: ' || trim(p_reason)) returning id into v_mv;
      if v_var > 0 and p_pool = 'main' then perform private.refresh_material_holds(array[p_material_id]); end if;
    end if;
  else
    v_status := 'pending_approval';
    insert into public.stock_counts (material_id, pool, system_qty, counted_qty, variance, reason, status)
    values (p_material_id, p_pool, v_sys, p_counted, v_var, trim(p_reason), v_status) returning id into v_count;
    insert into public.approvals (kind, reason, payload)
    values ('count_variance', trim(p_reason), jsonb_build_object('count_id', v_count));
  end if;
  return jsonb_build_object('ok', true, 'count_id', v_count, 'status', v_status, 'variance', v_var, 'system_qty', v_sys);
end $$;

create or replace function public.mark_materials_purchased(p_order_id uuid, p_at timestamptz default now()) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_any_role(array['admin','produksi','pemilik']::public.app_role[]) then raise exception 'FORBIDDEN'; end if;
  update public.orders set material_purchased_at = coalesce(p_at, now())
   where id = p_order_id and status in ('accepted','dp_received','spk_issued') and not on_hold;
  if not found then raise exception 'INVALID_TRANSITION'; end if;
end $$;

-- Revisi setelah pemotongan dimulai: hanya ukuran, penerima, dan catatan ukuran pada baris yang sudah ada (jumlah tetap).
create or replace function public.request_late_revision(p_order_id uuid, p_changes jsonb, p_summary text, p_loss_note text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_status public.order_status; v_id uuid; c record;
begin
  if not public.has_any_role(array['admin','pemilik']::public.app_role[]) then raise exception 'FORBIDDEN'; end if;
  if nullif(trim(p_summary), '') is null or nullif(trim(p_loss_note), '') is null then raise exception 'REASON_REQUIRED'; end if;
  select status into v_status from public.orders where id = p_order_id;
  if v_status not in ('cutting','decorating','sewing','qc_packing') then raise exception 'INVALID_TRANSITION'; end if;
  if p_changes is null or jsonb_typeof(p_changes) <> 'array' or jsonb_array_length(p_changes) = 0 then raise exception 'EMPTY_ORDER'; end if;
  for c in select * from jsonb_to_recordset(p_changes) as x(order_item_id uuid) loop
    if not exists (select 1 from public.order_items where id = c.order_item_id and order_id = p_order_id) then raise exception 'INVALID_ITEM'; end if;
  end loop;
  insert into public.approvals (kind, order_id, reason, payload)
  values ('late_revision', p_order_id, trim(p_summary), jsonb_build_object('changes', p_changes, 'loss_note', trim(p_loss_note)))
  returning id into v_id;
  return v_id;
exception when unique_violation then raise exception 'ALREADY_PENDING';
end $$;

create or replace function public.decide_approval(p_approval_id uuid, p_approve boolean, p_note text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a public.approvals; o public.orders; v_res jsonb; c record; v_ver integer; v_mv uuid; v_cnt public.stock_counts;
begin
  if not public.has_role('pemilik') then raise exception 'FORBIDDEN'; end if;
  select * into a from public.approvals where id = p_approval_id for update;
  if not found then raise exception 'APPROVAL_NOT_FOUND'; end if;
  if a.status <> 'pending' then raise exception 'ALREADY_DECIDED'; end if;

  if p_approve then
    if a.kind = 'stock_override' then
      select * into o from public.orders where id = a.order_id for update;
      if o.status <> 'draft' then raise exception 'INVALID_TRANSITION'; end if;
      v_res := private.accept_core(o, true);
      if not (v_res->>'ok')::boolean then return v_res; end if;
      update public.orders set material_hold_eta = (a.payload->>'eta')::date where id = o.id and material_hold;
    elsif a.kind = 'count_variance' then
      select * into v_cnt from public.stock_counts where id = (a.payload->>'count_id')::uuid for update;
      perform 1 from public.materials where id = v_cnt.material_id for update;
      insert into public.stock_movements (material_id, pool, movement_type, quantity_delta, reason)
      values (v_cnt.material_id, v_cnt.pool, 'adjustment', v_cnt.counted_qty - (select coalesce(sum(quantity_delta),0) from public.stock_movements where material_id = v_cnt.material_id and pool = v_cnt.pool),
              'Opname disetujui: ' || coalesce(v_cnt.reason, ''));
      update public.stock_counts set status = 'applied', decided_by = (select auth.uid()), decided_at = now() where id = v_cnt.id;
      if v_cnt.pool = 'main' then perform private.refresh_material_holds(array[v_cnt.material_id]); end if;
    elsif a.kind = 'packing_exception' then
      update public.orders set packing_exception_ok = true where id = a.order_id;
    elsif a.kind = 'late_revision' then
      select * into o from public.orders where id = a.order_id for update;
      for c in select * from jsonb_to_recordset(a.payload->'changes') as x(order_item_id uuid, size text, recipient_label text, size_note text) loop
        update public.order_items
           set size = coalesce(c.size, size), recipient_label = coalesce(nullif(trim(c.recipient_label), ''), recipient_label),
               size_note = coalesce(nullif(trim(c.size_note), ''), size_note)
         where id = c.order_item_id and order_id = o.id;
      end loop;
      v_ver := o.current_version + 1;
      update public.orders set current_version = v_ver where id = o.id;
      insert into public.order_revisions (order_id, version, summary, snapshot)
      values (o.id, v_ver, 'Revisi setelah pemotongan: ' || a.reason || ' | Estimasi kerugian: ' || (a.payload->>'loss_note'), private.order_snapshot(o.id));
    end if;
    update public.approvals set status = 'approved', decided_by = (select auth.uid()), decided_at = now(), decision_note = p_note where id = a.id;
  else
    if a.kind = 'count_variance' then
      update public.stock_counts set status = 'rejected', decided_by = (select auth.uid()), decided_at = now() where id = (a.payload->>'count_id')::uuid;
    end if;
    update public.approvals set status = 'rejected', decided_by = (select auth.uid()), decided_at = now(), decision_note = p_note where id = a.id;
  end if;
  return jsonb_build_object('ok', true, 'status', case when p_approve then 'approved' else 'rejected' end);
end $$;
