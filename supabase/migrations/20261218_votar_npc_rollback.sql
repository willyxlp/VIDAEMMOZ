-- Repõe a versão anterior de votar(): sem voto NPC e sem bloqueio de linha.
create or replace function public.votar(p_candidato uuid) returns jsonb language plpgsql security definer set search_path to 'public','extensions','pg_temp' as $f$
declare e eleicoes%rowtype; mid text := _mun(auth.uid());
begin
  select * into e from eleicoes where municipio = mid and not resolvida order by id desc limit 1;
  if not found then raise exception 'Não há eleição aberta.'; end if;
  if exists (select 1 from votos where eleicao_id = e.id and eleitor = auth.uid()) then raise exception 'Já votaste nesta eleição.'; end if;
  if not exists (select 1 from candidatos where eleicao_id = e.id and jogador_id = p_candidato) then raise exception 'Esse candidato não existe.'; end if;
  insert into votos values (e.id, auth.uid(), p_candidato);
  update candidatos set votos = votos + 1 where eleicao_id = e.id and jogador_id = p_candidato;
  return _ret(auth.uid(), '🗳️ Voto registado.', 'bom');
end $f$;
