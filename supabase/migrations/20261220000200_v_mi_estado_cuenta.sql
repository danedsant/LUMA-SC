create or replace view public.v_mi_estado_cuenta
with (security_invoker = true) as
select
  r.id as recibo_id,
  r.apto_id,
  a.codigo as apto_codigo,
  p.id as periodo_id,
  p.anio,
  p.mes,
  p.fecha_emision,
  p.fecha_limite,
  p.estado as estado_periodo,
  r.saldo_anterior_usd,
  r.cuota_usd,
  r.monto_ajustado_usd,
  r.motivo_ajuste,
  r.pagos_usd,
  r.saldo_actual_usd,
  r.provisional
from public.recibos_condominio r
join public.periodos p on p.id = r.periodo_id
join public.aptos a on a.id = r.apto_id
where r.apto_id = public.current_apto_id();

revoke all on public.v_mi_estado_cuenta from public, anon, authenticated;
grant select on public.v_mi_estado_cuenta to authenticated;
