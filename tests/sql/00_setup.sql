\set ON_ERROR_STOP on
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
