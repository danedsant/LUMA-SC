-- Pruebas SQL de RLS para mensajes y notas (migración 24: RF-53/RF-54).
--
-- Ejecutar contra el proyecto vinculado (SIEMPRE en begin ... rollback):
--   npx supabase db query --remote --yes --file supabase/tests/rls_mensajes_notas.sql
--
-- Verifica 14 comprobaciones:
--   01 anon no lee notas
--   02 anon no inserta notas
--   03 VECINO solo ve su nota visible
--   04 VECINO inserta un mensaje interno en su apto
--   05 VECINO no puede crear notas visibles al vecino
--   06 VECINO no puede insertar en un apto ajeno
--   07 VECINO no puede suplantar al autor
--   08 VECINO no puede actualizar ni eliminar notas
--   09 CONTADOR lee todas las notas (incluidas las internas)
--   10 CONTADOR no puede insertar notas
--   11 ADMIN ve todas las notas
--   12 ADMIN inserta, actualiza y elimina notas
--   13 VECINO lee periodos.observacion
--   14 VECINO no puede editar periodos.observacion
--
-- El bloque termina en rollback: no deja datos ni cambios de esquema.

begin;

-- Los perfiles de prueba no necesitan cuenta real en Auth; se quita la FK a
-- auth.users dentro de la transacción (el rollback la restaura).
alter table public.perfiles drop constraint if exists perfiles_auth_uid_fkey;

-- Datos de prueba con UUID fijos propios para no chocar con datos reales.
insert into public.aptos (id, codigo, piso, tipo, balcon, alicuota) values
  ('11111111-1111-4111-8111-111111111111', 'RLS-T1', 1, 'apartamento', false, 0.00982140),
  ('22222222-2222-4222-8222-222222222222', 'RLS-T2', 1, 'apartamento', false, 0.00982140);

insert into public.perfiles (
  auth_uid, rol, apto_id, activo, debe_cambiar_password, seguridad_configurada
) values
  ('a0000000-0000-4000-8000-000000000001', 'ADMIN', null, true, false, true),
  ('b0000000-0000-4000-8000-000000000002', 'CONTADOR', null, true, false, true),
  ('c0000000-0000-4000-8000-000000000003', 'VECINO', '11111111-1111-4111-8111-111111111111', true, false, true),
  ('d0000000-0000-4000-8000-000000000004', 'VECINO', '22222222-2222-4222-8222-222222222222', true, false, true);

insert into public.periodos (id, anio, mes, observacion) values
  ('e0000000-0000-4000-8000-000000000005', 2099, 1, 'Observacion de prueba RLS');

insert into public.notas_apto (id, apto_id, periodo_id, autor_id, nota, visible_vecino) values
  (
    'f0000000-0000-4000-8000-000000000011',
    '11111111-1111-4111-8111-111111111111',
    'e0000000-0000-4000-8000-000000000005',
    'a0000000-0000-4000-8000-000000000001',
    'Visible apto 1',
    true
  ),
  (
    'f0000000-0000-4000-8000-000000000012',
    '11111111-1111-4111-8111-111111111111',
    'e0000000-0000-4000-8000-000000000005',
    'a0000000-0000-4000-8000-000000000001',
    'Interna apto 1',
    false
  ),
  (
    'f0000000-0000-4000-8000-000000000013',
    '22222222-2222-4222-8222-222222222222',
    'e0000000-0000-4000-8000-000000000005',
    'a0000000-0000-4000-8000-000000000001',
    'Visible apto 2',
    true
  );

-- ---------------------------------------------------------------------------
-- anon (01, 02)
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select set_config('request.jwt.claim.sub', '', true);
set local role anon;

do $$
declare
  v_count bigint;
  v_denied boolean := false;
begin
  begin
    select count(*) into v_count
    from public.notas_apto
    where apto_id in (
      '11111111-1111-4111-8111-111111111111',
      '22222222-2222-4222-8222-222222222222'
    );
  exception when insufficient_privilege then
    v_denied := true;
  end;

  if not v_denied and v_count > 0 then
    raise exception 'FALLO 01: anon leyo % notas de prueba', v_count;
  end if;
  raise notice 'OK 01: anon sin acceso a notas';
end $$;

do $$
begin
  begin
    insert into public.notas_apto (apto_id, nota, visible_vecino)
    values ('11111111-1111-4111-8111-111111111111', 'Anon', false);
    raise exception 'FALLO 02: anon pudo insertar una nota';
  exception when insufficient_privilege then
    raise notice 'OK 02: anon no inserta notas';
  end;
end $$;

reset role;

-- ---------------------------------------------------------------------------
-- VECINO A (03 a 08)
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"c0000000-0000-4000-8000-000000000003","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000003', true);
set local role authenticated;

do $$
declare
  v_total int;
  v_internas int;
  v_ajenas int;
begin
  select count(*) into v_total from public.notas_apto;
  select count(*) into v_internas from public.notas_apto where not visible_vecino;
  select count(*) into v_ajenas from public.notas_apto
    where apto_id = '22222222-2222-4222-8222-222222222222';

  if v_total <> 1 then
    raise exception 'FALLO 03: VECINO A ve % notas (esperado 1)', v_total;
  end if;
  if v_internas <> 0 then
    raise exception 'FALLO 03: VECINO A ve % notas internas', v_internas;
  end if;
  if v_ajenas <> 0 then
    raise exception 'FALLO 03: VECINO A ve % notas ajenas', v_ajenas;
  end if;
  raise notice 'OK 03: VECINO solo ve su nota visible';
end $$;

do $$
begin
  insert into public.notas_apto (apto_id, periodo_id, autor_id, nota, visible_vecino)
  values (
    '11111111-1111-4111-8111-111111111111',
    'e0000000-0000-4000-8000-000000000005',
    auth.uid(),
    'Mensaje interno del vecino',
    false
  );
  raise notice 'OK 04: VECINO inserta mensaje interno propio';
end $$;

do $$
begin
  begin
    insert into public.notas_apto (apto_id, autor_id, nota, visible_vecino)
    values (
      '11111111-1111-4111-8111-111111111111',
      auth.uid(),
      'Visible no permitida',
      true
    );
    raise exception 'FALLO 05: VECINO pudo insertar visible_vecino=true';
  exception when insufficient_privilege then
    raise notice 'OK 05: VECINO no puede crear notas visibles al vecino';
  end;
end $$;

do $$
begin
  begin
    insert into public.notas_apto (apto_id, autor_id, nota, visible_vecino)
    values (
      '22222222-2222-4222-8222-222222222222',
      auth.uid(),
      'Apto ajeno',
      false
    );
    raise exception 'FALLO 06: VECINO pudo insertar en apto ajeno';
  exception when insufficient_privilege then
    raise notice 'OK 06: VECINO no puede insertar en apto ajeno';
  end;
end $$;

do $$
begin
  begin
    insert into public.notas_apto (apto_id, autor_id, nota, visible_vecino)
    values (
      '11111111-1111-4111-8111-111111111111',
      'a0000000-0000-4000-8000-000000000001',
      'Autor suplantado',
      false
    );
    raise exception 'FALLO 07: VECINO pudo suplantar al autor';
  exception when insufficient_privilege then
    raise notice 'OK 07: VECINO no puede suplantar al autor';
  end;
end $$;

do $$
declare
  v_updated int;
  v_deleted int;
begin
  update public.notas_apto
  set nota = 'hackeada'
  where id = 'f0000000-0000-4000-8000-000000000011';
  get diagnostics v_updated = row_count;

  delete from public.notas_apto
  where id = 'f0000000-0000-4000-8000-000000000011';
  get diagnostics v_deleted = row_count;

  if v_updated <> 0 then
    raise exception 'FALLO 08: VECINO actualizo % filas', v_updated;
  end if;
  if v_deleted <> 0 then
    raise exception 'FALLO 08: VECINO elimino % filas', v_deleted;
  end if;
  raise notice 'OK 08: VECINO no actualiza ni elimina notas';
end $$;

reset role;

-- ---------------------------------------------------------------------------
-- CONTADOR (09, 10)
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"b0000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', 'b0000000-0000-4000-8000-000000000002', true);
set local role authenticated;

do $$
declare
  v_total int;
  v_internas int;
begin
  select count(*) into v_total from public.notas_apto
    where apto_id in (
      '11111111-1111-4111-8111-111111111111',
      '22222222-2222-4222-8222-222222222222'
    );
  select count(*) into v_internas from public.notas_apto
    where apto_id in (
      '11111111-1111-4111-8111-111111111111',
      '22222222-2222-4222-8222-222222222222'
    ) and not visible_vecino;

  if v_total <> 4 then
    raise exception 'FALLO 09: CONTADOR ve % notas de prueba (esperado 4)', v_total;
  end if;
  if v_internas <> 2 then
    raise exception 'FALLO 09: CONTADOR ve % internas (esperado 2)', v_internas;
  end if;
  raise notice 'OK 09: CONTADOR lee todas las notas de prueba (incl. internas)';
end $$;

do $$
begin
  begin
    insert into public.notas_apto (apto_id, autor_id, nota, visible_vecino)
    values (
      '11111111-1111-4111-8111-111111111111',
      auth.uid(),
      'Contador intenta insertar',
      false
    );
    raise exception 'FALLO 10: CONTADOR pudo insertar una nota';
  exception when insufficient_privilege then
    raise notice 'OK 10: CONTADOR no puede insertar notas';
  end;
end $$;

reset role;

-- ---------------------------------------------------------------------------
-- ADMIN (11, 12)
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-000000000001', true);
set local role authenticated;

do $$
declare
  v_total int;
  v_updated int;
  v_deleted int;
begin
  select count(*) into v_total from public.notas_apto
    where apto_id in (
      '11111111-1111-4111-8111-111111111111',
      '22222222-2222-4222-8222-222222222222'
    );
  if v_total <> 4 then
    raise exception 'FALLO 11: ADMIN ve % notas de prueba (esperado 4)', v_total;
  end if;
  raise notice 'OK 11: ADMIN ve todas las notas de prueba';
end $$;

do $$
declare
  v_updated int;
  v_deleted int;
begin
  insert into public.notas_apto (id, apto_id, autor_id, nota, visible_vecino)
  values (
    'f0000000-0000-4000-8000-000000000099',
    '11111111-1111-4111-8111-111111111111',
    auth.uid(),
    'Admin inserta',
    true
  );

  update public.notas_apto
  set nota = 'Admin actualiza'
  where id = 'f0000000-0000-4000-8000-000000000012';
  get diagnostics v_updated = row_count;

  delete from public.notas_apto
  where id = 'f0000000-0000-4000-8000-000000000099';
  get diagnostics v_deleted = row_count;

  if v_updated <> 1 then
    raise exception 'FALLO 12: ADMIN actualizo % filas (esperado 1)', v_updated;
  end if;
  if v_deleted <> 1 then
    raise exception 'FALLO 12: ADMIN elimino % filas (esperado 1)', v_deleted;
  end if;
  raise notice 'OK 12: ADMIN inserta, actualiza y elimina notas';
end $$;

reset role;

-- ---------------------------------------------------------------------------
-- VECINO A: periodos.observacion (13, 14)
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"c0000000-0000-4000-8000-000000000003","role":"authenticated"}',
  true
);
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000003', true);
set local role authenticated;

do $$
declare
  v_obs text;
  v_updated int;
begin
  select observacion into v_obs
  from public.periodos
  where id = 'e0000000-0000-4000-8000-000000000005';

  if v_obs is distinct from 'Observacion de prueba RLS' then
    raise exception 'FALLO 13: VECINO no lee periodos.observacion (%)',
      coalesce(v_obs, '<null>');
  end if;
  raise notice 'OK 13: VECINO lee periodos.observacion';

  update public.periodos
  set observacion = 'hackeada'
  where id = 'e0000000-0000-4000-8000-000000000005';
  get diagnostics v_updated = row_count;

  if v_updated <> 0 then
    raise exception 'FALLO 14: VECINO actualizo % filas de periodos', v_updated;
  end if;
  raise notice 'OK 14: VECINO no puede editar periodos.observacion';
end $$;

reset role;

rollback;
