-- 0022 · Módulo de ingresos, egresos y conciliación
--        (RF-34, RF-38, RF-40, RF-41, RF-42, RF-43, RF-44 manual, RF-45, RF-47)

-- Idempotencia de formularios + saldo de referencia del estado de cuenta.
alter table public.egresos add column if not exists idempotency_key text;
create unique index if not exists egresos_idempotency_key_uq
  on public.egresos (idempotency_key)
  where idempotency_key is not null;

alter table public.otros_ingresos add column if not exists idempotency_key text;
create unique index if not exists otros_ingresos_idempotency_key_uq
  on public.otros_ingresos (idempotency_key)
  where idempotency_key is not null;

alter table public.movimientos_banco add column if not exists idempotency_key text;
create unique index if not exists movimientos_banco_idempotency_key_uq
  on public.movimientos_banco (idempotency_key)
  where idempotency_key is not null;

alter table public.movimientos_banco add column if not exists saldo_banco numeric(14, 2);

-- RF-41/RF-42/RF-34/RF-38: registra un egreso con cuenta de origen e imputación.
create or replace function public.fn_registrar_egreso(
  p_idempotency_key text,
  p_periodo_id uuid,
  p_cuenta_origen public.cuenta,
  p_imputado_a public.imputacion_egreso,
  p_tipo text,
  p_descripcion text,
  p_factura text,
  p_fecha date,
  p_monto_bs numeric,
  p_tasa numeric,
  p_monto_usd numeric,
  p_proveedor text,
  p_observacion text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_key text := btrim(coalesce(p_idempotency_key, ''));
  v_desc text := btrim(coalesce(p_descripcion, ''));
  v_factura text := nullif(btrim(coalesce(p_factura, '')), '');
  v_proveedor text := nullif(btrim(coalesce(p_proveedor, '')), '');
  v_obs text := nullif(btrim(coalesce(p_observacion, '')), '');
  v_periodo public.periodos;
  v_existing public.egresos;
  v_monto_usd numeric(12, 2);
  v_id uuid;
  v_hoy date := (now() at time zone 'America/Caracas')::date;
begin
  if not public.is_admin() then
    raise exception 'Solo un administrador puede registrar egresos.'
      using errcode = '42501';
  end if;

  if v_key = '' or char_length(v_key) > 100 then
    raise exception 'La clave de idempotencia no es válida.';
  end if;
  if p_periodo_id is null then
    raise exception 'Selecciona un periodo.';
  end if;
  if p_cuenta_origen is null then
    raise exception 'Selecciona la cuenta de origen.';
  end if;
  if p_imputado_a is null then
    raise exception 'Selecciona la imputación del egreso.';
  end if;
  if p_tipo is null or p_tipo not in (
    'fijo', 'variable', 'nomina', 'servicio', 'compra', 'gasto',
    'mantenimiento', 'interno', 'comision', 'provision', 'otro'
  ) then
    raise exception 'Selecciona un tipo de egreso válido.';
  end if;
  if v_desc = '' then
    raise exception 'Ingresa la descripción del egreso.';
  end if;
  if char_length(v_desc) > 500 then
    raise exception 'La descripción no puede superar 500 caracteres.';
  end if;
  if v_factura is not null and char_length(v_factura) > 200 then
    raise exception 'La factura o referencia es demasiado larga.';
  end if;
  if v_proveedor is not null and char_length(v_proveedor) > 200 then
    raise exception 'El proveedor es demasiado largo.';
  end if;
  if v_obs is not null and char_length(v_obs) > 1000 then
    raise exception 'La observación no puede superar 1000 caracteres.';
  end if;
  if p_fecha is not null and p_fecha > v_hoy then
    raise exception 'La fecha del egreso no puede estar en el futuro.';
  end if;

  if p_monto_bs is null or p_monto_bs < 0
    or p_monto_bs > 999999999999.99
    or round(p_monto_bs, 2) <> p_monto_bs then
    raise exception 'Ingresa un monto en bolívares válido, con hasta dos decimales.';
  end if;
  if p_tasa is not null then
    if p_tasa <= 0 or p_tasa > 99999999.9999
      or round(p_tasa, 4) <> p_tasa then
      raise exception 'Ingresa una tasa válida, con hasta cuatro decimales.';
    end if;
  end if;
  if p_monto_usd is not null then
    if p_monto_usd < 0 or p_monto_usd > 9999999999.99
      or round(p_monto_usd, 2) <> p_monto_usd then
      raise exception 'Ingresa un monto en dólares válido, con hasta dos decimales.';
    end if;
  end if;

  if p_monto_usd is not null then
    v_monto_usd := p_monto_usd::numeric(12, 2);
  elsif p_tasa is not null and p_monto_bs > 0 then
    v_monto_usd := round(p_monto_bs / p_tasa, 2);
  else
    v_monto_usd := null;
  end if;

  if p_monto_bs <= 0 and coalesce(v_monto_usd, 0) <= 0 then
    raise exception 'El egreso debe tener un monto mayor que cero.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('luma:egreso-key:' || v_key, 0)
  );
  select * into v_existing
  from public.egresos
  where idempotency_key = v_key;
  if found then
    return jsonb_build_object(
      'egreso_id', v_existing.id,
      'monto_usd', v_existing.monto_usd,
      'idempotente', true
    );
  end if;

  select * into v_periodo from public.periodos where id = p_periodo_id;
  if not found then
    raise exception 'El periodo seleccionado no existe.';
  end if;
  if v_periodo.estado <> 'abierto' then
    raise exception 'Solo se pueden registrar egresos en periodos abiertos.';
  end if;

  insert into public.egresos (
    periodo_id, cuenta_origen, imputado_a, tipo, descripcion, factura,
    fecha, monto_bs, tasa, monto_usd, proveedor, observacion, idempotency_key
  ) values (
    p_periodo_id, p_cuenta_origen, p_imputado_a, p_tipo, v_desc, v_factura,
    p_fecha, p_monto_bs::numeric(14, 2), p_tasa::numeric(12, 4),
    v_monto_usd, v_proveedor, v_obs, v_key
  )
  returning id into v_id;

  return jsonb_build_object(
    'egreso_id', v_id,
    'monto_usd', v_monto_usd,
    'idempotente', false
  );
end;
$$;

-- RF-43: registra otro ingreso (cuenta, concepto, Bs/USD, fecha y referencia).
create or replace function public.fn_registrar_otro_ingreso(
  p_idempotency_key text,
  p_periodo_id uuid,
  p_cuenta public.cuenta,
  p_concepto text,
  p_monto_bs numeric,
  p_tasa numeric,
  p_monto_usd numeric,
  p_fecha date,
  p_referencia text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_key text := btrim(coalesce(p_idempotency_key, ''));
  v_concepto text := btrim(coalesce(p_concepto, ''));
  v_ref text := nullif(btrim(coalesce(p_referencia, '')), '');
  v_periodo public.periodos;
  v_existing public.otros_ingresos;
  v_monto_usd numeric(12, 2);
  v_id uuid;
  v_hoy date := (now() at time zone 'America/Caracas')::date;
begin
  if not public.is_admin() then
    raise exception 'Solo un administrador puede registrar otros ingresos.'
      using errcode = '42501';
  end if;

  if v_key = '' or char_length(v_key) > 100 then
    raise exception 'La clave de idempotencia no es válida.';
  end if;
  if p_periodo_id is null then
    raise exception 'Selecciona un periodo.';
  end if;
  if p_cuenta is null then
    raise exception 'Selecciona la cuenta.';
  end if;
  if v_concepto = '' then
    raise exception 'Ingresa el concepto del ingreso.';
  end if;
  if char_length(v_concepto) > 500 then
    raise exception 'El concepto no puede superar 500 caracteres.';
  end if;
  if v_ref is not null and char_length(v_ref) > 300 then
    raise exception 'La referencia es demasiado larga.';
  end if;
  if p_fecha is null then
    raise exception 'Ingresa la fecha del ingreso.';
  end if;
  if p_fecha > v_hoy then
    raise exception 'La fecha del ingreso no puede estar en el futuro.';
  end if;

  if p_monto_bs is null or p_monto_bs < 0
    or p_monto_bs > 999999999999.99
    or round(p_monto_bs, 2) <> p_monto_bs then
    raise exception 'Ingresa un monto en bolívares válido, con hasta dos decimales.';
  end if;
  if p_tasa is not null then
    if p_tasa <= 0 or p_tasa > 99999999.9999
      or round(p_tasa, 4) <> p_tasa then
      raise exception 'Ingresa una tasa válida, con hasta cuatro decimales.';
    end if;
  end if;
  if p_monto_usd is not null then
    if p_monto_usd < 0 or p_monto_usd > 9999999999.99
      or round(p_monto_usd, 2) <> p_monto_usd then
      raise exception 'Ingresa un monto en dólares válido, con hasta dos decimales.';
    end if;
  end if;

  if p_monto_usd is not null then
    v_monto_usd := p_monto_usd::numeric(12, 2);
  elsif p_tasa is not null and p_monto_bs > 0 then
    v_monto_usd := round(p_monto_bs / p_tasa, 2);
  else
    v_monto_usd := null;
  end if;

  if p_monto_bs <= 0 and coalesce(v_monto_usd, 0) <= 0 then
    raise exception 'El ingreso debe tener un monto mayor que cero.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('luma:otingreso-key:' || v_key, 0)
  );
  select * into v_existing
  from public.otros_ingresos
  where idempotency_key = v_key;
  if found then
    return jsonb_build_object(
      'ingreso_id', v_existing.id,
      'monto_usd', v_existing.monto_usd,
      'idempotente', true
    );
  end if;

  select * into v_periodo from public.periodos where id = p_periodo_id;
  if not found then
    raise exception 'El periodo seleccionado no existe.';
  end if;
  if v_periodo.estado <> 'abierto' then
    raise exception 'Solo se pueden registrar ingresos en periodos abiertos.';
  end if;

  insert into public.otros_ingresos (
    periodo_id, cuenta, concepto, monto_bs, tasa, monto_usd, fecha,
    referencia, idempotency_key
  ) values (
    p_periodo_id, p_cuenta, v_concepto, p_monto_bs::numeric(14, 2),
    p_tasa::numeric(12, 4), v_monto_usd, p_fecha, v_ref, v_key
  )
  returning id into v_id;

  return jsonb_build_object(
    'ingreso_id', v_id,
    'monto_usd', v_monto_usd,
    'idempotente', false
  );
end;
$$;

-- RF-44/RF-45: registra un movimiento del estado de cuenta (opcionalmente
-- vinculado a un pago) con el saldo de referencia de la fila.
create or replace function public.fn_registrar_movimiento_banco(
  p_idempotency_key text,
  p_cuenta public.cuenta,
  p_fecha date,
  p_descripcion text,
  p_referencia text,
  p_monto_bs numeric,
  p_tasa numeric,
  p_monto_usd numeric,
  p_pago_id uuid,
  p_saldo_banco numeric
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_key text := btrim(coalesce(p_idempotency_key, ''));
  v_desc text := nullif(btrim(coalesce(p_descripcion, '')), '');
  v_ref text := nullif(btrim(coalesce(p_referencia, '')), '');
  v_existing public.movimientos_banco;
  v_monto_usd numeric(12, 2);
  v_id uuid;
  v_hoy date := (now() at time zone 'America/Caracas')::date;
begin
  if not public.is_admin() then
    raise exception 'Solo un administrador puede registrar movimientos bancarios.'
      using errcode = '42501';
  end if;

  if v_key = '' or char_length(v_key) > 100 then
    raise exception 'La clave de idempotencia no es válida.';
  end if;
  if p_cuenta is null then
    raise exception 'Selecciona la cuenta del movimiento.';
  end if;
  if p_fecha is null then
    raise exception 'Ingresa la fecha del movimiento.';
  end if;
  if p_fecha > v_hoy then
    raise exception 'La fecha del movimiento no puede estar en el futuro.';
  end if;
  if v_desc is not null and char_length(v_desc) > 500 then
    raise exception 'La descripción no puede superar 500 caracteres.';
  end if;
  if v_ref is not null and char_length(v_ref) > 300 then
    raise exception 'La referencia es demasiado larga.';
  end if;

  if p_monto_bs is null or p_monto_bs = 0
    or p_monto_bs > 999999999999.99 or p_monto_bs < -999999999999.99
    or round(p_monto_bs, 2) <> p_monto_bs then
    raise exception 'Ingresa un monto en bolívares válido, distinto de cero y con hasta dos decimales.';
  end if;
  if p_tasa is not null then
    if p_tasa <= 0 or p_tasa > 99999999.9999
      or round(p_tasa, 4) <> p_tasa then
      raise exception 'Ingresa una tasa válida, con hasta cuatro decimales.';
    end if;
  end if;
  if p_monto_usd is not null then
    if p_monto_usd > 9999999999.99 or p_monto_usd < -9999999999.99
      or round(p_monto_usd, 2) <> p_monto_usd then
      raise exception 'Ingresa un monto en dólares válido, con hasta dos decimales.';
    end if;
  end if;
  if p_saldo_banco is not null then
    if p_saldo_banco > 999999999999.99 or p_saldo_banco < -999999999999.99
      or round(p_saldo_banco, 2) <> p_saldo_banco then
      raise exception 'Ingresa un saldo bancario válido, con hasta dos decimales.';
    end if;
  end if;

  if p_monto_usd is not null then
    v_monto_usd := p_monto_usd::numeric(12, 2);
  elsif p_tasa is not null then
    v_monto_usd := round(p_monto_bs / p_tasa, 2);
  else
    v_monto_usd := null;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('luma:movbanco-key:' || v_key, 0)
  );
  select * into v_existing
  from public.movimientos_banco
  where idempotency_key = v_key;
  if found then
    return jsonb_build_object(
      'movimiento_id', v_existing.id,
      'idempotente', true
    );
  end if;

  if p_pago_id is not null
    and not exists (select 1 from public.pagos where id = p_pago_id) then
    raise exception 'El pago seleccionado no existe.';
  end if;

  insert into public.movimientos_banco (
    cuenta, fecha, descripcion, referencia, monto_bs, tasa, monto_usd,
    conciliado, pago_id, saldo_banco, idempotency_key
  ) values (
    p_cuenta, p_fecha, v_desc, v_ref, p_monto_bs::numeric(14, 2),
    p_tasa::numeric(12, 4), v_monto_usd,
    p_pago_id is not null, p_pago_id, p_saldo_banco::numeric(14, 2), v_key
  )
  returning id into v_id;

  return jsonb_build_object(
    'movimiento_id', v_id,
    'idempotente', false
  );
end;
$$;

-- RF-44 (manual): vincula (o desvincula) un movimiento con un pago.
create or replace function public.fn_conciliar_movimiento(
  p_movimiento_id uuid,
  p_pago_id uuid
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo un administrador puede conciliar movimientos.'
      using errcode = '42501';
  end if;

  if p_movimiento_id is null then
    raise exception 'Selecciona un movimiento.';
  end if;
  if not exists (select 1 from public.movimientos_banco where id = p_movimiento_id) then
    raise exception 'El movimiento seleccionado no existe.';
  end if;
  if p_pago_id is not null
    and not exists (select 1 from public.pagos where id = p_pago_id) then
    raise exception 'El pago seleccionado no existe.';
  end if;

  update public.movimientos_banco
  set pago_id = p_pago_id,
      conciliado = p_pago_id is not null
  where id = p_movimiento_id;

  return jsonb_build_object(
    'movimiento_id', p_movimiento_id,
    'pago_id', p_pago_id,
    'conciliado', p_pago_id is not null
  );
end;
$$;

-- RF-40 (cierre): saldo mensual de la cuenta de locales (ingresos - egresos)
-- con saldo inicial y final acumulado por periodo.
create or replace view public.v_locales_saldo
with (security_invoker = true) as
with base as (
  select
    p.id as periodo_id,
    p.anio,
    p.mes,
    coalesce((
      select sum(pg.monto_bs)
      from public.pagos pg
      where pg.periodo_id = p.id and pg.concepto = 'local'
    ), 0)::numeric(14, 2) as ingresos_bs,
    coalesce((
      select sum(pg.monto_usd)
      from public.pagos pg
      where pg.periodo_id = p.id and pg.concepto = 'local'
    ), 0)::numeric(12, 2) as ingresos_usd,
    coalesce((
      select sum(e.monto_bs)
      from public.egresos e
      where e.periodo_id = p.id and e.cuenta_origen = 'locales'
    ), 0)::numeric(14, 2) as egresos_bs,
    coalesce((
      select sum(e.monto_usd)
      from public.egresos e
      where e.periodo_id = p.id and e.cuenta_origen = 'locales'
    ), 0)::numeric(12, 2) as egresos_usd
  from public.periodos p
)
select
  periodo_id,
  anio,
  mes,
  ingresos_bs,
  ingresos_usd,
  egresos_bs,
  egresos_usd,
  (ingresos_bs - egresos_bs)::numeric(14, 2) as neto_bs,
  (ingresos_usd - egresos_usd)::numeric(12, 2) as neto_usd,
  coalesce(sum(ingresos_bs - egresos_bs) over (
    order by anio, mes rows between unbounded preceding and 1 preceding
  ), 0)::numeric(14, 2) as saldo_inicial_bs,
  coalesce(sum(ingresos_usd - egresos_usd) over (
    order by anio, mes rows between unbounded preceding and 1 preceding
  ), 0)::numeric(12, 2) as saldo_inicial_usd,
  sum(ingresos_bs - egresos_bs) over (
    order by anio, mes
  )::numeric(14, 2) as saldo_final_bs,
  sum(ingresos_usd - egresos_usd) over (
    order by anio, mes
  )::numeric(12, 2) as saldo_final_usd
from base;

-- RF-47: estado financiero mensual por periodo (ingresos, egresos y totales
-- por cuenta, más egresos fijos vs variables/eventuales) en Bs y USD.
create or replace view public.v_finanzas_reporte
with (security_invoker = true) as
select
  p.id as periodo_id,
  p.anio,
  p.mes,
  coalesce((select sum(pg.monto_bs) from public.pagos pg
    where pg.periodo_id = p.id and pg.concepto in ('condominio', 'especial')), 0)::numeric(14, 2) as ingresos_condominio_bs,
  coalesce((select sum(pg.monto_usd) from public.pagos pg
    where pg.periodo_id = p.id and pg.concepto in ('condominio', 'especial')), 0)::numeric(12, 2) as ingresos_condominio_usd,
  coalesce((select sum(pg.monto_bs) from public.pagos pg
    where pg.periodo_id = p.id and pg.concepto = 'gas'), 0)::numeric(14, 2) as ingresos_gas_bs,
  coalesce((select sum(pg.monto_usd) from public.pagos pg
    where pg.periodo_id = p.id and pg.concepto = 'gas'), 0)::numeric(12, 2) as ingresos_gas_usd,
  coalesce((select sum(pg.monto_bs) from public.pagos pg
    where pg.periodo_id = p.id and pg.concepto = 'local'), 0)::numeric(14, 2) as ingresos_locales_bs,
  coalesce((select sum(pg.monto_usd) from public.pagos pg
    where pg.periodo_id = p.id and pg.concepto = 'local'), 0)::numeric(12, 2) as ingresos_locales_usd,
  coalesce((select sum(oi.monto_bs) from public.otros_ingresos oi
    where oi.periodo_id = p.id), 0)::numeric(14, 2) as otros_ingresos_bs,
  coalesce((select sum(oi.monto_usd) from public.otros_ingresos oi
    where oi.periodo_id = p.id), 0)::numeric(12, 2) as otros_ingresos_usd,
  coalesce((select sum(e.monto_bs) from public.egresos e
    where e.periodo_id = p.id and e.cuenta_origen = 'condominio'), 0)::numeric(14, 2) as egresos_condominio_bs,
  coalesce((select sum(e.monto_usd) from public.egresos e
    where e.periodo_id = p.id and e.cuenta_origen = 'condominio'), 0)::numeric(12, 2) as egresos_condominio_usd,
  coalesce((select sum(e.monto_bs) from public.egresos e
    where e.periodo_id = p.id and e.cuenta_origen = 'locales'), 0)::numeric(14, 2) as egresos_locales_bs,
  coalesce((select sum(e.monto_usd) from public.egresos e
    where e.periodo_id = p.id and e.cuenta_origen = 'locales'), 0)::numeric(12, 2) as egresos_locales_usd,
  coalesce((select sum(e.monto_bs) from public.egresos e
    where e.periodo_id = p.id and e.cuenta_origen = 'gas'), 0)::numeric(14, 2) as egresos_gas_bs,
  coalesce((select sum(e.monto_usd) from public.egresos e
    where e.periodo_id = p.id and e.cuenta_origen = 'gas'), 0)::numeric(12, 2) as egresos_gas_usd,
  coalesce((select sum(e.monto_bs) from public.egresos e
    where e.periodo_id = p.id and e.tipo = 'fijo'), 0)::numeric(14, 2) as egresos_fijos_bs,
  coalesce((select sum(e.monto_usd) from public.egresos e
    where e.periodo_id = p.id and e.tipo = 'fijo'), 0)::numeric(12, 2) as egresos_fijos_usd,
  coalesce((select sum(e.monto_bs) from public.egresos e
    where e.periodo_id = p.id and e.tipo <> 'fijo'), 0)::numeric(14, 2) as egresos_variables_bs,
  coalesce((select sum(e.monto_usd) from public.egresos e
    where e.periodo_id = p.id and e.tipo <> 'fijo'), 0)::numeric(12, 2) as egresos_variables_usd,
  coalesce((select sum(e.monto_bs) from public.egresos e
    where e.periodo_id = p.id), 0)::numeric(14, 2) as egresos_total_bs,
  coalesce((select sum(e.monto_usd) from public.egresos e
    where e.periodo_id = p.id), 0)::numeric(12, 2) as egresos_total_usd
from public.periodos p;

-- Privilegios: solo ADMIN gestiona; CONTADOR consulta vía RLS de tablas base.
revoke all on function public.fn_registrar_egreso(
  text, uuid, public.cuenta, public.imputacion_egreso, text, text, text,
  date, numeric, numeric, numeric, text, text
) from public, anon;
grant execute on function public.fn_registrar_egreso(
  text, uuid, public.cuenta, public.imputacion_egreso, text, text, text,
  date, numeric, numeric, numeric, text, text
) to authenticated;

revoke all on function public.fn_registrar_otro_ingreso(
  text, uuid, public.cuenta, text, numeric, numeric, numeric, date, text
) from public, anon;
grant execute on function public.fn_registrar_otro_ingreso(
  text, uuid, public.cuenta, text, numeric, numeric, numeric, date, text
) to authenticated;

revoke all on function public.fn_registrar_movimiento_banco(
  text, public.cuenta, date, text, text, numeric, numeric, numeric, uuid, numeric
) from public, anon;
grant execute on function public.fn_registrar_movimiento_banco(
  text, public.cuenta, date, text, text, numeric, numeric, numeric, uuid, numeric
) to authenticated;

revoke all on function public.fn_conciliar_movimiento(uuid, uuid) from public, anon;
grant execute on function public.fn_conciliar_movimiento(uuid, uuid) to authenticated;

revoke all on public.v_locales_saldo from public, anon, authenticated;
grant select on public.v_locales_saldo to authenticated;

revoke all on public.v_finanzas_reporte from public, anon, authenticated;
grant select on public.v_finanzas_reporte to authenticated;
