-- DESFAZER a fase 1 de segurança (2026-12-14). Executar no SQL Editor do Supabase.
-- Para repor EXATAMENTE as permissões antigas das funções, usar a secção
-- "PERMISSÕES DE EXECUÇÃO" de supabase/backup/politicas_e_permissoes_antes_auditoria_2026-12-14.sql.

-- 4) pg_trgm de volta ao public
alter extension pg_trgm set schema public;

-- 3) vistas e moveis_jogador
grant select on public.mbilu_posts, public.mbilu_comentarios, public.mbilu_stories to anon;
drop policy if exists moveis_jogador_ler_proprios on public.moveis_jogador;
alter table public.moveis_jogador disable row level security;
grant select, insert, update, delete on public.moveis_jogador to anon, authenticated;

-- 2) search_path (só nas funções que o recebemos de nós)
do $$ declare f record; begin
  for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.prokind in ('f','p')
      and 'search_path=public, extensions, pg_temp' = any(coalesce(p.proconfig,'{}'))
  loop execute format('alter function %s reset search_path', f.sig); end loop;
end $$;

-- 1) execução anónima como estava (aproximação: devolve a PUBLIC e anon)
do $$ declare f record; begin
  for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.prokind in ('f','p')
      and not exists (select 1 from pg_depend d where d.objid=p.oid and d.deptype='e')
  loop execute format('grant execute on function %s to public, anon', f.sig); end loop;
end $$;
