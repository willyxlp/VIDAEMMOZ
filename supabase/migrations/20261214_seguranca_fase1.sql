-- FASE 1 DA AUDITORIA — segurança do backend (aplicada em 2026-12-14).
-- Este ficheiro junta as 4 migrações aplicadas no Supabase, na mesma ordem.
-- Para desfazer: supabase/rollback/20261214_seguranca_fase1_desfazer.sql

-- 1) Sem jogo anónimo: só `authenticated` executa funções do jogo.
--    Exceção: funções usadas ANTES do login (registo / medição de origem).
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig, p.proname
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind in ('f','p')
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
  loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
    if f.proname in ('aparelho_cheio','nome_disponivel','marcar_origem','registar_exposicao','pagamento_local_ativo','entrar_fila') then
      execute format('grant execute on function %s to anon', f.sig);
    end if;
  end loop;
end $$;

-- 2) search_path fixo em todas as funções (evita sequestro de nomes em SECURITY DEFINER).
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind in ('f','p')
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
      and not exists (select 1 from unnest(coalesce(p.proconfig,'{}')) c where c like 'search_path=%')
  loop
    execute format('alter function %s set search_path = public, extensions, pg_temp', f.sig);
  end loop;
end $$;

-- 3) moveis_jogador com RLS; vistas do Mbilu deixam de ser legíveis sem conta.
alter table public.moveis_jogador enable row level security;
drop policy if exists moveis_jogador_ler_proprios on public.moveis_jogador;
create policy moveis_jogador_ler_proprios on public.moveis_jogador for select to authenticated using (jogador_id = (select auth.uid()));
revoke all on public.moveis_jogador from anon;
revoke insert, update, delete on public.moveis_jogador from authenticated;
revoke all on public.mbilu_posts, public.mbilu_comentarios, public.mbilu_stories from anon;

-- 4) pg_trgm fora do esquema public.
create schema if not exists extensions;
alter extension pg_trgm set schema extensions;
