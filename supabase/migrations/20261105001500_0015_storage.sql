insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('design-thumbnails', 'design-thumbnails', false, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy thumb_select on storage.objects for select to authenticated
  using (bucket_id = 'design-thumbnails' and (select public.has_any_role(array['admin','produksi','pemilik']::public.app_role[])));
create policy thumb_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'design-thumbnails' and (select public.has_any_role(array['admin','pemilik']::public.app_role[])));
create policy thumb_delete on storage.objects for delete to authenticated
  using (bucket_id = 'design-thumbnails' and (select public.has_any_role(array['admin','pemilik']::public.app_role[])));
