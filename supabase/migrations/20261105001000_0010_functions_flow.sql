-- Perpindahan status produksi yang tidak punya fungsi khusus.
create or replace function public.transition_status(p_order_id uuid, p_to public.order_status, p_reason text default null,
                                                    p_delay public.delay_reason default null, p_delay_note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_to = 'spk_issued' then
    if not public.has_any_role(array['admin','pemilik']::public.app_role[]) then raise exception 'FORBIDDEN'; end if;
  elsif p_to in ('decorating','sewing','qc_packing') then
    if not public.has_any_role(array['produksi','pemilik']::public.app_role[]) then raise exception 'FORBIDDEN'; end if;
  else
    raise exception 'USE_DEDICATED_FUNCTION';
  end if;
  perform private.change_status(p_order_id, p_to, p_reason, p_delay, p_delay_note);
end $$;

create or replace function public.rollback_status(p_order_id uuid, p_to public.order_status, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare v_from public.order_status;
begin
  if not public.has_role('pemilik') then raise exception 'FORBIDDEN'; end if;
  if nullif(trim(p_reason), '') is null then raise exception 'REASON_REQUIRED'; end if;
  select status into v_from from public.orders where id = p_order_id;
  if not exists (select 1 from public.status_transitions where from_status = v_from and to_status = p_to and is_rollback) then
    raise exception 'INVALID_TRANSITION:% -> %', v_from, p_to;
  end if;
  perform private.change_status(p_order_id, p_to, 'Mundur: ' || trim(p_reason));
end $$;

create or replace function public.record_payment(p_order_id uuid, p_kind public.payment_kind, p_amount integer, p_bank text default null, p_note text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_status public.order_status; v_id uuid;
begin
  if not public.has_any_role(array['admin','pemilik']::public.app_role[]) then raise exception 'FORBIDDEN'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'INVALID_AMOUNT'; end if;
  select status into v_status from public.orders where id = p_order_id;
  if p_kind = 'dp' and v_status is distinct from 'accepted' then raise exception 'INVALID_TRANSITION'; end if;
  if p_kind = 'final' and v_status not in ('qc_packing','awaiting_final_payment') then raise exception 'INVALID_TRANSITION'; end if;
  insert into public.payments (order_id, kind, amount, bank, note) values (p_order_id, p_kind, p_amount, p_bank, p_note) returning id into v_id;
  return v_id;
end $$;

-- Admin memvalidasi bukti terhadap mutasi bank, lalu menandai settled. DP settled penuh membuka SPK; pelunasan penuh membuka pengiriman.
create or replace function public.settle_payment(p_payment_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p public.payments; o public.orders; v_paid_kind integer; v_paid_all integer;
begin
  if not public.has_any_role(array['admin','pemilik']::public.app_role[]) then raise exception 'FORBIDDEN'; end if;
  select * into p from public.payments where id = p_payment_id for update;
  if not found then raise exception 'PAYMENT_NOT_FOUND'; end if;
  if p.status <> 'proof_received' then raise exception 'ALREADY_DECIDED'; end if;
  select * into o from public.orders where id = p.order_id for update;
  update public.payments set status = 'settled', settled_at = now(), validated_by = (select auth.uid()) where id = p.id;
  select coalesce(sum(amount), 0) into v_paid_kind from public.payments where order_id = o.id and kind = p.kind and status = 'settled';
  select coalesce(sum(amount), 0) into v_paid_all from public.payments where order_id = o.id and status = 'settled';
  if p.kind = 'dp' and o.status = 'accepted' and v_paid_kind >= o.dp_amount then
    perform private.change_status(o.id, 'dp_received');
    update public.stock_reservations set expires_at = null where order_id = o.id and status = 'active';
  elsif p.kind = 'final' and o.status = 'awaiting_final_payment' and v_paid_all >= o.agreed_total then
    perform private.change_status(o.id, 'ready_to_ship');
  end if;
  return jsonb_build_object('ok', true, 'paid_total', v_paid_all);
end $$;

create or replace function public.reject_payment(p_payment_id uuid, p_note text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_any_role(array['admin','pemilik']::public.app_role[]) then raise exception 'FORBIDDEN'; end if;
  if nullif(trim(p_note), '') is null then raise exception 'REASON_REQUIRED'; end if;
  update public.payments set status = 'rejected', note = coalesce(note || ' | ', '') || trim(p_note), validated_by = (select auth.uid())
   where id = p_payment_id and status = 'proof_received';
  if not found then raise exception 'ALREADY_DECIDED'; end if;
end $$;

-- ===== Pengemasan =====
create or replace function private.packing_lines(p_order_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('order_item_id', i.id, 'line_no', i.line_no, 'size', i.size,
           'recipient_label', i.recipient_label, 'ordered', i.quantity, 'packed', coalesce(pk.q, 0),
           'diff', coalesce(pk.q, 0) - i.quantity) order by i.line_no), '[]'::jsonb)
    from public.order_items i
    left join lateral (select sum(pi.quantity)::integer as q from public.package_items pi where pi.order_item_id = i.id) pk on true
   where i.order_id = p_order_id;
$$;

create or replace function public.save_package(p_order_id uuid, p_package_no integer, p_items jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_status public.order_status; v_pkg uuid; c record;
begin
  if not public.has_any_role(array['produksi','pemilik']::public.app_role[]) then raise exception 'FORBIDDEN'; end if;
  select status into v_status from public.orders where id = p_order_id for update;
  if v_status is distinct from 'qc_packing' then raise exception 'INVALID_TRANSITION'; end if;
  if p_package_no is null or p_package_no < 1 then raise exception 'INVALID_PACKAGE'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then raise exception 'INVALID_PACKAGE'; end if;
  insert into public.packages (order_id, package_no) values (p_order_id, p_package_no)
  on conflict (order_id, package_no) do update set packed_by = (select auth.uid()), updated_at = now() returning id into v_pkg;
  delete from public.package_items where package_id = v_pkg;
  for c in select * from jsonb_to_recordset(p_items) as x(order_item_id uuid, quantity integer) loop
    if c.quantity is null or c.quantity <= 0 then raise exception 'INVALID_PACKAGE'; end if;
    if not exists (select 1 from public.order_items where id = c.order_item_id and order_id = p_order_id) then raise exception 'INVALID_ITEM'; end if;
    insert into public.package_items (package_id, order_item_id, quantity) values (v_pkg, c.order_item_id, c.quantity);
  end loop;
  return v_pkg;
end $$;

create or replace function public.verify_packing(p_order_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_lines jsonb;
begin
  if not public.has_any_role(array['admin','produksi','pemilik']::public.app_role[]) then raise exception 'FORBIDDEN'; end if;
  v_lines := private.packing_lines(p_order_id);
  return jsonb_build_object('ok', not exists (select 1 from jsonb_array_elements(v_lines) l where (l->>'diff')::integer <> 0), 'lines', v_lines);
end $$;

-- Selesai hanya bila jumlah aktual per baris pesanan (ukuran, penerima) sama dengan pesanan. Ketidakcocokan dicatat dan dikembalikan sebagai hasil.
create or replace function public.complete_packing(p_order_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o public.orders; v_lines jsonb; v_bad jsonb; v_cfg public.studio_settings; v_paid integer; v_result public.packing_result;
begin
  if not public.has_any_role(array['produksi','pemilik']::public.app_role[]) then raise exception 'FORBIDDEN'; end if;
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if o.status <> 'qc_packing' then raise exception 'INVALID_TRANSITION:% -> packing_done', o.status; end if;
  if o.on_hold then raise exception 'ORDER_ON_HOLD'; end if;
  select * into v_cfg from public.studio_settings where id = 1;
  if v_cfg.require_second_checker and exists (select 1 from public.packages where order_id = o.id and packed_by = (select auth.uid())) then
    return jsonb_build_object('ok', false, 'code', 'SECOND_CHECKER_REQUIRED');
  end if;
  v_lines := private.packing_lines(o.id);
  select coalesce(jsonb_agg(l), '[]'::jsonb) into v_bad from jsonb_array_elements(v_lines) l where (l->>'diff')::integer <> 0;
  if jsonb_array_length(v_bad) > 0 and not o.packing_exception_ok then
    insert into public.packing_checks (order_id, result, diffs) values (o.id, 'mismatch', v_bad);
    return jsonb_build_object('ok', false, 'code', 'PACKING_MISMATCH', 'lines', v_bad);
  end if;
  v_result := case when jsonb_array_length(v_bad) > 0 then 'exception' else 'match' end;
  insert into public.packing_checks (order_id, result, diffs) values (o.id, v_result, v_bad);
  update public.orders set packing_exception_ok = false where id = o.id;
  select coalesce(sum(amount), 0) into v_paid from public.payments where order_id = o.id and status = 'settled';
  perform private.change_status(o.id, case when v_paid >= o.agreed_total then 'ready_to_ship' else 'awaiting_final_payment' end::public.order_status);
  return jsonb_build_object('ok', true, 'result', v_result);
end $$;

create or replace function public.request_packing_exception(p_order_id uuid, p_reason text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not public.has_any_role(array['admin','produksi','pemilik']::public.app_role[]) then raise exception 'FORBIDDEN'; end if;
  if nullif(trim(p_reason), '') is null then raise exception 'REASON_REQUIRED'; end if;
  if not exists (select 1 from public.orders where id = p_order_id and status = 'qc_packing') then raise exception 'INVALID_TRANSITION'; end if;
  insert into public.approvals (kind, order_id, reason) values ('packing_exception', p_order_id, trim(p_reason)) returning id into v_id;
  return v_id;
exception when unique_violation then raise exception 'ALREADY_PENDING';
end $$;

-- ===== Pengiriman dan penutupan =====
create or replace function public.ship_order(p_order_id uuid, p_method public.shipment_method, p_tracking text default null, p_note text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o public.orders; v_paid integer;
begin
  if not public.has_any_role(array['admin','pemilik']::public.app_role[]) then raise exception 'FORBIDDEN'; end if;
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if o.status <> 'ready_to_ship' then raise exception 'INVALID_TRANSITION:% -> shipped', o.status; end if;
  if o.on_hold then raise exception 'ORDER_ON_HOLD'; end if;
  select coalesce(sum(amount), 0) into v_paid from public.payments where order_id = o.id and status = 'settled';
  if v_paid < o.agreed_total then return jsonb_build_object('ok', false, 'code', 'PAYMENT_NOT_SETTLED', 'paid', v_paid, 'total', o.agreed_total); end if;
  insert into public.shipments (order_id, method, tracking_note, note) values (o.id, p_method, p_tracking, p_note);
  perform private.change_status(o.id, 'shipped');
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.complete_order(p_order_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_any_role(array['admin','pemilik']::public.app_role[]) then raise exception 'FORBIDDEN'; end if;
  perform private.change_status(p_order_id, 'completed');
  update public.shipments set delivered_at = now() where order_id = p_order_id;
end $$;

create or replace function public.cancel_order(p_order_id uuid, p_reason text, p_forfeit_dp boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  if not public.has_any_role(array['admin','pemilik']::public.app_role[]) then raise exception 'FORBIDDEN'; end if;
  if nullif(trim(p_reason), '') is null then raise exception 'REASON_REQUIRED'; end if;
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if o.status in ('shipped','completed','cancelled') then raise exception 'INVALID_TRANSITION'; end if;
  if o.status in ('cutting','decorating','sewing','qc_packing','awaiting_final_payment','ready_to_ship') and not public.has_role('pemilik') then
    raise exception 'FORBIDDEN';
  end if;
  if p_forfeit_dp then
    if not public.has_role('pemilik') then raise exception 'FORBIDDEN'; end if;
    if o.material_purchased_at is null or not exists (select 1 from public.payments where order_id = o.id and kind = 'dp' and status = 'settled') then
      raise exception 'FORFEIT_NOT_ALLOWED';
    end if;
  end if;
  update public.stock_reservations set status = 'released', closed_at = now() where order_id = o.id and status = 'active';
  update public.orders set cancel_reason = trim(p_reason), dp_forfeited = coalesce(p_forfeit_dp, false) where id = o.id;
  perform private.change_status(o.id, 'cancelled', trim(p_reason));
end $$;

create or replace function public.set_hold(p_order_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_any_role(array['admin','pemilik']::public.app_role[]) then raise exception 'FORBIDDEN'; end if;
  if nullif(trim(p_reason), '') is null then raise exception 'REASON_REQUIRED'; end if;
  update public.orders set on_hold = true, hold_reason = trim(p_reason) where id = p_order_id and status not in ('completed','cancelled');
  if not found then raise exception 'INVALID_TRANSITION'; end if;
end $$;

create or replace function public.release_hold(p_order_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role('pemilik') then raise exception 'FORBIDDEN'; end if;
  update public.orders set on_hold = false, hold_reason = null where id = p_order_id;
end $$;

-- Dipanggil penjadwal (pg_cron) saja. Membatalkan pesanan yang belum menerima DP dan reservasinya kedaluwarsa.
create or replace function private.release_expired_reservations() returns integer
language plpgsql security definer set search_path = public as $$
declare v_order uuid; v_n integer := 0;
begin
  for v_order in
    select o.id from public.orders o
     where o.status = 'accepted'
       and exists (select 1 from public.stock_reservations r where r.order_id = o.id and r.status = 'active' and r.expires_at < now())
     for update skip locked
  loop
    update public.stock_reservations set status = 'released', closed_at = now() where order_id = v_order and status = 'active';
    update public.orders set cancel_reason = 'Batas waktu DP terlewat (otomatis)' where id = v_order;
    perform private.change_status(v_order, 'cancelled', 'Batas waktu DP terlewat (otomatis)');
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

-- ===== Pengguna =====
create or replace function public.set_user_active(p_user_id uuid, p_active boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role('pemilik') then raise exception 'FORBIDDEN'; end if;
  if not p_active and p_user_id = (select auth.uid()) then raise exception 'CANNOT_DEACTIVATE_SELF'; end if;
  update public.profiles set is_active = p_active where id = p_user_id;
end $$;

create or replace function public.guard_last_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.role = 'pemilik' and not exists (
       select 1 from public.user_roles ur join public.profiles p on p.id = ur.user_id
        where ur.role = 'pemilik' and p.is_active and ur.user_id <> old.user_id) then
    raise exception 'LAST_OWNER';
  end if;
  return old;
end $$;
create trigger trg_guard_last_owner before delete on public.user_roles for each row execute function public.guard_last_owner();
