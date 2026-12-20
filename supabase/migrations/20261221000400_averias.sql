-- 0023 · Módulo de averías: cambio de estado con bitácora (RF-15/RF-16)
--        y consulta pública del estado de las incidencias (RF-17).

-- Cambia el estado de una incidencia y registra el evento en la bitácora
-- dentro de una sola transacción. Solo administradores.
create or replace function public.fn_cambiar_estado_incidencia(
  p_incidencia_id uuid,
  p_nuevo_estado public.estado_incidencia,
  p_observacion text,
  p_asignado_a text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_obs text := nullif(btrim(coalesce(p_observacion, '')), '');
  v_asig text := nullif(btrim(coalesce(p_asignado_a, '')), '');
  v_evento_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Solo un administrador puede cambiar el estado de una incidencia.'
      using errcode = '42501';
  end if;

  if p_incidencia_id is null then
    raise exception 'Selecciona una incidencia.';
  end if;
  if p_nuevo_estado is null then
    raise exception 'Selecciona un estado.';
  end if;
  if v_obs is not null and char_length(v_obs) > 1000 then
    raise exception 'La observación no puede superar 1000 caracteres.';
  end if;
  if v_asig is not null and char_length(v_asig) > 200 then
    raise exception 'El responsable no puede superar 200 caracteres.';
  end if;

  if not exists (select 1 from public.incidencias where id = p_incidencia_id) then
    raise exception 'La incidencia seleccionada no existe.';
  end if;

  update public.incidencias
  set estado = p_nuevo_estado,
      asignado_a = v_asig
  where id = p_incidencia_id;

  insert into public.incidencia_eventos (
    incidencia_id, estado, observacion, autor_id
  ) values (
    p_incidencia_id, p_nuevo_estado, v_obs, auth.uid()
  )
  returning id into v_evento_id;

  return jsonb_build_object(
    'incidencia_id', p_incidencia_id,
    'evento_id', v_evento_id,
    'estado', p_nuevo_estado
  );
end;
$$;

-- RF-17: consulta pública del estado de las incidencias, sin datos del
-- reportante (sin apto_id, reportante_id, es_anonimo, asignado_a ni foto).
-- Vista "security definer" (owner postgres) con barrera de seguridad: expone
-- solo las columnas seguras a anon/authenticated.
create or replace view public.v_incidencias_publicas
with (security_barrier = true) as
select
  id,
  categoria,
  ubicacion,
  descripcion,
  estado,
  created_at,
  updated_at
from public.incidencias;

-- Privilegios: solo ADMIN gestiona; la vista pública es de solo lectura.
revoke all on function public.fn_cambiar_estado_incidencia(
  uuid, public.estado_incidencia, text, text
) from public, anon;
grant execute on function public.fn_cambiar_estado_incidencia(
  uuid, public.estado_incidencia, text, text
) to authenticated;

revoke all on public.v_incidencias_publicas from public, anon, authenticated;
grant select on public.v_incidencias_publicas to anon, authenticated;
