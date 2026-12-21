grant execute on function public._mola_registar() to public, anon, authenticated;
grant execute on function public._obj_tarefas(uuid, bigint, boolean) to public, anon, authenticated;
alter function public._irps(bigint) reset search_path;
