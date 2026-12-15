-- IRPS na escala do jogo (antes: escalões angolanos de 117.000+ MT/semana que ninguém atingia, e nunca era retido; o texto dizia «retido em cada turno»).
-- Agora: empregos formais retêm IRPS em cada turno (marginal sobre o bruto da semana, segunda a domingo, hora de Maputo).
--   0 a 3.000 MT: 0% · até 8.000: 10% · até 20.000: 15% · até 50.000: 20% · acima: 25%
-- Reverter: supabase/rollback/20261215_irps_escala_mocambique.sql
ALTER TABLE jogadores ADD COLUMN IF NOT EXISTS irps_semana date, ADD COLUMN IF NOT EXISTS irps_bruto bigint NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public._irps(p_bruto bigint) RETURNS bigint LANGUAGE sql IMMUTABLE AS $$
  SELECT CEIL(
      greatest(0, least(p_bruto, 8000)  - 3000)  * 0.10
    + greatest(0, least(p_bruto, 20000) - 8000)  * 0.15
    + greatest(0, least(p_bruto, 50000) - 20000) * 0.20
    + greatest(0, p_bruto - 50000)               * 0.25)::bigint $$;

CREATE OR REPLACE FUNCTION public.meus_impostos() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','extensions','pg_temp' AS $function$
DECLARE j jogadores%rowtype; bruto bigint; taxa int; proximo bigint; sem date := (date_trunc('week', now() AT TIME ZONE 'Africa/Maputo'))::date;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = auth.uid();
  IF NOT FOUND THEN RETURN NULL; END IF;
  bruto := CASE WHEN j.irps_semana = sem THEN coalesce(j.irps_bruto, 0) ELSE 0 END;
  IF bruto < 3000 THEN taxa := 0; proximo := 3000;
  ELSIF bruto < 8000 THEN taxa := 10; proximo := 8000;
  ELSIF bruto < 20000 THEN taxa := 15; proximo := 20000;
  ELSIF bruto < 50000 THEN taxa := 20; proximo := 50000;
  ELSE taxa := 25; proximo := NULL; END IF;
  RETURN jsonb_build_object('bruto', bruto, 'imposto', public._irps(bruto), 'taxa', taxa, 'proximo', proximo);
END $function$;

CREATE OR REPLACE FUNCTION public.trabalhar() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
declare v_id uuid := auth.uid(); j jogadores%rowtype; e empregos%rowtype; h int := _hora_maputo(); ok_h boolean := true; formal boolean; sal numeric; ss numeric := 0; irps numeric := 0; b0 bigint := 0; sem date := (date_trunc('week', now() AT TIME ZONE 'Africa/Maputo'))::date; atraso bigint := 0; msg text; corr numeric; defer boolean := false; dn int; mestre boolean;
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
  if formal then
    ss := round(sal * 0.03);
    b0 := case when j.irps_semana = sem then coalesce(j.irps_bruto,0) else 0 end;
    irps := public._irps(b0 + sal::bigint) - public._irps(b0);
  end if;
  msg := '💼 Turno feito! +' || (sal - ss - irps) || ' MT' || case when ss > 0 then ' (−' || ss || ' segurança social' || case when irps > 0 then ', −' || irps || ' IRPS' else '' end || ')' else '' end || case when coalesce(j.turnos,0) < 3 then ' · período experimental' else '' end;
  if e.publico then
    select coalesce(corrupcao,0) into corr from municipios where id = _mun(v_id);
    if coalesce(corr,0) > 40 and random() < 0.3 then
      defer := true;
      msg := '⏳ Turno feito, mas o município atrasou o salário (' || (sal - ss - irps) || ' MT ficam em atraso).';
    elsif coalesce(j.atraso_salario,0) > 0 then
      atraso := j.atraso_salario; msg := msg || ' · + ' || atraso || ' MT de salários em atraso pagos';
    end if;
  end if;
  update jogadores set
    mola = mola + case when defer then 0 else sal - ss - irps end + atraso,
    atraso_salario = case when defer then coalesce(atraso_salario,0) + (sal - ss - irps) when atraso > 0 then 0 else coalesce(atraso_salario,0) end,
    irps_semana = case when formal then sem else irps_semana end,
    irps_bruto = case when formal then b0 + sal::bigint else irps_bruto end,
    energia = greatest(0, energia - e.energia), stress = least(100, coalesce(stress,0) + greatest(0, e.energia / 3)),
    turnos = coalesce(turnos,0) + 1, turnos_total = coalesce(turnos_total,0) + 1, ultimo_trabalho = now(),
    desempenho = case when coalesce(stress,0) > 80 or coalesce(fome,100) < 20 then greatest(0, coalesce(desempenho,50) - 1) else least(100, coalesce(desempenho,50) + 2) end,
    pericias = case when e.pericia_ganha is not null then coalesce(pericias,'{}'::jsonb) || jsonb_build_object(e.pericia_ganha, least(5, round(coalesce((pericias->>e.pericia_ganha)::numeric,0) + 0.1, 1))) else pericias end
  where id = v_id;
  return _ret(v_id, msg, case when defer then 'mau' else 'bom' end);
end $function$;

-- Lavras: lavra_colher escrevia em jogadores.xp (coluna que não existe) e falhava sempre.
CREATE OR REPLACE FUNCTION public.lavra_colher(p_lavra_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','extensions','pg_temp' AS $function$
DECLARE uid_me uuid := auth.uid(); jj jogadores%rowtype; lv lavras%rowtype; ganho bigint;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  SELECT * INTO lv FROM lavras WHERE id = p_lavra_id AND jogador_id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'lavra_nao_encontrada'); END IF;
  IF lv.colhida THEN RETURN jsonb_build_object('erro', 'ja_colhida'); END IF;
  IF lv.pronta_em > now() THEN RETURN jsonb_build_object('erro', 'ainda_nao_pronta'); END IF;
  CASE lv.cultura
    WHEN 'milho' THEN ganho := 110; WHEN 'feijao' THEN ganho := 180; WHEN 'mandioca' THEN ganho := 290;
    WHEN 'amendoim' THEN ganho := 500; WHEN 'caju' THEN ganho := 1300; ELSE ganho := 71;
  END CASE;
  UPDATE lavras SET colhida = true, fase = 'colhida' WHERE id = p_lavra_id;
  UPDATE jogadores SET mola = mola + ganho, colheitas = COALESCE(colheitas, 0) + 1 WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'ganho', ganho, 'cultura', lv.cultura, 'jogador', to_jsonb(jj));
END $function$;
