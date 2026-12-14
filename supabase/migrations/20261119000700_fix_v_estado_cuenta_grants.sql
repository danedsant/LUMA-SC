-- 0007 · Restringe los privilegios de v_estado_cuenta a SELECT
-- Los privilegios por defecto de Supabase otorgaron ALL a authenticated al
-- recrear la vista. La vista es de solo lectura y solo debe exponer SELECT.

revoke all on public.v_estado_cuenta from public, anon, authenticated;
grant select on public.v_estado_cuenta to authenticated;
