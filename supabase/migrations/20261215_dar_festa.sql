-- dar_festa(): a festa em casa que o botão «Dar uma festa em casa · 1.100 MT» já pedia ao servidor (antes: «Em breve»).
-- Regras: precisas de casa; custa 1.100 MT; dura 2 h; só uma festa ativa por casa e uma por dia por anfitrião.
-- Efeitos: humor +25, felicidade +10, stress −20, solidão −25 (máx. 100 / mín. 0).
-- Reverter: supabase/rollback/20261215_dar_festa.sql
CREATE OR REPLACE FUNCTION public.dar_festa() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE u uuid := auth.uid(); j jogadores%rowtype; dono_casa uuid; custo constant bigint := 1100; me jogadores%rowtype;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  SELECT * INTO j FROM jogadores WHERE id = u FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ainda não tens personagem.'; END IF;
  IF j.casa IS NULL AND j.lar IS NULL THEN RAISE EXCEPTION 'Precisas de ter casa para dar uma festa.'; END IF;
  dono_casa := CASE WHEN j.casa IS NOT NULL THEN u ELSE j.lar::uuid END;   -- jogadores.lar é texto (uuid do dono da casa onde vives)
  IF coalesce(j.mola, 0) < custo THEN RAISE EXCEPTION 'Uma festa custa % MT e não tens mola que chegue.', custo; END IF;
  IF EXISTS (SELECT 1 FROM festas WHERE dono = dono_casa AND acaba > now()) THEN RAISE EXCEPTION 'Já há uma festa a decorrer nesta casa.'; END IF;
  IF EXISTS (SELECT 1 FROM festas WHERE anfitriao = u AND criada_em > now() - interval '1 day') THEN RAISE EXCEPTION 'Só podes dar uma festa por dia. Descansa um bocado, anfitrião!'; END IF;
  INSERT INTO festas (dono, anfitriao, aniversario) VALUES (dono_casa, u, false);
  UPDATE jogadores SET mola = mola - custo,
    humor = least(100, coalesce(humor, 0) + 25), felicidade = least(100, coalesce(felicidade, 0) + 10),
    stress = greatest(0, coalesce(stress, 0) - 20), solidao = greatest(0, coalesce(solidao, 0) - 25)
  WHERE id = u RETURNING * INTO me;
  RETURN jsonb_build_object('ok', true, 'msg', '🎉 A festa começou! Duas horas de música e gente em tua casa.', 'tipo', 'bom', 'jogador', to_jsonb(me));
END $function$;
REVOKE ALL ON FUNCTION public.dar_festa() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dar_festa() TO authenticated;
