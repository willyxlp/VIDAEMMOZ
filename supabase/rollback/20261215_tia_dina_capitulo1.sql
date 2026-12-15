-- Reverte 20261215_tia_dina_capitulo1.sql: volta às versões anteriores (guia_receber volta a ter o furo antigo!).
CREATE OR REPLACE FUNCTION public.comer(p_comida text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','extensions','pg_temp' AS $function$
DECLARE uid_me uuid := auth.uid(); jj jogadores%rowtype; c comidas%rowtype;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  SELECT * INTO c FROM comidas WHERE id = p_comida;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'comida_nao_encontrada'); END IF;
  IF jj.mola < c.preco THEN RETURN jsonb_build_object('erro', 'sem_mola', 'precisa', c.preco); END IF;
  UPDATE jogadores SET mola = mola - c.preco, fome = LEAST(100, COALESCE(fome, 0) + c.fome),
    felicidade = LEAST(100, COALESCE(felicidade, 50) + COALESCE(c.felicidade, 0)),
    stress = GREATEST(0, COALESCE(stress, 0) - GREATEST(0, COALESCE(c.felicidade, 0) / 2)),
    energia = LEAST(100, COALESCE(energia, 0) + COALESCE(c.energia, 0)) WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '🍽️ Comeste ' || c.nome || '! +' || c.fome || ' fome.', 'tipo', 'bom', 'jogador', to_jsonb(jj));
END; $function$;
CREATE OR REPLACE FUNCTION public.dormir() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','extensions','pg_temp' AS $function$
DECLARE uid_me uuid := auth.uid(); jj jogadores%rowtype; ganho integer; e_max integer;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_personagem'); END IF;
  e_max := COALESCE(jj.energia_max, 100); ganho := LEAST(e_max - COALESCE(jj.energia, 0), 40);
  UPDATE jogadores SET energia = LEAST(e_max, COALESCE(energia, 0) + 40), fome = LEAST(100, COALESCE(fome, 50) + 15),
    stress = GREATEST(0, COALESCE(stress, 0) - 20), solidao = GREATEST(0, COALESCE(solidao, 0) - 5), humor = LEAST(100, COALESCE(humor, 50) + 5) WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '😴 Dormiste bem! Energia +' || ganho || '.', 'tipo', 'bom', 'jogador', to_jsonb(jj));
END; $function$;
CREATE OR REPLACE FUNCTION public.guia_estado() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','extensions','pg_temp' AS $function$
DECLARE j jogadores%rowtype;
BEGIN SELECT * INTO j FROM jogadores WHERE id = auth.uid(); IF NOT FOUND THEN RETURN NULL; END IF; RETURN j.guia; END; $function$;
CREATE OR REPLACE FUNCTION public.guia_receber(p_passo integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','extensions','pg_temp' AS $function$
DECLARE j jogadores%rowtype; recompensa integer;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Sem personagem'; END IF;
  IF (j.guia->'recebidos'->>(p_passo::text)) IS NOT NULL THEN RETURN jsonb_build_object('guia', j.guia); END IF;
  recompensa := p_passo * 36;
  UPDATE jogadores SET mola = mola + recompensa, guia = guia || jsonb_build_object('passo', GREATEST((j.guia->>'passo')::int, p_passo))
    || jsonb_build_object('recebidos', COALESCE(j.guia->'recebidos', '{}'::jsonb) || jsonb_build_object(p_passo::text, true)) WHERE id = j.id;
  RETURN public.estado() || jsonb_build_object('guia', (SELECT g.guia FROM jogadores g WHERE g.id = j.id), 'msg', 'Tutorial: +' || recompensa || ' MT', 'tipo', 'bom');
END; $function$;
CREATE OR REPLACE FUNCTION public.guia_fim() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','extensions','pg_temp' AS $function$
BEGIN
  UPDATE jogadores SET mola = mola + 140, guia = guia || '{"feito":true}'::jsonb WHERE id = auth.uid();
  RETURN public.estado() || jsonb_build_object('guia', (SELECT g.guia FROM jogadores g WHERE g.id = auth.uid()), 'msg', 'Tutorial completo! +140 MT de bónus! 🎉', 'tipo', 'bom');
END; $function$;
