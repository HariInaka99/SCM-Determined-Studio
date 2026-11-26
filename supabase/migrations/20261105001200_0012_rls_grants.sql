-- Prinsip: tidak ada akses anon. Penulisan data bisnis hanya lewat fungsi (security definer) yang memeriksa peran.
revoke all on all tables in schema public from anon, authenticated, public;
revoke all on all functions in schema public from public, anon, authenticated;
-- Fungsi baru tidak boleh otomatis dapat dieksekusi oleh API. Beri grant eksplisit pada tiap migration.
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
-- Tabel append-only: tidak ada peran API (termasuk service_role) yang boleh mengubah atau menghapus barisnya.
revoke update, delete, truncate on public.stock_movements, public.audit_logs, public.order_revisions,
  public.packing_checks, public.order_status_history from authenticated, service_role;
revoke all on all sequences in schema public from anon, authenticated;
grant usage on schema public to authenticated, service_role;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- ===== Baca =====
create policy sel_internal on public.profiles            for select to authenticated using ((select public.has_any_role(array['admin','produksi','pemilik']::public.app_role[])));
create policy sel_roles_own on public.user_roles          for select to authenticated using (user_id = (select auth.uid()) or (select public.has_role('pemilik')));
create policy sel_settings on public.studio_settings      for select to authenticated using ((select public.has_any_role(array['admin','pemilik']::public.app_role[])));
create policy sel_cat on public.product_categories        for select to authenticated using ((select public.has_any_role(array['admin','produksi','pemilik']::public.app_role[])));
create policy sel_prod on public.products                 for select to authenticated using ((select public.has_any_role(array['admin','produksi','pemilik']::public.app_role[])));
create policy sel_specs on public.product_size_specs      for select to authenticated using ((select public.has_any_role(array['admin','produksi','pemilik']::public.app_role[])));
create policy sel_mat on public.materials                 for select to authenticated using ((select public.has_any_role(array['admin','produksi','pemilik']::public.app_role[])));
create policy sel_alt on public.material_alternatives     for select to authenticated using ((select public.has_any_role(array['admin','produksi','pemilik']::public.app_role[])));
create policy sel_rules on public.consumption_rules       for select to authenticated using ((select public.has_any_role(array['admin','produksi','pemilik']::public.app_role[])));
create policy sel_cust on public.customers                for select to authenticated using ((select public.has_any_role(array['admin','pemilik']::public.app_role[])));
create policy sel_orders on public.orders                 for select to authenticated using ((select public.has_any_role(array['admin','pemilik']::public.app_role[])));
create policy sel_items on public.order_items             for select to authenticated using ((select public.has_any_role(array['admin','produksi','pemilik']::public.app_role[])));
create policy sel_revs on public.order_revisions          for select to authenticated using ((select public.has_any_role(array['admin','pemilik']::public.app_role[])));
create policy sel_hist on public.order_status_history     for select to authenticated using ((select public.has_any_role(array['admin','produksi','pemilik']::public.app_role[])));
create policy sel_files on public.design_files            for select to authenticated using ((select public.has_any_role(array['admin','produksi','pemilik']::public.app_role[])));
create policy sel_mv on public.stock_movements            for select to authenticated using ((select public.has_any_role(array['admin','produksi','pemilik']::public.app_role[])));
create policy sel_res on public.stock_reservations        for select to authenticated using ((select public.has_any_role(array['admin','produksi','pemilik']::public.app_role[])));
create policy sel_counts on public.stock_counts           for select to authenticated using ((select public.has_any_role(array['admin','produksi','pemilik']::public.app_role[])));
create policy sel_stage on public.production_stage_logs   for select to authenticated using ((select public.has_any_role(array['admin','produksi','pemilik']::public.app_role[])));
create policy sel_pkg on public.packages                  for select to authenticated using ((select public.has_any_role(array['admin','produksi','pemilik']::public.app_role[])));
create policy sel_pkgi on public.package_items            for select to authenticated using ((select public.has_any_role(array['admin','produksi','pemilik']::public.app_role[])));
create policy sel_pchk on public.packing_checks           for select to authenticated using ((select public.has_any_role(array['admin','produksi','pemilik']::public.app_role[])));
create policy sel_pay on public.payments                  for select to authenticated using ((select public.has_any_role(array['admin','pemilik']::public.app_role[])));
create policy sel_ship on public.shipments                for select to authenticated using ((select public.has_any_role(array['admin','pemilik']::public.app_role[])));
create policy sel_trans on public.status_transitions      for select to authenticated using ((select public.has_any_role(array['admin','produksi','pemilik']::public.app_role[])));
create policy sel_appr on public.approvals                for select to authenticated using ((select public.has_role('pemilik')) or requested_by = (select auth.uid()));
create policy sel_audit on public.audit_logs              for select to authenticated using ((select public.has_role('pemilik')));

grant select on public.profiles, public.user_roles, public.studio_settings, public.product_categories, public.products,
  public.product_size_specs, public.materials, public.material_alternatives, public.consumption_rules, public.customers,
  public.orders, public.order_items, public.order_revisions, public.order_status_history, public.design_files,
  public.stock_movements, public.stock_reservations, public.stock_counts, public.production_stage_logs, public.packages,
  public.package_items, public.packing_checks, public.payments, public.shipments, public.status_transitions,
  public.approvals, public.audit_logs to authenticated;
grant select on public.v_stock_overview, public.v_orders_production, public.v_production_queue,
  public.v_packing_errors_monthly, public.v_stage_durations, public.v_monthly_volume to authenticated;

-- ===== Tulis langsung (selebihnya lewat fungsi) =====
-- Profil sendiri: hanya nama dan telepon. Mengaktifkan atau menonaktifkan pengguna lewat set_user_active.
create policy upd_profile_self on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
grant update (full_name, phone) on public.profiles to authenticated;

-- Peran pengguna dan master data: hanya pemilik.
create policy owner_roles_ins on public.user_roles for insert to authenticated with check ((select public.has_role('pemilik')));
create policy owner_roles_del on public.user_roles for delete to authenticated using ((select public.has_role('pemilik')));
grant insert, delete on public.user_roles to authenticated;

create policy owner_settings_upd on public.studio_settings for update to authenticated
  using ((select public.has_role('pemilik'))) with check ((select public.has_role('pemilik')));
grant update (studio_name, contact_whatsapp, address, bank_accounts, dp_percent, waste_percent, reservation_expiry_days,
              count_tolerance_pct, require_second_checker) on public.studio_settings to authenticated;

do $$
declare t text;
begin
  foreach t in array array['product_categories','products','product_size_specs','materials','material_alternatives','consumption_rules'] loop
    execute format('create policy owner_ins on public.%I for insert to authenticated with check ((select public.has_role(''pemilik'')))', t);
    execute format('create policy owner_upd on public.%I for update to authenticated using ((select public.has_role(''pemilik''))) with check ((select public.has_role(''pemilik'')))', t);
    execute format('create policy owner_del on public.%I for delete to authenticated using ((select public.has_role(''pemilik'')))', t);
    execute format('grant insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Pelanggan dan berkas desain: admin dan pemilik.
create policy cust_ins on public.customers for insert to authenticated with check ((select public.has_any_role(array['admin','pemilik']::public.app_role[])));
create policy cust_upd on public.customers for update to authenticated using ((select public.has_any_role(array['admin','pemilik']::public.app_role[]))) with check ((select public.has_any_role(array['admin','pemilik']::public.app_role[])));
grant insert, update on public.customers to authenticated;
create policy files_ins on public.design_files for insert to authenticated with check ((select public.has_any_role(array['admin','pemilik']::public.app_role[])));
create policy files_del on public.design_files for delete to authenticated using ((select public.has_any_role(array['admin','pemilik']::public.app_role[])));
grant insert, delete on public.design_files to authenticated;

-- ===== Fungsi yang boleh dipanggil dari aplikasi =====
grant execute on function
  public.has_any_role(public.app_role[]), public.has_role(public.app_role),
  public.create_draft_order(uuid, date, integer, text, text, text, jsonb),
  public.revise_order(uuid, integer, jsonb, date, integer, text, text),
  public.check_stock(uuid), public.preview_stock(jsonb, uuid), public.accept_order(uuid), public.request_override(uuid, text, date),
  public.record_movement(uuid, public.stock_movement_type, numeric, text, uuid),
  public.start_cutting(uuid, jsonb, jsonb, boolean, boolean),
  public.submit_count(uuid, public.stock_pool, numeric, text),
  public.mark_materials_purchased(uuid, timestamptz),
  public.request_late_revision(uuid, jsonb, text, text),
  public.decide_approval(uuid, boolean, text),
  public.transition_status(uuid, public.order_status, text, public.delay_reason, text),
  public.rollback_status(uuid, public.order_status, text),
  public.record_payment(uuid, public.payment_kind, integer, text, text),
  public.settle_payment(uuid), public.reject_payment(uuid, text),
  public.save_package(uuid, integer, jsonb), public.verify_packing(uuid), public.complete_packing(uuid),
  public.request_packing_exception(uuid, text),
  public.ship_order(uuid, public.shipment_method, text, text), public.complete_order(uuid),
  public.cancel_order(uuid, text, boolean), public.set_hold(uuid, text), public.release_hold(uuid),
  public.set_user_active(uuid, boolean)
to authenticated;
-- Fungsi pemicu dan penjadwal tidak dibuka: log_audit, handle_new_user, set_updated_at, validate_order_item, guard_last_owner.
