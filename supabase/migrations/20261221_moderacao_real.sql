-- 21 dez 2026 — MODERAÇÃO A SÉRIO. Antes: «banir» e «silenciar» só mexiam numa marca que nada verificava; o recurso
-- (recorrer_suspensao) respondia «Recurso enviado» sem guardar nada; admin_recursos_suspensao/admin_decidir_suspensao não existiam.
-- Agora: conta banida fica congelada no servidor (trigger), mudos não escrevem (funções + políticas), recursos ficam guardados e o admin decide.

create table if not exists public._bak_funcoes_moderacao as
  select p.oid::regprocedure::text as ident, pg_get_functiondef(p.oid) as def
  from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('enviar_dm','enviar_mensagem','admin_acao_jogador','minha_suspensao','recorrer_suspensao');
alter table public._bak_funcoes_moderacao enable row level security;
revoke all on public._bak_funcoes_moderacao from anon, authenticated;

-- 1) conta banida: congelada. Qualquer escrita na própria linha (energia, dinheiro, online…) falha com «conta suspensa»,
--    por isso pulso()/estado() falham e o cliente mostra o ecrã de suspensão com o recurso. Os admins (outro uid) continuam a poder mexer.
create or replace function public._trg_banido_congela() returns trigger language plpgsql set search_path to 'public' as $$
begin
  if old.banido and auth.uid() is not null and auth.uid() = old.id then raise exception 'A tua conta foi suspensa.'; end if;
  return new;
end $$;
drop trigger if exists trg_banido_congela on public.jogadores;
create trigger trg_banido_congela before update on public.jogadores for each row when (old.banido) execute function public._trg_banido_congela();

-- 2) silenciados não escrevem (mensagens e DMs); banidos também não
create or replace function public._exige_pode_escrever() returns void language plpgsql stable security definer set search_path to 'public' as $$
begin
  if exists (select 1 from jogadores where id = auth.uid() and banido) then raise exception 'A tua conta foi suspensa.'; end if;
  if exists (select 1 from jogadores where id = auth.uid() and mudo_ate > now()) then raise exception 'Estás silenciado/a por agora.'; end if;
end $$;

do $$
declare r record; d text; n text;
begin
  for r in select p.oid, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('enviar_dm','enviar_mensagem') loop
    d := pg_get_functiondef(r.oid);
    n := regexp_replace(d, '\ybegin\y', E'begin\n  perform public._exige_pode_escrever();', 'i');   -- só o primeiro «begin»
    if n = d or position('_exige_pode_escrever' in n) = 0 then raise exception 'Não consegui ligar a verificação a %', r.proname; end if;
    execute n;
  end loop;
  -- banir/desbanir guardam o motivo (aparece no ecrã de suspensão)
  select pg_get_functiondef(p.oid) into d from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'admin_acao_jogador';
  n := replace(d, 'update public.jogadores set banido = true where id = p_id;',
                  'update public.jogadores set banido = true, suspensao = jsonb_build_object(''motivo'', left(p_motivo, 200), ''em'', now()) where id = p_id;');
  n := replace(n, 'update public.jogadores set banido = false where id = p_id;', 'update public.jogadores set banido = false, suspensao = null where id = p_id;');
  if n = d then raise exception 'admin_acao_jogador: nada para mudar'; end if;
  execute n;
end $$;

-- as mesmas regras nas escritas diretas (políticas)
alter policy dms_enviar on public.dms with check ((( select auth.uid() as uid) = de) and not exists (select 1 from public.jogadores x where x.id = auth.uid() and (x.banido or x.mudo_ate > now())));
alter policy msg_insert on public.mensagens with check ((de_id = ( select auth.uid() as uid)) and not exists (select 1 from public.jogadores x where x.id = auth.uid() and (x.banido or x.mudo_ate > now())));
alter policy pub_insert on public.publicacoes with check ((autor_id = ( select auth.uid() as uid)) and not exists (select 1 from public.jogadores x where x.id = auth.uid() and (x.banido or x.mudo_ate > now())));

-- 3) recursos guardados
create table if not exists public.recursos_suspensao (
  id bigserial primary key,
  jogador_id uuid not null references public.jogadores(id) on delete cascade,
  motivo text,                    -- motivo da suspensão no momento do recurso
  texto text not null,            -- o que o jogador escreveu
  estado text not null default 'novo' check (estado in ('novo','aceite','recusado')),
  criado_em timestamptz not null default now(),
  decidido_em timestamptz, decidido_por uuid
);
alter table public.recursos_suspensao enable row level security;
revoke all on public.recursos_suspensao from anon, authenticated;
create index if not exists recursos_suspensao_estado_idx on public.recursos_suspensao (estado, criado_em);

create or replace function public.minha_suspensao() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare j jogadores%rowtype; s jsonb; pend boolean;
begin
  select * into j from jogadores where id = auth.uid();
  if not found then return null; end if;
  if not j.banido and j.suspensao is null then return null; end if;
  s := coalesce(j.suspensao, '{}'::jsonb);
  if s->>'motivo' is null then s := s || jsonb_build_object('motivo', 'Violação das regras do jogo'); end if;
  select exists (select 1 from recursos_suspensao where jogador_id = j.id and estado = 'novo') into pend;
  if pend then s := s || jsonb_build_object('recurso', 'novo'); end if;
  return s;
end $$;

create or replace function public.recorrer_suspensao(p_motivo text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare j jogadores%rowtype; t text := btrim(coalesce(p_motivo, ''));
begin
  select * into j from jogadores where id = auth.uid();
  if not found then raise exception 'Sem sessão.'; end if;
  if not j.banido then raise exception 'A tua conta não está suspensa.'; end if;
  if char_length(t) < 10 then raise exception 'Explica melhor (pelo menos 10 letras).'; end if;
  if exists (select 1 from recursos_suspensao where jogador_id = j.id and estado = 'novo') then raise exception 'Já enviaste um recurso. Vamos responder-te aqui.'; end if;
  if (select count(*) from recursos_suspensao where jogador_id = j.id and criado_em > now() - interval '7 days') >= 3 then raise exception 'Já enviaste demasiados recursos esta semana.'; end if;
  insert into recursos_suspensao (jogador_id, motivo, texto) values (j.id, j.suspensao->>'motivo', left(t, 800));
  return jsonb_build_object('ok', true, 'msg', 'Recurso enviado. Vamos rever o teu caso.');
end $$;

create or replace function public.admin_recursos_suspensao() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  perform public._exige_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'nome', j.nome, 'motivo', r.motivo, 'texto', r.texto, 'criado_em', r.criado_em) order by r.criado_em)
                   from recursos_suspensao r join jogadores j on j.id = r.jogador_id where r.estado = 'novo'), '[]'::jsonb);
end $$;

create or replace function public.admin_decidir_suspensao(p_id bigint, p_levantar boolean) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare r recursos_suspensao%rowtype;
begin
  perform public._exige_admin();
  select * into r from recursos_suspensao where id = p_id and estado = 'novo' for update;
  if not found then raise exception 'Esse recurso já foi decidido.'; end if;
  update recursos_suspensao set estado = case when p_levantar then 'aceite' else 'recusado' end, decidido_em = now(), decidido_por = auth.uid() where id = p_id;
  if p_levantar then update jogadores set banido = false, suspensao = null where id = r.jogador_id; end if;
  insert into admin_moderacao (jogador, admin, acao, motivo) values (r.jogador_id, auth.uid(), case when p_levantar then 'desbanir' else 'recurso_recusado' end, 'Recurso #' || p_id);
  return jsonb_build_object('msg', case when p_levantar then 'Conta reativada.' else 'Recurso recusado.' end, 'tipo', 'info');
end $$;

revoke all on function public._trg_banido_congela() from public, anon, authenticated;
revoke all on function public._exige_pode_escrever() from public, anon;
revoke all on function public.minha_suspensao() from public, anon;
revoke all on function public.recorrer_suspensao(text) from public, anon;
revoke all on function public.admin_recursos_suspensao() from public, anon;
revoke all on function public.admin_decidir_suspensao(bigint, boolean) from public, anon;
grant execute on function public._exige_pode_escrever(), public.minha_suspensao(), public.recorrer_suspensao(text), public.admin_recursos_suspensao(), public.admin_decidir_suspensao(bigint, boolean) to authenticated, service_role;
