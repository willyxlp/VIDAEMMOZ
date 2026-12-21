revoke execute on function public._mola_registar() from public, anon, authenticated;
revoke execute on function public._obj_tarefas(uuid, bigint, boolean) from public, anon, authenticated;
alter function public._irps(bigint) set search_path = public, pg_temp;
