#!/bin/bash
# Uji konkurensi F.4: 8 penerimaan serentak pada stok 10 m (3 m/pesanan) -> tepat 3 diterima, 5 ditolak.
# Sesuaikan PSQL_URL dengan koneksi PostgreSQL 16 lokal bila menjalankan manual.
set -euo pipefail
PSQL_URL="${PG_TEST_URL:-postgresql://postgres:postgres@127.0.0.1:5432/dstest}"
q() { psql -q -At "$PSQL_URL" -c "$1"; }

q "insert into public.materials (id,name,kind,unit,min_stock) values ('b0000000-0000-0000-0000-0000000000f1','CONTOH Kain Uji Konkurensi','fabric','meter',0) on conflict (id) do nothing"
q "insert into public.stock_movements (material_id,movement_type,quantity_delta,reason) values ('b0000000-0000-0000-0000-0000000000f1','purchase_in',10,'uji')"
ids=()
for i in 1 2 3 4 5 6 7 8; do
  id=$(q "set request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a2'; select (public.create_draft_order('c0000000-0000-0000-0000-000000000001', current_date + 9, 300000, null, null, null, jsonb_build_array(jsonb_build_object('product_id','d0000000-0000-0000-0000-000000000001','size','S','quantity',3,'fabric_material_id','b0000000-0000-0000-0000-0000000000f1')))->>'order_id')" | tail -1)
  ids+=("$id")
done
for id in "${ids[@]}"; do
  ( psql -q -At "$PSQL_URL" -c "reset role; set request.jwt.claim.sub to '00000000-0000-0000-0000-0000000000a2'; set role authenticated; select public.accept_order('$id')->>'ok'" > "/tmp/conc_$id.out" 2>&1 ) &
done
wait
ok=$(cat /tmp/conc_*.out | grep -c true || true)
no=$(cat /tmp/conc_*.out | grep -c false || true)
sum=$(q "select coalesce(sum(quantity),0) from public.stock_reservations where material_id='b0000000-0000-0000-0000-0000000000f1' and status='active'")
echo "diterima=$ok ditolak=$no total_reservasi=${sum} m (stok 10 m)"
rm -f /tmp/conc_*.out
[ "$ok" = "3" ] && [ "$no" = "5" ] && echo "LULUS: konkurensi 8 penerimaan serentak, tepat 3 diterima, tidak ada pemakaian melebihi stok" || { echo "GAGAL: konkurensi"; exit 1; }
