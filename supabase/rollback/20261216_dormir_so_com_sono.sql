-- Reverte para o dormir() antigo (sem limite; ganhos fixos fome+15, stress-20, solidao-5, humor+5)
DROP FUNCTION IF EXISTS public.dormir(boolean);
CREATE OR REPLACE FUNCTION public.dormir() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'extensions', 'pg_temp' AS $$
DECLARE uid_me uuid := auth.uid(); jj jogadores%rowtype; ganho integer; e_max integer;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_personagem'); END IF;
  e_max := COALESCE(jj.energia_max, 100);
  ganho := LEAST(e_max - COALESCE(jj.energia, 0), 40);
  UPDATE jogadores SET energia = LEAST(e_max, COALESCE(energia, 0) + 40), fome = LEAST(100, COALESCE(fome, 50) + 15),
      stress = GREATEST(0, COALESCE(stress, 0) - 20), solidao = GREATEST(0, COALESCE(solidao, 0) - 5), humor = LEAST(100, COALESCE(humor, 50) + 5),
      guia = CASE WHEN COALESCE(guia, '{}'::jsonb) ? 'dormiu' THEN guia ELSE COALESCE(guia, '{}'::jsonb) || '{"dormiu":true}'::jsonb END
  WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '😴 Dormiste bem! Energia +' || ganho || '.', 'tipo', 'bom', 'jogador', to_jsonb(jj));
END $$;
GRANT EXECUTE ON FUNCTION public.dormir() TO authenticated;
