-- 0013 - La auditoria de perfiles usa auth_uid, no id
--
-- La tabla perfiles no tiene columna id. El trigger generico intentaba leer
-- old.id/new.id y bloqueaba cualquier alta o cambio de perfil.

create or replace function public.fn_auditoria()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id text;
begin
  if tg_table_name = 'perfiles' then
    v_id := case
      when tg_op = 'DELETE' then old.auth_uid::text
      else new.auth_uid::text
    end;
  else
    v_id := case
      when tg_op = 'DELETE' then old.id::text
      else new.id::text
    end;
  end if;

  insert into public.auditoria (
    tabla, registro_id, accion, datos_antes, datos_despues, autor_id
  ) values (
    tg_table_name,
    v_id,
    lower(tg_op),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end,
    auth.uid()
  );

  return coalesce(new, old);
end;
$$;
