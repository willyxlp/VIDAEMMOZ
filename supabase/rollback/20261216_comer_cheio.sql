-- Reverte comer() para a versão antiga (erros em {erro:..})
CREATE OR REPLACE FUNCTION public.comer(p_comida text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'extensions', 'pg_temp' AS $$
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
    energia = LEAST(100, COALESCE(energia, 0) + COALESCE(c.energia, 0)),
    guia = CASE WHEN COALESCE(guia, '{}'::jsonb) ? 'comeu' THEN guia ELSE COALESCE(guia, '{}'::jsonb) || '{"comeu":true}'::jsonb END
  WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '🍽️ Comeste ' || c.nome || '! +' || c.fome || ' fome.', 'tipo', 'bom', 'jogador', to_jsonb(jj));
END $$;
