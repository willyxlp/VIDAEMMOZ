-- Tarefas do dia (as 3 de «Hoje») mais realistas e que crescem com o jogador.
-- Antes: «Faz 2 colheitas» (um novato não tem lavra) e «Ganha 5.000 MT» (um turno paga 570 a 860 MT) para toda a gente.
-- Agora: o catálogo depende de quem és (emprego, lavra, dinheiro no início do dia) e as metas sobem com o dinheiro.
--   escalão 1 (< 3.000 MT): ganhar 100 · escalão 2 (< 30.000 MT): ganhar 800 + interagir · escalão 3: ganhar 4.000
--   «Vai trabalhar» só se tens emprego · «Faz uma colheita» só se já tens lavra/colheitas · novo: «Escreve no chat do bairro»
-- Reverter: supabase/rollback/20261215_tarefas_do_dia_realistas.sql

CREATE OR REPLACE FUNCTION public._obj_tarefas(u uuid, mola0 bigint, todas boolean DEFAULT false)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE j jogadores%rowtype; esc int; meta int; r jsonb := '[]'::jsonb;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = u;
  esc := CASE WHEN coalesce(mola0, 0) < 3000 THEN 1 WHEN mola0 < 30000 THEN 2 ELSE 3 END;
  meta := (ARRAY[100, 800, 4000])[esc];
  IF todas OR j.emprego IS NOT NULL THEN r := r || jsonb_build_array(jsonb_build_object('id','trab','e','💼','t','Vai trabalhar','n',1)); END IF;
  r := r || jsonb_build_array(
    jsonb_build_object('id','ganhar','e','💰','t','Ganha ' || replace(to_char(meta, 'FM999,999'), ',', '.') || ' MT','n',meta),
    jsonb_build_object('id','falar','e','💬','t','Escreve uma mensagem no chat do bairro','n',1),
    jsonb_build_object('id','humor','e','😊','t','Fica bem-disposto (humor 70+)','n',1),
    jsonb_build_object('id','comer','e','🍽️','t','Mata a fome (fome 70+)','n',1));
  IF todas OR esc >= 2 THEN r := r || jsonb_build_array(jsonb_build_object('id','inter','e','🤝','t','Interage com 3 pessoas','n',3)); END IF;
  IF todas OR coalesce(j.colheitas, 0) > 0 OR EXISTS (SELECT 1 FROM lavras WHERE jogador_id = u) THEN
    r := r || jsonb_build_array(jsonb_build_object('id','colher','e','🌱','t','Faz 1 colheita','n',1));
  END IF;
  RETURN r;
END $function$;

CREATE OR REPLACE FUNCTION public._obj_est(u uuid)
 RETURNS obj_estado LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE e obj_estado%rowtype; h date := public._hoje_mz(); ids text[]; m jsonb; mola_ini bigint;
BEGIN
  INSERT INTO obj_estado (jogador_id) VALUES (u) ON CONFLICT DO NOTHING;
  SELECT * INTO e FROM obj_estado WHERE jogador_id = u FOR UPDATE;
  IF e.dia IS DISTINCT FROM h THEN
    SELECT coalesce(mola, 0) INTO mola_ini FROM jogadores WHERE id = u;
    SELECT array_agg(x->>'id') INTO ids FROM (SELECT x FROM jsonb_array_elements(public._obj_tarefas(u, mola_ini)) x ORDER BY md5(u::text || h::text || (x->>'id')) LIMIT 3) s;
    m := public._obj_med(u);
    UPDATE obj_estado SET dia = h, tarefas = ids, rec = '{}', bonus = false, snap = jsonb_build_object('mola', m->'mola', 'colheitas', m->'colheitas') WHERE jogador_id = u RETURNING * INTO e;
  END IF;
  RETURN e;
END $function$;

CREATE OR REPLACE FUNCTION public._obj_prog(u uuid, tid text, snap jsonb)
 RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE j jogadores%rowtype; h date := public._hoje_mz(); m jsonb;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = u;
  IF tid = 'trab' THEN RETURN CASE WHEN j.ultimo_trabalho IS NOT NULL AND (j.ultimo_trabalho AT TIME ZONE 'Africa/Maputo')::date = h THEN 1 ELSE 0 END;
  ELSIF tid = 'inter' THEN RETURN (SELECT count(*) FROM interacoes WHERE de = u AND para <> u AND dia = public.sorte_agora()::date)::int;
  ELSIF tid = 'ganhar' THEN RETURN greatest(0, coalesce(j.mola,0) - coalesce((snap->>'mola')::bigint, coalesce(j.mola,0)))::int;
  ELSIF tid = 'colher' THEN RETURN greatest(0, coalesce(j.colheitas,0) - coalesce((snap->>'colheitas')::int, coalesce(j.colheitas,0)));
  ELSIF tid = 'humor' THEN RETURN (coalesce(j.humor,0) >= 70)::int;
  ELSIF tid = 'comer' THEN RETURN (coalesce(j.fome,0) >= 70)::int;
  ELSIF tid = 'falar' THEN RETURN least(1, (SELECT count(*) FROM chat_bairro WHERE jogador_id = u AND criado_em >= (h::timestamp AT TIME ZONE 'Africa/Maputo'))
                                         + (SELECT count(*) FROM dms WHERE de = u AND criado_em >= (h::timestamp AT TIME ZONE 'Africa/Maputo')))::int;
  END IF; RETURN 0;
END $function$;

-- _obj_dados: procura a tarefa no catálogo completo (uma tarefa já sorteada hoje continua a existir) com a meta do escalão do início do dia
CREATE OR REPLACE FUNCTION public._obj_dados(u uuid)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE e obj_estado%rowtype; med jsonb := public._obj_med(u); lista jsonb := '[]'::jsonb; t jsonb; tid text; amb jsonb; ambs jsonb := '[]'::jsonb; marcos jsonb := '[]'::jsonb; conq jsonb := '[]'::jsonb; a jsonb; c jsonb; i int; atual numeric; alvo numeric; pr bigint[] := ARRAY[5000,15000,50000,150000];
BEGIN
  e := public._obj_est(u);
  FOREACH tid IN ARRAY e.tarefas LOOP
    SELECT x INTO t FROM jsonb_array_elements(public._obj_tarefas(u, coalesce((e.snap->>'mola')::bigint, 0), true)) x WHERE x->>'id' = tid;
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

-- as tarefas de HOJE ainda sem prémio recolhido voltam a ser sorteadas com as regras novas
UPDATE obj_estado SET dia = NULL WHERE dia = public._hoje_mz() AND coalesce(array_length(rec, 1), 0) = 0 AND NOT bonus;
