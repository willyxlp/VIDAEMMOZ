-- 2026-12-15 — Minijogos «Penáltis» e «Desafio de estilo»: faltava o servidor.
-- O cliente (js/jogo.js, js/minijogos.js) chamava as RPC `penaltis` e `moda_desafio`, que nunca foram criadas.
-- Desfazer: supabase/rollback/20261215_minijogos_penaltis_moda_desfazer.sql

-- contador diário por jogador e jogo (só as funções abaixo mexem nele; sem políticas = ninguém lê direto)
create table if not exists public.minijogos_dia (
  jogador_id uuid not null,
  jogo       text not null,
  dia        date not null,
  n          int  not null default 0,
  primary key (jogador_id, jogo, dia)
);
alter table public.minijogos_dia enable row level security;
revoke all on public.minijogos_dia from anon, authenticated;

-- Penáltis: até 5 jogos por dia; estrelas (0 a 3) → prémio 0 / 21 / 43 / 64 MT
create or replace function public.penaltis(p_estrelas integer default 0)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public', 'extensions', 'pg_temp'
as $function$
declare
  u uuid := auth.uid();
  est int := greatest(0, least(3, coalesce(p_estrelas, 0)));
  hoje date := public._hoje_mz();
  feitos int;
  premio int := case est when 1 then 21 when 2 then 43 when 3 then 64 else 0 end;
  msg text;
begin
  if u is null then raise exception 'Sem sessão.'; end if;
  perform 1 from jogadores where id = u for update;     -- trava a linha do jogador (evita duas jogadas em simultâneo)
  if not found then raise exception 'Ainda não tens personagem'; end if;
  insert into minijogos_dia (jogador_id, jogo, dia, n) values (u, 'penaltis', hoje, 0) on conflict do nothing;
  select n into feitos from minijogos_dia where jogador_id = u and jogo = 'penaltis' and dia = hoje for update;
  if feitos >= 5 then raise exception 'Já bateste os 5 jogos de penáltis de hoje. Volta amanhã!'; end if;
  update minijogos_dia set n = n + 1 where jogador_id = u and jogo = 'penaltis' and dia = hoje;
  update jogadores set mola = mola + premio,
    felicidade = least(100, coalesce(felicidade, 0) + case when est >= 2 then 3 else 1 end) where id = u;
  msg := case est when 3 then '⚽ Grande jogo! +' || premio || ' MT' when 2 then '⚽ Boa técnica! +' || premio || ' MT'
              when 1 then '⚽ Razoável. +' || premio || ' MT' else '⚽ Hoje não foi o dia… sem prémio.' end
         || ' (' || (5 - feitos - 1) || ' jogos restantes hoje)';
  return public._ret(u, msg, case when est = 0 then 'neutro' else 'bom' end);
end $function$;

-- Desafio de estilo: até 5 por dia; estrelas (0 a 3) → prémio 0 / 28 / 57 / 86 MT
create or replace function public.moda_desafio(p_estrelas integer default 0)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public', 'extensions', 'pg_temp'
as $function$
declare
  u uuid := auth.uid();
  est int := greatest(0, least(3, coalesce(p_estrelas, 0)));
  hoje date := public._hoje_mz();
  feitos int;
  premio int := case est when 1 then 28 when 2 then 57 when 3 then 86 else 0 end;
  msg text;
begin
  if u is null then raise exception 'Sem sessão.'; end if;
  perform 1 from jogadores where id = u for update;
  if not found then raise exception 'Ainda não tens personagem'; end if;
  insert into minijogos_dia (jogador_id, jogo, dia, n) values (u, 'moda', hoje, 0) on conflict do nothing;
  select n into feitos from minijogos_dia where jogador_id = u and jogo = 'moda' and dia = hoje for update;
  if feitos >= 5 then raise exception 'Já vestiste 5 clientes hoje. Volta amanhã!'; end if;
  update minijogos_dia set n = n + 1 where jogador_id = u and jogo = 'moda' and dia = hoje;
  update jogadores set mola = mola + premio,
    felicidade = least(100, coalesce(felicidade, 0) + case when est >= 2 then 3 else 1 end) where id = u;
  msg := case est when 3 then '💃 A cliente adorou! +' || premio || ' MT' when 2 then '💃 A cliente gostou! +' || premio || ' MT'
              when 1 then '💃 Mais ou menos. +' || premio || ' MT' else '💃 A cliente não gostou… sem prémio.' end
         || ' (' || (5 - feitos - 1) || ' restantes hoje)';
  return public._ret(u, msg, case when est = 0 then 'neutro' else 'bom' end);
end $function$;

revoke execute on function public.penaltis(integer), public.moda_desafio(integer) from public, anon;
grant  execute on function public.penaltis(integer), public.moda_desafio(integer) to authenticated, service_role;
