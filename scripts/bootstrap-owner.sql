-- Skrip bootstrap pemilik pertama Determined Studio (P3-03 / §14.6).
-- JANGAN commit email atau kata sandi nyata ke repositori.
--
-- Cara pakai di Supabase SQL Editor (DEV maupun PRODUKSI):
-- 1. Buat 1 pengguna di Authentication > Users > Add user (centang Auto Confirm User).
-- 2. Ganti placeholder email dan nama di bawah dengan data pemilik nyata, lalu jalankan skrip ini.
-- 3. Pastikan hasil query di baris akhir menampilkan pemilik_aktif = 1.

do $$
declare
  v_owner_email text := 'GANTI_DENGAN_EMAIL_PEMILIK@contoh.id';
  v_owner_name  text := 'Pemilik Determined Studio';
  v_user_id     uuid;
begin
  if v_owner_email = 'GANTI_DENGAN_EMAIL_PEMILIK@contoh.id' then
    raise exception 'Ganti v_owner_email dengan email pemilik nyata terlebih dahulu.';
  end if;

  select id into v_user_id
    from auth.users
   where lower(email) = lower(trim(v_owner_email))
   limit 1;

  if v_user_id is null then
    raise exception 'Pengguna dengan email % tidak ditemukan di auth.users. Buat dulu di Authentication > Users.', v_owner_email;
  end if;

  insert into public.profiles (id, full_name, is_active)
  values (v_user_id, v_owner_name, true)
  on conflict (id) do update
     set full_name = case
                       when nullif(trim(public.profiles.full_name), '') is null then excluded.full_name
                       else public.profiles.full_name
                     end,
         is_active = true;

  insert into public.user_roles (user_id, role)
  values (v_user_id, 'pemilik')
  on conflict (user_id, role) do nothing;
end $$;

select
  count(*)::int as pemilik_aktif
from public.user_roles ur
join public.profiles p on p.id = ur.user_id
where ur.role = 'pemilik'
  and p.is_active = true;
