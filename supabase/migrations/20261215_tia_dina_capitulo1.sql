-- Tia Dina · Capítulo 1 — o servidor confirma cada passo pelo que o jogador fez de verdade.
-- Corrige também um furo grave: guia_receber pagava «passo × 36 MT» sem verificar nada e aceitava
-- qualquer número de passo (um jogador podia pedir milhões). Agora: passo 1..5, facto confirmado, paga uma vez.
-- Reverter: supabase/rollback/20261215_tia_dina_capitulo1.sql

-- 1) comer() e dormir() deixam uma marca permanente em jogadores.guia (comeu / dormiu)
CREATE OR REPLACE FUNCTION public.comer(p_comida text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  c      comidas%rowtype;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  SELECT * INTO c FROM comidas WHERE id = p_comida;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'comida_nao_encontrada'); END IF;
  IF jj.mola < c.preco THEN RETURN jsonb_build_object('erro', 'sem_mola', 'precisa', c.preco); END IF;
  UPDATE jogadores SET
    mola      = mola - c.preco,
    fome       = LEAST(100, COALESCE(fome, 0) + c.fome),
    felicidade = LEAST(100, COALESCE(felicidade, 50) + COALESCE(c.felicidade, 0)),
    stress     = GREATEST(0, COALESCE(stress, 0) - GREATEST(0, COALESCE(c.felicidade, 0) / 2)),
    energia    = LEAST(100, COALESCE(energia, 0) + COALESCE(c.energia, 0)),
    guia       = CASE WHEN COALESCE(guia, '{}'::jsonb) ? 'comeu' THEN guia ELSE COALESCE(guia, '{}'::jsonb) || '{"comeu":true}'::jsonb END
  WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '🍽️ Comeste ' || c.nome || '! +' || c.fome || ' fome.', 'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$;

CREATE OR REPLACE FUNCTION public.dormir()
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  ganho  integer;
  e_max  integer;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_personagem'); END IF;
  e_max := COALESCE(jj.energia_max, 100);
  ganho := LEAST(e_max - COALESCE(jj.energia, 0), 40);
  UPDATE jogadores
  SET energia  = LEAST(e_max, COALESCE(energia, 0) + 40),
      fome     = LEAST(100, COALESCE(fome, 50) + 15),
      stress   = GREATEST(0, COALESCE(stress, 0) - 20),
      solidao  = GREATEST(0, COALESCE(solidao, 0) - 5),
      humor    = LEAST(100, COALESCE(humor, 50) + 5),
      guia     = CASE WHEN COALESCE(guia, '{}'::jsonb) ? 'dormiu' THEN guia ELSE COALESCE(guia, '{}'::jsonb) || '{"dormiu":true}'::jsonb END
  WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '😴 Dormiste bem! Energia +' || ganho || '.', 'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$;

-- 2) guia_estado: calcula os 5 passos a partir dos factos (e guarda-os, para não se perderem)
--    1 emprego · 2 primeiro turno · 3 comer · 4 falar (chat do bairro ou mensagem) · 5 dormir
CREATE OR REPLACE FUNCTION public.guia_estado()
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  j jogadores%rowtype; g jsonb; f boolean[]; antigo jsonb; novo jsonb;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = auth.uid();
  IF NOT FOUND THEN RETURN NULL; END IF;
  g := COALESCE(j.guia, '{}'::jsonb);
  antigo := COALESCE(g->'feitos', '[false,false,false,false,false]'::jsonb);
  f := ARRAY[
    (j.emprego IS NOT NULL)          OR COALESCE((antigo->>0)::boolean, false),
    (COALESCE(j.turnos_total, 0) >= 1) OR COALESCE((antigo->>1)::boolean, false),
    (g ? 'comeu')                    OR COALESCE((antigo->>2)::boolean, false),
    EXISTS (SELECT 1 FROM chat_bairro WHERE jogador_id = j.id) OR EXISTS (SELECT 1 FROM dms WHERE de = j.id) OR COALESCE((antigo->>3)::boolean, false),
    (g ? 'dormiu')                   OR COALESCE((antigo->>4)::boolean, false)
  ];
  novo := to_jsonb(f);
  IF novo IS DISTINCT FROM antigo THEN
    UPDATE jogadores SET guia = COALESCE(guia, '{}'::jsonb) || jsonb_build_object('feitos', novo) WHERE id = j.id;
    g := g || jsonb_build_object('feitos', novo);
  END IF;
  RETURN g || jsonb_build_object('feitos', novo, 'premios', '[20,30,20,30,40]'::jsonb, 'premio_fim', 60,
                                  'novo', (j.criado_em > now() - interval '3 days'), 'fim', COALESCE((g->>'feito')::boolean, false));
END; $function$;

-- 3) guia_receber: só passos 1..5, só se o facto está feito, paga uma vez, valor fixo
CREATE OR REPLACE FUNCTION public.guia_receber(p_passo integer)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE j jogadores%rowtype; e jsonb; premio integer; premios integer[] := ARRAY[20,30,20,30,40];
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Sem personagem'; END IF;
  IF p_passo IS NULL OR p_passo < 1 OR p_passo > 5 THEN RAISE EXCEPTION 'Passo inválido.'; END IF;
  e := public.guia_estado();
  SELECT * INTO j FROM jogadores WHERE id = auth.uid();
  IF COALESCE((e->'feitos'->>(p_passo - 1))::boolean, false) IS NOT TRUE THEN RAISE EXCEPTION 'Ainda não fizeste este passo.'; END IF;
  IF (j.guia->'recebidos'->>(p_passo::text)) IS NOT NULL THEN
    RETURN public.estado() || jsonb_build_object('guia', public.guia_estado());
  END IF;
  premio := premios[p_passo];
  UPDATE jogadores SET
    mola = mola + premio,
    guia = COALESCE(guia, '{}'::jsonb)
      || jsonb_build_object('passo', GREATEST(COALESCE((guia->>'passo')::int, 0), p_passo))
      || jsonb_build_object('recebidos', COALESCE(guia->'recebidos', '{}'::jsonb) || jsonb_build_object(p_passo::text, true))
  WHERE id = j.id;
  RETURN public.estado() || jsonb_build_object('guia', public.guia_estado(), 'msg', 'Tia Dina: +' || premio || ' MT', 'tipo', 'bom', 'premio', premio);
END; $function$;

-- 4) guia_fim: só com os 5 passos recebidos e só uma vez (+60 MT)
CREATE OR REPLACE FUNCTION public.guia_fim()
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE j jogadores%rowtype; k int;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Sem personagem'; END IF;
  IF COALESCE((j.guia->>'feito')::boolean, false) THEN
    RETURN public.estado() || jsonb_build_object('guia', public.guia_estado(), 'msg', 'Já recebeste o bónus do primeiro dia.', 'tipo', 'neutro');
  END IF;
  FOR k IN 1..5 LOOP
    IF (j.guia->'recebidos'->>(k::text)) IS NULL THEN RAISE EXCEPTION 'Faltam passos do primeiro dia.'; END IF;
  END LOOP;
  UPDATE jogadores SET mola = mola + 60, guia = COALESCE(guia, '{}'::jsonb) || '{"feito":true}'::jsonb WHERE id = j.id;
  RETURN public.estado() || jsonb_build_object('guia', public.guia_estado(), 'msg', 'Capítulo 1 completo! +60 MT de bónus.', 'tipo', 'bom');
END; $function$;

REVOKE ALL ON FUNCTION public.guia_receber(integer), public.guia_fim(), public.guia_estado() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.guia_receber(integer), public.guia_fim(), public.guia_estado() TO authenticated;
