-- Desfaz 20261218_admin_base (apaga a moderação registada!)
drop function if exists public.admin_acao_jogador(uuid,text,int,text), public.admin_jogador(uuid), public.admin_jogadores(text,text,text,int),
  public.admin_economia(), public.admin_stats_jogo(), public.admin_estatisticas(), public.admin_inicio(), public._exige_admin(), public.sou_admin();
drop table if exists public.admin_moderacao;
alter table public.jogadores drop column if exists admin, drop column if exists banido, drop column if exists mudo_ate;
