-- Renomeia o dinheiro do jogo: «kumbu»/«mula» → «mola» (moeda coloquial em Moçambique).
-- Aplicada em 2026-12-14. Desfazer: supabase/rollback/20261214_renomear_kumbu_para_mola_desfazer.sql
-- Tudo numa só transação: se algo falhar, nada muda.

-- 1) Coluna e função com o nome antigo
alter table public.jogadores rename column kumbu to mola;
do $$ declare f record; begin
  for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace
           where n.nspname='public' and p.proname='enviar_kumbu'
  loop execute format('alter function %s rename to enviar_mola', f.sig); end loop;
end $$;

-- 2) Dados guardados com a chave antiga (fotografia dos objetivos)
update public.obj_estado set snap = replace(snap::text, 'kumbu', 'mola')::jsonb where snap::text like '%kumbu%';

-- 3) Reescrever o corpo de todas as funções que mencionam kumbu / mula
do $$
declare f record; d text; n text;
begin
  for f in
    select p.oid, p.oid::regprocedure::text sig, pg_get_function_result(p.oid) res
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname='public' and p.prokind='f'
      and not exists (select 1 from pg_depend x where x.objid=p.oid and x.deptype='e')
      and (pg_get_functiondef(p.oid) ~* 'kumbu' or pg_get_functiondef(p.oid) ~ '\y[Mm]ula\y' or pg_get_functiondef(p.oid) ~ 'Vida na Banda')
  loop
    d := pg_get_functiondef(f.oid);
    n := replace(replace(d,'kumbu','mola'),'Kumbu','Mola');
    n := regexp_replace(n,'\yMula\y','Mola','g');
    n := regexp_replace(n,'\ymula\y','mola','g');
    n := replace(n,'Vida na Banda','Vida em Moz');
    if f.res ~* 'kumbu' then execute format('drop function %s', f.sig); end if;
    execute n;
  end loop;
end $$;

-- 4) Garantir permissões (só quem tem conta) nas funções recriadas
do $$ declare f record; begin
  for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace
           where n.nspname='public' and p.prokind='f' and p.proname in ('ranking','enviar_mola')
  loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;
