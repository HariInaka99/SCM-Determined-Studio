\set ON_ERROR_STOP on
\set owner 'reset role; set request.jwt.claim.sub to ''00000000-0000-0000-0000-0000000000a1''; set role authenticated;'
\set admin 'reset role; set request.jwt.claim.sub to ''00000000-0000-0000-0000-0000000000a2''; set role authenticated;'
\set prod  'reset role; set request.jwt.claim.sub to ''00000000-0000-0000-0000-0000000000a3''; set role authenticated;'
\set adminpack 'reset role; set request.jwt.claim.sub to ''00000000-0000-0000-0000-0000000000a4''; set role authenticated;'
\set norole 'reset role; set request.jwt.claim.sub to ''00000000-0000-0000-0000-0000000000a5''; set role authenticated;'
\set anon 'reset role; set role anon;'
\set su 'reset role;'

reset role;
create table if not exists t.ctx (k text primary key, v text); grant all on t.ctx to public;
create or replace function t.put(p_k text, p_v text) returns void language sql as $$ insert into t.ctx values (p_k, p_v) on conflict (k) do update set v = excluded.v $$;
create or replace function t.get(p_k text) returns text language sql stable as $$ select v from t.ctx where k = p_k $$;
grant execute on all functions in schema t to public;

\echo '== T01 anon tidak punya akses'
:anon
do $$ begin
  perform t.raises('select count(*) from public.orders', 'permission denied', 'T01a anon tidak dapat membaca orders');
  perform t.raises('select public.has_role(''admin'')', 'permission denied', 'T01b anon tidak dapat memanggil has_role');
end $$;

\echo '== T02 stok awal oleh produksi'
:prod
do $$ declare r jsonb; begin
  r := public.record_movement('b0000000-0000-0000-0000-000000000001', 'purchase_in', 10, 'stok awal uji');
  perform t.ok((r->>'ok')::boolean and (r->>'balance')::numeric = 10, 'T02a produksi mencatat stok masuk 10 meter');
  perform t.raises($q$select public.record_movement('b0000000-0000-0000-0000-000000000001','adjustment', 5, 'x')$q$, 'FORBIDDEN', 'T02b produksi tidak boleh menyesuaikan stok langsung');
  perform t.raises($q$update public.stock_movements set quantity_delta = 99$q$, 'permission denied', 'T02c pergerakan stok tidak dapat diubah');
  perform t.raises($q$delete from public.stock_movements$q$, 'permission denied', 'T02d pergerakan stok tidak dapat dihapus');
end $$;

\echo '== T03 admin: hak akses dan validasi item'
:admin
do $$ declare r jsonb; begin
  perform t.raises($q$select public.record_movement('b0000000-0000-0000-0000-000000000001','purchase_in', 5, 'x')$q$, 'FORBIDDEN', 'T03a admin tidak boleh mencatat stok');
  perform t.raises($q$insert into public.stock_movements (material_id, movement_type, quantity_delta, reason) values ('b0000000-0000-0000-0000-000000000001','adjustment',1,'x')$q$, 'permission denied', 'T03b admin tidak dapat menulis stock_movements langsung');
  perform t.raises($q$select public.create_draft_order('c0000000-0000-0000-0000-000000000001', current_date + 7, 100000, null, null, null,
      jsonb_build_array(jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000001','size','S','quantity',1,'fabric_material_id','b0000000-0000-0000-0000-000000000001','recipient_label','Budi')))$q$,
      'INVALID_ITEM:PERSONALIZATION', 'T03c personalisasi ditolak untuk kaos');
  perform t.raises($q$select public.create_draft_order('c0000000-0000-0000-0000-000000000002', current_date + 7, 100000, null, null, null,
      jsonb_build_array(jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000002','size','KHUSUS','quantity',1,'fabric_material_id','b0000000-0000-0000-0000-000000000001')))$q$,
      'INVALID_ITEM:SIZE_NOTE', 'T03d ukuran KHUSUS wajib catatan ukuran');
  perform t.raises($q$select public.create_draft_order('c0000000-0000-0000-0000-000000000001', current_date - 1, 100000, null, null, null,
      jsonb_build_array(jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000001','size','S','quantity',1,'fabric_material_id','b0000000-0000-0000-0000-000000000001')))$q$,
      'INVALID_DEADLINE', 'T03e tenggat lampau ditolak');
end $$;

\echo '== T04 cek stok memblokir penerimaan (U1)'
:admin
do $$ declare r jsonb; v_id uuid; begin
  r := public.create_draft_order('c0000000-0000-0000-0000-000000000001', current_date + 14, 3000000, 'CONTOH: sepakat 14 kaos S', 'sablon dada', 'catatan internal',
         jsonb_build_array(jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000001','size','S','quantity',14,'fabric_material_id','b0000000-0000-0000-0000-000000000001')));
  v_id := (r->>'order_id')::uuid; perform t.put('A', v_id::text);
  perform t.ok((r->>'order_number') ~ '^DS-[0-9]{4}-0001$', 'T04a nomor pesanan format DS-YYMM-0001');
  r := public.accept_order(v_id);
  perform t.ok((r->>'ok')::boolean is false and r->>'code' = 'STOCK_SHORTAGE', 'T04b penerimaan ditolak saat stok kurang');
  perform t.ok((r->'shortages'->0->>'shortage')::numeric = 4.000 and (r->'shortages'->0->>'available')::numeric = 10.000, 'T04c kekurangan 4 dari tersedia 10 (kebutuhan 14)');
  perform t.ok((select status from public.orders where id = v_id) = 'draft', 'T04d status tetap draft');
  perform t.ok((select count(*) from public.stock_reservations where order_id = v_id) = 0, 'T04e tidak ada reservasi');
  perform t.ok((select shortage from public.check_stock(v_id) limit 1) = 4.000, 'T04f check_stock melaporkan kekurangan 4');
  r := public.preview_stock(jsonb_build_array(jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000001','size','S','quantity',14,'fabric_material_id','b0000000-0000-0000-0000-000000000001')));
  perform t.ok((r->>'blocked')::boolean and (r->'rows'->0->>'shortage')::numeric = 4.000, 'T04g preview_stock pada formulir belum tersimpan memblokir dan melaporkan kekurangan 4');
  r := public.preview_stock(jsonb_build_array(jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000001','size','XXL','quantity',1,'fabric_material_id','b0000000-0000-0000-0000-000000000001')));
  perform t.ok(jsonb_array_length(r->'missing') = 1 and (r->>'blocked')::boolean, 'T04h preview_stock melaporkan ukuran tanpa aturan konsumsi');
end $$;

\echo '== T05 aturan konsumsi kosong tidak boleh lolos diam-diam'
:admin
do $$ declare r jsonb; v_id uuid; begin
  r := public.create_draft_order('c0000000-0000-0000-0000-000000000001', current_date + 14, 500000, null, null, null,
         jsonb_build_array(jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000001','size','XXL','quantity',2,'fabric_material_id','b0000000-0000-0000-0000-000000000001')));
  v_id := (r->>'order_id')::uuid;
  r := public.accept_order(v_id);
  perform t.ok(r->>'code' = 'CONSUMPTION_RULE_MISSING', 'T05a ukuran tanpa aturan konsumsi menghasilkan CONSUMPTION_RULE_MISSING');
end $$;

\echo '== T06 override pemilik (U2) dan status menunggu bahan'
:admin
do $$ declare v_ap uuid; begin
  v_ap := public.request_override(t.get('A')::uuid, 'Supplier restock Jumat', current_date + 5);
  perform t.put('AP', v_ap::text);
  perform t.raises(format('select public.decide_approval(%L, true)', v_ap), 'FORBIDDEN', 'T06a admin tidak dapat menyetujui override');
  perform t.raises(format('select public.request_override(%L, ''lagi'', current_date + 3)', t.get('A')), 'ALREADY_PENDING', 'T06b tidak ada dua permintaan override tertunda');
end $$;
:owner
do $$ declare r jsonb; o public.orders; begin
  r := public.decide_approval(t.get('AP')::uuid, true, 'Disetujui');
  perform t.ok((r->>'ok')::boolean, 'T06c pemilik menyetujui override');
  select * into o from public.orders where id = t.get('A')::uuid;
  perform t.ok(o.status = 'accepted' and o.material_hold and o.material_hold_eta = current_date + 5, 'T06d pesanan diterima dengan material_hold dan ETA');
  perform t.ok(o.dp_amount = 1500000 and o.invoice_number ~ '^INV-[0-9]{4}-0001$', 'T06e invoice terbit dan DP 50 persen');
  perform t.ok((select quantity from public.stock_reservations where order_id = o.id and status='active') = 14.000, 'T06f reservasi 14 meter dibuat');
  perform t.ok((select available from public.v_stock_overview where material_id = 'b0000000-0000-0000-0000-000000000001') = -4.000, 'T06g stok tersedia negatif -4 (backorder)');
end $$;

\echo '== T07 pesanan lain diblokir selama stok tersedia negatif'
:admin
do $$ declare r jsonb; v_id uuid; begin
  r := public.create_draft_order('c0000000-0000-0000-0000-000000000002', current_date + 10, 400000, null, null, null,
         jsonb_build_array(jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000001','size','S','quantity',2,'fabric_material_id','b0000000-0000-0000-0000-000000000001')));
  v_id := (r->>'order_id')::uuid; perform t.put('B', v_id::text);
  r := public.accept_order(v_id);
  perform t.ok(r->>'code' = 'STOCK_SHORTAGE', 'T07a pesanan B diblokir karena bahan sudah dipesan pesanan A');
end $$;

\echo '== T08 pembelian bahan membebaskan hold; B kini dapat diterima'
:prod
do $$ declare r jsonb; begin
  r := public.record_movement('b0000000-0000-0000-0000-000000000001', 'purchase_in', 20, 'restock');
  perform t.ok((r->>'balance')::numeric = 30, 'T08a saldo 30 setelah pembelian 20');
end $$;
:su
do $$ begin
  perform t.ok((select not material_hold from public.orders where id = t.get('A')::uuid), 'T08b hold pesanan A dibebaskan setelah stok menutup reservasi');
end $$;

:admin
do $$ declare r jsonb; begin
  r := public.accept_order(t.get('B')::uuid);
  perform t.ok((r->>'ok')::boolean and not (r->>'material_hold')::boolean, 'T08c pesanan B kini diterima tanpa hold (stok 30, reservasi 16)');
end $$;

\echo '== T09 RLS menurut peran'
:prod
do $$ begin
  perform t.ok((select count(*) from public.orders) = 0, 'T09a produksi tidak melihat tabel orders');
  perform t.ok((select count(*) from public.customers) = 0, 'T09b produksi tidak melihat pelanggan');
  perform t.ok((select count(*) from public.payments) = 0, 'T09c produksi tidak melihat pembayaran');
  perform t.ok((select count(*) from public.v_orders_production) >= 2, 'T09d produksi melihat v_orders_production');
  perform t.ok((select count(*) from public.audit_logs) = 0, 'T09e produksi tidak melihat audit log');
  perform t.ok(not exists (select 1 from information_schema.columns where table_schema='public' and table_name='v_orders_production' and column_name in ('agreed_total','dp_amount','chat_summary','notes','invoice_number')),
               'T09f v_orders_production tidak memuat harga, DP, ringkasan chat, catatan internal');
end $$;
:norole
do $$ begin
  perform t.ok((select count(*) from public.v_orders_production) = 0, 'T09g pengguna tanpa peran tidak melihat apa pun');
  perform t.raises($q$select * from public.check_stock('00000000-0000-0000-0000-000000000000')$q$, 'FORBIDDEN', 'T09h pengguna tanpa peran ditolak fungsi');
end $$;
:admin
do $$ begin
  perform t.ok((select count(*) from public.orders) >= 3, 'T09i admin melihat orders');
  perform t.ok((select count(*) from public.audit_logs) = 0, 'T09j admin tidak melihat audit log');
end $$;
:owner
do $$ begin perform t.ok((select count(*) from public.audit_logs) > 0, 'T09k pemilik melihat audit log berisi catatan'); end $$;

\echo '== T10 DP dan SPK'
:admin
do $$ declare p uuid; r jsonb; begin
  perform t.raises(format('select public.transition_status(%L, ''spk_issued'')', t.get('A')), 'INVALID_TRANSITION', 'T10a SPK tidak dapat terbit sebelum DP');
  p := public.record_payment(t.get('A')::uuid, 'dp', 1000000, 'BCA', 'DP sebagian');
  r := public.settle_payment(p);
  perform t.ok((select status from public.v_orders_production where id = t.get('A')::uuid) = 'accepted', 'T10b DP sebagian belum membuka SPK');
  p := public.record_payment(t.get('A')::uuid, 'dp', 500000, 'Mandiri', 'pelunasan DP');
  r := public.settle_payment(p);
  perform t.ok((select status from public.v_orders_production where id = t.get('A')::uuid) = 'dp_received', 'T10c DP penuh settled menjadikan dp_received');
  perform t.ok((select expires_at is null from (select expires_at from public.stock_reservations where order_id = t.get('A')::uuid and status = 'active') x), 'T10d reservasi tidak lagi kedaluwarsa setelah DP');
  perform public.transition_status(t.get('A')::uuid, 'spk_issued');
  perform t.ok((select status from public.v_orders_production where id = t.get('A')::uuid) = 'spk_issued', 'T10e SPK terbit');
end $$;

\echo '== T11 mulai pemotongan wajib pemakaian dan sisa (U4, U5)'
:prod
do $$ declare r jsonb; begin
  r := public.start_cutting(t.get('A')::uuid, '[]'::jsonb);
  perform t.ok(r->>'code' = 'USAGE_REQUIRED', 'T11a pemakaian kosong ditolak');
  r := public.start_cutting(t.get('A')::uuid, jsonb_build_array(jsonb_build_object('material_id','b0000000-0000-0000-0000-000000000002','quantity',3)));
  perform t.ok(r->>'code' in ('USAGE_MISSING'), 'T11b bahan dicadangkan tanpa pemakaian ditolak');
  r := public.start_cutting(t.get('A')::uuid, jsonb_build_array(jsonb_build_object('material_id','b0000000-0000-0000-0000-000000000001','quantity',14.5)));
  perform t.ok(r->>'code' = 'REMNANT_REQUIRED', 'T11c sisa potongan wajib diisi atau dikonfirmasi tidak ada');
  r := public.start_cutting(t.get('A')::uuid, jsonb_build_array(jsonb_build_object('material_id','b0000000-0000-0000-0000-000000000001','quantity',14.5)),
                            jsonb_build_array(jsonb_build_object('material_id','b0000000-0000-0000-0000-000000000001','quantity',20)));
  perform t.ok(r->>'code' = 'REMNANT_EXCEEDS_USAGE', 'T11d sisa melebihi pemakaian ditolak');
  r := public.start_cutting(t.get('A')::uuid, jsonb_build_array(jsonb_build_object('material_id','b0000000-0000-0000-0000-000000000001','quantity',14.5)),
                            jsonb_build_array(jsonb_build_object('material_id','b0000000-0000-0000-0000-000000000001','quantity',0.5)));
  perform t.ok((r->>'ok')::boolean, 'T11e pemotongan dimulai dengan pemakaian 14,5 dan sisa 0,5');
end $$;
:su
do $$ begin
  perform t.ok((select on_hand_main from public.v_stock_overview where material_id='b0000000-0000-0000-0000-000000000001') = 15.5, 'T11f stok utama 30 - 14,5 = 15,5');
  perform t.ok((select on_hand_remnant from public.v_stock_overview where material_id='b0000000-0000-0000-0000-000000000001') = 0.5, 'T11g kolam sisa 0,5');
  perform t.ok((select status from public.orders where id = t.get('A')::uuid) = 'cutting', 'T11h status cutting');
  perform t.ok((select count(*) from public.stock_reservations where order_id = t.get('A')::uuid and status = 'consumed') = 1, 'T11i reservasi A berstatus consumed');
  perform t.ok((select count(*) from public.production_stage_logs where order_id = t.get('A')::uuid and stage = 'cutting' and finished_at is null) = 1, 'T11j log tahap cutting terbuka');
end $$;

\echo '== T12 tahap produksi dan alasan keterlambatan'
:prod
do $$ begin
  perform public.transition_status(t.get('A')::uuid, 'decorating');
  perform public.transition_status(t.get('A')::uuid, 'sewing', null, 'drying_weather', 'hujan, pengeringan sablon tertunda');
  perform public.transition_status(t.get('A')::uuid, 'qc_packing', null, 'seamstress_capacity', 'penjahit tidak lengkap');
  perform t.raises(format('select public.transition_status(%L, ''decorating'')', t.get('A')), 'INVALID_TRANSITION', 'T12a tahap tidak dapat mundur lewat transition_status');
end $$;
:admin
do $$ begin
  perform t.raises(format('select public.transition_status(%L, ''sewing'')', t.get('B')), 'FORBIDDEN', 'T12b admin tidak mengubah tahap produksi');
end $$;
:su
do $$ begin
  perform t.ok((select count(*) from public.v_stage_durations where order_id = t.get('A')::uuid) = 3, 'T12c tiga tahap tercatat durasinya');
  perform t.ok((select delay_reason from public.production_stage_logs where order_id = t.get('A')::uuid and stage='decorating') = 'drying_weather', 'T12d alasan keterlambatan cuaca tersimpan');
end $$;
