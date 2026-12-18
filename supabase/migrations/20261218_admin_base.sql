-- 2026-12-18 — Base do painel de administração (o servidor não tinha NADA: sem coluna admin, sem funções admin_*).
-- Segurança: as colunas novas NÃO têm grant para `authenticated` (só há UPDATE em 1 coluna), por isso nenhum jogador consegue pôr-se admin.
-- Todas as funções são SECURITY DEFINER e recusam quem não for admin. Desfazer: 20261218_admin_base_rollback.sql
alter table public.jogadores
  add column if not exists admin boolean not null default false,
  add column if not exists banido boolean not null default false,
  add column if not exists mudo_ate timestamptz;

create table if not exists public.admin_moderacao (
  id bigserial primary key, jogador uuid not null, admin uuid not null, acao text not null,
  horas int, valor bigint, motivo text, em timestamptz not null default now());
alter table public.admin_moderacao enable row level security;   -- sem políticas: só as funções abaixo lhe tocam
revoke all on public.admin_moderacao from anon, authenticated;

create or replace function public.sou_admin() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce((select admin from public.jogadores where id = auth.uid()), false) $$;

-- cabeçalho comum: recusa quem não é admin
create or replace function public._exige_admin() returns void language plpgsql stable security definer set search_path = public as
$$ begin if not public.sou_admin() then raise exception 'Só para administradores.'; end if; end $$;

create or replace function public.admin_inicio() returns jsonb language plpgsql security definer set search_path = public as $$
declare v_ini timestamptz := date_trunc('day', now() at time zone 'Africa/Maputo') at time zone 'Africa/Maputo'; v_h jsonb;
begin
  perform public._exige_admin();
  select coalesce(jsonb_agg(jsonb_build_object('h', h, 'n', n) order by h), '[]') into v_h
    from (select extract(hour from visto_em at time zone 'Africa/Maputo')::int h, count(*) n from public.jogadores where visto_em >= v_ini group by 1) t;
  return jsonb_build_object(
    'online', (select count(*) from public.jogadores where visto_em > now() - interval '5 minutes'),
    'novos_hoje', (select count(*) from public.jogadores where criado_em >= v_ini),
    'total', (select count(*) from public.jogadores),
    'jogaram_hoje', (select count(*) from public.jogadores where visto_em >= v_ini),
    'pico_hoje', coalesce((select max((x->>'n')::int) from jsonb_array_elements(v_h) x), 0),
    'por_hora', v_h,
    'precisa', jsonb_build_object('anuncios', 0, 'pagamentos', 0, 'alertas', 0, 'denuncias', 0),
    'dinheiro_hoje', jsonb_build_object('ouro', '[]'::jsonb));
end $$;

create or replace function public.admin_estatisticas() returns jsonb language plpgsql security definer set search_path = public as $$
begin perform public._exige_admin();
  return jsonb_build_object('voltaram_no_dia_seguinte', jsonb_build_object('criados', 0, 'voltaram', 0), 'erros_24h', 0, 'erros_top', '[]'::jsonb);
end $$;

-- ainda sem dados no servidor: devolvem vazio para a página abrir sem erros
create or replace function public.admin_stats_jogo() returns jsonb language plpgsql security definer set search_path = public as $$
begin perform public._exige_admin();
  return jsonb_build_object('por_hora', '[]'::jsonb, 'bairros_24h', '[]'::jsonb, 'jetski_24h', '{}'::jsonb, 'jetski_total', '{}'::jsonb, 'pico_7d', null);
end $$;
create or replace function public.admin_economia() returns jsonb language plpgsql security definer set search_path = public as $$
begin perform public._exige_admin(); return '[]'::jsonb; end $$;

create or replace function public.admin_jogadores(p_busca text default null, p_filtro text default 'todos', p_ordem text default 'recentes', p_pagina int default 0)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_ini timestamptz := date_trunc('day', now() at time zone 'Africa/Maputo') at time zone 'Africa/Maputo'; v_pp int := 20; v_tot bigint; v_l jsonb;
begin
  perform public._exige_admin();
  create temp table if not exists _adm_f (id uuid) on commit drop; truncate _adm_f;
  insert into _adm_f select id from public.jogadores j where
    (p_busca is null or j.nome ilike '%' || replace(replace(p_busca, '%', ''), '_', '') || '%')
    and case coalesce(p_filtro, 'todos')
      when 'online' then j.visto_em > now() - interval '5 minutes'
      when 'novos' then j.criado_em >= v_ini
      when 'vigiar' then j.banido or coalesce(j.mudo_ate > now(), false)
      when 'banidos' then j.banido or coalesce(j.mudo_ate > now(), false)
      else true end;
  select count(*) into v_tot from _adm_f;
  select coalesce(jsonb_agg(to_jsonb(t) order by t.ord), '[]') into v_l from (
    select j.id, j.nome, j.admin, j.banido, j.mudo_ate, j.visto_em, j.bairro, j.mola, 0 as alertas, 0 as denuncias,
      row_number() over (order by
        case when p_ordem = 'recentes' then extract(epoch from j.visto_em) end desc nulls last,
        case when p_ordem = 'novos' then extract(epoch from j.criado_em) end desc,
        case when p_ordem = 'ricos' then j.mola end desc,
        case when p_ordem = 'nome' then lower(j.nome) end asc) as ord
    from public.jogadores j join _adm_f f on f.id = j.id
    order by ord offset greatest(0, p_pagina) * v_pp limit v_pp) t;
  return jsonb_build_object('linhas', v_l, 'total', v_tot, 'por_pagina', v_pp);
end $$;

create or replace function public.admin_jogador(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare j public.jogadores%rowtype;
begin
  perform public._exige_admin();
  select * into j from public.jogadores where id = p_id; if not found then raise exception 'Jogador não encontrado.'; end if;
  return jsonb_build_object('id', j.id, 'nome', j.nome, 'admin', j.admin, 'mola', j.mola, 'bairro', j.bairro, 'visto_em', j.visto_em, 'criado_em', j.criado_em,
    'banido', j.banido, 'mudo_ate', j.mudo_ate, 'preso_ate', j.preso_ate, 'ouro', j.ouro, 'dolares', j.dolares, 'poupanca', j.poupanca, 'divida', j.divida,
    'emprego', j.emprego, 'cargo_nivel', j.cargo_nivel, 'classe', j.classe, 'estudo', j.estudo, 'reputacao', j.reputacao,
    'kz_banco', 0, 'turnos_hoje', 0, 'acoes_hoje', 0, 'dinheiro_real', '[]'::jsonb, 'empresas', '[]'::jsonb, 'alertas', '[]'::jsonb, 'denuncias', '[]'::jsonb, 'eventos', '[]'::jsonb,
    'itens', coalesce((select jsonb_agg(jsonb_build_object('emoji', '•', 'nome', i.nome)) from public.itens i where i.id = any(j.itens)), '[]'::jsonb),
    'moderacao', coalesce((select jsonb_agg(jsonb_build_object('acao', m.acao, 'horas', m.horas, 'valor', m.valor, 'motivo', m.motivo, 'em', m.em) order by m.em desc) from (select * from public.admin_moderacao where jogador = p_id order by em desc limit 20) m), '[]'::jsonb));
end $$;

create or replace function public.admin_acao_jogador(p_id uuid, p_acao text, p_valor int default null, p_motivo text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare j public.jogadores%rowtype; v_q bigint;
begin
  perform public._exige_admin();
  if coalesce(length(trim(p_motivo)), 0) < 3 then raise exception 'Escreve o motivo.'; end if;
  select * into j from public.jogadores where id = p_id for update; if not found then raise exception 'Jogador não encontrado.'; end if;
  if j.admin then raise exception 'Não se aplica a outro administrador.'; end if;
  if p_acao = 'avisar' then null;
  elsif p_acao = 'mutar' then update public.jogadores set mudo_ate = now() + make_interval(hours => least(8760, greatest(1, coalesce(p_valor, 24)))) where id = p_id;
  elsif p_acao = 'desmutar' then update public.jogadores set mudo_ate = null where id = p_id;
  elsif p_acao = 'banir' then update public.jogadores set banido = true where id = p_id;
  elsif p_acao = 'desbanir' then update public.jogadores set banido = false where id = p_id;
  elsif p_acao = 'tirar_mola' then
    v_q := least(greatest(coalesce(p_valor, 0), 0), j.mola); if v_q <= 0 then raise exception 'Valor inválido.'; end if;
    update public.jogadores set mola = mola - v_q where id = p_id;
  else raise exception 'Ação desconhecida.'; end if;
  insert into public.admin_moderacao (jogador, admin, acao, horas, valor, motivo)
    values (p_id, auth.uid(), p_acao, case when p_acao = 'mutar' then coalesce(p_valor, 24) end, case when p_acao = 'tirar_mola' then v_q end, left(p_motivo, 300));
  return jsonb_build_object('msg', 'Feito: ' || p_acao || ' em ' || j.nome || '.', 'tipo', 'info');
end $$;

do $$ declare f text; begin
  foreach f in array array['sou_admin()', '_exige_admin()', 'admin_inicio()', 'admin_estatisticas()', 'admin_stats_jogo()', 'admin_economia()',
    'admin_jogadores(text,text,text,int)', 'admin_jogador(uuid)', 'admin_acao_jogador(uuid,text,int,text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
