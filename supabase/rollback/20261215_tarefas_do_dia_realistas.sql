-- Reverte 20261215_tarefas_do_dia_realistas.sql (volta ao catálogo antigo, com «Faz 2 colheitas» e «Ganha 5.000 MT»).
CREATE OR REPLACE FUNCTION public._obj_est(u uuid) RETURNS obj_estado LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE e obj_estado%rowtype; h date := public._hoje_mz(); ids text[]; m jsonb;
BEGIN
  INSERT INTO obj_estado (jogador_id) VALUES (u) ON CONFLICT DO NOTHING;
  SELECT * INTO e FROM obj_estado WHERE jogador_id = u FOR UPDATE;
  IF e.dia IS DISTINCT FROM h THEN
    SELECT array_agg(x->>'id') INTO ids FROM (SELECT x FROM jsonb_array_elements(public._obj_tarefas()) x ORDER BY md5(u::text || h::text || (x->>'id')) LIMIT 3) s;
    m := public._obj_med(u);
    UPDATE obj_estado SET dia = h, tarefas = ids, rec = '{}', bonus = false, snap = jsonb_build_object('mola', m->'mola', 'colheitas', m->'colheitas') WHERE jogador_id = u RETURNING * INTO e;
  END IF;
  RETURN e;
END $function$;
CREATE OR REPLACE FUNCTION public._obj_prog(u uuid, tid text, snap jsonb) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE j jogadores%rowtype; h date := public._hoje_mz(); m jsonb;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = u;
  IF tid = 'trab' THEN RETURN CASE WHEN j.ultimo_trabalho IS NOT NULL AND (j.ultimo_trabalho AT TIME ZONE 'Africa/Maputo')::date = h THEN 1 ELSE 0 END;
  ELSIF tid = 'inter' THEN RETURN (SELECT count(*) FROM interacoes WHERE de = u AND para <> u AND dia = public.sorte_agora()::date)::int;
  ELSIF tid = 'ganhar' THEN RETURN greatest(0, coalesce(j.mola,0) - coalesce((snap->>'mola')::bigint, coalesce(j.mola,0)))::int;
  ELSIF tid = 'colher' THEN RETURN greatest(0, coalesce(j.colheitas,0) - coalesce((snap->>'colheitas')::int, coalesce(j.colheitas,0)));
  ELSIF tid = 'humor' THEN RETURN (coalesce(j.humor,0) >= 70)::int;
  ELSIF tid = 'comer' THEN RETURN (coalesce(j.fome,0) >= 70)::int;
  END IF; RETURN 0;
END $function$;
CREATE OR REPLACE FUNCTION public._obj_dados(u uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE e obj_estado%rowtype; med jsonb := public._obj_med(u); lista jsonb := '[]'::jsonb; t jsonb; tid text; amb jsonb; ambs jsonb := '[]'::jsonb; marcos jsonb := '[]'::jsonb; conq jsonb := '[]'::jsonb; a jsonb; c jsonb; i int; atual numeric; alvo numeric; pr bigint[] := ARRAY[5000,15000,50000,150000];
BEGIN
  e := public._obj_est(u);
  FOREACH tid IN ARRAY e.tarefas LOOP
    SELECT x INTO t FROM jsonb_array_elements(public._obj_tarefas()) x WHERE x->>'id' = tid;
    lista := lista || jsonb_build_array(t || jsonb_build_object('feito', least((t->>'n')::int, public._obj_prog(u, tid, e.snap))));
  END LOOP;
  FOR a IN SELECT x FROM jsonb_array_elements(public._obj_amb()) x LOOP
    ambs := ambs || jsonb_build_array(jsonb_build_object('id', a->>'id', 'e', a->>'e', 'nome', a->>'nome', 'descricao', a->>'descricao'));
    IF a->>'id' = e.ambicao THEN
      atual := coalesce((med->>(a->>'med'))::numeric, 0);
      FOR i IN 1..4 LOOP
        alvo := (a->'alvos'->>(i-1))::numeric;
        marcos := marcos || jsonb_build_array(jsonb_build_object('i', i, 'texto', (a->>'verbo') || ' ' || to_char(alvo, 'FM999G999G999'), 'premio', pr[i], 'feito', atual >= alvo, 'recolhido', (e.ambicao || ':' || i) = ANY (e.marcos_rec)));
      END LOOP;
    END IF;
  END LOOP;
  FOR c IN SELECT x FROM jsonb_array_elements(public._obj_conq()) x LOOP
    atual := coalesce((med->>(c->>'med'))::numeric, 0);
    conq := conq || jsonb_build_array(jsonb_build_object('id', c->>'id', 'e', c->>'e', 'nome', c->>'nome', 'descricao', c->>'descricao', 'alvo', (c->>'alvo')::numeric, 'atual', least(atual, (c->>'alvo')::numeric), 'tem', atual >= (c->>'alvo')::numeric, 'recolhida', (c->>'id') = ANY (e.conq_rec)));
  END LOOP;
  RETURN jsonb_build_object('hoje', jsonb_build_object('lista', lista, 'recolhidas', to_jsonb(e.rec), 'bonus', e.bonus), 'ambicao', e.ambicao, 'ambicoes', ambs, 'marcos', marcos, 'conquistas', conq);
END $function$;
DROP FUNCTION IF EXISTS public._obj_tarefas(uuid, bigint, boolean);
