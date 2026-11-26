\set ON_ERROR_STOP on
\set owner 'reset role; set request.jwt.claim.sub to ''00000000-0000-0000-0000-0000000000a1''; set role authenticated;'
\set admin 'reset role; set request.jwt.claim.sub to ''00000000-0000-0000-0000-0000000000a2''; set role authenticated;'
\set prod  'reset role; set request.jwt.claim.sub to ''00000000-0000-0000-0000-0000000000a3''; set role authenticated;'
\set adminpack 'reset role; set request.jwt.claim.sub to ''00000000-0000-0000-0000-0000000000a4''; set role authenticated;'
\set su 'reset role;'

:prod
do $$ begin perform public.record_movement('b0000000-0000-0000-0000-000000000002','purchase_in',40,'hijau masuk'); end $$;

\echo '== T18 pembatalan dan aturan DP hangus'
:admin
do $$ declare r jsonb; v_id uuid; p uuid; begin
  r := public.create_draft_order('c0000000-0000-0000-0000-000000000001', current_date + 9, 900000, null, null, null,
       jsonb_build_array(jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000001','size','S','quantity',3,'fabric_material_id','b0000000-0000-0000-0000-000000000002')));
  v_id := (r->>'order_id')::uuid; perform t.put('S', v_id::text);
  r := public.accept_order(v_id); perform t.ok((r->>'ok')::boolean, 'T18a pesanan S diterima (hijau tersedia)');
  p := public.record_payment(v_id, 'dp', 450000, 'BCA', null); perform public.settle_payment(p);
  perform t.raises(format('select public.cancel_order(%L, ''batal'', true)', v_id), 'FORBIDDEN', 'T18b admin tidak dapat menghanguskan DP');
  perform public.mark_materials_purchased(v_id);
end $$;
:owner
do $$ declare v_id uuid := t.get('S')::uuid; begin
  perform public.cancel_order(v_id, 'Pelanggan membatalkan setelah bahan dibeli', true);
  perform t.ok((select status = 'cancelled' and dp_forfeited from public.orders where id = v_id), 'T18c pemilik membatalkan dan menghanguskan DP (bahan sudah dibeli)');
  perform t.ok((select count(*) from public.stock_reservations where order_id = v_id and status = 'active') = 0, 'T18d reservasi dilepas');
end $$;
:admin
do $$ declare r jsonb; v_id uuid; begin
  r := public.create_draft_order('c0000000-0000-0000-0000-000000000001', current_date + 9, 300000, null, null, null,
       jsonb_build_array(jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000001','size','S','quantity',1,'fabric_material_id','b0000000-0000-0000-0000-000000000002')));
  v_id := (r->>'order_id')::uuid; perform public.accept_order(v_id); perform t.put('S2', v_id::text);
end $$;
:owner
do $$ begin
  perform t.raises(format('select public.cancel_order(%L, ''batal'', true)', t.get('S2')), 'FORFEIT_NOT_ALLOWED', 'T18e DP tidak dapat hangus bila belum ada DP settled atau bahan belum dibeli');
end $$;
:admin
do $$ begin
  perform public.cancel_order(t.get('S2')::uuid, 'Pelanggan batal sebelum DP', false);
  perform t.ok((select status = 'cancelled' and not dp_forfeited from public.orders where id = t.get('S2')::uuid), 'T18f admin membatalkan sebelum DP tanpa hangus');
end $$;

\echo '== T19 revisi pesanan yang sudah diterima memeriksa ulang stok'
:admin
do $$ declare r jsonb; v_id uuid; begin
  r := public.create_draft_order('c0000000-0000-0000-0000-000000000001', current_date + 9, 900000, null, null, null,
       jsonb_build_array(jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000001','size','S','quantity',3,'fabric_material_id','b0000000-0000-0000-0000-000000000002')));
  v_id := (r->>'order_id')::uuid; perform public.accept_order(v_id); perform t.put('V', v_id::text);
  r := public.revise_order(v_id, 1, '[{"product_id":"d0000000-0000-0000-0000-000000000001","size":"S","quantity":200,"fabric_material_id":"b0000000-0000-0000-0000-000000000002"}]'::jsonb, null, null, null, 'tambah besar');
  perform t.ok(r->>'code' = 'STOCK_SHORTAGE', 'T19a revisi yang melampaui stok ditolak');
  perform t.ok((select quantity from public.stock_reservations where order_id = v_id and status = 'active') = 3.000 and (select quantity from public.order_items where order_id = v_id) = 3, 'T19b reservasi dan item tidak berubah setelah penolakan');
  r := public.revise_order(v_id, 1, '[{"product_id":"d0000000-0000-0000-0000-000000000001","size":"L","quantity":5,"fabric_material_id":"b0000000-0000-0000-0000-000000000002"}]'::jsonb, null, null, null, 'ganti ukuran dan jumlah');
  perform t.ok((r->>'ok')::boolean and (select quantity from public.stock_reservations where order_id = v_id and status = 'active') = 6.000, 'T19c revisi yang muat menyesuaikan reservasi menjadi 6 m (5 x 1,2)');
end $$;

\echo '== T20 reservasi kedaluwarsa dilepas penjadwal'
:admin
do $$ declare r jsonb; v_id uuid; begin
  r := public.create_draft_order('c0000000-0000-0000-0000-000000000001', current_date + 9, 300000, null, null, null,
       jsonb_build_array(jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000001','size','S','quantity',1,'fabric_material_id','b0000000-0000-0000-0000-000000000002')));
  v_id := (r->>'order_id')::uuid; perform public.accept_order(v_id); perform t.put('W', v_id::text);
end $$;
:su
update public.stock_reservations set expires_at = now() - interval '1 hour' where order_id = (select t.get('W')::uuid);
do $$ declare n integer; begin
  n := private.release_expired_reservations();
  perform t.ok(n >= 1 and (select status from public.orders where id = t.get('W')::uuid) = 'cancelled', 'T20a pesanan tanpa DP yang kedaluwarsa dibatalkan otomatis');
  perform t.ok((select count(*) from public.stock_reservations where order_id = t.get('W')::uuid and status = 'active') = 0, 'T20b reservasi dilepas');
  perform t.ok((select status from public.orders where id = t.get('V')::uuid) = 'accepted', 'T20c pesanan lain tidak terpengaruh');
end $$;

\echo '== T21 penahanan pesanan (hold)'
:admin
do $$ declare p uuid; begin
  perform public.set_hold(t.get('V')::uuid, 'Bukti transfer terindikasi palsu');
  p := public.record_payment(t.get('V')::uuid, 'dp', 450000, 'BCA', null);
  perform t.raises(format('select public.settle_payment(%L)', p), 'ORDER_ON_HOLD', 'T21a pesanan yang ditahan tidak berpindah status');
  perform t.raises(format('select public.release_hold(%L)', t.get('V')), 'FORBIDDEN', 'T21b admin tidak dapat melepas penahanan');
end $$;
:owner
do $$ begin perform public.release_hold(t.get('V')::uuid); perform t.ok(not (select on_hold from public.orders where id = t.get('V')::uuid), 'T21c pemilik melepas penahanan'); end $$;

\echo '== T22 pengguna dan peran'
:su
update public.profiles set is_active = false where id = '00000000-0000-0000-0000-0000000000a2';
:admin
do $$ begin perform t.raises($q$select public.create_draft_order('c0000000-0000-0000-0000-000000000001', current_date + 3, 1, null, null, null, '[{}]'::jsonb)$q$, 'FORBIDDEN', 'T22a pengguna nonaktif ditolak'); end $$;
:owner
do $$ begin perform public.set_user_active('00000000-0000-0000-0000-0000000000a2', true); perform t.ok(true, 'T22b pemilik mengaktifkan kembali pengguna'); end $$;
:admin
do $$ begin
  perform t.raises($q$insert into public.user_roles (user_id, role) values ('00000000-0000-0000-0000-0000000000a2','pemilik')$q$, 'row-level security', 'T22c admin tidak dapat memberi dirinya peran pemilik');
  perform t.raises($q$update public.profiles set is_active = false where id = '00000000-0000-0000-0000-0000000000a3'$q$, 'permission denied', 'T22d admin tidak dapat menonaktifkan pengguna lain lewat tabel');
end $$;
:owner
do $$ begin
  perform t.raises($q$delete from public.user_roles where user_id = '00000000-0000-0000-0000-0000000000a1' and role = 'pemilik'$q$, 'LAST_OWNER', 'T22e pemilik terakhir tidak dapat dihapus');
  perform t.raises($q$select public.set_user_active('00000000-0000-0000-0000-0000000000a1', false)$q$, 'CANNOT_DEACTIVATE_SELF', 'T22f pemilik tidak menonaktifkan dirinya sendiri');
end $$;

\echo '== T23 pemeriksa kedua pada pengemasan dan pengecualian'
:owner
update public.studio_settings set require_second_checker = true where id = 1;
:admin
do $$ declare r jsonb; v_id uuid; begin
  r := public.create_draft_order('c0000000-0000-0000-0000-000000000001', current_date + 9, 300000, null, null, null,
       jsonb_build_array(jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000001','size','S','quantity',2,'fabric_material_id','b0000000-0000-0000-0000-000000000002')));
  v_id := (r->>'order_id')::uuid; perform public.accept_order(v_id); perform t.put('R', v_id::text);
end $$;
:su
update public.orders set status = 'qc_packing' where id = (select t.get('R')::uuid);
:adminpack
do $$ declare v_item uuid; r jsonb; begin
  select id into v_item from public.order_items where order_id = t.get('R')::uuid;
  perform public.save_package(t.get('R')::uuid, 1, jsonb_build_array(jsonb_build_object('order_item_id', v_item, 'quantity', 2)));
  r := public.complete_packing(t.get('R')::uuid);
  perform t.ok(r->>'code' = 'SECOND_CHECKER_REQUIRED', 'T23a pengemas tidak boleh memeriksa sendiri bila pemeriksa kedua diwajibkan');
end $$;
:prod
do $$ declare r jsonb; begin
  r := public.complete_packing(t.get('R')::uuid);
  perform t.ok((r->>'ok')::boolean, 'T23b pemeriksa berbeda dapat menyelesaikan');
end $$;
:owner
update public.studio_settings set require_second_checker = false where id = 1;
:admin
do $$ declare r jsonb; v_id uuid; v_ap uuid; begin
  r := public.create_draft_order('c0000000-0000-0000-0000-000000000001', current_date + 9, 300000, null, null, null,
       jsonb_build_array(jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000001','size','S','quantity',4,'fabric_material_id','b0000000-0000-0000-0000-000000000002')));
  v_id := (r->>'order_id')::uuid; perform public.accept_order(v_id); perform t.put('X', v_id::text);
end $$;
:su
update public.orders set status = 'qc_packing' where id = (select t.get('X')::uuid);
:prod
do $$ declare v_item uuid; r jsonb; begin
  select id into v_item from public.order_items where order_id = t.get('X')::uuid;
  perform public.save_package(t.get('X')::uuid, 1, jsonb_build_array(jsonb_build_object('order_item_id', v_item, 'quantity', 3)));
  perform t.put('XITEM', v_item::text);
  r := public.complete_packing(t.get('X')::uuid);
  perform t.ok(r->>'code' = 'PACKING_MISMATCH', 'T23c selisih diblokir sebelum pengecualian');
  perform t.put('XAP', public.request_packing_exception(t.get('X')::uuid, 'Satu potong dikirim menyusul')::text);
end $$;
:owner
do $$ begin perform public.decide_approval(t.get('XAP')::uuid, true, 'boleh kirim bertahap'); end $$;
:prod
do $$ declare r jsonb; begin
  r := public.complete_packing(t.get('X')::uuid);
  perform t.ok((r->>'ok')::boolean and r->>'result' = 'exception', 'T23d dengan pengecualian disetujui pemilik, pengemasan selesai bertanda exception');
end $$;

\echo '== T24 hak eksekusi fungsi'
:su
do $$ begin
  perform t.ok(not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                            where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')), 'T24a anon tidak dapat mengeksekusi fungsi public mana pun');
  perform t.ok(not has_function_privilege('authenticated', 'public.log_audit()', 'execute')
           and not has_function_privilege('authenticated', 'public.validate_order_item()', 'execute')
           and not has_function_privilege('authenticated', 'public.guard_last_owner()', 'execute'), 'T24b fungsi pemicu tidak dapat dipanggil dari API');
  perform t.ok(not has_schema_privilege('authenticated', 'private', 'usage') and not has_schema_privilege('anon', 'private', 'usage'), 'T24c schema private tertutup untuk API');
  perform t.ok((select count(*) from pg_tables where schemaname = 'public' and not rowsecurity) = 0, 'T24d RLS aktif pada seluruh tabel public');
  perform t.ok((select count(*) from public.audit_logs where table_name = 'orders') > 5, 'T24e audit log mencatat perubahan orders');
end $$;
