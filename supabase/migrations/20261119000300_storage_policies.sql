-- Políticas de Storage por rol (D-13, RF-14/RF-19/RF-10).
-- Convenciones de ruta:
--   comprobantes/{apto_id}/{archivo}
--   fotos-averias/{auth_uid}/{archivo}
--   anuncios/{archivo}
-- El service_role omite RLS; solo se usa en scripts y servidor.

insert into storage.buckets (id, name, public)
values
  ('comprobantes', 'comprobantes', false),
  ('fotos-averias', 'fotos-averias', false),
  ('anuncios', 'anuncios', false)
on conflict (id) do update set public = false;

-- Comprobantes de pago
drop policy if exists luma_comprobantes_admin_all on storage.objects;
create policy luma_comprobantes_admin_all on storage.objects
  for all to authenticated
  using (bucket_id = 'comprobantes' and public.is_admin())
  with check (bucket_id = 'comprobantes' and public.is_admin());

drop policy if exists luma_comprobantes_contador_select on storage.objects;
create policy luma_comprobantes_contador_select on storage.objects
  for select to authenticated
  using (bucket_id = 'comprobantes' and public.is_contador());

drop policy if exists luma_comprobantes_vecino_select on storage.objects;
create policy luma_comprobantes_vecino_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'comprobantes'
    and (storage.foldername(name))[1] = public.current_apto_id()::text
  );

drop policy if exists luma_comprobantes_vecino_insert on storage.objects;
create policy luma_comprobantes_vecino_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'comprobantes'
    and (storage.foldername(name))[1] = public.current_apto_id()::text
  );

-- Fotos de averías: cada usuario administra su carpeta; el admin ve todo.
drop policy if exists luma_fotos_admin_all on storage.objects;
create policy luma_fotos_admin_all on storage.objects
  for all to authenticated
  using (bucket_id = 'fotos-averias' and public.is_admin())
  with check (bucket_id = 'fotos-averias' and public.is_admin());

drop policy if exists luma_fotos_contador_select on storage.objects;
create policy luma_fotos_contador_select on storage.objects
  for select to authenticated
  using (bucket_id = 'fotos-averias' and public.is_contador());

drop policy if exists luma_fotos_vecino_select on storage.objects;
create policy luma_fotos_vecino_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'fotos-averias'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists luma_fotos_vecino_insert on storage.objects;
create policy luma_fotos_vecino_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'fotos-averias'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Adjuntos de anuncios: lectura para usuarios autenticados, escritura solo admin.
drop policy if exists luma_anuncios_admin_all on storage.objects;
create policy luma_anuncios_admin_all on storage.objects
  for all to authenticated
  using (bucket_id = 'anuncios' and public.is_admin())
  with check (bucket_id = 'anuncios' and public.is_admin());

drop policy if exists luma_anuncios_select on storage.objects;
create policy luma_anuncios_select on storage.objects
  for select to authenticated
  using (bucket_id = 'anuncios');
