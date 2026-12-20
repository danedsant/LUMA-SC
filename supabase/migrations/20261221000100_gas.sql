-- 0020 · Módulo de gas: servicio por apartamento, configuración del periodo,
--        generación de cuotas, registro de pagos y reporte (RF-31, RF-32, RF-33, RF-35)

-- RF-31: marca explícita de los apartamentos con servicio de gas.
alter table public.aptos
  add column if not exists servicio_gas boolean not null default false;

-- Backfill idempotente: los apartamentos que ya tienen cuota de gas en la base
-- (seed 2026-07) quedan marcados como usuarios del servicio.
update public.aptos a
set servicio_gas = true
where exists (
  select 1
  from public.cuotas_gas cg
  where cg.apto_id = a.id
);

-- RF-32: configurar (crear o actualizar) el periodo de gas del periodo contable.
create or replace function public.fn_configurar_periodo_gas(
  p_periodo_id uuid,
  p_modalidad public.modalidad_gas,
  p_cuota_usd numeric,
  p_tarifa_litro_usd numeric,
  p_litros numeric,
  p_flete_bs numeric,
  p_total_factura_bs numeric
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_periodo public.periodos;
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Solo un administrador puede configurar el periodo de gas.'
      using errcode = '42501';
  end if;

  if p_periodo_id is null then
    raise exception 'Selecciona un periodo.';
  end if;
  if p_modalidad is null then
    raise exception 'Selecciona la modalidad de gas.';
  end if;

  if p_cuota_usd is not null then
    if p_cuota_usd < 0
      or p_cuota_usd > 999999999.99
      or round(p_cuota_usd, 2) <> p_cuota_usd then
      raise exception 'La cuota en dólares no es válida.';
    end if;
  end if;
  if p_tarifa_litro_usd is not null then
    if p_tarifa_litro_usd < 0
      or p_tarifa_litro_usd > 99999999.9999
      or round(p_tarifa_litro_usd, 4) <> p_tarifa_litro_usd then
      raise exception 'La tarifa por litro no es válida.';
    end if;
  end if;
  if p_litros is not null then
    if p_litros < 0
      or p_litros > 99999999.99
      or round(p_litros, 2) <> p_litros then
      raise exception 'Los litros no son válidos.';
    end if;
  end if;
  if p_flete_bs is not null then
    if p_flete_bs < 0
      or p_flete_bs > 999999999999.99
      or round(p_flete_bs, 2) <> p_flete_bs then
      raise exception 'El flete en bolívares no es válido.';
    end if;
  end if;
  if p_total_factura_bs is not null then
    if p_total_factura_bs < 0
      or p_total_factura_bs > 999999999999.99
      or round(p_total_factura_bs, 2) <> p_total_factura_bs then
      raise exception 'El total de la factura en bolívares no es válido.';
    end if;
  end if;

  if p_modalidad = 'fija_usd' then
    if p_cuota_usd is null or p_cuota_usd <= 0 then
      raise exception 'Ingresa la cuota fija en dólares.';
    end if;
  elsif p_modalidad = 'consumo_prorrateado' then
    if p_tarifa_litro_usd is null or p_tarifa_litro_usd <= 0 then
      raise exception 'Ingresa la tarifa por litro.';
    end if;
    if p_litros is null or p_litros <= 0 then
      raise exception 'Ingresa los litros consumidos.';
    end if;
  end if;

  select * into v_periodo
  from public.periodos
  where id = p_periodo_id;

  if not found then
    raise exception 'El periodo seleccionado no existe.';
  end if;

  insert into public.periodos_gas (
    periodo_id,
    modalidad,
    tarifa_litro_usd,
    litros,
    flete_bs,
    total_factura_bs,
    cuota_usd
  ) values (
    p_periodo_id,
    p_modalidad,
    p_tarifa_litro_usd,
    p_litros,
    p_flete_bs,
    p_total_factura_bs,
    p_cuota_usd
  )
  on conflict (periodo_id) do update set
    modalidad = excluded.modalidad,
    tarifa_litro_usd = excluded.tarifa_litro_usd,
    litros = excluded.litros,
    flete_bs = excluded.flete_bs,
    total_factura_bs = excluded.total_factura_bs,
    cuota_usd = excluded.cuota_usd,
    updated_at = now()
  returning id into v_id;

  return v_id;
end;
$$;

-- Genera las cuotas de gas del periodo para todos los apartamentos con servicio.
-- Idempotente: no duplica cuotas existentes.
create or replace function public.fn_generar_cuotas_gas(
  p_periodo_gas_id uuid
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_pg public.periodos_gas;
  v_cuota numeric(12, 2);
  v_creadas integer;
begin
  if not public.is_admin() then
    raise exception 'Solo un administrador puede generar cuotas de gas.'
      using errcode = '42501';
  end if;

  if p_periodo_gas_id is null then
    raise exception 'Selecciona un periodo de gas.';
  end if;

  select * into v_pg
  from public.periodos_gas
  where id = p_periodo_gas_id;

  if not found then
    raise exception 'El periodo de gas no existe.';
  end if;

  v_cuota := coalesce(v_pg.cuota_usd, 0)::numeric(12, 2);

  with ins as (
    insert into public.cuotas_gas (apto_id, periodo_gas_id, monto_usd, estado)
    select a.id, v_pg.id, v_cuota, 'pendiente'
    from public.aptos a
    where a.servicio_gas and a.activo
    on conflict (apto_id, periodo_gas_id) do nothing
    returning 1
  )
  select count(*) into v_creadas from ins;

  return v_creadas;
end;
$$;

-- RF-33: registra el pago de gas de una cuota única (banco o efectivo).
-- Atómico, idempotente y con actualización del estado de la cuota.
create or replace function public.fn_registrar_pago_gas(
  p_idempotency_key text,
  p_apto_id uuid,
  p_periodo_gas_id uuid,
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
  v_pg public.periodos_gas;
  v_periodo public.periodos;
  v_cuota public.cuotas_gas;
  v_monto_usd numeric(12, 2);
  v_pendiente numeric(12, 2);
  v_clasificacion text;
  v_hash text;
  v_existing public.pagos;
  v_pago public.pagos;
  v_hoy date := (now() at time zone 'America/Caracas')::date;
begin
  if not public.is_admin() then
    raise exception 'Solo un administrador puede registrar pagos de gas.'
      using errcode = '42501';
  end if;

  if v_key = '' or char_length(v_key) > 100 then
    raise exception 'La clave de idempotencia no es válida.';
  end if;
  if p_apto_id is null then
    raise exception 'Selecciona un apartamento.';
  end if;
  if p_periodo_gas_id is null then
    raise exception 'Selecciona un periodo de gas.';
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
    raise exception 'El método de pago no está permitido para gas.';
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
      or v_comp !~ ('^' || p_apto_id::text || '/[A-Za-z0-9._-]+$') then
      raise exception 'La ruta del comprobante no es válida.';
    end if;
  end if;

  v_hash := md5(
    p_apto_id::text || '|' || p_periodo_gas_id::text || '|'
    || (p_monto_bs::numeric(14, 2))::text || '|'
    || (p_tasa_bcv::numeric(12, 4))::text || '|'
    || p_fecha_pago::text || '|' || v_metodo || '|'
    || v_ref || '|' || coalesce(v_comp, '') || '|'
    || v_obs || '|' || coalesce(p_confirmo_manual, false)::text
  );

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('luma:gas-key:' || v_key, 0)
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

  if not exists (select 1 from public.aptos where id = p_apto_id) then
    raise exception 'El apartamento seleccionado no existe.';
  end if;

  select * into v_pg
  from public.periodos_gas
  where id = p_periodo_gas_id;

  if not found then
    raise exception 'El periodo de gas no existe.';
  end if;

  select * into v_periodo
  from public.periodos
  where id = v_pg.periodo_id;

  if v_periodo.estado <> 'abierto' then
    raise exception 'Solo se pueden registrar pagos en periodos abiertos.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('luma:gas-cuota:' || p_apto_id::text || ':' || p_periodo_gas_id::text, 0)
  );

  select * into v_cuota
  from public.cuotas_gas
  where apto_id = p_apto_id
    and periodo_gas_id = p_periodo_gas_id
  for update;

  if not found then
    raise exception 'El apartamento no tiene una cuota de gas para este periodo.';
  end if;

  v_pendiente := round(v_cuota.monto_usd - v_cuota.pagado_usd, 2);
  if v_pendiente <= 0 then
    raise exception 'La cuota de gas ya está pagada.';
  end if;
  if v_monto_usd > v_pendiente then
    raise exception 'El monto del pago excede el saldo pendiente de la cuota (%.2f USD).',
      v_pendiente;
  end if;

  insert into public.pagos (
    apto_id,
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
    p_apto_id,
    v_pg.periodo_id,
    'gas',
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
    cuota_gas_id,
    monto_usd
  ) values (
    v_pago.id,
    v_cuota.id,
    v_monto_usd
  );

  update public.cuotas_gas
  set
    pagado_usd = round(pagado_usd + v_monto_usd, 2),
    estado = case
      when round(pagado_usd + v_monto_usd, 2) >= monto_usd then 'pagada'
      else 'parcial'
    end,
    clasificacion = v_clasificacion
  where id = v_cuota.id;

  return jsonb_build_object(
    'pago_id', v_pago.id,
    'monto_usd', v_pago.monto_usd,
    'clasificacion', v_clasificacion,
    'idempotente', false
  );
end;
$$;

-- RF-35: reporte mensual de gas por apartamento (monto, pagado, pendiente).
create or replace view public.v_gas_reporte
with (security_invoker = true) as
select
  pg.id as periodo_gas_id,
  p.id as periodo_id,
  p.anio,
  p.mes,
  a.id as apto_id,
  a.codigo as apto_codigo,
  cg.id as cuota_gas_id,
  cg.monto_usd,
  cg.monto_bs,
  cg.pagado_usd,
  round(cg.monto_usd - cg.pagado_usd, 2) as pendiente_usd,
  cg.clasificacion,
  cg.estado,
  cg.observacion
from public.cuotas_gas cg
join public.periodos_gas pg on pg.id = cg.periodo_gas_id
join public.periodos p on p.id = pg.periodo_id
join public.aptos a on a.id = cg.apto_id;

-- Privilegios: solo ADMIN/CONTADOR gestionan; el vecino consulta su cuota vía RLS.
revoke all on function public.fn_configurar_periodo_gas(
  uuid, public.modalidad_gas, numeric, numeric, numeric, numeric, numeric
) from public, anon;
grant execute on function public.fn_configurar_periodo_gas(
  uuid, public.modalidad_gas, numeric, numeric, numeric, numeric, numeric
) to authenticated;

revoke all on function public.fn_generar_cuotas_gas(uuid) from public, anon;
grant execute on function public.fn_generar_cuotas_gas(uuid) to authenticated;

revoke all on function public.fn_registrar_pago_gas(
  text, uuid, uuid, numeric, numeric, date, public.metodo_pago,
  text, text, boolean, text
) from public, anon;
grant execute on function public.fn_registrar_pago_gas(
  text, uuid, uuid, numeric, numeric, date, public.metodo_pago,
  text, text, boolean, text
) to authenticated;

revoke all on public.v_gas_reporte from public, anon, authenticated;
grant select on public.v_gas_reporte to authenticated;
