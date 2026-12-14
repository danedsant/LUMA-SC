-- 0006 · Corrige v_estado_cuenta: security invoker y acceso financiero
-- La vista se creó en 20261116000600 sin security_invoker, por lo que
-- Postgres la ejecutaba como su dueño y omitía RLS para cualquier usuario
-- autenticado. Se restringe a ADMIN, CONTADOR y roles de servicio.

create or replace view public.v_estado_cuenta
with (security_invoker = true) as
select
  p.id as periodo_id,
  p.anio,
  p.mes,
  p.egresos_usd_recibo,
  p.egresos_bs_banco,
  p.tasa_promedio,
  coalesce((
    select sum(pa.monto_usd)
    from public.pago_aplicaciones pa
    join public.pagos pg on pg.id = pa.pago_id
    where pg.periodo_id = p.id
  ), 0)::numeric(12, 2) as ingresos_usd,
  coalesce((
    select sum(e.monto_usd)
    from public.egresos e
    where e.periodo_id = p.id
  ), 0)::numeric(12, 2) as egresos_usd,
  coalesce((
    select sum(oi.monto_usd)
    from public.otros_ingresos oi
    where oi.periodo_id = p.id
  ), 0)::numeric(12, 2) as otros_ingresos_usd
from public.periodos p
where public.is_admin()
   or public.is_contador()
   or current_user in ('service_role', 'postgres');

revoke all on public.v_estado_cuenta from public, anon;
grant select on public.v_estado_cuenta to authenticated;
