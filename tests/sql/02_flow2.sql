\set ON_ERROR_STOP on
\set owner 'reset role; set request.jwt.claim.sub to ''00000000-0000-0000-0000-0000000000a1''; set role authenticated;'
\set admin 'reset role; set request.jwt.claim.sub to ''00000000-0000-0000-0000-0000000000a2''; set role authenticated;'
\set prod  'reset role; set request.jwt.claim.sub to ''00000000-0000-0000-0000-0000000000a3''; set role authenticated;'
\set adminpack 'reset role; set request.jwt.claim.sub to ''00000000-0000-0000-0000-0000000000a4''; set role authenticated;'
\set su 'reset role;'

\echo '== T13 verifikasi pengemasan per ukuran (U7, U8)'
:prod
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
:su
do $$ begin
  perform t.ok((select count(*) from public.packing_checks where order_id = t.get('A')::uuid and result = 'mismatch') = 1, 'T13d ketidakcocokan tersimpan di packing_checks walau fungsi tidak melempar galat');
  perform t.ok((select status from public.orders where id = t.get('A')::uuid) = 'awaiting_final_payment', 'T13e status menunggu pelunasan');
end $$;

\echo '== T14 pengemasan PDH dengan penerima personal per potong'
:admin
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
:prod
do $$ begin perform public.record_movement('b0000000-0000-0000-0000-000000000003','purchase_in',100,'kancing masuk'); end $$;
:admin
do $$ declare r jsonb; begin
  r := public.accept_order(t.get('P')::uuid);
  perform t.ok((r->>'ok')::boolean, 'T14b PDH diterima setelah kancing masuk');
  perform t.ok((select quantity from public.stock_reservations where order_id = t.get('P')::uuid and material_id = 'b0000000-0000-0000-0000-000000000003' and status='active') = 28, 'T14c kancing dicadangkan 28 pcs');
  perform t.ok((select quantity from public.stock_reservations where order_id = t.get('P')::uuid and material_id = 'b0000000-0000-0000-0000-000000000001' and status='active') = 9.2, 'T14d kain dicadangkan 9,2 m (2,0 + 2,2 + 2,4 + 2,6)');
end $$;
:su
update public.orders set status = 'qc_packing' where id = (select t.get('P')::uuid);
insert into public.production_stage_logs (order_id, stage) values ((select t.get('P')::uuid), 'qc_packing');
:prod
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

\echo '== T15 pelunasan, pengiriman, selesai'
:admin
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

\echo '== T16 revisi sebelum dan sesudah pemotongan (U6)'
:admin
do $$ declare r jsonb; v_id uuid; v_item uuid; v_ap uuid; begin
  r := public.create_draft_order('c0000000-0000-0000-0000-000000000001', current_date + 12, 600000, null, null, null,
       jsonb_build_array(jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000001','size','M','quantity',2,'fabric_material_id','b0000000-0000-0000-0000-000000000001')));
  v_id := (r->>'order_id')::uuid; perform t.put('Q', v_id::text);
  perform t.raises(format('select public.revise_order(%L, 99, %L::jsonb, null, null, null, ''x'')', v_id, '[{"product_id":"d0000000-0000-0000-0000-000000000001","size":"L","quantity":2,"fabric_material_id":"b0000000-0000-0000-0000-000000000001"}]'), 'VERSION_CONFLICT', 'T16a versi usang ditolak');
  r := public.revise_order(v_id, 1, '[{"product_id":"d0000000-0000-0000-0000-000000000001","size":"L","quantity":3,"fabric_material_id":"b0000000-0000-0000-0000-000000000001"}]'::jsonb, null, 900000, null, 'Pelanggan menambah jumlah');
  perform t.ok((r->>'ok')::boolean and (r->>'version')::int = 2, 'T16b revisi draf menaikkan versi menjadi 2');
  perform t.ok((select count(*) from public.order_revisions where order_id = v_id) = 2, 'T16c dua versi tersimpan');
end $$;
:su
update public.orders set status = 'sewing' where id = (select t.get('Q')::uuid);
:admin
do $$ declare v_item uuid; v_ap uuid; begin
  select id into v_item from public.order_items where order_id = t.get('Q')::uuid;
  perform t.raises(format('select public.revise_order(%L, 2, %L::jsonb, null, null, null, ''x'')', t.get('Q'), '[{"product_id":"d0000000-0000-0000-0000-000000000001","size":"S","quantity":3,"fabric_material_id":"b0000000-0000-0000-0000-000000000001"}]'), 'REVISION_LOCKED', 'T16d revisi biasa terkunci setelah pemotongan');
  v_ap := public.request_late_revision(t.get('Q')::uuid, jsonb_build_array(jsonb_build_object('order_item_id', v_item, 'size', 'XL')), 'Pelanggan salah ukuran', 'sekitar 1,3 m kain terpotong salah');
  perform t.put('QAP', v_ap::text);
end $$;
:owner
do $$ declare r jsonb; begin
  r := public.decide_approval(t.get('QAP')::uuid, true, 'setuju');
  perform t.ok((r->>'ok')::boolean and (select size from public.order_items where order_id = t.get('Q')::uuid) = 'XL' and (select current_version from public.orders where id = t.get('Q')::uuid) = 3, 'T16e revisi terlambat disetujui: ukuran berubah menjadi XL, versi 3');
  perform t.ok((select quantity from public.order_items where order_id = t.get('Q')::uuid) = 3, 'T16f jumlah tidak berubah');
  perform t.ok((select summary from public.order_revisions where order_id = t.get('Q')::uuid and version = 3) like '%Estimasi kerugian%', 'T16g estimasi kerugian tercatat pada riwayat revisi');
end $$;

\echo '== T17 opname mingguan (U12)'
:prod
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
:owner
do $$ declare v_ap uuid; begin
  select id into v_ap from public.approvals where kind = 'count_variance' and status = 'pending';
  perform public.decide_approval(v_ap, true, 'hitungan fisik benar');
  perform t.ok((select on_hand_main from public.v_stock_overview where material_id = 'b0000000-0000-0000-0000-000000000001') = 5, 'T17e setelah disetujui stok sistem menjadi 5');
end $$;
