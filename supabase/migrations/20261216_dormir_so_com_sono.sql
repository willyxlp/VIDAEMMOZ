-- dormir(): antes dava fome +15, stress -20 e humor +5 em CADA chamada, mesmo com energia cheia, sem custo
-- (comida grátis infinita). Agora: só dorme quem tem energia abaixo de 90, e os ganhos de fome/stress/humor/solidão
-- são proporcionais à energia realmente recuperada (ganho/40).
-- A 1.ª vez é sempre permitida (o Capítulo 1 da Tia Dina pede para dormir uma vez).
-- Também: a pensão (180 MT) passa a cobrar de facto (p_pensao := true); o banco da paragem e a casa continuam grátis.
-- Reverter: supabase/rollback/20261216_dormir_so_com_sono.sql
DROP FUNCTION IF EXISTS public.dormir();
CREATE OR REPLACE FUNCTION public.dormir(p_pensao boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'extensions', 'pg_temp' AS $$
DECLARE uid_me uuid := auth.uid(); jj jogadores%rowtype; ganho integer; e_max integer; f numeric;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_personagem'); END IF;
  e_max := COALESCE(jj.energia_max, 100);
  IF COALESCE(jj.energia, 0) >= e_max - 10 AND COALESCE(jj.guia, '{}'::jsonb) ? 'dormiu' THEN RAISE EXCEPTION 'Ainda não tens sono. Volta quando já tiveres trabalhado ou passado algumas horas acordado/a.'; END IF;
  IF p_pensao AND COALESCE(jj.mola, 0) < 180 THEN RAISE EXCEPTION 'A pensão custa 180 MT e não tens mola que chegue.'; END IF;
  ganho := LEAST(e_max - COALESCE(jj.energia, 0), 40);
  f := ganho / 40.0;
  UPDATE jogadores SET mola = mola - CASE WHEN p_pensao THEN 180 ELSE 0 END, energia = LEAST(e_max, COALESCE(energia, 0) + 40),
      fome = LEAST(100, COALESCE(fome, 50) + round(15 * f)::int), stress = GREATEST(0, COALESCE(stress, 0) - round(20 * f)::int),
      solidao = GREATEST(0, COALESCE(solidao, 0) - round(5 * f)::int), humor = LEAST(100, COALESCE(humor, 50) + round(5 * f)::int),
      guia = CASE WHEN COALESCE(guia, '{}'::jsonb) ? 'dormiu' THEN guia ELSE COALESCE(guia, '{}'::jsonb) || '{"dormiu":true}'::jsonb END
  WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '😴 Dormiste bem! Energia +' || ganho || '.', 'tipo', 'bom', 'jogador', to_jsonb(jj));
END $$;
REVOKE ALL ON FUNCTION public.dormir(boolean) FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.dormir(boolean) TO authenticated;
