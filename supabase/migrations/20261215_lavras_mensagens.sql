-- Lavras: lavra_plantar / lavra_colher passam a falar português ao jogador (antes devolviam {erro:...} sem aviso nenhum).
-- Erros → excepção (o jogo mostra o aviso); sucesso → msg + tipo. Preços, tempos e ganhos NÃO mudam.
-- Reverter: supabase/rollback/20261215_lavras_mensagens.sql
CREATE OR REPLACE FUNCTION public.lavra_plantar(p_cultura text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','extensions','pg_temp' AS $function$
DECLARE uid_me uuid := auth.uid(); jj jogadores%rowtype; custo bigint; dur_horas int; ganho bigint; nova_id uuid; nome text;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ainda não tens personagem.'; END IF;
  CASE p_cultura
    WHEN 'milho'    THEN custo := 36;  dur_horas := 2;  ganho := 110;  nome := 'milho';
    WHEN 'feijao'   THEN custo := 57;  dur_horas := 4;  ganho := 180;  nome := 'feijão';
    WHEN 'mandioca' THEN custo := 86;  dur_horas := 8;  ganho := 290;  nome := 'mandioca';
    WHEN 'amendoim' THEN custo := 140; dur_horas := 12; ganho := 500;  nome := 'amendoim';
    WHEN 'caju'     THEN custo := 360; dur_horas := 24; ganho := 1300; nome := 'caju';
    ELSE RAISE EXCEPTION 'Essa cultura não existe.';
  END CASE;
  IF jj.mola < custo THEN RAISE EXCEPTION 'Não tens mola para a semente (% MT).', custo; END IF;
  IF (SELECT COUNT(*) FROM lavras WHERE jogador_id = uid_me AND NOT colhida) >= 3 THEN RAISE EXCEPTION 'Já tens 3 lavras. Colhe uma primeiro.'; END IF;
  UPDATE jogadores SET mola = mola - custo WHERE id = uid_me;
  INSERT INTO lavras (jogador_id, bairro, cultura, fase, plantada_em, pronta_em, colhida)
  VALUES (uid_me, jj.bairro, p_cultura, 'crescendo', now(), now() + (dur_horas || ' hours')::interval, false) RETURNING id INTO nova_id;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'id', nova_id, 'pronta_em', now() + (dur_horas || ' hours')::interval,
    'msg', '🌱 Plantaste ' || nome || '. Fica pronto em ' || dur_horas || ' h e rende ' || ganho || ' MT.', 'tipo', 'bom', 'jogador', to_jsonb(jj));
END $function$;

CREATE OR REPLACE FUNCTION public.lavra_colher(p_lavra_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','extensions','pg_temp' AS $function$
DECLARE uid_me uuid := auth.uid(); jj jogadores%rowtype; lv lavras%rowtype; ganho bigint;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ainda não tens personagem.'; END IF;
  SELECT * INTO lv FROM lavras WHERE id = p_lavra_id AND jogador_id = uid_me;
  IF NOT FOUND THEN RAISE EXCEPTION 'Essa lavra não é tua.'; END IF;
  IF lv.colhida THEN RAISE EXCEPTION 'Esta lavra já foi colhida.'; END IF;
  IF lv.pronta_em > now() THEN RAISE EXCEPTION 'Ainda não está pronta.'; END IF;
  CASE lv.cultura
    WHEN 'milho' THEN ganho := 110; WHEN 'feijao' THEN ganho := 180; WHEN 'mandioca' THEN ganho := 290;
    WHEN 'amendoim' THEN ganho := 500; WHEN 'caju' THEN ganho := 1300; ELSE ganho := 71;
  END CASE;
  UPDATE lavras SET colhida = true, fase = 'colhida' WHERE id = p_lavra_id;
  UPDATE jogadores SET mola = mola + ganho, colheitas = COALESCE(colheitas, 0) + 1 WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'ganho', ganho, 'cultura', lv.cultura, 'msg', '🧺 Colheste! +' || ganho || ' MT.', 'tipo', 'bom', 'jogador', to_jsonb(jj));
END $function$;
