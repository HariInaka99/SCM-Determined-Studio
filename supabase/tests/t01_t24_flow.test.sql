-- Port otomatis Lampiran F (T01 sampai T24, 119 assertion) untuk supabase test db.
begin;

-- === 00_setup.sql ===
create schema if not exists t;
create or replace function t.ok(p_cond boolean, p_name text) returns void language plpgsql as $$
begin if p_cond is not true then raise exception 'GAGAL: %', p_name; end if; raise notice 'LULUS: %', p_name; end $$;
create or replace function t.raises(p_sql text, p_code text, p_name text) returns void language plpgsql as $$
declare v_msg text;
begin
  begin execute p_sql; exception when others then v_msg := sqlerrm; end;
  if v_msg is null then raise exception 'GAGAL (tidak ada galat): %', p_name; end if;
  if position(p_code in v_msg) = 0 then raise exception 'GAGAL (galat berbeda "%"): %', v_msg, p_name; end if;
  raise notice 'LULUS: %', p_name;
end $$;
grant usage on schema t to public; grant execute on all functions in schema t to public;

-- pengguna
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000a1','pemilik@contoh.test','{"full_name":"CONTOH Pemilik"}'),
 ('00000000-0000-0000-0000-0000000000a2','admin@contoh.test','{"full_name":"CONTOH Admin"}'),
 ('00000000-0000-0000-0000-0000000000a3','produksi@contoh.test','{"full_name":"CONTOH Produksi"}'),
 ('00000000-0000-0000-0000-0000000000a4','adminpack@contoh.test','{"full_name":"CONTOH Admin Merangkap Packing"}'),
 ('00000000-0000-0000-0000-0000000000a5','tanparole@contoh.test','{"full_name":"CONTOH Tanpa Peran"}');
insert into public.user_roles (user_id, role) values
 ('00000000-0000-0000-0000-0000000000a1','pemilik'),
 ('00000000-0000-0000-0000-0000000000a2','admin'),
 ('00000000-0000-0000-0000-0000000000a3','produksi'),
 ('00000000-0000-0000-0000-0000000000a4','admin'),('00000000-0000-0000-0000-0000000000a4','produksi');

update public.studio_settings set waste_percent = 0 where id = 1;   -- angka uji tepat: 14 potong x 1,0 m = 14 m

insert into public.customers (id, name, group_type) values
 ('c0000000-0000-0000-0000-000000000001','CONTOH Komunitas Futsal','community'),
 ('c0000000-0000-0000-0000-000000000002','CONTOH Dinas Kecamatan','institution');

insert into public.materials (id, name, kind, unit, min_stock, track_per_order) values
 ('b0000000-0000-0000-0000-000000000001','CONTOH American Drill Navy','fabric','meter',5,true),
 ('b0000000-0000-0000-0000-000000000002','CONTOH American Drill Hijau Dinas','fabric','meter',5,true),
 ('b0000000-0000-0000-0000-000000000003','CONTOH Kancing PDH','accessory','pcs',50,true),
 ('b0000000-0000-0000-0000-000000000004','CONTOH Tinta Plastisol Putih','ink','kg',2,false);

insert into public.products (id, category_id, name, slug)
 select 'd0000000-0000-0000-0000-000000000001', id, 'CONTOH Kaos Cotton','contoh-kaos' from public.product_categories where slug='kaos-sablon';
insert into public.products (id, category_id, name, slug)
 select 'd0000000-0000-0000-0000-000000000002', id, 'CONTOH PDH Lengan Panjang','contoh-pdh' from public.product_categories where slug='pdh';
insert into public.products (id, category_id, name, slug)
 select 'd0000000-0000-0000-0000-000000000003', id, 'CONTOH PDL Lapangan','contoh-pdl' from public.product_categories where slug='pdl';

insert into public.product_size_specs (product_id, size, fabric_per_unit) values
 ('d0000000-0000-0000-0000-000000000001','S',1.0),('d0000000-0000-0000-0000-000000000001','M',1.1),
 ('d0000000-0000-0000-0000-000000000001','L',1.2),('d0000000-0000-0000-0000-000000000001','XL',1.3),
 ('d0000000-0000-0000-0000-000000000002','M',2.0),('d0000000-0000-0000-0000-000000000002','L',2.2),
 ('d0000000-0000-0000-0000-000000000002','XL',2.4),('d0000000-0000-0000-0000-000000000002','KHUSUS',2.6),
 ('d0000000-0000-0000-0000-000000000003','L',2.5),('d0000000-0000-0000-0000-000000000003','XL',2.7);
insert into public.consumption_rules (product_id, material_id, qty_per_unit) values
 ('d0000000-0000-0000-0000-000000000002','b0000000-0000-0000-0000-000000000003', 7),   -- 7 kancing per PDH
 ('d0000000-0000-0000-0000-000000000001','b0000000-0000-0000-0000-000000000004', 0.05); -- tinta tidak dilacak per pesanan
insert into public.material_alternatives (material_id, alternative_id, note) values
 ('b0000000-0000-0000-0000-000000000001','b0000000-0000-0000-0000-000000000002','CONTOH pengganti');


-- === 01_flow.sql ===

reset role;
create table if not exists t.ctx (k text primary key, v text); grant all on t.ctx to public;
create or replace function t.put(p_k text, p_v text) returns void language sql as $$ insert into t.ctx values (p_k, p_v) on conflict (k) do update set v = excluded.v $$;
create or replace function t.get(p_k text) returns text language sql stable as $$ select v from t.ctx where k = p_k $$;
grant execute on all functions in schema t to public;

reset role; set local role anon;
do $$ begin
  perform t.raises('select count(*) from public.orders', 'permission denied', 'T01a anon tidak dapat membaca orders');
  perform t.raises('select public.has_role(''admin'')', 'permission denied', 'T01b anon tidak dapat memanggil has_role');
end $$;

reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a3'; set local role authenticated;
do $$ declare r jsonb; begin
  r := public.record_movement('b0000000-0000-0000-0000-000000000001', 'purchase_in', 10, 'stok awal uji');
  perform t.ok((r->>'ok')::boolean and (r->>'balance')::numeric = 10, 'T02a produksi mencatat stok masuk 10 meter');
  perform t.raises($q$select public.record_movement('b0000000-0000-0000-0000-000000000001','adjustment', 5, 'x')$q$, 'FORBIDDEN', 'T02b produksi tidak boleh menyesuaikan stok langsung');
  perform t.raises($q$update public.stock_movements set quantity_delta = 99$q$, 'permission denied', 'T02c pergerakan stok tidak dapat diubah');
  perform t.raises($q$delete from public.stock_movements$q$, 'permission denied', 'T02d pergerakan stok tidak dapat dihapus');
end $$;

reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a2'; set local role authenticated;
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

reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a2'; set local role authenticated;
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

reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a2'; set local role authenticated;
do $$ declare r jsonb; v_id uuid; begin
  r := public.create_draft_order('c0000000-0000-0000-0000-000000000001', current_date + 14, 500000, null, null, null,
         jsonb_build_array(jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000001','size','XXL','quantity',2,'fabric_material_id','b0000000-0000-0000-0000-000000000001')));
  v_id := (r->>'order_id')::uuid;
  r := public.accept_order(v_id);
  perform t.ok(r->>'code' = 'CONSUMPTION_RULE_MISSING', 'T05a ukuran tanpa aturan konsumsi menghasilkan CONSUMPTION_RULE_MISSING');
end $$;

reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a2'; set local role authenticated;
do $$ declare v_ap uuid; begin
  v_ap := public.request_override(t.get('A')::uuid, 'Supplier restock Jumat', current_date + 5);
  perform t.put('AP', v_ap::text);
  perform t.raises(format('select public.decide_approval(%L, true)', v_ap), 'FORBIDDEN', 'T06a admin tidak dapat menyetujui override');
  perform t.raises(format('select public.request_override(%L, ''lagi'', current_date + 3)', t.get('A')), 'ALREADY_PENDING', 'T06b tidak ada dua permintaan override tertunda');
end $$;
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a1'; set local role authenticated;
do $$ declare r jsonb; o public.orders; begin
  r := public.decide_approval(t.get('AP')::uuid, true, 'Disetujui');
  perform t.ok((r->>'ok')::boolean, 'T06c pemilik menyetujui override');
  select * into o from public.orders where id = t.get('A')::uuid;
  perform t.ok(o.status = 'accepted' and o.material_hold and o.material_hold_eta = current_date + 5, 'T06d pesanan diterima dengan material_hold dan ETA');
  perform t.ok(o.dp_amount = 1500000 and o.invoice_number ~ '^INV-[0-9]{4}-0001$', 'T06e invoice terbit dan DP 50 persen');
  perform t.ok((select quantity from public.stock_reservations where order_id = o.id and status='active') = 14.000, 'T06f reservasi 14 meter dibuat');
  perform t.ok((select available from public.v_stock_overview where material_id = 'b0000000-0000-0000-0000-000000000001') = -4.000, 'T06g stok tersedia negatif -4 (backorder)');
end $$;

reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a2'; set local role authenticated;
do $$ declare r jsonb; v_id uuid; begin
  r := public.create_draft_order('c0000000-0000-0000-0000-000000000002', current_date + 10, 400000, null, null, null,
         jsonb_build_array(jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000001','size','S','quantity',2,'fabric_material_id','b0000000-0000-0000-0000-000000000001')));
  v_id := (r->>'order_id')::uuid; perform t.put('B', v_id::text);
  r := public.accept_order(v_id);
  perform t.ok(r->>'code' = 'STOCK_SHORTAGE', 'T07a pesanan B diblokir karena bahan sudah dipesan pesanan A');
end $$;

reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a3'; set local role authenticated;
do $$ declare r jsonb; begin
  r := public.record_movement('b0000000-0000-0000-0000-000000000001', 'purchase_in', 20, 'restock');
  perform t.ok((r->>'balance')::numeric = 30, 'T08a saldo 30 setelah pembelian 20');
end $$;
reset role;
do $$ begin
  perform t.ok((select not material_hold from public.orders where id = t.get('A')::uuid), 'T08b hold pesanan A dibebaskan setelah stok menutup reservasi');
end $$;

reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a2'; set local role authenticated;
do $$ declare r jsonb; begin
  r := public.accept_order(t.get('B')::uuid);
  perform t.ok((r->>'ok')::boolean and not (r->>'material_hold')::boolean, 'T08c pesanan B kini diterima tanpa hold (stok 30, reservasi 16)');
end $$;

reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a3'; set local role authenticated;
do $$ begin
  perform t.ok((select count(*) from public.orders) = 0, 'T09a produksi tidak melihat tabel orders');
  perform t.ok((select count(*) from public.customers) = 0, 'T09b produksi tidak melihat pelanggan');
  perform t.ok((select count(*) from public.payments) = 0, 'T09c produksi tidak melihat pembayaran');
  perform t.ok((select count(*) from public.v_orders_production) >= 2, 'T09d produksi melihat v_orders_production');
  perform t.ok((select count(*) from public.audit_logs) = 0, 'T09e produksi tidak melihat audit log');
  perform t.ok(not exists (select 1 from information_schema.columns where table_schema='public' and table_name='v_orders_production' and column_name in ('agreed_total','dp_amount','chat_summary','notes','invoice_number')),
               'T09f v_orders_production tidak memuat harga, DP, ringkasan chat, catatan internal');
end $$;
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a5'; set local role authenticated;
do $$ begin
  perform t.ok((select count(*) from public.v_orders_production) = 0, 'T09g pengguna tanpa peran tidak melihat apa pun');
  perform t.raises($q$select * from public.check_stock('00000000-0000-0000-0000-000000000000')$q$, 'FORBIDDEN', 'T09h pengguna tanpa peran ditolak fungsi');
end $$;
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a2'; set local role authenticated;
do $$ begin
  perform t.ok((select count(*) from public.orders) >= 3, 'T09i admin melihat orders');
  perform t.ok((select count(*) from public.audit_logs) = 0, 'T09j admin tidak melihat audit log');
end $$;
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a1'; set local role authenticated;
do $$ begin perform t.ok((select count(*) from public.audit_logs) > 0, 'T09k pemilik melihat audit log berisi catatan'); end $$;

reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a2'; set local role authenticated;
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

reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a3'; set local role authenticated;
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
reset role;
do $$ begin
  perform t.ok((select on_hand_main from public.v_stock_overview where material_id='b0000000-0000-0000-0000-000000000001') = 15.5, 'T11f stok utama 30 - 14,5 = 15,5');
  perform t.ok((select on_hand_remnant from public.v_stock_overview where material_id='b0000000-0000-0000-0000-000000000001') = 0.5, 'T11g kolam sisa 0,5');
  perform t.ok((select status from public.orders where id = t.get('A')::uuid) = 'cutting', 'T11h status cutting');
  perform t.ok((select count(*) from public.stock_reservations where order_id = t.get('A')::uuid and status = 'consumed') = 1, 'T11i reservasi A berstatus consumed');
  perform t.ok((select count(*) from public.production_stage_logs where order_id = t.get('A')::uuid and stage = 'cutting' and finished_at is null) = 1, 'T11j log tahap cutting terbuka');
end $$;

reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a3'; set local role authenticated;
do $$ begin
  perform public.transition_status(t.get('A')::uuid, 'decorating');
  perform public.transition_status(t.get('A')::uuid, 'sewing', null, 'drying_weather', 'hujan, pengeringan sablon tertunda');
  perform public.transition_status(t.get('A')::uuid, 'qc_packing', null, 'seamstress_capacity', 'penjahit tidak lengkap');
  perform t.raises(format('select public.transition_status(%L, ''decorating'')', t.get('A')), 'INVALID_TRANSITION', 'T12a tahap tidak dapat mundur lewat transition_status');
end $$;
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a2'; set local role authenticated;
do $$ begin
  perform t.raises(format('select public.transition_status(%L, ''sewing'')', t.get('B')), 'FORBIDDEN', 'T12b admin tidak mengubah tahap produksi');
end $$;
reset role;
do $$ begin
  perform t.ok((select count(*) from public.v_stage_durations where order_id = t.get('A')::uuid) = 3, 'T12c tiga tahap tercatat durasinya');
  perform t.ok((select delay_reason from public.production_stage_logs where order_id = t.get('A')::uuid and stage='decorating') = 'drying_weather', 'T12d alasan keterlambatan cuaca tersimpan');
end $$;


-- === 02_flow2.sql ===

reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a3'; set local role authenticated;
do $$ declare r jsonb; v_item uuid; begin
  select id into v_item from public.order_items where order_id = t.get('A')::uuid;
  perform t.put('A_ITEM', v_item::text);
  perform public.save_package(t.get('A')::uuid, 1, jsonb_build_array(jsonb_build_object('order_item_id', v_item, 'quantity', 10)));
  r := public.verify_packing(t.get('A')::uuid);
  perform t.ok((r->>'ok')::boolean is false and (r->'lines'->0->>'diff')::int = -4, 'T13a verify_packing: dipesan 14, dikemas 10, selisih -4');
  r := public.complete_packing(t.get('A')::uuid);
  perform t.ok(r->>'code' = 'PACKING_MISMATCH', 'T13b penyelesaian pengemasan diblokir saat selisih');
  perform public.save_package(t.get('A')::uuid, 2, jsonb_build_array(jsonb_build_object('order_item_id', v_item, 'quantity', 4)));
  r := public.complete_packing(t.get('A')::uuid);
  perform t.ok((r->>'ok')::boolean and r->>'result' = 'match', 'T13c dua paket 10 + 4 = 14 dapat diselesaikan');
end $$;
reset role;
do $$ begin
  perform t.ok((select count(*) from public.packing_checks where order_id = t.get('A')::uuid and result = 'mismatch') = 1, 'T13d ketidakcocokan tersimpan di packing_checks walau fungsi tidak melempar galat');
  perform t.ok((select status from public.orders where id = t.get('A')::uuid) = 'awaiting_final_payment', 'T13e status menunggu pelunasan');
end $$;

reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a2'; set local role authenticated;
do $$ declare r jsonb; v_id uuid; begin
  r := public.create_draft_order('c0000000-0000-0000-0000-000000000002', current_date + 20, 4800000, 'CONTOH PDH kecamatan', 'bordir nama dada kanan', null,
        jsonb_build_array(
          jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000002','size','M','quantity',1,'fabric_material_id','b0000000-0000-0000-0000-000000000001','recipient_label','CONTOH Kepala Seksi'),
          jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000002','size','L','quantity',1,'fabric_material_id','b0000000-0000-0000-0000-000000000001','recipient_label','CONTOH Staf Pertama'),
          jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000002','size','XL','quantity',1,'fabric_material_id','b0000000-0000-0000-0000-000000000001','recipient_label','CONTOH Staf Kedua'),
          jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000002','size','KHUSUS','quantity',1,'fabric_material_id','b0000000-0000-0000-0000-000000000001','recipient_label','CONTOH Kepala Dinas','size_note','lingkar dada 112 cm, panjang lengan 64 cm')));
  v_id := (r->>'order_id')::uuid; perform t.put('P', v_id::text);
  r := public.accept_order(v_id);
  perform t.ok(r->>'code' = 'STOCK_SHORTAGE' and jsonb_array_length(r->'shortages') = 1 and r->'shortages'->0->>'material_name' like '%Kancing%', 'T14a kancing PDH (7 per potong, 28 total) kurang dan memblokir');
end $$;
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a3'; set local role authenticated;
do $$ begin perform public.record_movement('b0000000-0000-0000-0000-000000000003','purchase_in',100,'kancing masuk'); end $$;
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a2'; set local role authenticated;
do $$ declare r jsonb; begin
  r := public.accept_order(t.get('P')::uuid);
  perform t.ok((r->>'ok')::boolean, 'T14b PDH diterima setelah kancing masuk');
  perform t.ok((select quantity from public.stock_reservations where order_id = t.get('P')::uuid and material_id = 'b0000000-0000-0000-0000-000000000003' and status='active') = 28, 'T14c kancing dicadangkan 28 pcs');
  perform t.ok((select quantity from public.stock_reservations where order_id = t.get('P')::uuid and material_id = 'b0000000-0000-0000-0000-000000000001' and status='active') = 9.2, 'T14d kain dicadangkan 9,2 m (2,0 + 2,2 + 2,4 + 2,6)');
end $$;
reset role;
update public.orders set status = 'qc_packing' where id = (select t.get('P')::uuid);
insert into public.production_stage_logs (order_id, stage) values ((select t.get('P')::uuid), 'qc_packing');
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a3'; set local role authenticated;
do $$ declare r jsonb; v_lines uuid[]; begin
  select array_agg(id order by line_no) into v_lines from public.order_items where order_id = t.get('P')::uuid;
  perform public.save_package(t.get('P')::uuid, 1, jsonb_build_array(
     jsonb_build_object('order_item_id', v_lines[1], 'quantity', 1), jsonb_build_object('order_item_id', v_lines[2], 'quantity', 1), jsonb_build_object('order_item_id', v_lines[3], 'quantity', 1)));
  r := public.complete_packing(t.get('P')::uuid);
  perform t.ok(r->>'code' = 'PACKING_MISMATCH' and jsonb_array_length(r->'lines') = 1 and (r->'lines'->0->>'size') = 'KHUSUS', 'T14e baris PDH ukuran KHUSUS yang tidak ikut terkemas terdeteksi');
  perform public.save_package(t.get('P')::uuid, 2, jsonb_build_array(jsonb_build_object('order_item_id', v_lines[1], 'quantity', 1)));
  r := public.complete_packing(t.get('P')::uuid);
  perform t.ok(r->>'code' = 'PACKING_MISMATCH' and exists (select 1 from jsonb_array_elements(r->'lines') l where (l->>'diff')::int = 1 and l->>'size' = 'M'), 'T14f kelebihan satu M (salah penerima) terdeteksi sebagai +1');
  perform public.save_package(t.get('P')::uuid, 2, jsonb_build_array(jsonb_build_object('order_item_id', v_lines[4], 'quantity', 1)));
  r := public.complete_packing(t.get('P')::uuid);
  perform t.ok((r->>'ok')::boolean, 'T14g semua baris tepat: pengemasan PDH selesai');
end $$;

reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a2'; set local role authenticated;
do $$ declare p uuid; r jsonb; begin
  perform t.raises(format('select public.ship_order(%L, ''lalamove'')', t.get('A')), 'INVALID_TRANSITION', 'T15a tidak dapat dikirim sebelum pelunasan settled');
  p := public.record_payment(t.get('A')::uuid, 'final', 1500000, 'BCA', 'pelunasan');
  r := public.settle_payment(p);
  perform t.ok((select status from public.orders where id = t.get('A')::uuid) = 'ready_to_ship', 'T15b pelunasan settled membuka siap kirim');
  r := public.ship_order(t.get('A')::uuid, 'lalamove', 'order lalamove CONTOH', null);
  perform t.ok((r->>'ok')::boolean and (select status from public.orders where id = t.get('A')::uuid) = 'shipped', 'T15c pesanan dikirim');
  perform public.complete_order(t.get('A')::uuid);
  perform t.ok((select status from public.orders where id = t.get('A')::uuid) = 'completed' and (select delivered_at is not null from public.shipments where order_id = t.get('A')::uuid), 'T15d pesanan selesai dan tanggal terima tercatat');
end $$;

reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a2'; set local role authenticated;
do $$ declare r jsonb; v_id uuid; v_item uuid; v_ap uuid; begin
  r := public.create_draft_order('c0000000-0000-0000-0000-000000000001', current_date + 12, 600000, null, null, null,
       jsonb_build_array(jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000001','size','M','quantity',2,'fabric_material_id','b0000000-0000-0000-0000-000000000001')));
  v_id := (r->>'order_id')::uuid; perform t.put('Q', v_id::text);
  perform t.raises(format('select public.revise_order(%L, 99, %L::jsonb, null, null, null, ''x'')', v_id, '[{"product_id":"d0000000-0000-0000-0000-000000000001","size":"L","quantity":2,"fabric_material_id":"b0000000-0000-0000-0000-000000000001"}]'), 'VERSION_CONFLICT', 'T16a versi usang ditolak');
  r := public.revise_order(v_id, 1, '[{"product_id":"d0000000-0000-0000-0000-000000000001","size":"L","quantity":3,"fabric_material_id":"b0000000-0000-0000-0000-000000000001"}]'::jsonb, null, 900000, null, 'Pelanggan menambah jumlah');
  perform t.ok((r->>'ok')::boolean and (r->>'version')::int = 2, 'T16b revisi draf menaikkan versi menjadi 2');
  perform t.ok((select count(*) from public.order_revisions where order_id = v_id) = 2, 'T16c dua versi tersimpan');
end $$;
reset role;
update public.orders set status = 'sewing' where id = (select t.get('Q')::uuid);
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a2'; set local role authenticated;
do $$ declare v_item uuid; v_ap uuid; begin
  select id into v_item from public.order_items where order_id = t.get('Q')::uuid;
  perform t.raises(format('select public.revise_order(%L, 2, %L::jsonb, null, null, null, ''x'')', t.get('Q'), '[{"product_id":"d0000000-0000-0000-0000-000000000001","size":"S","quantity":3,"fabric_material_id":"b0000000-0000-0000-0000-000000000001"}]'), 'REVISION_LOCKED', 'T16d revisi biasa terkunci setelah pemotongan');
  v_ap := public.request_late_revision(t.get('Q')::uuid, jsonb_build_array(jsonb_build_object('order_item_id', v_item, 'size', 'XL')), 'Pelanggan salah ukuran', 'sekitar 1,3 m kain terpotong salah');
  perform t.put('QAP', v_ap::text);
end $$;
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a1'; set local role authenticated;
do $$ declare r jsonb; begin
  r := public.decide_approval(t.get('QAP')::uuid, true, 'setuju');
  perform t.ok((r->>'ok')::boolean and (select size from public.order_items where order_id = t.get('Q')::uuid) = 'XL' and (select current_version from public.orders where id = t.get('Q')::uuid) = 3, 'T16e revisi terlambat disetujui: ukuran berubah menjadi XL, versi 3');
  perform t.ok((select quantity from public.order_items where order_id = t.get('Q')::uuid) = 3, 'T16f jumlah tidak berubah');
  perform t.ok((select summary from public.order_revisions where order_id = t.get('Q')::uuid and version = 3) like '%Estimasi kerugian%', 'T16g estimasi kerugian tercatat pada riwayat revisi');
end $$;

reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a3'; set local role authenticated;
do $$ declare r jsonb; v_sys numeric; begin
  select on_hand_main into v_sys from public.v_stock_overview where material_id = 'b0000000-0000-0000-0000-000000000001';
  perform t.put('SYS', v_sys::text);
  perform t.raises(format('select public.submit_count(%L, ''main'', %s)', 'b0000000-0000-0000-0000-000000000001', v_sys + 1), 'REASON_REQUIRED', 'T17a selisih tanpa alasan ditolak');
  r := public.submit_count('b0000000-0000-0000-0000-000000000001', 'main', v_sys + 0.1, 'selisih kecil hitungan ulang');
  perform t.ok(r->>'status' = 'applied', 'T17b selisih dalam toleransi 2 persen langsung diterapkan');
  r := public.submit_count('b0000000-0000-0000-0000-000000000001', 'main', 5, 'kain terpakai tidak tercatat');
  perform t.ok(r->>'status' = 'pending_approval', 'T17c selisih besar menunggu persetujuan pemilik');
  perform t.ok((select on_hand_main from public.v_stock_overview where material_id = 'b0000000-0000-0000-0000-000000000001') = v_sys + 0.1, 'T17d stok belum berubah sebelum persetujuan');
end $$;
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a1'; set local role authenticated;
do $$ declare v_ap uuid; begin
  select id into v_ap from public.approvals where kind = 'count_variance' and status = 'pending';
  perform public.decide_approval(v_ap, true, 'hitungan fisik benar');
  perform t.ok((select on_hand_main from public.v_stock_overview where material_id = 'b0000000-0000-0000-0000-000000000001') = 5, 'T17e setelah disetujui stok sistem menjadi 5');
end $$;


-- === 03_flow3.sql ===

reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a3'; set local role authenticated;
do $$ begin perform public.record_movement('b0000000-0000-0000-0000-000000000002','purchase_in',40,'hijau masuk'); end $$;

reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a2'; set local role authenticated;
do $$ declare r jsonb; v_id uuid; p uuid; begin
  r := public.create_draft_order('c0000000-0000-0000-0000-000000000001', current_date + 9, 900000, null, null, null,
       jsonb_build_array(jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000001','size','S','quantity',3,'fabric_material_id','b0000000-0000-0000-0000-000000000002')));
  v_id := (r->>'order_id')::uuid; perform t.put('S', v_id::text);
  r := public.accept_order(v_id); perform t.ok((r->>'ok')::boolean, 'T18a pesanan S diterima (hijau tersedia)');
  p := public.record_payment(v_id, 'dp', 450000, 'BCA', null); perform public.settle_payment(p);
  perform t.raises(format('select public.cancel_order(%L, ''batal'', true)', v_id), 'FORBIDDEN', 'T18b admin tidak dapat menghanguskan DP');
  perform public.mark_materials_purchased(v_id);
end $$;
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a1'; set local role authenticated;
do $$ declare v_id uuid := t.get('S')::uuid; begin
  perform public.cancel_order(v_id, 'Pelanggan membatalkan setelah bahan dibeli', true);
  perform t.ok((select status = 'cancelled' and dp_forfeited from public.orders where id = v_id), 'T18c pemilik membatalkan dan menghanguskan DP (bahan sudah dibeli)');
  perform t.ok((select count(*) from public.stock_reservations where order_id = v_id and status = 'active') = 0, 'T18d reservasi dilepas');
end $$;
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a2'; set local role authenticated;
do $$ declare r jsonb; v_id uuid; begin
  r := public.create_draft_order('c0000000-0000-0000-0000-000000000001', current_date + 9, 300000, null, null, null,
       jsonb_build_array(jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000001','size','S','quantity',1,'fabric_material_id','b0000000-0000-0000-0000-000000000002')));
  v_id := (r->>'order_id')::uuid; perform public.accept_order(v_id); perform t.put('S2', v_id::text);
end $$;
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a1'; set local role authenticated;
do $$ begin
  perform t.raises(format('select public.cancel_order(%L, ''batal'', true)', t.get('S2')), 'FORFEIT_NOT_ALLOWED', 'T18e DP tidak dapat hangus bila belum ada DP settled atau bahan belum dibeli');
end $$;
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a2'; set local role authenticated;
do $$ begin
  perform public.cancel_order(t.get('S2')::uuid, 'Pelanggan batal sebelum DP', false);
  perform t.ok((select status = 'cancelled' and not dp_forfeited from public.orders where id = t.get('S2')::uuid), 'T18f admin membatalkan sebelum DP tanpa hangus');
end $$;

reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a2'; set local role authenticated;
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

reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a2'; set local role authenticated;
do $$ declare r jsonb; v_id uuid; begin
  r := public.create_draft_order('c0000000-0000-0000-0000-000000000001', current_date + 9, 300000, null, null, null,
       jsonb_build_array(jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000001','size','S','quantity',1,'fabric_material_id','b0000000-0000-0000-0000-000000000002')));
  v_id := (r->>'order_id')::uuid; perform public.accept_order(v_id); perform t.put('W', v_id::text);
end $$;
reset role;
update public.stock_reservations set expires_at = now() - interval '1 hour' where order_id = (select t.get('W')::uuid);
do $$ declare n integer; begin
  n := private.release_expired_reservations();
  perform t.ok(n >= 1 and (select status from public.orders where id = t.get('W')::uuid) = 'cancelled', 'T20a pesanan tanpa DP yang kedaluwarsa dibatalkan otomatis');
  perform t.ok((select count(*) from public.stock_reservations where order_id = t.get('W')::uuid and status = 'active') = 0, 'T20b reservasi dilepas');
  perform t.ok((select status from public.orders where id = t.get('V')::uuid) = 'accepted', 'T20c pesanan lain tidak terpengaruh');
end $$;

reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a2'; set local role authenticated;
do $$ declare p uuid; begin
  perform public.set_hold(t.get('V')::uuid, 'Bukti transfer terindikasi palsu');
  p := public.record_payment(t.get('V')::uuid, 'dp', 450000, 'BCA', null);
  perform t.raises(format('select public.settle_payment(%L)', p), 'ORDER_ON_HOLD', 'T21a pesanan yang ditahan tidak berpindah status');
  perform t.raises(format('select public.release_hold(%L)', t.get('V')), 'FORBIDDEN', 'T21b admin tidak dapat melepas penahanan');
end $$;
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a1'; set local role authenticated;
do $$ begin perform public.release_hold(t.get('V')::uuid); perform t.ok(not (select on_hold from public.orders where id = t.get('V')::uuid), 'T21c pemilik melepas penahanan'); end $$;

reset role;
update public.profiles set is_active = false where id = '00000000-0000-0000-0000-0000000000a2';
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a2'; set local role authenticated;
do $$ begin perform t.raises($q$select public.create_draft_order('c0000000-0000-0000-0000-000000000001', current_date + 3, 1, null, null, null, '[{}]'::jsonb)$q$, 'FORBIDDEN', 'T22a pengguna nonaktif ditolak'); end $$;
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a1'; set local role authenticated;
do $$ begin perform public.set_user_active('00000000-0000-0000-0000-0000000000a2', true); perform t.ok(true, 'T22b pemilik mengaktifkan kembali pengguna'); end $$;
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a2'; set local role authenticated;
do $$ begin
  perform t.raises($q$insert into public.user_roles (user_id, role) values ('00000000-0000-0000-0000-0000000000a2','pemilik')$q$, 'row-level security', 'T22c admin tidak dapat memberi dirinya peran pemilik');
  perform t.raises($q$update public.profiles set is_active = false where id = '00000000-0000-0000-0000-0000000000a3'$q$, 'permission denied', 'T22d admin tidak dapat menonaktifkan pengguna lain lewat tabel');
end $$;
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a1'; set local role authenticated;
do $$ begin
  perform t.raises($q$delete from public.user_roles where user_id = '00000000-0000-0000-0000-0000000000a1' and role = 'pemilik'$q$, 'LAST_OWNER', 'T22e pemilik terakhir tidak dapat dihapus');
  perform t.raises($q$select public.set_user_active('00000000-0000-0000-0000-0000000000a1', false)$q$, 'CANNOT_DEACTIVATE_SELF', 'T22f pemilik tidak menonaktifkan dirinya sendiri');
end $$;

reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a1'; set local role authenticated;
update public.studio_settings set require_second_checker = true where id = 1;
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a2'; set local role authenticated;
do $$ declare r jsonb; v_id uuid; begin
  r := public.create_draft_order('c0000000-0000-0000-0000-000000000001', current_date + 9, 300000, null, null, null,
       jsonb_build_array(jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000001','size','S','quantity',2,'fabric_material_id','b0000000-0000-0000-0000-000000000002')));
  v_id := (r->>'order_id')::uuid; perform public.accept_order(v_id); perform t.put('R', v_id::text);
end $$;
reset role;
update public.orders set status = 'qc_packing' where id = (select t.get('R')::uuid);
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a4'; set local role authenticated;
do $$ declare v_item uuid; r jsonb; begin
  select id into v_item from public.order_items where order_id = t.get('R')::uuid;
  perform public.save_package(t.get('R')::uuid, 1, jsonb_build_array(jsonb_build_object('order_item_id', v_item, 'quantity', 2)));
  r := public.complete_packing(t.get('R')::uuid);
  perform t.ok(r->>'code' = 'SECOND_CHECKER_REQUIRED', 'T23a pengemas tidak boleh memeriksa sendiri bila pemeriksa kedua diwajibkan');
end $$;
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a3'; set local role authenticated;
do $$ declare r jsonb; begin
  r := public.complete_packing(t.get('R')::uuid);
  perform t.ok((r->>'ok')::boolean, 'T23b pemeriksa berbeda dapat menyelesaikan');
end $$;
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a1'; set local role authenticated;
update public.studio_settings set require_second_checker = false where id = 1;
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a2'; set local role authenticated;
do $$ declare r jsonb; v_id uuid; v_ap uuid; begin
  r := public.create_draft_order('c0000000-0000-0000-0000-000000000001', current_date + 9, 300000, null, null, null,
       jsonb_build_array(jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000001','size','S','quantity',4,'fabric_material_id','b0000000-0000-0000-0000-000000000002')));
  v_id := (r->>'order_id')::uuid; perform public.accept_order(v_id); perform t.put('X', v_id::text);
end $$;
reset role;
update public.orders set status = 'qc_packing' where id = (select t.get('X')::uuid);
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a3'; set local role authenticated;
do $$ declare v_item uuid; r jsonb; begin
  select id into v_item from public.order_items where order_id = t.get('X')::uuid;
  perform public.save_package(t.get('X')::uuid, 1, jsonb_build_array(jsonb_build_object('order_item_id', v_item, 'quantity', 3)));
  perform t.put('XITEM', v_item::text);
  r := public.complete_packing(t.get('X')::uuid);
  perform t.ok(r->>'code' = 'PACKING_MISMATCH', 'T23c selisih diblokir sebelum pengecualian');
  perform t.put('XAP', public.request_packing_exception(t.get('X')::uuid, 'Satu potong dikirim menyusul')::text);
end $$;
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a1'; set local role authenticated;
do $$ begin perform public.decide_approval(t.get('XAP')::uuid, true, 'boleh kirim bertahap'); end $$;
reset role; set local request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a3'; set local role authenticated;
do $$ declare r jsonb; begin
  r := public.complete_packing(t.get('X')::uuid);
  perform t.ok((r->>'ok')::boolean and r->>'result' = 'exception', 'T23d dengan pengecualian disetujui pemilik, pengemasan selesai bertanda exception');
end $$;

reset role;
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


reset role;
rollback;
