-- 0019 · Registro y aplicación atómica de pagos de condominio

create unique index if not exists pago_aplicaciones_recibo_uq
  on public.pago_aplicaciones (pago_id, recibo_condominio_id)
  where recibo_condominio_id is not null;

create or replace function public.fn_validar_aplicacion_pago()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_pago public.pagos;
  v_recibo public.recibos_condominio;
  v_total numeric(12, 2);
  v_disponible numeric(12, 2);
begin
  if tg_op = 'UPDATE' then
    if new.pago_id <> old.pago_id
      or new.recibo_condominio_id is distinct from old.recibo_condominio_id
      or new.cuota_gas_id is distinct from old.cuota_gas_id
      or new.cuota_local_id is distinct from old.cuota_local_id
      or new.cuota_especial_id is distinct from old.cuota_especial_id then
      raise exception 'No se puede cambiar el destino de una aplicación de pago.';
    end if;
  end if;

  if new.recibo_condominio_id is null then
    return new;
  end if;

  select * into v_pago
  from public.pagos
  where id = new.pago_id
  for update;

  if not found then
    raise exception 'El pago asociado a la aplicación no existe.';
  end if;
  if v_pago.concepto <> 'condominio' or v_pago.apto_id is null then
    raise exception 'La aplicación debe corresponder a un pago de condominio con apartamento.';
  end if;
  if v_pago.estado in ('rechazado', 'devuelto') then
    raise exception 'No se pueden aplicar pagos rechazados o devueltos.';
  end if;
  if v_pago.monto_usd <= 0 then
    raise exception 'El pago no tiene un monto en dólares aplicable.';
  end if;

  select * into v_recibo
  from public.recibos_condominio
  where id = new.recibo_condominio_id
  for update;

  if not found then
    raise exception 'El recibo seleccionado no existe.';
  end if;
  if v_recibo.apto_id <> v_pago.apto_id then
    raise exception 'El recibo no pertenece al apartamento del pago.';
  end if;

  if tg_op = 'UPDATE' then
    select coalesce(sum(monto_usd), 0)::numeric(12, 2) into v_total
    from public.pago_aplicaciones
    where pago_id = new.pago_id and id <> new.id;
  else
    select coalesce(sum(monto_usd), 0)::numeric(12, 2) into v_total
    from public.pago_aplicaciones
    where pago_id = new.pago_id;
  end if;

  if round(v_total + new.monto_usd, 2) > v_pago.monto_usd then
    raise exception 'La suma aplicada excede el monto del pago.';
  end if;

  if coalesce(v_pago.detalles->>'origen', '') <> 'seed' then
    v_disponible := v_recibo.saldo_actual_usd;
    if tg_op = 'UPDATE' and old.recibo_condominio_id = new.recibo_condominio_id then
      v_disponible := v_disponible + old.monto_usd;
    end if;
    if new.monto_usd > v_disponible then
      raise exception 'El monto aplicado excede el saldo actual del recibo.';
    end if;
  end if;

  return new;
end;
$$;

create or replace function public.fn_sync_recibo_snapshot()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_recibo_id uuid;
  v_delta numeric(12, 2);
begin
  if tg_op = 'INSERT' then
    v_recibo_id := new.recibo_condominio_id;
    v_delta := new.monto_usd;
  elsif tg_op = 'UPDATE' then
    v_recibo_id := new.recibo_condominio_id;
    v_delta := round(new.monto_usd - old.monto_usd, 2);
  else
    v_recibo_id := old.recibo_condominio_id;
    v_delta := -old.monto_usd;
  end if;

  if v_recibo_id is not null and v_delta <> 0 then
    update public.recibos_condominio
    set
      pagos_usd = round(pagos_usd + v_delta, 2),
      saldo_actual_usd = round(saldo_actual_usd - v_delta, 2)
    where id = v_recibo_id;
  end if;

  return null;
end;
$$;

drop trigger if exists pago_aplicaciones_validar on public.pago_aplicaciones;
create trigger pago_aplicaciones_validar
  before insert or update on public.pago_aplicaciones
  for each row execute function public.fn_validar_aplicacion_pago();

drop trigger if exists pago_aplicaciones_sync_recibo on public.pago_aplicaciones;
create trigger pago_aplicaciones_sync_recibo
  after insert or update or delete on public.pago_aplicaciones
  for each row execute function public.fn_sync_recibo_snapshot();

create or replace function public.fn_registrar_pago_condominio(
  p_idempotency_key text,
  p_apto_id uuid,
  p_periodo_id uuid,
  p_monto_bs numeric,
  p_tasa_bcv numeric,
  p_fecha_pago date,
  p_metodo public.metodo_pago,
  p_referencias text[],
  p_observacion text,
  p_comprobante_path text,
  p_confirmo_manual boolean,
  p_aplicaciones jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_key text := btrim(coalesce(p_idempotency_key, ''));
  v_metodo text := p_metodo::text;
  v_refs text[];
  v_ref text;
  v_ref_text text;
  v_obs text := btrim(coalesce(p_observacion, ''));
  v_comp text := nullif(btrim(coalesce(p_comprobante_path, '')), '');
  v_existing public.pagos;
  v_periodo public.periodos;
  v_element jsonb;
  v_aplicacion jsonb;
  v_recibo public.recibos_condominio;
  v_recibo_id uuid;
  v_monto numeric;
  v_total numeric(12, 2) := 0;
  v_monto_usd numeric(12, 2);
  v_count integer;
  v_distinct integer;
  v_apps_fingerprint text;
  v_hash text;
  v_extemporaneo boolean := false;
  v_clasificacion text;
  v_pago public.pagos;
  v_hoy date := (now() at time zone 'America/Caracas')::date;
begin
  if not public.is_admin() then
    raise exception 'Solo un administrador puede registrar pagos.'
      using errcode = '42501';
  end if;

  if v_key = '' or char_length(v_key) > 100 then
    raise exception 'La clave de idempotencia no es válida.';
  end if;
  if p_apto_id is null then
    raise exception 'Selecciona un apartamento.';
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
      'transferencia', 'efectivo', 'cruce', 'otro'
    ]::public.metodo_pago[])) then
    raise exception 'El método de pago no está permitido.';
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

  if p_referencias is not null then
    if array_ndims(p_referencias) > 1 then
      raise exception 'Las referencias no tienen un formato válido.';
    end if;
    select coalesce(array_agg(distinct r order by r), array[]::text[])
    into v_refs
    from (
      select btrim(x) as r
      from unnest(p_referencias) as x
    ) as refs
    where r <> '';
  end if;
  v_refs := coalesce(v_refs, array[]::text[]);

  if cardinality(v_refs) > 5 then
    raise exception 'Puedes ingresar como máximo cinco referencias.';
  end if;
  foreach v_ref in array v_refs loop
    if char_length(v_ref) > 80 or v_ref ~ '[[:cntrl:]]' then
      raise exception 'Una de las referencias no es válida.';
    end if;
  end loop;
  v_ref_text := array_to_string(v_refs, ' · ');
  if char_length(v_ref_text) > 300 then
    raise exception 'Las referencias son demasiado largas.';
  end if;
  if v_metodo in ('transferencia', 'otro') and cardinality(v_refs) = 0 then
    raise exception 'Ingresa al menos una referencia para pagos por transferencia u otro medio.';
  end if;

  if char_length(v_obs) > 500 then
    raise exception 'La observación no puede superar 500 caracteres.';
  end if;
  if v_metodo in ('efectivo', 'cruce') then
    if coalesce(p_confirmo_manual, false) is not true then
      raise exception 'Debes confirmar la validación manual del pago en efectivo o cruce.';
    end if;
    if v_obs = '' then
      raise exception 'Ingresa una observación para pagos en efectivo o cruce.';
    end if;
  end if;

  if v_comp is not null then
    if char_length(v_comp) > 200
      or v_comp like '%..%'
      or v_comp !~ ('^' || p_apto_id::text || '/[A-Za-z0-9._-]+$') then
      raise exception 'La ruta del comprobante no es válida.';
    end if;
  end if;

  if p_aplicaciones is null or jsonb_typeof(p_aplicaciones) <> 'array'
    or jsonb_array_length(p_aplicaciones) = 0
    or jsonb_array_length(p_aplicaciones) > 100 then
    raise exception 'La distribución del pago no es válida.';
  end if;

  for v_element in select value from jsonb_array_elements(p_aplicaciones) loop
    if jsonb_typeof(v_element) <> 'object'
      or not (v_element ? 'recibo_id')
      or not (v_element ? 'monto_usd')
      or jsonb_typeof(v_element->'recibo_id') <> 'string'
      or (v_element->>'recibo_id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or (v_element->>'monto_usd') !~ '^[0-9]+(\.[0-9]{1,2})?$' then
      raise exception 'La distribución del pago no es válida.';
    end if;
  end loop;

  select count(*), count(distinct lower(value->>'recibo_id'))
  into v_count, v_distinct
  from jsonb_array_elements(p_aplicaciones);

  if v_count <> v_distinct then
    raise exception 'No se puede aplicar dos veces al mismo recibo en un pago.';
  end if;

  select string_agg(
    lower(value->>'recibo_id') || '=' || ((value->>'monto_usd')::numeric(12, 2))::text,
    ',' order by lower(value->>'recibo_id')
  )
  into v_apps_fingerprint
  from jsonb_array_elements(p_aplicaciones);

  v_hash := md5(
    p_apto_id::text || '|' || p_periodo_id::text || '|'
    || (p_monto_bs::numeric(14, 2))::text || '|'
    || (p_tasa_bcv::numeric(12, 4))::text || '|'
    || p_fecha_pago::text || '|' || v_metodo || '|'
    || v_ref_text || '|' || coalesce(v_comp, '') || '|'
    || v_obs || '|' || coalesce(p_confirmo_manual, false)::text || '|'
    || v_apps_fingerprint
  );

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('luma:pago-key:' || v_key, 0)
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
        'aplicaciones', (
          select count(*)
          from public.pago_aplicaciones
          where pago_id = v_existing.id
        ),
        'idempotente', true
      );
    end if;
    raise exception 'La clave de idempotencia ya fue utilizada con datos distintos.'
      using errcode = '23505';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('luma:cobranza-apto:' || p_apto_id::text, 0)
  );

  if not exists (select 1 from public.aptos where id = p_apto_id) then
    raise exception 'El apartamento seleccionado no existe.';
  end if;

  select * into v_periodo
  from public.periodos
  where id = p_periodo_id
  for share;

  if not found then
    raise exception 'El periodo seleccionado no existe.';
  end if;
  if v_periodo.estado <> 'abierto' then
    raise exception 'Solo se pueden registrar pagos en periodos abiertos.';
  end if;

  for v_aplicacion in
    select value
    from jsonb_array_elements(p_aplicaciones)
    order by lower(value->>'recibo_id')
  loop
    v_recibo_id := lower(v_aplicacion->>'recibo_id')::uuid;
    v_monto := (v_aplicacion->>'monto_usd')::numeric(12, 2);

    if v_monto <= 0 then
      raise exception 'Cada monto aplicado debe ser mayor que cero.';
    end if;

    select * into v_recibo
    from public.recibos_condominio
    where id = v_recibo_id
    for update;

    if not found then
      raise exception 'Uno de los recibos seleccionados no existe.';
    end if;
    if v_recibo.apto_id <> p_apto_id then
      raise exception 'Uno de los recibos no pertenece al apartamento seleccionado.';
    end if;
    if v_recibo.saldo_actual_usd <= 0 then
      raise exception 'Uno de los recibos seleccionados no tiene saldo pendiente.';
    end if;
    if v_monto > v_recibo.saldo_actual_usd then
      raise exception 'El monto aplicado a un recibo excede su saldo actual.';
    end if;

    v_total := round(v_total + v_monto, 2);
    v_extemporaneo := v_extemporaneo or exists (
      select 1
      from public.periodos p
      where p.id = v_recibo.periodo_id
        and p.fecha_limite is not null
        and p_fecha_pago > p.fecha_limite
    );
  end loop;

  if v_total <> v_monto_usd then
    raise exception 'La suma aplicada (%.2f USD) debe ser igual al monto del pago (%.2f USD).',
      v_total, v_monto_usd;
  end if;

  if v_metodo = 'efectivo' then
    v_clasificacion := 'efectivo';
  elsif v_metodo = 'cruce' then
    v_clasificacion := 'cruce';
  elsif v_extemporaneo then
    v_clasificacion := 'extemporaneo';
  else
    v_clasificacion := 'banco';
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
    p_periodo_id,
    'condominio',
    p_monto_bs::numeric(14, 2),
    p_tasa_bcv::numeric(12, 4),
    p_fecha_pago,
    p_metodo,
    nullif(v_ref_text, ''),
    v_clasificacion,
    v_comp,
    'validado',
    v_key,
    jsonb_build_object(
      'origen', 'panel',
      'request_hash', v_hash,
      'confirmo_manual', coalesce(p_confirmo_manual, false),
      'observacion', v_obs,
      'referencias', to_jsonb(v_refs)
    ),
    auth.uid()
  )
  returning * into v_pago;

  for v_aplicacion in
    select value
    from jsonb_array_elements(p_aplicaciones)
    order by lower(value->>'recibo_id')
  loop
    insert into public.pago_aplicaciones (
      pago_id,
      recibo_condominio_id,
      monto_usd
    ) values (
      v_pago.id,
      lower(v_aplicacion->>'recibo_id')::uuid,
      (v_aplicacion->>'monto_usd')::numeric(12, 2)
    );
  end loop;

  return jsonb_build_object(
    'pago_id', v_pago.id,
    'monto_usd', v_pago.monto_usd,
    'clasificacion', v_clasificacion,
    'aplicaciones', jsonb_array_length(p_aplicaciones),
    'idempotente', false
  );
end;
$$;

revoke all on function public.fn_registrar_pago_condominio(
  text, uuid, uuid, numeric, numeric, date, public.metodo_pago,
  text[], text, text, boolean, jsonb
) from public, anon;
grant execute on function public.fn_registrar_pago_condominio(
  text, uuid, uuid, numeric, numeric, date, public.metodo_pago,
  text[], text, text, boolean, jsonb
) to authenticated;

drop policy if exists pagos_vecino_insert on public.pagos;
