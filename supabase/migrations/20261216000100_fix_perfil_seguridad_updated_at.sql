-- 0016 - Corrige el trigger de actualización de perfil_seguridad
--
-- perfil_seguridad usa la columna `actualizado_en`, pero el trigger
-- reutilizaba fn_set_updated_at(), que asigna new.updated_at. El INSERT del
-- onboarding funcionaba; cualquier UPDATE (cambio de preguntas) fallaba con
-- "record new has no field updated_at".

create or replace function public.fn_perfil_seguridad_set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.actualizado_en = now();
  return new;
end;
$$;

drop trigger if exists perfil_seguridad_set_updated_at on public.perfil_seguridad;
create trigger perfil_seguridad_set_updated_at
  before update on public.perfil_seguridad
  for each row execute function public.fn_perfil_seguridad_set_updated_at();
