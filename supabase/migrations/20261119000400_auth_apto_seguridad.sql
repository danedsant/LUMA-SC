-- 0012 - Acceso por apartamento, preguntas de seguridad y reset asistido
--
-- Las cuentas de vecino representan un apartamento, no una persona. El
-- identificador de acceso es el usuario (apto11, aptopb2) y Supabase Auth
-- conserva un correo sintetico oculto como identidad.

alter table public.perfiles
  alter column cedula drop not null;

alter table public.perfiles
  add column if not exists usuario text,
  add column if not exists debe_cambiar_password boolean not null default false,
  add column if not exists seguridad_configurada boolean not null default false;

create unique index if not exists perfiles_usuario_uq
  on public.perfiles (usuario)
  where usuario is not null;

alter table public.perfiles
  add constraint perfiles_usuario_formato
  check (usuario is null or usuario ~ '^(admin|apto[a-z0-9]+)$');

create table if not exists public.perfil_seguridad (
  auth_uid uuid primary key references public.perfiles (auth_uid) on delete cascade,
  pregunta_1_id smallint not null,
  pregunta_2_id smallint not null,
  respuesta_1_hash text not null,
  respuesta_2_hash text not null,
  actualizado_en timestamptz not null default now(),
  constraint perfil_seguridad_preguntas_distintas check (pregunta_1_id <> pregunta_2_id),
  constraint perfil_seguridad_preguntas_rango check (
    pregunta_1_id between 1 and 12 and pregunta_2_id between 1 and 12
  )
);

drop trigger if exists perfil_seguridad_set_updated_at on public.perfil_seguridad;
create trigger perfil_seguridad_set_updated_at
  before update on public.perfil_seguridad
  for each row execute function public.fn_set_updated_at();

create table if not exists public.solicitudes_reset (
  id uuid primary key default gen_random_uuid(),
  auth_uid uuid references public.perfiles (auth_uid) on delete cascade,
  apto_id uuid references public.aptos (id) on delete set null,
  usuario text,
  origen text not null default 'admin'
    check (origen in ('preguntas', 'admin', 'sin_preguntas')),
  estado text not null default 'pendiente'
    check (estado in ('pendiente', 'resuelta', 'rechazada', 'expirada')),
  verificada boolean not null default false,
  nota text,
  created_at timestamptz not null default now(),
  resuelta_at timestamptz,
  resuelta_por uuid references public.perfiles (auth_uid) on delete set null
);

create index if not exists solicitudes_reset_estado_fecha_idx
  on public.solicitudes_reset (estado, created_at desc);

create index if not exists solicitudes_reset_apto_idx
  on public.solicitudes_reset (apto_id, created_at desc);

create table if not exists public.intentos_reset (
  id bigint generated always as identity primary key,
  usuario text not null,
  ip_hash text,
  exitoso boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists intentos_reset_usuario_fecha_idx
  on public.intentos_reset (usuario, created_at desc);

create index if not exists intentos_reset_ip_fecha_idx
  on public.intentos_reset (ip_hash, created_at desc);

create table if not exists public.password_reset_log (
  id uuid primary key default gen_random_uuid(),
  auth_uid uuid references public.perfiles (auth_uid) on delete cascade,
  apto_id uuid references public.aptos (id) on delete set null,
  metodo text not null check (metodo in ('preguntas', 'admin')),
  ip_hash text,
  actor_id uuid references public.perfiles (auth_uid) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists password_reset_log_fecha_idx
  on public.password_reset_log (created_at desc);

create index if not exists password_reset_log_apto_idx
  on public.password_reset_log (apto_id, created_at desc);

alter table public.perfil_seguridad enable row level security;
alter table public.solicitudes_reset enable row level security;
alter table public.intentos_reset enable row level security;
alter table public.password_reset_log enable row level security;

-- Datos sensibles de seguridad: solo service_role. No se exponen al cliente.
revoke all on table public.perfil_seguridad from anon, authenticated;
revoke all on table public.intentos_reset from anon, authenticated;

grant select on table public.solicitudes_reset to authenticated;
grant update (estado, resuelta_at, resuelta_por, nota) on table public.solicitudes_reset to authenticated;
grant select on table public.password_reset_log to authenticated;

create policy solicitudes_reset_admin_select on public.solicitudes_reset
  for select to authenticated using (public.is_admin());

create policy solicitudes_reset_admin_update on public.solicitudes_reset
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy password_reset_log_admin_select on public.password_reset_log
  for select to authenticated using (public.is_admin());

-- Un vecino no obtiene contexto RLS hasta completar el primer ingreso.
create or replace function public.current_rol()
returns public.rol
language sql
stable
security definer
set search_path = public
as $$
  select rol
  from public.perfiles
  where auth_uid = auth.uid()
    and activo
    and (
      rol <> 'VECINO'
      or (not debe_cambiar_password and seguridad_configurada)
    )
  limit 1;
$$;

create or replace function public.current_apto_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select apto_id
  from public.perfiles
  where auth_uid = auth.uid()
    and activo
    and (
      rol <> 'VECINO'
      or (not debe_cambiar_password and seguridad_configurada)
    )
  limit 1;
$$;
