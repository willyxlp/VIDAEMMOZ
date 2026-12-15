-- Reverte 20261215_irps_escala_mocambique.sql: repõe trabalhar() sem IRPS e meus_impostos() com os escalões antigos (angolanos, só informativos).
-- NÃO repõe o bug do xp em lavra_colher (a coluna não existe); mantém a versão corrigida.
-- Ordem: 1) repor funções  2) apagar _irps e colunas.
CREATE OR REPLACE FUNCTION public.meus_impostos() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','extensions','pg_temp' AS $function$
DECLARE j jogadores%rowtype; bruto bigint; imposto bigint; taxa integer; proximo bigint; e empregos%rowtype;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = auth.uid(); IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT * INTO e FROM empregos WHERE id = j.emprego;
  bruto := COALESCE(e.salario,0) * GREATEST(1, COALESCE(j.cargo_nivel,1)) * COALESCE(j.turnos,0);
  IF bruto <= 117000 THEN taxa := 0; imposto := 0; proximo := 117000;
  ELSIF bruto <= 350000 THEN taxa := 10; imposto := CEIL((bruto-117000)*0.10); proximo := 350000;
  ELSIF bruto <= 1050000 THEN taxa := 17; imposto := CEIL(23300+(bruto-350000)*0.17); proximo := 1050000;
  ELSIF bruto <= 3150000 THEN taxa := 20; imposto := CEIL(142300+(bruto-1050000)*0.20); proximo := 3150000;
  ELSE taxa := 32; imposto := CEIL(562300+(bruto-3150000)*0.32); proximo := NULL; END IF;
  RETURN jsonb_build_object('bruto', bruto, 'imposto', imposto, 'taxa', taxa, 'proximo', proximo);
END $function$;

CREATE OR REPLACE FUNCTION public.trabalhar() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
declare v_id uuid := auth.uid(); j jogadores%rowtype; e empregos%rowtype; h int := _hora_maputo(); ok_h boolean := true; formal boolean; sal numeric; ss numeric := 0; atraso bigint := 0; msg text; corr numeric; defer boolean := false; dn int; mestre boolean;
begin
  if v_id is null then raise exception 'Sessão inválida. Entra de novo.'; end if;
  select * into j from jogadores where id = v_id for update; if not found then raise exception 'Ainda não tens personagem.'; end if;
  if j.emprego is null then raise exception 'Não tens emprego. Arranja um primeiro!'; end if;
  select * into e from empregos where id = j.emprego; if not found then raise exception 'O teu emprego já não existe.'; end if;
  if j.preso_ate is not null and j.preso_ate > now() then raise exception 'Estás preso/a.'; end if;
  if e.bairros is not null and j.bairro is distinct from coalesce(j.emprego_bairro, j.bairro) then raise exception 'O teu posto fica em %. Viaja até lá.', coalesce((select nome from bairros where id = j.emprego_bairro), 'outro bairro'); end if;
  if e.horario_ini is not null and e.horario_fim is not null then
    ok_h := case when e.horario_ini < e.horario_fim then h >= e.horario_ini and h < e.horario_fim else h >= e.horario_ini or h < e.horario_fim end;
    if not ok_h then raise exception 'Fora de horas: este trabalho é das %h às %h (hora de Maputo).', e.horario_ini, e.horario_fim; end if;
  end if;
  if coalesce(j.energia,0) < greatest(5, e.energia) then raise exception 'Estás sem energia (precisas de %). Descansa primeiro.', greatest(5, e.energia); end if;
  formal := coalesce(e.estudo_min,0) >= 2 or e.publico;
  if formal and j.ultimo_trabalho is not null and j.ultimo_trabalho > now() - interval '10 minutes' then raise exception 'Espera % min antes do próximo turno.', ceil(extract(epoch from (j.ultimo_trabalho + interval '10 minutes' - now())) / 60); end if;
  mestre := e.curso_req is not null and _diploma_ok(j.diplomas, e.curso_req, 'mestrado');
  sal := e.salario * _cargo_mult(j.cargo_nivel) * case when mestre then 1.15 else 1 end * case when coalesce(j.turnos,0) < 3 then 0.8 else 1 end;
  sal := round(sal);
  if formal then ss := round(sal * 0.03); end if;
  msg := '💼 Turno feito! +' || (sal - ss) || ' MT' || case when ss > 0 then ' (−' || ss || ' segurança social' || ')' else '' end || case when coalesce(j.turnos,0) < 3 then ' · período experimental' else '' end;
  if e.publico then
    select coalesce(corrupcao,0) into corr from municipios where id = _mun(v_id);
    if coalesce(corr,0) > 40 and random() < 0.3 then
      defer := true;
      msg := '⏳ Turno feito, mas o município atrasou o salário (' || (sal - ss) || ' MT ficam em atraso).';
    elsif coalesce(j.atraso_salario,0) > 0 then
      atraso := j.atraso_salario; msg := msg || ' · + ' || atraso || ' MT de salários em atraso pagos';
    end if;
  end if;
  update jogadores set
    mola = mola + case when defer then 0 else sal - ss end + atraso,
    atraso_salario = case when defer then coalesce(atraso_salario,0) + (sal - ss) when atraso > 0 then 0 else coalesce(atraso_salario,0) end,
    energia = greatest(0, energia - e.energia), stress = least(100, coalesce(stress,0) + greatest(0, e.energia / 3)),
    turnos = coalesce(turnos,0) + 1, turnos_total = coalesce(turnos_total,0) + 1, ultimo_trabalho = now(),
    desempenho = case when coalesce(stress,0) > 80 or coalesce(fome,100) < 20 then greatest(0, coalesce(desempenho,50) - 1) else least(100, coalesce(desempenho,50) + 2) end,
    pericias = case when e.pericia_ganha is not null then coalesce(pericias,'{}'::jsonb) || jsonb_build_object(e.pericia_ganha, least(5, round(coalesce((pericias->>e.pericia_ganha)::numeric,0) + 0.1, 1))) else pericias end
  where id = v_id;
  return _ret(v_id, msg, case when defer then 'mau' else 'bom' end);
end $function$;


DROP FUNCTION IF EXISTS public._irps(bigint);
ALTER TABLE jogadores DROP COLUMN IF EXISTS irps_semana, DROP COLUMN IF EXISTS irps_bruto;
