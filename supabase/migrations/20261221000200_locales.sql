-- 0021 · Módulo de locales comerciales: generación de cuotas, registro de
--        pagos y reporte (RF-36, RF-37, RF-39 y lado de ingresos de RF-40).

-- Genera las cuotas del periodo para todos los locales activos, tomando la
-- cuota por defecto de locales.cuota_usd. Idempotente: no duplica cuotas.
create or replace function public.fn_generar_cuotas_locales(
  p_periodo_id uuid
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_periodo public.periodos;
  v_creadas integer;
begin
  if not public.is_admin() then
    raise exception 'Solo un administrador puede generar cuotas de locales.'
      using errcode = '42501';
  end if;

  if p_periodo_id is null then
    raise exception 'Selecciona un periodo.';
  end if;

  select * into v_periodo
  from public.periodos
  where id = p_periodo_id;

  if not found then
    raise exception 'El periodo seleccionado no existe.';
  end if;

  if v_periodo.estado <> 'abierto' then
    raise exception 'Solo se pueden generar cuotas en periodos abiertos.';
  end if;

  with ins as (
    insert into public.cuotas_locales (local_id, periodo_id, monto_usd, estado)
    select l.id, v_periodo.id, l.cuota_usd, 'pendiente'
    from public.locales l
    where l.activo
    on conflict (local_id, periodo_id) do nothing
    returning 1
  )
  select count(*) into v_creadas from ins;

  return v_creadas;
end;
$$;

-- RF-36/RF-37: registra el pago de la cuota única de un local (banco o
-- efectivo). Atómico, idempotente y con actualización del estado de la cuota.
create or replace function public.fn_registrar_pago_local(
  p_idempotency_key text,
  p_local_id uuid,
  p_periodo_id uuid,
  p_monto_bs numeric,
  p_tasa_bcv numeric,
  p_fecha_pago date,
  p_metodo public.metodo_pago,
  p_referencia text,
  p_observacion text,
  p_confirmo_manual boolean,
  p_comprobante_path text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_key text := btrim(coalesce(p_idempotency_key, ''));
  v_metodo text := p_metodo::text;
  v_ref text := btrim(coalesce(p_referencia, ''));
  v_obs text := btrim(coalesce(p_observacion, ''));
  v_comp text := nullif(btrim(coalesce(p_comprobante_path, '')), '');
  v_periodo public.periodos;
  v_cuota public.cuotas_locales;
  v_monto_usd numeric(12, 2);
  v_pendiente numeric(12, 2);
  v_clasificacion text;
  v_hash text;
  v_existing public.pagos;
  v_pago public.pagos;
  v_hoy date := (now() at time zone 'America/Caracas')::date;
begin
  if not public.is_admin() then
    raise exception 'Solo un administrador puede registrar pagos de locales.'
      using errcode = '42501';
  end if;

  if v_key = '' or char_length(v_key) > 100 then
    raise exception 'La clave de idempotencia no es válida.';
  end if;
  if p_local_id is null then
    raise exception 'Selecciona un local.';
  end if;
  if p_periodo_id is null then
    raise exception 'Selecciona un periodo.';
  end if;
  if p_fecha_pago is null then
    raise exception 'Ingresa la fecha del pago.';
  end if;
  if p_fecha_pago > v_hoy then
    raise exception 'La fecha del pago no puede estar en el futuro.';
  end if;
  if p_metodo is null
    or not (p_metodo = any (array[
      'transferencia', 'efectivo'
    ]::public.metodo_pago[])) then
    raise exception 'El método de pago no está permitido para locales.';
  end if;
  if p_monto_bs is null or p_monto_bs <= 0
    or p_monto_bs > 999999999999.99
    or round(p_monto_bs, 2) <> p_monto_bs then
    raise exception 'Ingresa un monto en bolívares válido, con hasta dos decimales.';
  end if;
  if p_tasa_bcv is null or p_tasa_bcv <= 0
    or p_tasa_bcv > 99999999.9999
    or round(p_tasa_bcv, 4) <> p_tasa_bcv then
    raise exception 'Ingresa una tasa BCV válida, con hasta cuatro decimales.';
  end if;

  v_monto_usd := round(p_monto_bs / p_tasa_bcv, 2);
  if v_monto_usd <= 0 then
    raise exception 'El monto en dólares debe ser mayor que cero.';
  end if;

  if v_metodo = 'transferencia' then
    if char_length(v_ref) > 300 or v_ref ~ '[[:cntrl:]]' then
      raise exception 'La referencia no es válida.';
    end if;
    if v_ref = '' then
      raise exception 'Ingresa la referencia para pagos por transferencia.';
    end if;
    v_clasificacion := 'banco';
  else
    if coalesce(p_confirmo_manual, false) is not true then
      raise exception 'Debes confirmar la validación manual del pago en efectivo.';
    end if;
    if v_obs = '' then
      raise exception 'Ingresa una observación para pagos en efectivo.';
    end if;
    v_clasificacion := 'efectivo';
  end if;

  if char_length(v_obs) > 500 then
    raise exception 'La observación no puede superar 500 caracteres.';
  end if;

  if v_comp is not null then
    if char_length(v_comp) > 200
      or v_comp like '%..%'
      or v_comp !~ ('^' || p_local_id::text || '/[A-Za-z0-9._-]+$') then
      raise exception 'La ruta del comprobante no es válida.';
    end if;
  end if;

  v_hash := md5(
    p_local_id::text || '|' || p_periodo_id::text || '|'
    || (p_monto_bs::numeric(14, 2))::text || '|'
    || (p_tasa_bcv::numeric(12, 4))::text || '|'
    || p_fecha_pago::text || '|' || v_metodo || '|'
    || v_ref || '|' || coalesce(v_comp, '') || '|'
    || v_obs || '|' || coalesce(p_confirmo_manual, false)::text
  );

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('luma:local-key:' || v_key, 0)
  );

  select * into v_existing
  from public.pagos
  where idempotency_key = v_key;

  if found then
    if v_existing.detalles->>'request_hash' = v_hash then
      return jsonb_build_object(
        'pago_id', v_existing.id,
        'monto_usd', v_existing.monto_usd,
        'clasificacion', v_existing.clasificacion,
        'idempotente', true
      );
    end if;
    raise exception 'La clave de idempotencia ya fue utilizada con datos distintos.'
      using errcode = '23505';
  end if;

  if not exists (select 1 from public.locales where id = p_local_id) then
    raise exception 'El local seleccionado no existe.';
  end if;

  select * into v_periodo
  from public.periodos
  where id = p_periodo_id;

  if not found then
    raise exception 'El periodo seleccionado no existe.';
  end if;

  if v_periodo.estado <> 'abierto' then
    raise exception 'Solo se pueden registrar pagos en periodos abiertos.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('luma:local-cuota:' || p_local_id::text || ':' || p_periodo_id::text, 0)
  );

  select * into v_cuota
  from public.cuotas_locales
  where local_id = p_local_id
    and periodo_id = p_periodo_id
  for update;

  if not found then
    raise exception 'El local no tiene una cuota para este periodo.';
  end if;

  v_pendiente := round(v_cuota.monto_usd - v_cuota.pagado_usd, 2);
  if v_pendiente <= 0 then
    raise exception 'La cuota del local ya está pagada.';
  end if;
  if v_monto_usd > v_pendiente then
    raise exception 'El monto del pago excede el saldo pendiente de la cuota (%.2f USD).',
      v_pendiente;
  end if;

  insert into public.pagos (
    local_id,
    periodo_id,
    concepto,
    monto_bs,
    tasa_bcv,
    fecha_pago,
    metodo,
    referencia,
    clasificacion,
    comprobante_path,
    estado,
    idempotency_key,
    detalles,
    created_by
  ) values (
    p_local_id,
    p_periodo_id,
    'local',
    p_monto_bs::numeric(14, 2),
    p_tasa_bcv::numeric(12, 4),
    p_fecha_pago,
    p_metodo,
    nullif(v_ref, ''),
    v_clasificacion,
    v_comp,
    'validado',
    v_key,
    jsonb_build_object(
      'origen', 'panel',
      'request_hash', v_hash,
      'confirmo_manual', coalesce(p_confirmo_manual, false),
      'observacion', v_obs
    ),
    auth.uid()
  )
  returning * into v_pago;

  insert into public.pago_aplicaciones (
    pago_id,
    cuota_local_id,
    monto_usd
  ) values (
    v_pago.id,
    v_cuota.id,
    v_monto_usd
  );

  update public.cuotas_locales
  set
    pagado_usd = round(pagado_usd + v_monto_usd, 2),
    monto_bs = round(monto_bs + p_monto_bs, 2),
    estado = case
      when round(pagado_usd + v_monto_usd, 2) >= monto_usd then 'pagada'
      else 'parcial'
    end
  where id = v_cuota.id;

  return jsonb_build_object(
    'pago_id', v_pago.id,
    'monto_usd', v_pago.monto_usd,
    'clasificacion', v_clasificacion,
    'idempotente', false
  );
end;
$$;

-- RF-40 (lado de ingresos): reporte por local y periodo con monto, pagado,
-- pendiente, vencimiento de pago y desglose banco/efectivo.
create or replace view public.v_locales_reporte
with (security_invoker = true) as
select
  cl.periodo_id,
  p.anio,
  p.mes,
  cl.id as cuota_local_id,
  l.id as local_id,
  l.nombre as local_nombre,
  l.encargado,
  l.telefono,
  l.contrato_inicio,
  l.contrato_fin,
  cl.monto_usd as cuota_usd,
  cl.monto_bs,
  cl.pagado_usd,
  round(cl.monto_usd - cl.pagado_usd, 2) as pendiente_usd,
  cl.estado,
  make_date(p.anio, p.mes, 5) as fecha_limite_pago,
  coalesce(b.banco_bs, 0)::numeric(14, 2) as pagado_banco_bs,
  coalesce(e.efectivo_bs, 0)::numeric(14, 2) as pagado_efectivo_bs
from public.cuotas_locales cl
join public.locales l on l.id = cl.local_id
join public.periodos p on p.id = cl.periodo_id
left join lateral (
  select coalesce(sum(pg.monto_bs), 0) as banco_bs
  from public.pago_aplicaciones pa
  join public.pagos pg on pg.id = pa.pago_id
  where pa.cuota_local_id = cl.id
    and pg.concepto = 'local'
    and pg.clasificacion = 'banco'
) b on true
left join lateral (
  select coalesce(sum(pg.monto_bs), 0) as efectivo_bs
  from public.pago_aplicaciones pa
  join public.pagos pg on pg.id = pa.pago_id
  where pa.cuota_local_id = cl.id
    and pg.concepto = 'local'
    and pg.clasificacion = 'efectivo'
) e on true;

-- Privilegios: solo ADMIN gestiona; CONTADOR consulta vía RLS de las tablas base.
revoke all on function public.fn_generar_cuotas_locales(uuid) from public, anon;
grant execute on function public.fn_generar_cuotas_locales(uuid) to authenticated;

revoke all on function public.fn_registrar_pago_local(
  text, uuid, uuid, numeric, numeric, date, public.metodo_pago,
  text, text, boolean, text
) from public, anon;
grant execute on function public.fn_registrar_pago_local(
  text, uuid, uuid, numeric, numeric, date, public.metodo_pago,
  text, text, boolean, text
) to authenticated;

revoke all on public.v_locales_reporte from public, anon, authenticated;
grant select on public.v_locales_reporte to authenticated;
