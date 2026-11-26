insert into public.studio_settings (id) values (1) on conflict (id) do nothing;

insert into public.status_transitions (from_status, to_status, is_rollback) values
  ('draft','accepted',false), ('draft','cancelled',false),
  ('accepted','dp_received',false), ('accepted','cancelled',false),
  ('dp_received','spk_issued',false), ('dp_received','cancelled',false),
  ('spk_issued','cutting',false), ('spk_issued','cancelled',false),
  ('cutting','decorating',false), ('cutting','sewing',false), ('cutting','cancelled',false),
  ('decorating','sewing',false), ('decorating','cancelled',false),
  ('sewing','qc_packing',false), ('sewing','cancelled',false),
  ('qc_packing','awaiting_final_payment',false), ('qc_packing','ready_to_ship',false), ('qc_packing','cancelled',false),
  ('awaiting_final_payment','ready_to_ship',false), ('awaiting_final_payment','cancelled',false),
  ('ready_to_ship','shipped',false), ('shipped','completed',false),
  -- jalur mundur: hanya pemilik, dengan alasan (diatur di fungsi rollback_status)
  ('decorating','cutting',true),
  ('sewing','decorating',true), ('qc_packing','sewing',true), ('awaiting_final_payment','qc_packing',true),
  ('ready_to_ship','awaiting_final_payment',true)
on conflict do nothing;

-- Kategori awal. TODO(pemilik): daftar ukuran dan aturan personalisasi di bawah adalah nilai awal sementara.
insert into public.product_categories (name, slug, size_options, supports_personalization, sort_order) values
  ('Kaos Sablon',  'kaos-sablon',  array['S','M','L','XL','XXL','XXXL'], false, 1),
  ('Kemeja Korsa', 'kemeja-korsa', array['S','M','L','XL','XXL','XXXL'], false, 2),
  ('PDH',          'pdh',          array['S','M','L','XL','XXL','XXXL'], true,  3),
  ('PDL',          'pdl',          array['S','M','L','XL','XXL','XXXL'], true,  4)
on conflict (slug) do nothing;
