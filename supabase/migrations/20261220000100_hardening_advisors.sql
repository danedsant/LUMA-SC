alter function public.fn_set_updated_at() set search_path = '';

revoke execute on function public.current_rol(),
  public.current_apto_id(),
  public.is_admin(),
  public.is_contador()
  from public, anon;

grant execute on function public.current_rol(),
  public.current_apto_id(),
  public.is_admin(),
  public.is_contador()
  to authenticated;

revoke execute on function public.fn_auditoria()
  from public, anon, authenticated;

do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    execute 'revoke execute on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end;
$$;
