-- Cópia de segurança das 500 funções públicas, antes da auditoria (2026-12-14)
-- Restaurar: executar este ficheiro no SQL Editor do Supabase.

CREATE OR REPLACE FUNCTION public._agente_aprende(p_ev jsonb, p_cedeu boolean)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
AS $function$
  update agentes set integridade = greatest(0, least(100, integridade + case when p_cedeu then -4 else 2 end)) where id = (p_ev->'agente'->>'id')::int $function$
;

CREATE OR REPLACE FUNCTION public._agente_sorte(p_u uuid, p_ev jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare a agentes%rowtype;
begin
  select * into a from agentes where municipio = public._mun(p_u) order by random() limit 1;
  if not found then return p_ev; end if;
  return jsonb_set(jsonb_set(p_ev, '{agente}', jsonb_build_object('id', a.id, 'nome', a.nome)),
    '{texto}', to_jsonb(replace(replace(p_ev->>'texto', 'Um agente da Polícia de Trânsito', 'O ' || lower(left(a.nome,1)) || substr(a.nome,2) || ', da Polícia de Trânsito,'), 'Um agente pede-te', 'O ' || lower(left(a.nome,1)) || substr(a.nome,2) || ' pede-te')));
end $function$
;

CREATE OR REPLACE FUNCTION public._bau_kz(d integer)
 RETURNS bigint
 LANGUAGE sql
 IMMUTABLE
AS $function$ select (40 + 8 * least(greatest(d,1),30))::bigint $function$
;

CREATE OR REPLACE FUNCTION public._bau_ouro(d integer)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
AS $function$ select case when d > 0 and d % 7 = 0 then 1 + least(d / 28, 3) else 0 end $function$
;

CREATE OR REPLACE FUNCTION public._bebe_tick(p_id bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE b bebes_estado%rowtype; f filhos%rowtype; h numeric; berco boolean; ama boolean;
BEGIN
  SELECT * INTO f FROM filhos WHERE id = p_id; IF NOT FOUND THEN RETURN; END IF;
  INSERT INTO bebes_estado (filho_id) VALUES (p_id) ON CONFLICT DO NOTHING;
  SELECT * INTO b FROM bebes_estado WHERE filho_id = p_id FOR UPDATE;
  h := least(48, extract(epoch FROM (now() - b.atualizado_em)) / 3600.0);
  berco := EXISTS (SELECT 1 FROM bebe_itens WHERE jogador_id IN (f.p1, f.p2) AND item = 'berco');
  ama := b.ama_ate IS NOT NULL AND b.ama_ate > now();
  UPDATE bebes_estado SET atualizado_em = now(),
    fome = CASE WHEN ama THEN greatest(70, fome) ELSE greatest(0, fome - 3 * h) END,
    higiene = CASE WHEN ama THEN greatest(70, higiene) ELSE greatest(0, higiene - 1.5 * h) END,
    fralda = CASE WHEN ama THEN greatest(70, fralda) ELSE greatest(0, fralda - 2 * h) END,
    sono = CASE WHEN ama THEN greatest(70, sono) ELSE greatest(0, sono - (CASE WHEN berco THEN 0.75 ELSE 1.5 END) * h) END
  WHERE filho_id = p_id;
END $function$
;

CREATE OR REPLACE FUNCTION public._bj_fechar(p_uid uuid)
 RETURNS blackjack_maos
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m blackjack_maos%rowtype; tj int; tb int; res text; pr bigint := 0; c int;
begin
  select * into m from blackjack_maos where jogador_id = p_uid for update;
  tj := _bj_total(m.jogador);
  if tj > 21 then res := 'estourou';
  else
    while _bj_total(m.banca) < 17 loop
      c := m.baralho[1]; m.baralho := m.baralho[2:array_length(m.baralho, 1)]; m.banca := m.banca || c;
    end loop;
    tb := _bj_total(m.banca);
    if tb > 21 or tj > tb then res := 'ganhou'; pr := m.aposta * 2;
    elsif tj = tb then res := 'empate'; pr := m.aposta;
    else res := 'perdeu'; end if;
  end if;
  if pr > 0 then update jogadores set kumbu = kumbu + pr where id = p_uid; end if;
  update blackjack_maos set baralho = m.baralho, banca = m.banca, estado = 'fim', resultado = res, premio = pr, atualizado_em = now()
    where jogador_id = p_uid returning * into m;
  update blackjack_log set premio = pr where id = (select max(id) from blackjack_log where jogador_id = p_uid);
  return m;
end $function$
;

CREATE OR REPLACE FUNCTION public._bj_json(m blackjack_maos)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
declare fim boolean := (m.estado = 'fim');
begin
  return jsonb_build_object(
    'estado', m.estado, 'aposta', m.aposta,
    'cartas', to_jsonb(m.jogador), 'total', public._bj_total(m.jogador),
    'banca', case when fim then to_jsonb(m.banca) else to_jsonb(m.banca[1:1]) end,
    'total_banca', case when fim then public._bj_total(m.banca) else public._bj_total(m.banca[1:1]) end,
    'banca_n', coalesce(array_length(m.banca, 1), 0),
    'resultado', m.resultado, 'premio', m.premio, 'dobrou', m.dobrou,
    'pode_dobrar', (m.estado = 'ativa' and array_length(m.jogador, 1) = 2 and not m.dobrou));
end $function$
;

CREATE OR REPLACE FUNCTION public._bj_total(c integer[])
 RETURNS integer
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
declare t int := 0; ases int := 0; x int; r int;
begin
  foreach x in array c loop
    r := x % 13;
    if r = 0 then ases := ases + 1; t := t + 11;
    elsif r >= 9 then t := t + 10;
    else t := t + r + 1; end if;
  end loop;
  while t > 21 and ases > 0 loop t := t - 10; ases := ases - 1; end loop;
  return t;
end $function$
;

CREATE OR REPLACE FUNCTION public._bloqueados(x uuid, y uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM bloqueios WHERE (origem = x AND alvo = y) OR (origem = y AND alvo = x)) $function$
;

CREATE OR REPLACE FUNCTION public._bonus_exame(p_uid uuid, p_curso text, p_grau text, p_conf integer)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
AS $function$
 select least(2, coalesce(j.estudo,0) * 0.15) + coalesce(p_conf,0) * 0.03 - (_curso_dif(p_curso) - 10) * 0.4 - case when p_grau = 'mestrado' then 1 else 0 end
   - coalesce(j.stress,0) / 20.0 - case when coalesce(j.fome,100) < 30 then 2 else 0 end - case when coalesce(j.energia,100) < 30 then 1 else 0 end
 from jogadores j where j.id = p_uid $function$
;

CREATE OR REPLACE FUNCTION public._cargo_mult(n integer)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE
AS $function$ select (array[1,1.25,1.6,2.0,2.6])[greatest(1,least(5,coalesce(n,1)))] $function$
;

CREATE OR REPLACE FUNCTION public._cargo_titulo(n integer)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$ select (array['Estagiário/a','Júnior','Pleno','Sénior','Chefe'])[greatest(1,least(5,coalesce(n,1)))] $function$
;

CREATE OR REPLACE FUNCTION public._casa_sair(p_uid uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_prop bigint;
BEGIN
  SELECT propriedade INTO v_prop FROM jogadores WHERE id = p_uid;
  IF v_prop IS NOT NULL THEN
    UPDATE mobilia SET propriedade = NULL
     WHERE propriedade = v_prop AND dono = p_uid AND EXISTS (SELECT 1 FROM propriedades pr WHERE pr.id = v_prop AND pr.dono <> p_uid);
    UPDATE propriedades SET inquilino = NULL, arrendado_em = NULL WHERE id = v_prop AND inquilino = p_uid;
  END IF;
  UPDATE jogadores SET casa = NULL, propriedade = NULL, renda_paga_ate = NULL, renda_agencia_dia = NULL WHERE id = p_uid;
END $function$
;

CREATE OR REPLACE FUNCTION public._chance_gasosa(p_ev jsonb, p_corr numeric)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
AS $function$
  select least(95, greatest(10, 95 - coalesce((select a.integridade from agentes a where a.id = (p_ev->'agente'->>'id')::int), 25) * 0.85 + coalesce(p_corr, 20) / 10.0)) $function$
;

CREATE OR REPLACE FUNCTION public._curso_dif(c text)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
AS $function$ select case c when 'medicina' then 14 when 'direito' then 12 when 'engenharia' then 12 when 'arquitetura' then 12 when 'economia' then 11 when 'enfermagem' then 11 else 10 end $function$
;

CREATE OR REPLACE FUNCTION public._despejar(p_prop bigint, p_texto text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_inq uuid;
BEGIN
  SELECT inquilino INTO v_inq FROM propriedades WHERE id = p_prop;
  IF v_inq IS NULL THEN RETURN; END IF;
  UPDATE mobilia SET propriedade = NULL WHERE propriedade = p_prop AND dono = v_inq;
  UPDATE jogadores SET casa = NULL, propriedade = NULL, renda_paga_ate = NULL WHERE id = v_inq AND propriedade = p_prop;
  UPDATE propriedades SET inquilino = NULL, arrendado_em = NULL WHERE id = p_prop;
  PERFORM public._notificar(v_inq, 'mau', p_texto);
END $function$
;

CREATE OR REPLACE FUNCTION public._detencao_expira(p_u uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype;
begin
  select * into j from jogadores where id = p_u;
  if j.detencao is not null and (j.detencao->>'desde')::timestamptz < now() - interval '30 minutes' then
    perform _sentenciar(p_u, 2 * coalesce((j.detencao->>'grav')::int, 1));
    perform _notificar(p_u, 'mau', '⚖️ Não decidiste a tempo: ficou o defensor oficioso e foste condenado/a.');
  end if;
end $function$
;

CREATE OR REPLACE FUNCTION public._diario(u uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare d diario_estado%rowtype; h date := public._hoje_mz(); vis int; prox int; falta int; tot int; mc jsonb := public._streak_marcos(); m jsonb; feitas int := 0; e obj_estado%rowtype;
        dom int; fim int;
begin
  insert into diario_estado (jogador_id) values (u) on conflict do nothing;
  perform public._diario_gelos(u);
  select * into d from diario_estado where jogador_id = u;
  tot := d.gelos + d.gelos_extra;
  if d.ultimo is null then vis := 0;
  else falta := h - 1 - d.ultimo;
    vis := case when d.ultimo >= h - 1 then d.dias when falta <= tot then d.dias else 0 end;
  end if;
  prox := 365;
  for m in select x from jsonb_array_elements(mc) x loop if (m->>'d')::int > vis then prox := (m->>'d')::int; exit; end if; end loop;
  select * into e from obj_estado where jogador_id = u; if found and e.dia = h then feitas := coalesce(array_length(e.rec,1),0); end if;
  dom := (7 - extract(dow from h)::int) % 7; if dom = 0 then dom := 7; end if;
  fim := (date_trunc('month', h) + interval '1 month')::date - h;
  return jsonb_build_object('dias', vis, 'melhor', d.melhor, 'gelos', tot, 'gelos_gratis', d.gelos, 'gelos_extra', d.gelos_extra, 'proximo', prox,
    'feito_hoje', d.ultimo = h, 'tarefas_feitas', least(feitas,3), 'dias_domingo', dom, 'dias_fim_mes', fim,
    'marcos', mc, 'bau', d.bau_dia is distinct from h, 'roda', d.roda_dia is distinct from h,
    'premio', jsonb_build_object('kz', public._bau_kz(vis), 'ouro', public._bau_ouro(vis)), 'premios_roda', public._roda(vis));
end $function$
;

CREATE OR REPLACE FUNCTION public._diario_credita(u uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare d diario_estado%rowtype; h date := public._hoje_mz(); novo int; falta int; usar int; g int; ge int; m jsonb; kz bigint := 0; ouro int := 0; msg text := ''; k int;
begin
  perform public._diario(u);
  select * into d from diario_estado where jogador_id = u for update;
  if d.ultimo = h then return jsonb_build_object('msg','','kz',0,'ouro',0); end if;
  falta := coalesce(h - 1 - d.ultimo, 0);
  g := d.gelos; ge := d.gelos_extra;
  if d.ultimo is null then novo := 1;
  elsif falta <= 0 then novo := d.dias + 1;
  elsif falta <= g + ge then
    usar := falta; novo := d.dias + 1;
    if usar <= g then g := g - usar; else ge := ge - (usar - g); g := 0; end if;
    for k in 1..falta loop insert into diario_dias (jogador_id, dia, tipo) values (u, d.ultimo + k, 'escudo') on conflict do nothing; end loop;
    msg := '🛡️ ' || falta || ' escudo(s) salvaram a tua chama. ';
  else novo := 1; end if;
  select x into m from jsonb_array_elements(public._streak_marcos()) x where (x->>'d')::int = novo;
  if m is not null then
    kz := (m->>'kz')::bigint;
    if not (novo = any (d.marcos_ouro)) then ouro := (m->>'ouro')::int; end if;
    msg := msg || '🔥 ' || novo || ' dias seguidos! Marco: +' || kz || ' MT' || case when ouro > 0 then ' e ' || ouro || ' Rubi' else '' end || '.';
  else msg := msg || '🔥 Chama: ' || novo || ' dia(s) seguido(s)!'; end if;
  insert into diario_dias (jogador_id, dia, tipo) values (u, h, 'feito') on conflict (jogador_id, dia) do update set tipo = 'feito';
  update diario_estado set dias = novo, melhor = greatest(melhor, novo), ultimo = h, cred_dia = h, gelos = g, gelos_extra = ge,
    marcos_ouro = case when ouro > 0 then array_append(marcos_ouro, novo) else marcos_ouro end where jogador_id = u;
  return jsonb_build_object('msg', msg, 'kz', kz, 'ouro', ouro, 'dias', novo, 'marco', m is not null);
end $function$
;

CREATE OR REPLACE FUNCTION public._diario_gelos(u uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare d diario_estado%rowtype; h date := public._hoje_mz(); mes date := date_trunc('month', public._hoje_mz())::date; n int;
begin
  select * into d from diario_estado where jogador_id = u for update; if not found then return; end if;
  if d.gelos_mes is null then
    update diario_estado set gelos_mes = mes, gelos_ref = h where jogador_id = u; return;
  end if;
  if d.gelos_mes < mes then
    update diario_estado set gelos = 0, gelos_mes = mes, gelos_ref = mes - 1 where jogador_id = u;
    select * into d from diario_estado where jogador_id = u;
  end if;
  select count(*) into n from generate_series(d.gelos_ref + 1, h, interval '1 day') g where extract(dow from g) = 0;
  if n > 0 or d.gelos_ref < h then
    update diario_estado set gelos = gelos + coalesce(n,0), gelos_ref = h where jogador_id = u;
  end if;
end $function$
;

CREATE OR REPLACE FUNCTION public._diploma_ok(p_d jsonb, p_cursos text[], p_grau text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
 select exists(select 1 from jsonb_array_elements(coalesce(p_d,'[]'::jsonb)) d where d->>'curso' = any(p_cursos) and public._grau_n(d->>'grau') >= public._grau_n(p_grau)) $function$
;

CREATE OR REPLACE FUNCTION public._efeito_saida(p_de uuid, p_para uuid, p_tipo text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE rid uuid; custo bigint; saldo bigint; nm text;
BEGIN
  custo := 210; IF p_tipo = 'encontro' THEN custo := 360; END IF;
  SELECT kumbu, nome INTO saldo, nm FROM jogadores WHERE id = p_de FOR UPDATE;
  IF saldo < custo THEN RAISE EXCEPTION '% já não tem dinheiro para pagar a saída.', nm; END IF;
  rid := public._rel_garantir(p_de, p_para);
  UPDATE jogadores SET kumbu = kumbu - custo WHERE id = p_de;
  UPDATE jogadores SET solidao = greatest(0, coalesce(solidao,0) - 15) WHERE id IN (p_de, p_para);
  UPDATE relacoes SET nivel = least(100, nivel + CASE WHEN p_tipo = 'encontro' THEN 8 ELSE 6 END),
    romance = CASE WHEN p_tipo = 'encontro' AND romance IS NULL THEN 'paquera' ELSE romance END WHERE id = rid;
END $function$
;

CREATE OR REPLACE FUNCTION public._emp_custo(p_tipo text)
 RETURNS bigint
 LANGUAGE sql
 IMMUTABLE
AS $function$
  SELECT CASE p_tipo
    WHEN 'cantina'       THEN 11000
    WHEN 'salao'         THEN 14000
    WHEN 'loja'          THEN 18000
    WHEN 'candongueiros' THEN 36000
    WHEN 'discoteca'     THEN 57000
    WHEN 'construtora'   THEN 110000
    WHEN 'importadora'   THEN 210000
    WHEN 'petrolifera'   THEN 7100000
    WHEN 'porto'         THEN 36000000
    WHEN 'telecom'       THEN 140000000
    ELSE NULL
  END;
$function$
;

CREATE OR REPLACE FUNCTION public._emp_pede(p_tipo text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  SELECT CASE p_tipo
    WHEN 'petrolifera' THEN 'importadora'
    WHEN 'porto'       THEN 'petrolifera'
    WHEN 'telecom'     THEN 'porto'
    ELSE NULL
  END;
$function$
;

CREATE OR REPLACE FUNCTION public._emp_receita(p_tipo text)
 RETURNS bigint
 LANGUAGE sql
 IMMUTABLE
AS $function$
  SELECT CASE p_tipo
    WHEN 'cantina'       THEN 1400
    WHEN 'salao'         THEN 1800
    WHEN 'loja'          THEN 2100
    WHEN 'candongueiros' THEN 4100
    WHEN 'discoteca'     THEN 6200
    WHEN 'construtora'   THEN 11000
    WHEN 'importadora'   THEN 21000
    WHEN 'petrolifera'   THEN 710000
    WHEN 'porto'         THEN 3600000
    WHEN 'telecom'       THEN 14000000
    ELSE 710
  END;
$function$
;

CREATE OR REPLACE FUNCTION public._emp_req_ok(p_tipo text, p_estudo integer, p_rep integer)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
  SELECT CASE p_tipo
    WHEN 'construtora'  THEN p_estudo >= 1 AND p_rep >= 20
    WHEN 'importadora'  THEN p_estudo >= 2 AND p_rep >= 30
    WHEN 'petrolifera'  THEN p_estudo >= 3 AND p_rep >= 40
    WHEN 'porto'        THEN p_estudo >= 3 AND p_rep >= 50
    WHEN 'telecom'      THEN p_estudo >= 4 AND p_rep >= 60
    ELSE true
  END;
$function$
;

CREATE OR REPLACE FUNCTION public._eventos_cat()
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
AS $function$ select $j$[
 {"id":"transito","ctx":"viagem","meios":["carro","mota"],"peso":10,"e":"👮","titulo":"Polícia de trânsito","texto":"Um agente da Polícia de Trânsito manda-te encostar. «Documentos? A multa é pesada, mas podemos resolver aqui mesmo, patrão.»","opcoes":[{"k":"gasosa","t":"Dar uma gasosa","d":"215 MT · rápido, mas deixa rasto"},{"k":"multa","t":"Pedir a multa oficial","d":"710 MT · legal"},{"k":"recusar","t":"Recusar e discutir","d":"Pode correr bem… ou não"},{"k":"fugir","t":"Arrancar e fugir","d":"Arriscado"}]},
 {"id":"chapa","ctx":"viagem","meios":["candongueiro","autocarro"],"peso":8,"e":"🚐","titulo":"O cobrador do chapa","texto":"O cobrador grita: «Hoje o preço subiu, mano! Ou pagas mais, ou desces aqui.»","opcoes":[{"k":"pagar","t":"Pagar mais","d":"36 MT"},{"k":"discutir","t":"Discutir o preço","d":"50% de hipótese"},{"k":"sair","t":"Descer e ir a pé","d":"−10 energia"}]},
 {"id":"pneu","ctx":"viagem","meios":["carro","mota"],"peso":4,"e":"🛞","titulo":"Pneu furado","texto":"Pum! Pneu furado no meio da estrada. Um rapaz com ferramentas aparece logo.","opcoes":[{"k":"reparar","t":"Pagar a reparação","d":"140 MT"},{"k":"esperar","t":"Mudar tu mesmo","d":"−15 energia"}]},
 {"id":"vendedor","ctx":"rua","peso":8,"e":"🥜","titulo":"Vendedor de rua","texto":"Uma vendedora oferece amendoim torrado e sumo de maçanica: «Experimenta, filho!»","opcoes":[{"k":"comprar","t":"Comprar","d":"36 MT · fome +15"},{"k":"ignorar","t":"Agradecer e seguir","d":""}]},
 {"id":"vizinho","ctx":"rua","peso":6,"e":"🧓","titulo":"Vizinho aflito","texto":"O vizinho Zeca pede: «Mano, empresta-me 71 MT até ao fim do mês, a bomba de água avariou.»","opcoes":[{"k":"emprestar","t":"Emprestar","d":"71 MT · +2 reputação"},{"k":"recusar","t":"Dizer que não","d":""}]},
 {"id":"fiscal","ctx":"rua","peso":6,"e":"🧾","titulo":"Fiscal do município","texto":"Um fiscal pára-te: «Taxa de ocupação do espaço público. São 71 MT… ou resolvemos de outra maneira.»","opcoes":[{"k":"taxa","t":"Pagar a taxa oficial","d":"71 MT · vai para o município"},{"k":"gasosa","t":"Resolver «de outra maneira»","d":"36 MT · deixa rasto"},{"k":"recusar","t":"Recusar","d":"Pode levar multa"}]},
 {"id":"festa","ctx":"rua","peso":5,"e":"🪘","titulo":"Marrabenta na rua","texto":"Há uma festa de bairro: um grupo toca marrabenta e já puxam por ti para dançar.","opcoes":[{"k":"dancar","t":"Dançar","d":"−10 energia · humor +8"},{"k":"ignorar","t":"Só ver","d":""}]},
 {"id":"carteirista","ctx":"rua","peso":5,"e":"🫳","titulo":"Mão no bolso!","texto":"Sentes uma mão no teu bolso no meio da confusão!","opcoes":[{"k":"agarrar","t":"Agarrar o ladrão","d":"60% de hipótese"},{"k":"gritar","t":"Gritar «ladrão!»","d":"Pode assustá-lo"},{"k":"ignorar","t":"Fingir que não viste","d":"Podes perder mais"}]},
 {"id":"agente_bi","ctx":"rua","peso":4,"e":"🪪","titulo":"Agente pede o BI","texto":"Um agente pede-te o BI e depois «um refresco para o calor».","opcoes":[{"k":"refresco","t":"Dar o refresco","d":"71 MT · deixa rasto"},{"k":"documentos","t":"Mostrar os documentos","d":"−5 energia"},{"k":"fugir","t":"Sair dali depressa","d":"Arriscado"}]},
 {"id":"chuva","ctx":"rua","peso":4,"e":"🌧️","titulo":"Chuvada de Maputo","texto":"Cai uma chuvada tropical de repente e a rua enche-se de água.","opcoes":[{"k":"abrigar","t":"Abrigar-te numa banca","d":"−5 energia"},{"k":"moto","t":"Moto-táxi até casa","d":"71 MT"}]},
 {"id":"apagao_edm","ctx":"apagao","peso":10,"e":"🕯️","titulo":"Corte de energia","texto":"A EDM cortou a luz outra vez. Um técnico anda por aí a «resolver ligações»…","opcoes":[{"k":"tecnico","t":"Pagar ao técnico para religar","d":"360 MT · deixa rasto"},{"k":"gato","t":"Fazer uma ligação ilegal (gato)","d":"Arriscado"},{"k":"vela","t":"Comprar velas","d":"36 MT"},{"k":"esperar","t":"Esperar no escuro","d":"Stress +4"}]},
 {"id":"empreiteiro","ctx":"governo","so":"admin","peso":10,"e":"🏗️","titulo":"O empreiteiro","texto":"Um empreiteiro amigo propõe-te a obra de 5.000 MT: «Fica com uma comissão para ti, e ninguém precisa de saber.»","opcoes":[{"k":"comissao","t":"Aceitar a comissão","d":"+1.400 MT · menos obra · rasto"},{"k":"honesto","t":"Concurso limpo","d":"Obra completa · +1 reputação"}]}
]$j$::jsonb $function$
;

CREATE OR REPLACE FUNCTION public._exonerar(p_mun text, p_motivo text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare m municipios%rowtype; a uuid; v bigint;
begin
  select * into m from municipios where id = p_mun;
  a := m.admin; if a is null then return; end if;
  update municipios set admin = null, admin_nome = 'Sem administrador' where id = p_mun;
  update jogadores set cadastro = cadastro + 1, procurado = least(100, procurado + 30), procurado_em = now(),
    reputacao = greatest(0, reputacao - 10), corrupcao = 0 where id = a;
  select kumbu * 30 / 100 into v from jogadores where id = a;
  if coalesce(v,0) > 0 then
    update jogadores set kumbu = kumbu - v where id = a;
    insert into apreensoes (jogador, valor, devolve, advogados) values (a, v, v * 15 / 100, greatest(710, v * 20 / 100));
  end if;
  insert into jornal_noticias (titulo, corpo, categoria, semana, ano)
  values ('Escândalo no município de ' || m.nome, p_motivo || ' O administrador foi exonerado e o caso segue para o Ministério Público.', 'politica',
    extract(week from now())::int, extract(year from now())::int);
  perform _notificar(a, 'mau', '🚨 ' || p_motivo || ' Foste exonerado/a, o Governo apreendeu parte do teu dinheiro e ficaste com cadastro.');
end $function$
;

CREATE OR REPLACE FUNCTION public._filho_meu(p_id bigint)
 RETURNS filhos
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE f filhos%rowtype;
BEGIN
  SELECT * INTO f FROM filhos WHERE id = p_id AND estado = 'vivo' AND (p1 = auth.uid() OR p2 = auth.uid()) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Esse filho não é teu.'; END IF; RETURN f;
END $function$
;

CREATE OR REPLACE FUNCTION public._grau_n(g text)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
AS $function$ select case g when 'licenciatura' then 1 when 'mestrado' then 2 else 0 end $function$
;

CREATE OR REPLACE FUNCTION public._handle_sugerido(p_nome text)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE b text := lower(regexp_replace(translate(coalesce(p_nome,''), 'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ', 'aaaaaeeeeiiiiooooouuuucnAAAAAEEEEIIIIOOOOOUUUUCN'), '[^a-zA-Z0-9]', '', 'g')); h text; i int := 0;
BEGIN
  IF length(b) < 3 THEN b := b || 'mz' || floor(random()*900+100)::int; END IF;
  b := left(b, 16); h := b;
  WHILE EXISTS (SELECT 1 FROM jogadores WHERE lower(handle) = h) LOOP i := i + 1; h := left(b, 16) || floor(random()*9000+1000)::int; EXIT WHEN i > 20; END LOOP;
  RETURN h;
END $function$
;

CREATE OR REPLACE FUNCTION public._hoje_mz()
 RETURNS date
 LANGUAGE sql
 STABLE
AS $function$ SELECT (now() AT TIME ZONE 'Africa/Maputo')::date $function$
;

CREATE OR REPLACE FUNCTION public._hora_maputo()
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$ select extract(hour from now() at time zone 'Africa/Maputo')::int $function$
;

CREATE OR REPLACE FUNCTION public._jogador_handle_auto()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN IF NEW.handle IS NULL THEN NEW.handle := public._handle_sugerido(NEW.nome); END IF; RETURN NEW; END $function$
;

CREATE OR REPLACE FUNCTION public._media_diploma(p_d jsonb, p_cursos text[])
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE
AS $function$
 select max((d->>'nota')::numeric) from jsonb_array_elements(coalesce(p_d,'[]'::jsonb)) d where d->>'curso' = any(p_cursos) and d->>'grau' = 'licenciatura' $function$
;

CREATE OR REPLACE FUNCTION public._mel_preco(m text)
 RETURNS bigint
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case m when 'sim' then 600 when 'sim2' then 2500 when 'sim3' then 7000 when 'memoria' then 1500 when 'camara' then 4000
    when 'estudio' then 9000 when 'dados' then 15000 when 'pelicula' then 300 when 'capa' then 700 else null end $function$
;

CREATE OR REPLACE FUNCTION public._moda_peca(p_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
declare
  m text[]; tier text; i int; ww int; k bigint; nomes text[]; roupas int[]; cores text[]; idx int; n text; r int;
  c1 text; c2 text; preco bigint; po int; tend text; dsc text; n1 int;
  hex constant jsonb := '{"branco":"#f2f2f2","preto":"#1d1d22","azul":"#2b5fd0","vermelho":"#cc2433","verde":"#2e8b57","amarelo":"#f2c200","cinzento":"#8a8f98","castanho":"#7a4b2a","laranja":"#ef7d1a","coral":"#ff6f61","turquesa":"#1fb5ad","lilas":"#a98bd6","vinho":"#6e1230","creme":"#efe3c8","marinho":"#1c2f5c","oliva":"#6b7a2e","rosa":"#ee8fb4","mostarda":"#d4a017","dourado":"#d4af37","prateado":"#c4c9d1","champanhe":"#f1ddb0","esmeralda":"#0e8f5f","safira":"#1b3f9a","rubi":"#b0123a","marfim":"#f6efe0","onix":"#101014","bronze":"#a8693a"}';
begin
  m := regexp_match(p_id, '^(\d{4})w(\d{2})_(popular|centro|luxo)-(\d)$');
  if m is null then return null; end if;
  ww := m[2]::int; tier := m[3]; i := m[4]::int;
  if i > 5 then return null; end if;
  k := abs(hashtext(p_id)::bigint);
  if tier = 'popular' then
    nomes := array['tshirt','camisa','desporto','saia','pano','samakaka','bata','vestido_chita','saia_pano','camisola','camisa_linho','vestido_midi'];
    roupas := array[0,0,0,1,4,4,0,3,1,0,0,3];
    cores := array['branco','preto','azul','vermelho','verde','amarelo','cinzento','castanho','laranja','coral','turquesa','lilas'];
    dsc := 'Roupa do dia a dia, feita no bairro.';
  elsif tier = 'centro' then
    nomes := array['linho','midi','fato','festa','pano_festa','blazer','fato_verao','saia_lapis'];
    roupas := array[0,1,2,3,4,2,2,1];
    cores := array['vinho','creme','marinho','oliva','rosa','mostarda','preto','branco','azul','cinzento'];
    dsc := 'Peça bem cortada, para sair à noite ou ir ao trabalho.';
  else
    nomes := array['alfaiate','gala','cetim','smoking','blazer_seda','plissada','fato_seda','vestido_noite','kaftan','fato_veludo'];
    roupas := array[5,6,6,5,5,1,5,6,6,5];
    cores := array['dourado','prateado','champanhe','esmeralda','safira','rubi','marfim','onix','bronze','vinho'];
    dsc := 'Alta-costura: tecidos nobres e acabamentos à mão.';
  end if;
  n1 := array_length(nomes, 1);
  idx := ((i + ww * 3) % n1) + 1;
  n := nomes[idx]; r := roupas[idx];
  c1 := cores[(k % array_length(cores,1))::int + 1];
  c2 := cores[((k / 7 + 1) % array_length(cores,1))::int + 1];
  tend := case when k % 10 < 6 then 'pequena' when k % 10 < 9 then 'media' else 'grande' end;
  if tier = 'popular' then preco := 250 + (k % 10) * 70;
  elsif tier = 'centro' then preco := 1800 + (k % 12) * 350;
  else preco := 12000 + (k % 10) * 4500; end if;
  if tend = 'grande' then
    dsc := dsc || ' Edição limitada.';
    if tier = 'luxo' then po := 150 + (k % 6)::int * 25; preco := null; else preco := round(preco * 1.8); end if;
  end if;
  return jsonb_build_object('id', p_id, 'nome', initcap(replace(n, '_', ' ')) || ' · ' || c1, 'preco', preco, 'preco_ouro', po,
    'descricao', dsc, 'tendencia', tend,
    'visual', jsonb_build_object('roupa', r, 'camisa', hex->>c1, 'calca', hex->>c2, 'n', jsonb_build_object('p', n, 'c1', c1, 'c2', c2)));
end $function$
;

CREATE OR REPLACE FUNCTION public._moda_semana_ok(p_id text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select (to_date(substr(p_id,1,4) || substr(p_id,6,2), 'IYYYIW')) between (date_trunc('week', now() at time zone 'Africa/Maputo')::date - 7) and date_trunc('week', now() at time zone 'Africa/Maputo')::date
$function$
;

CREATE OR REPLACE FUNCTION public._mun(p_uid uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
AS $function$
  select m.id from jogadores j join municipios m on j.bairro = any(m.bairros) where j.id = p_uid limit 1 $function$
;

CREATE OR REPLACE FUNCTION public._notificar(p_para uuid, p_tipo text, p_texto text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ INSERT INTO notificacoes (jogador_id, tipo, texto) VALUES (p_para, p_tipo, p_texto) $function$
;

CREATE OR REPLACE FUNCTION public._obj_amb()
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
AS $function$ SELECT '[
 {"id":"rico","e":"💰","nome":"Magnata","descricao":"Junta uma fortuna em Maputo.","med":"kumbu","alvos":[50000,200000,1000000,5000000],"verbo":"Acumula (MT)"},
 {"id":"agricultor","e":"🌾","nome":"Agricultor","descricao":"Vive da terra e das colheitas.","med":"colheitas","alvos":[5,25,100,300],"verbo":"Faz colheitas:"},
 {"id":"social","e":"🤝","nome":"Alma da festa","descricao":"Rodeia-te de amigos.","med":"amigos","alvos":[3,10,25,50],"verbo":"Tem amigos:"},
 {"id":"empresario","e":"🏢","nome":"Empresário","descricao":"Constrói um império de negócios.","med":"empresas","alvos":[1,2,3,5],"verbo":"Tem empresas:"},
 {"id":"familia","e":"👨‍👩‍👧","nome":"Família grande","descricao":"Enche a casa de vida.","med":"filhos","alvos":[1,2,3,4],"verbo":"Tem filhos:"}]'::jsonb $function$
;

CREATE OR REPLACE FUNCTION public._obj_conq()
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
AS $function$ SELECT '[
 {"id":"emprego","e":"💼","nome":"Primeiro Emprego","descricao":"Arranja um emprego.","med":"emprego","alvo":1},
 {"id":"casa","e":"🏠","nome":"Primeira Casa","descricao":"Tem a tua casa.","med":"casa","alvo":1},
 {"id":"casado","e":"💍","nome":"Casado/a","descricao":"Casa-te.","med":"casado","alvo":1},
 {"id":"poupado","e":"🪙","nome":"Poupado","descricao":"Junta 100.000 MT.","med":"kumbu","alvo":100000},
 {"id":"milionario","e":"💎","nome":"Milionário","descricao":"Junta 1.000.000 MT.","med":"kumbu","alvo":1000000},
 {"id":"colhedor","e":"🌾","nome":"Colhedor","descricao":"Faz 10 colheitas.","med":"colheitas","alvo":10},
 {"id":"empresario","e":"🏢","nome":"Empresário","descricao":"Cria uma empresa.","med":"empresas","alvo":1},
 {"id":"amigavel","e":"🤝","nome":"Amigável","descricao":"Tem 5 amigos.","med":"amigos","alvo":5},
 {"id":"influencer","e":"⭐","nome":"Influencer","descricao":"Tem 10 seguidores.","med":"seguidores","alvo":10},
 {"id":"pai","e":"👶","nome":"Pai/Mãe","descricao":"Tem um filho.","med":"filhos","alvo":1}]'::jsonb $function$
;

CREATE OR REPLACE FUNCTION public._obj_dados(u uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
END $function$
;

CREATE OR REPLACE FUNCTION public._obj_est(u uuid)
 RETURNS obj_estado
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE e obj_estado%rowtype; h date := public._hoje_mz(); ids text[]; m jsonb;
BEGIN
  INSERT INTO obj_estado (jogador_id) VALUES (u) ON CONFLICT DO NOTHING;
  SELECT * INTO e FROM obj_estado WHERE jogador_id = u FOR UPDATE;
  IF e.dia IS DISTINCT FROM h THEN
    SELECT array_agg(x->>'id') INTO ids FROM (SELECT x FROM jsonb_array_elements(public._obj_tarefas()) x ORDER BY md5(u::text || h::text || (x->>'id')) LIMIT 3) s;
    m := public._obj_med(u);
    UPDATE obj_estado SET dia = h, tarefas = ids, rec = '{}', bonus = false, snap = jsonb_build_object('kumbu', m->'kumbu', 'colheitas', m->'colheitas') WHERE jogador_id = u RETURNING * INTO e;
  END IF;
  RETURN e;
END $function$
;

CREATE OR REPLACE FUNCTION public._obj_med(u uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE j jogadores%rowtype;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = u;
  RETURN jsonb_build_object('kumbu', coalesce(j.kumbu,0), 'colheitas', coalesce(j.colheitas,0), 'emprego', (j.emprego IS NOT NULL)::int, 'casa', (j.casa IS NOT NULL)::int,
    'casado', (j.casado_com IS NOT NULL)::int,
    'empresas', (SELECT count(*) FROM empresas WHERE dono = u),
    'amigos', (SELECT count(*) FROM amigos WHERE (jogador_a = u OR jogador_b = u) AND estado = 'aceite'),
    'seguidores', (SELECT count(*) FROM seguir WHERE alvo = u),
    'filhos', (SELECT count(*) FROM filhos WHERE (p1 = u OR p2 = u) AND estado = 'vivo'));
END $function$
;

CREATE OR REPLACE FUNCTION public._obj_prog(u uuid, tid text, snap jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE j jogadores%rowtype; h date := public._hoje_mz(); m jsonb;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = u;
  IF tid = 'trab' THEN RETURN CASE WHEN j.ultimo_trabalho IS NOT NULL AND (j.ultimo_trabalho AT TIME ZONE 'Africa/Maputo')::date = h THEN 1 ELSE 0 END;
  ELSIF tid = 'inter' THEN RETURN (SELECT count(*) FROM interacoes WHERE de = u AND para <> u AND dia = public.sorte_agora()::date)::int;
  ELSIF tid = 'ganhar' THEN RETURN greatest(0, coalesce(j.kumbu,0) - coalesce((snap->>'kumbu')::bigint, coalesce(j.kumbu,0)))::int;
  ELSIF tid = 'colher' THEN RETURN greatest(0, coalesce(j.colheitas,0) - coalesce((snap->>'colheitas')::int, coalesce(j.colheitas,0)));
  ELSIF tid = 'humor' THEN RETURN (coalesce(j.humor,0) >= 70)::int;
  ELSIF tid = 'comer' THEN RETURN (coalesce(j.fome,0) >= 70)::int;
  END IF; RETURN 0;
END $function$
;

CREATE OR REPLACE FUNCTION public._obj_tarefas()
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
AS $function$ SELECT '[
 {"id":"trab","e":"💼","t":"Vai trabalhar","n":1},{"id":"inter","e":"🤝","t":"Interage com 3 pessoas","n":3},{"id":"ganhar","e":"💰","t":"Ganha 5.000 MT","n":5000},
 {"id":"colher","e":"🌱","t":"Faz 2 colheitas","n":2},{"id":"humor","e":"😊","t":"Fica bem-disposto (humor 70+)","n":1},{"id":"comer","e":"🍽️","t":"Mata a fome (fome 70+)","n":1}]'::jsonb $function$
;

CREATE OR REPLACE FUNCTION public._pagar(p_u uuid, p_custo bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare k bigint;
begin
  select coalesce(kumbu,0) into k from jogadores where id = p_u;
  if k < p_custo then raise exception 'Isso custa % MT e só tens % MT de mula.', p_custo, k; end if;
  update jogadores set kumbu = kumbu - p_custo where id = p_u;
end $function$
;

CREATE OR REPLACE FUNCTION public._pois(l numeric, k integer)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE
AS $function$
  SELECT exp(-l) * power(l, k) / (CASE k WHEN 0 THEN 1 WHEN 1 THEN 1 WHEN 2 THEN 2 WHEN 3 THEN 6 WHEN 4 THEN 24 WHEN 5 THEN 120 WHEN 6 THEN 720 WHEN 7 THEN 5040 ELSE 40320 END) $function$
;

CREATE OR REPLACE FUNCTION public._rastro(p_u uuid, p_pj numeric, p_pm numeric)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
begin
  update jogadores set corrupcao = least(100, corrupcao + p_pj) where id = p_u;
  update municipios set corrupcao = least(100, corrupcao + p_pm) where id = public._mun(p_u);
end $function$
;

CREATE OR REPLACE FUNCTION public._rel_garantir(x uuid, y uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE rid uuid;
BEGIN
  INSERT INTO relacoes (id, a, b, nivel) VALUES (gen_random_uuid(), least(x, y), greatest(x, y), 0) ON CONFLICT (a, b) DO NOTHING;
  SELECT id INTO rid FROM relacoes WHERE a = least(x, y) AND b = greatest(x, y);
  RETURN rid;
END $function$
;

CREATE OR REPLACE FUNCTION public._ret(p_uid uuid, p_msg text, p_tipo text DEFAULT 'bom'::text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
AS $function$
  select jsonb_build_object('ok', true, 'msg', p_msg, 'tipo', p_tipo, 'jogador', to_jsonb(j)) from jogadores j where j.id = p_uid $function$
;

CREATE OR REPLACE FUNCTION public._roda()
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
AS $function$ select public._roda(0) $function$
;

CREATE OR REPLACE FUNCTION public._roda(d integer)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
AS $function$ with b as (select (30 + 4 * least(greatest(d,1),30))::int as k, (1 + least(greatest(d,1) / 14, 4))::int as r)
   select jsonb_build_array(
     jsonb_build_object('e','💰','kz',k),
     jsonb_build_object('e','💰','kz',k*2),
     jsonb_build_object('e','⚡','energia',100),
     jsonb_build_object('e','😊','humor',100),
     jsonb_build_object('e','🍽️','fome',100),
     jsonb_build_object('e','💰','kz',k*4),
     jsonb_build_object('e','🏆','ouro',r),
     jsonb_build_object('e','💰','kz',k*8)) from b $function$
;

CREATE OR REPLACE FUNCTION public._sem_luz(p_uid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
AS $function$
 select coalesce((select m.sem_luz from municipios m where m.id = public._mun(p_uid)), false) and not coalesce((select j.luz_ate > now() from jogadores j where j.id = p_uid), false) $function$
;

CREATE OR REPLACE FUNCTION public._sentenciar(p_u uuid, p_horas numeric)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
begin
  update jogadores set preso_ate = now() + make_interval(secs => (p_horas * 3600)::double precision), detencao = null,
    cadastro = cadastro + 1, procurado = 0, procurado_em = now(), reputacao = greatest(0, reputacao - 3), bom_comp = 40, precaria_usada = false
  where id = p_u;
end $function$
;

CREATE OR REPLACE FUNCTION public._sms_npc(p_u uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare k bigint; v bigint; t int; txt text; rem text;
begin
  if exists (select 1 from sms where jogador_id = p_u and estado = 'novo') then return; end if;
  if exists (select 1 from sms where jogador_id = p_u and criado_em > now() - interval '3 hours') then return; end if;
  if random() > 0.12 then return; end if;
  select coalesce(kumbu,0) into k from jogadores where id = p_u;
  v := greatest(36, least(570, (k / 12 / 10) * 10));
  t := 1 + floor(random() * 4)::int;
  if t = 1 then rem := 'M-Mula'; txt := 'Recebeste 3.500 MT por engano! Devolve ' || v || ' MT de taxa para desbloquear o saldo.';
  elsif t = 2 then rem := 'Promo Tcheca'; txt := 'PARABÉNS! Ganhaste um telemóvel novo. Paga a taxa de entrega de ' || v || ' MT.';
  elsif t = 3 then rem := 'Mola-Pay'; txt := 'A tua conta Mola-Pay foi bloqueada. Envia ' || v || ' MT para a desbloquear hoje.';
  else rem := 'Primo Zé'; txt := 'Mano, perdi a carteira e estou sem nada! Manda-me ' || v || ' MT urgente, depois devolvo.'; end if;
  insert into sms (jogador_id, remetente, texto, estado, tipo, valor) values (p_u, rem, txt, 'novo', 'burla', v);
  perform _notificar(p_u, 'info', '💬 Nova mensagem de ' || rem);
end $function$
;

CREATE OR REPLACE FUNCTION public._streak_marcos()
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
AS $function$ select '[
 {"d":3,"kz":500,"ouro":0},{"d":7,"kz":1000,"ouro":1},{"d":14,"kz":1800,"ouro":2},{"d":30,"kz":3500,"ouro":3},
 {"d":60,"kz":7000,"ouro":5},{"d":100,"kz":14000,"ouro":10},{"d":200,"kz":30000,"ouro":15},{"d":365,"kz":60000,"ouro":30}]'::jsonb $function$
;

CREATE OR REPLACE FUNCTION public._tel_acidente()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
declare f numeric := 1; m text[] := coalesce(new.tel_melhorias, '{}');
begin
  if 'capa' = any(m) then f := f * 0.4; end if;
  if 'pelicula' = any(m) then f := f * 0.6; end if;
  if new.tel_ecra < 3 and ((new.bairro is distinct from old.bairro and random() < 0.015 * f) or (new.preso_ate is not null and (old.preso_ate is null or new.preso_ate > old.preso_ate) and random() < 0.3 * f)) then
    new.tel_ecra := least(3, new.tel_ecra + 1);
  end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public._tel_imperial_defaults()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if new.tel_tier = 'imperial' and old.tel_tier is distinct from 'imperial' then
    new.tel_custom := coalesce(new.tel_custom,'{}'::jsonb) || jsonb_build_object('papel','platina','icones','platina');
  end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public._tel_preco(t text)
 RETURNS bigint
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case t when 'budget' then 800 when 'okay' then 3500 when 'good' then 12000 when 'flagship' then 35000 else null end $function$
;

CREATE OR REPLACE FUNCTION public._tel_preco_ouro(t text)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
AS $function$ select case t when 'imperial' then 150 else null end $function$
;

CREATE OR REPLACE FUNCTION public._tel_rank(t text)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case t when 'budget' then 1 when 'okay' then 2 when 'good' then 3 when 'flagship' then 4 when 'imperial' then 5 else 0 end $function$
;

CREATE OR REPLACE FUNCTION public._tel_tier_de(p_tier text, p_classe text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select coalesce(p_tier, case p_classe when 'musseque' then 'budget' when 'rica' then 'good' else 'okay' end) $function$
;

CREATE OR REPLACE FUNCTION public._tel_venda(t text, ecra integer)
 RETURNS bigint
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case when t = 'imperial' then 0::bigint
    else greatest(0, round(public._tel_preco(t) * 0.5 * (1 - 0.2 * least(greatest(coalesce(ecra,0),0),3))))::bigint end $function$
;

CREATE OR REPLACE FUNCTION public._univ_cfg(p text)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
AS $function$
 select (case p
 when 'uem' then '{"bairro":"alto_mae","mult":1.0,"publica":true}'
 when 'upe' then '{"bairro":"maxaquene","mult":1.1,"publica":true}'
 when 'isaf' then '{"bairro":"baixa","mult":1.2,"publica":true}'
 when 'ustm' then '{"bairro":"costa_do_sol","mult":1.4,"publica":false}'
 when 'uor' then '{"bairro":"bairro_central","mult":1.6,"publica":false}'
 when 'isptec' then '{"bairro":"sommerschield","mult":2.0,"publica":false}' end)::jsonb $function$
;

CREATE OR REPLACE FUNCTION public.acabamentos_do_lar()
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
AS $function$
  select '{}'::jsonb;
$function$
;

CREATE OR REPLACE FUNCTION public.aceitar_amigo(p_outro uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  UPDATE amigos SET estado = 'aceite'
  WHERE jogador_a = p_outro AND jogador_b = uid_me AND estado = 'pendente';
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'pedido_nao_encontrado'); END IF;
  INSERT INTO notificacoes (jogador_id, tipo, texto, origem_id)
  VALUES (p_outro, 'amizade', jj.nome || ' aceitou o teu pedido de amizade!', uid_me);
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '✅ Amizade aceite!', 'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.aceitar_morar(p_sim boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); j jogadores%rowtype; h jogadores%rowtype;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  SELECT * INTO j FROM jogadores WHERE id = v_uid FOR UPDATE;
  IF j.lar_convite IS NULL THEN RETURN jsonb_build_object('ok', true, 'jogador', public.jogador_json(v_uid)); END IF;
  SELECT * INTO h FROM jogadores WHERE id = j.lar_convite;
  UPDATE jogadores SET lar_convite = NULL, lar_convite_em = NULL WHERE id = v_uid;
  IF NOT p_sim THEN
    IF h.id IS NOT NULL THEN PERFORM public._notificar(h.id, 'info', '🏠 ' || j.nome || ' recusou o convite para morar contigo.'); END IF;
    RETURN jsonb_build_object('ok', true, 'tipo', 'info', 'msg', 'Convite recusado.', 'jogador', public.jogador_json(v_uid));
  END IF;
  IF h.id IS NULL OR h.casa IS NULL THEN RAISE EXCEPTION 'Essa casa já não está disponível.'; END IF;
  PERFORM public._casa_sair(v_uid);
  UPDATE jogadores SET lar = h.id::text WHERE id = v_uid;
  PERFORM public._notificar(h.id, 'bom', '🏠 ' || j.nome || ' mudou-se para a tua casa.');
  RETURN jsonb_build_object('ok', true, 'tipo', 'bom', 'msg', '🏠 Mudaste-te para a casa de ' || h.nome || '.', 'jogador', public.jogador_json(v_uid));
END $function$
;

CREATE OR REPLACE FUNCTION public.adicionar_amigo(p_outro uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  IF p_outro = uid_me THEN RETURN jsonb_build_object('erro', 'nao_podes_adicionar_a_ti'); END IF;
  IF NOT EXISTS (SELECT 1 FROM jogadores WHERE id = p_outro) THEN
    RETURN jsonb_build_object('erro', 'jogador_nao_encontrado');
  END IF;
  INSERT INTO amigos (jogador_a, jogador_b, estado)
  VALUES (uid_me, p_outro, 'pendente')
  ON CONFLICT (jogador_a, jogador_b) DO NOTHING;
  INSERT INTO notificacoes (jogador_id, tipo, texto, origem_id)
  VALUES (p_outro, 'amizade', jj.nome || ' quer ser teu amigo.', uid_me);
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '🤝 Pedido de amizade enviado!', 'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.adotar(p_nome text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); me jogadores%rowtype; idade int := floor(random() * 11); nm text := left(btrim(coalesce(p_nome,'')), 20); par uuid; gpar int;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  IF char_length(nm) < 2 THEN RAISE EXCEPTION 'Escreve um nome.'; END IF;
  SELECT * INTO me FROM jogadores WHERE id = u FOR UPDATE;
  IF me.casa IS NULL AND me.lar IS NULL THEN RAISE EXCEPTION 'Precisas de casa para adotar.'; END IF;
  IF me.adocao_ate IS NOT NULL AND me.adocao_ate > now() THEN RAISE EXCEPTION 'Entregaste uma criança para adoção: só podes voltar a adotar a partir de %.', to_char(me.adocao_ate AT TIME ZONE 'Africa/Maputo', 'DD/MM/YYYY'); END IF;
  IF me.kumbu < 2100 THEN RAISE EXCEPTION 'Adotar custa 2.100 MT.'; END IF;
  par := me.casado_com; IF par IS NOT NULL THEN SELECT geracao INTO gpar FROM jogadores WHERE id = par; END IF;
  UPDATE jogadores SET kumbu = kumbu - 2100 WHERE id = u RETURNING * INTO me;
  INSERT INTO filhos (nome, sexo, p1, p2, g1, g2, bairro, nascido_em, adotado, aparencia)
    VALUES (nm, CASE WHEN random() < .5 THEN 'menino' ELSE 'menina' END, u, par, me.geracao, coalesce(gpar, 1), me.bairro, now() - make_interval(days => idade * 7), true,
      jsonb_build_object('pele', floor(random()*5)::int + 1, 'corCabelo', floor(random()*3)::int));
  RETURN jsonb_build_object('ok', true, 'msg', '🧸 ' || nm || ' chegou à tua família! Tem ' || idade || ' ano(s).', 'tipo', 'bom', 'jogador', to_jsonb(me));
END $function$
;

CREATE OR REPLACE FUNCTION public.alimentar_animal(p_animal_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  an     animais%rowtype;
  custo  bigint := 71;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  SELECT * INTO an FROM animais WHERE id = p_animal_id AND jogador_id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'animal_nao_encontrado'); END IF;
  IF COALESCE(jj.kumbu, 0) < custo THEN RETURN jsonb_build_object('erro', 'sem_dinheiro'); END IF;
  UPDATE jogadores SET kumbu = kumbu - custo WHERE id = uid_me;
  UPDATE animais 
  SET fome = LEAST(100, fome + 40),
      saude = LEAST(100, saude + 5)
  WHERE id = p_animal_id;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '🍖 ' || an.nome || ' foi alimentado! -' || custo || ' MT.',
    'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.alimentar_bebe()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  custo  bigint := 140;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  IF NOT COALESCE(jj.bebe, false) THEN RETURN jsonb_build_object('erro', 'sem_bebe'); END IF;
  IF COALESCE(jj.kumbu, 0) < custo THEN RETURN jsonb_build_object('erro', 'sem_dinheiro'); END IF;
  UPDATE jogadores
  SET kumbu = kumbu - custo,
      bebe_fome = LEAST(100, COALESCE(bebe_fome,0) + 40)
  WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '🍼 ' || jj.bebe_nome || ' foi alimentado!',
    'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.amigos_salas()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE resultado jsonb;
BEGIN
  SELECT jsonb_agg(jsonb_build_object('id', jj.id, 'nome', jj.nome, 'bairro', jj.bairro, 'sala', jj.sala))
  INTO resultado
  FROM seguir s
  JOIN jogadores jj ON jj.id = s.alvo
  WHERE s.quem = auth.uid()
    AND jj.online_em > now() - interval '10 minutes'
  LIMIT 20;
  RETURN COALESCE(resultado, '[]'::jsonb);
END; $function$
;

CREATE OR REPLACE FUNCTION public.animais_ver()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  result jsonb;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id',          a.id,
      'nome',        a.nome,
      'tipo',        a.tipo,
      'fome',        a.fome,
      'felicidade',  a.felicidade,
      'saude',       a.saude,
      'comprado_em', a.comprado_em
    ) ORDER BY a.comprado_em
  ) INTO result
  FROM animais a
  WHERE a.jogador_id = uid_me;

  RETURN jsonb_build_object('animais', COALESCE(result, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.animal(p_acao text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  j      jogadores%rowtype;
  jj     jogadores%rowtype;
  agora  timestamptz := now();
  hoje   date := (agora AT TIME ZONE 'Africa/Maputo')::date;
  ganho  bigint;
  msg    text;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_personagem'); END IF;

  IF p_acao = 'mimar' THEN
    -- check cooldown: 3 hours
    IF j.mimo_em IS NOT NULL AND agora - j.mimo_em < interval '3 hours' THEN
      RETURN jsonb_build_object('erro', 'ainda_nao', 'msg', 'Os teus animais precisam de descanso. Tenta daqui a pouco.');
    END IF;
    -- need an animal
    IF NOT ('cao' = ANY(COALESCE(j.itens,'{}')) OR 'gato' = ANY(COALESCE(j.itens,'{}'))
         OR 'papagaio' = ANY(COALESCE(j.itens,'{}')) OR 'cavalo_branco' = ANY(COALESCE(j.itens,'{}'))) THEN
      RETURN jsonb_build_object('erro', 'sem_animal');
    END IF;
    UPDATE jogadores SET
      humor = LEAST(100, humor + 8),
      solidao = GREATEST(0, solidao - 10),
      mimo_em = agora
    WHERE id = uid_me;
    SELECT * INTO jj FROM jogadores WHERE id = uid_me;
    RETURN jsonb_build_object('ok', true, 'msg', '🐾 Demos mimos! Humor +8.', 'tipo', 'bom', 'jogador', to_jsonb(jj));

  ELSIF p_acao = 'ovos' THEN
    IF NOT ('galinhas' = ANY(COALESCE(j.itens,'{}'))) THEN
      RETURN jsonb_build_object('erro', 'sem_galinhas');
    END IF;
    -- check daily limit
    IF j.ovos_dia = hoje THEN
      RETURN jsonb_build_object('erro', 'ja_apanhou', 'msg', 'Já apanhaste os ovos hoje. Volta amanhã!');
    END IF;
    ganho := 140 + floor(random() * 140)::bigint; -- 140–290 MT
    UPDATE jogadores SET kumbu = kumbu + ganho, ovos_dia = hoje WHERE id = uid_me;
    SELECT * INTO jj FROM jogadores WHERE id = uid_me;
    RETURN jsonb_build_object('ok', true, 'msg', '🥚 Apanhaste os ovos: +' || ganho || ' MT!', 'tipo', 'bom', 'jogador', to_jsonb(jj));

  ELSE
    RETURN jsonb_build_object('erro', 'acao_invalida');
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.animal(p_tipo text, p_nome text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  custo  bigint;
  an_id  uuid;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  custo := CASE p_tipo
    WHEN 'peixe'    THEN 360
    WHEN 'papagaio' THEN 1100
    WHEN 'gato'     THEN 1800
    WHEN 'cao'      THEN 3600
    ELSE NULL
  END;
  IF custo IS NULL THEN RETURN jsonb_build_object('erro', 'tipo_invalido'); END IF;
  IF COALESCE(jj.kumbu, 0) < custo THEN RETURN jsonb_build_object('erro', 'sem_dinheiro'); END IF;
  -- Verificar limite: máximo 2 animais
  IF (SELECT COUNT(*) FROM animais WHERE jogador_id = uid_me) >= 2 THEN
    RETURN jsonb_build_object('erro', 'limite_animais', 'msg', 'Já tens 2 animais de estimação!');
  END IF;
  UPDATE jogadores SET kumbu = kumbu - custo WHERE id = uid_me;
  INSERT INTO animais (jogador_id, nome, tipo) VALUES (uid_me, p_nome, p_tipo) RETURNING id INTO an_id;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '🐾 Compraste um ' || p_tipo || ' chamado ' || p_nome || '!',
    'tipo', 'bom', 'animal_id', an_id, 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.animal_alimentar(p_animal_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  custo  bigint := 14;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  IF jj.kumbu < custo THEN RETURN jsonb_build_object('erro', 'sem_kumbu'); END IF;

  UPDATE animais SET fome = LEAST(100, fome + 30)
  WHERE id = p_animal_id AND jogador_id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'animal_nao_encontrado'); END IF;

  UPDATE jogadores SET kumbu = kumbu - custo WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;

  RETURN jsonb_build_object('ok', true, 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.animal_brincar(p_animal_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  IF jj.energia < 5 THEN RETURN jsonb_build_object('erro', 'sem_energia'); END IF;

  UPDATE animais SET felicidade = LEAST(100, felicidade + 20)
  WHERE id = p_animal_id AND jogador_id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'animal_nao_encontrado'); END IF;

  UPDATE jogadores SET energia = energia - 5, humor = LEAST(100, humor + 5) WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;

  RETURN jsonb_build_object('ok', true, 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.animal_comprar(p_tipo text, p_nome text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  custo  bigint;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;

  CASE p_tipo
    WHEN 'galinha' THEN custo := 36;
    WHEN 'cabra'   THEN custo := 140;
    WHEN 'cao'     THEN custo := 360;
    WHEN 'gato'    THEN custo := 210;
    WHEN 'papagaio'THEN custo := 570;
    ELSE RETURN jsonb_build_object('erro', 'tipo_invalido');
  END CASE;

  IF jj.kumbu < custo THEN RETURN jsonb_build_object('erro', 'sem_kumbu'); END IF;
  IF (SELECT COUNT(*) FROM animais WHERE jogador_id = uid_me) >= 5 THEN
    RETURN jsonb_build_object('erro', 'animais_cheios');
  END IF;

  UPDATE jogadores SET kumbu = kumbu - custo WHERE id = uid_me;

  INSERT INTO animais (jogador_id, nome, tipo, fome, felicidade, saude)
  VALUES (uid_me, trim(p_nome), p_tipo, 50, 50, 100);

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;

  RETURN jsonb_build_object('ok', true, 'tipo', p_tipo, 'nome', p_nome, 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.anunciar_imovel(p_prop bigint, p_renda bigint DEFAULT NULL::bigint, p_preco bigint DEFAULT NULL::bigint, p_npc boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); pr propriedades%rowtype; c casas%rowtype; j jogadores%rowtype; v_base bigint; v_lo bigint; v_hi bigint;
        n_renda bigint; n_npc boolean; n_venda boolean := false; n_preco bigint := NULL; v_msg text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  SELECT * INTO pr FROM propriedades WHERE id = p_prop AND dono = v_uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Esse imóvel não é teu.'; END IF;
  SELECT * INTO c FROM casas WHERE id = pr.casa;
  SELECT * INTO j FROM jogadores WHERE id = v_uid;
  IF j.propriedade = pr.id AND (p_renda IS NOT NULL OR p_preco IS NOT NULL OR p_npc) THEN RAISE EXCEPTION 'Moras aqui. Muda-te primeiro para a pores no mercado.'; END IF;
  n_renda := pr.renda; n_npc := pr.npc;
  IF p_npc THEN
    IF pr.inquilino IS NOT NULL THEN RAISE EXCEPTION 'Tem um jogador a viver lá. Espera que saia.'; END IF;
    n_renda := GREATEST(floor(c.renda * 0.4)::bigint, 21); n_npc := true;
    v_msg := '🧑 Casa arrendada a qualquer pessoa: ' || n_renda || ' MT por dia.';
  ELSIF p_renda IS NOT NULL THEN
    IF pr.inquilino IS NOT NULL THEN
      v_msg := 'Já tem inquilino: a renda mantém-se em ' || pr.renda || ' MT/dia.';
    ELSE
      v_lo := CASE WHEN c.renda > 0 THEN c.renda / 2 ELSE 36 END; v_hi := CASE WHEN c.renda > 0 THEN c.renda * 3 ELSE 3600 END;
      IF p_renda < v_lo OR p_renda > v_hi THEN RAISE EXCEPTION 'A renda tem de ficar entre % e % MT por dia.', v_lo, v_hi; END IF;
      n_renda := p_renda; n_npc := false;
      v_msg := '🪧 Para arrendar a ' || p_renda || ' MT por dia.';
    END IF;
  ELSIF pr.inquilino IS NULL THEN
    n_renda := NULL; n_npc := false;
  END IF;
  IF p_preco IS NOT NULL THEN
    IF c.preco_ouro IS NOT NULL THEN RAISE EXCEPTION 'As casas VIP não se vendem.'; END IF;
    v_base := c.renda * 60; v_lo := v_base / 2; v_hi := v_base * 5;
    IF p_preco < v_lo OR p_preco > v_hi THEN RAISE EXCEPTION 'O preço tem de ficar entre % e % MT.', v_lo, v_hi; END IF;
    n_venda := true; n_preco := p_preco;
    v_msg := '🪧 À venda por ' || p_preco || ' MT.';
  END IF;
  UPDATE propriedades SET renda = n_renda, npc = n_npc, a_venda = n_venda, preco_venda = n_preco WHERE id = pr.id;
  RETURN jsonb_build_object('ok', true, 'tipo', 'info', 'msg', COALESCE(v_msg, '✋ Tirada do mercado.'), 'jogador', public.jogador_json(v_uid));
END $function$
;

CREATE OR REPLACE FUNCTION public.apagar_conta(p_nome text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_nome text;
  f record;
begin
  if v_uid is null then raise exception 'Sessão inválida. Entra de novo.'; end if;
  select nome into v_nome from public.jogadores where id = v_uid;
  if v_nome is null then raise exception 'Não encontrei a tua conta.'; end if;
  if lower(coalesce(p_nome, '')) <> lower(v_nome) then raise exception 'Escreve o teu nome de jogador para confirmar.'; end if;

  -- referências sem cascata: anula-se (se a coluna aceitar) ou apaga-se a linha
  for f in
    select c.conrelid::regclass::text as tabela, a.attname as col, a.attnotnull as obrigatoria
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.confrelid = 'public.jogadores'::regclass and c.confdeltype in ('a', 'r') and array_length(c.conkey, 1) = 1
  loop
    if f.tabela = 'jogadores' then
      execute format('update public.jogadores set %I = null where %I = $1 and id <> $1', f.col, f.col) using v_uid;
    elsif f.obrigatoria then
      execute format('delete from %s where %I = $1', f.tabela, f.col) using v_uid;
    else
      execute format('update %s set %I = null where %I = $1', f.tabela, f.col, f.col) using v_uid;
    end if;
  end loop;

  delete from public.jogadores where id = v_uid;
  delete from auth.users where id = v_uid;
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION public.apagar_post(p_post bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  DELETE FROM posts WHERE id = p_post AND autor = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Só podes apagar os teus posts.'; END IF;
  RETURN jsonb_build_object('ok', true);
END $function$
;

CREATE OR REPLACE FUNCTION public.aparelho_cheio(p_disp text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce((select count(*) from public.dispositivos where disp = p_disp), 0) >= 3
$function$
;

CREATE OR REPLACE FUNCTION public.apostar(p_jogo integer, p_escolha text, p_valor bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  uid_me     uuid := auth.uid();
  j          jogadores%rowtype;
  g          jogos_liga%rowtype;
  v_odd      numeric;
  v_limite   bigint := 36000;
  v_hoje     bigint;
  v_inicio_dia timestamptz;
BEGIN
  IF uid_me IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  SELECT * INTO j FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ainda não tens personagem.'; END IF;
  IF j.comprou_kz THEN RAISE EXCEPTION 'Os jogos a dinheiro estão fechados para ti.'; END IF;

  PERFORM public.sorte_processar();
  SELECT * INTO g FROM jogos_liga WHERE id = p_jogo;
  IF NOT FOUND THEN RAISE EXCEPTION 'Esse jogo não existe.'; END IF;
  IF g.resultado IS NOT NULL OR NOT g.aberto OR g.data + g.hora <= public.sorte_agora() THEN
    RAISE EXCEPTION 'As apostas deste jogo já fecharam.';
  END IF;

  IF p_escolha = '1' THEN v_odd := g.odd1;
  ELSIF p_escolha = 'X' THEN v_odd := g.oddx;
  ELSIF p_escolha = '2' THEN v_odd := g.odd2;
  ELSE RAISE EXCEPTION 'Escolha inválida.'; END IF;

  IF p_valor IS NULL OR p_valor < 71 THEN RAISE EXCEPTION 'A aposta mínima é 71 MT.'; END IF;

  v_inicio_dia := public.sorte_agora()::date::timestamp AT TIME ZONE 'Africa/Maputo';
  SELECT COALESCE(sum(valor), 0) INTO v_hoje FROM apostas WHERE jogador_id = uid_me AND criado_em >= v_inicio_dia;
  IF v_hoje + p_valor > v_limite THEN RAISE EXCEPTION 'Passavas o limite de 36.000 MT em apostas por dia.'; END IF;

  UPDATE jogadores SET kumbu = kumbu - p_valor WHERE id = uid_me AND kumbu >= p_valor;
  IF NOT FOUND THEN RAISE EXCEPTION 'Não tens dinheiro para apostar % MT.', p_valor; END IF;

  INSERT INTO apostas (jogador_id, jogo_id, escolha, odd, valor, premio) VALUES (uid_me, p_jogo, p_escolha, v_odd, p_valor, NULL);

  RETURN jsonb_build_object('ok', true,
    'msg', '⚽ Apostaste ' || p_valor || ' MT em ' || p_escolha || ' @ ' || v_odd || '. O resultado sai às ' || to_char(g.hora, 'HH24:MI') || '. Boa sorte!',
    'tipo', 'neutro', 'odd', v_odd,
    'jogador', (SELECT to_jsonb(jj) FROM jogadores jj WHERE id = uid_me));
END $function$
;

CREATE OR REPLACE FUNCTION public.apostas_ver()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me   uuid := auth.uid();
  abertas  jsonb;
  fechadas jsonb;
BEGIN
  -- Apostas ainda abertas (jogo sem resultado)
  SELECT jsonb_agg(
    jsonb_build_object(
      'id',       a.id,
      'jogo_id',  a.jogo_id,
      'casa',     g.casa,
      'fora',     g.fora,
      'escolha',  a.escolha,
      'odd',      a.odd,
      'valor',    a.valor,
      'hora',     g.hora,
      'data',     g.data
    ) ORDER BY a.criado_em DESC
  ) INTO abertas
  FROM apostas a
  JOIN jogos_liga g ON g.id = a.jogo_id
  WHERE a.jogador_id = uid_me AND a.premio IS NULL;

  -- Apostas encerradas (últimos 7 dias)
  SELECT jsonb_agg(
    jsonb_build_object(
      'id',         a.id,
      'jogo_id',    a.jogo_id,
      'casa',       g.casa,
      'fora',       g.fora,
      'escolha',    a.escolha,
      'odd',        a.odd,
      'valor',      a.valor,
      'premio',     a.premio,
      'resultado',  g.resultado,
      'ganhou',     (a.premio > 0),
      'criado_em',  a.criado_em
    ) ORDER BY a.criado_em DESC
  ) INTO fechadas
  FROM apostas a
  JOIN jogos_liga g ON g.id = a.jogo_id
  WHERE a.jogador_id = uid_me
    AND a.premio IS NOT NULL
    AND a.criado_em >= now() - interval '7 days';

  RETURN jsonb_build_object(
    'abertas',  COALESCE(abertas,  '[]'::jsonb),
    'fechadas', COALESCE(fechadas, '[]'::jsonb)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.apreensao_decidir(p_id bigint, p_escolha text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare u uuid := auth.uid(); a apreensoes%rowtype; j jogadores%rowtype;
begin
  select * into a from apreensoes where id = p_id and jogador = u and not resolvida for update;
  if not found then raise exception 'Esse processo já foi decidido.'; end if;
  if p_escolha = 'acordo' then
    update jogadores set kumbu = kumbu + a.devolve where id = u; update apreensoes set resolvida = true where id = a.id;
    return _ret(u, '🏛️ Aceitaste o acordo: recebeste ' || a.devolve || ' MT de volta.', 'neutro');
  elsif p_escolha = 'tribunal' then
    select * into j from jogadores where id = u for update;
    if coalesce(j.kumbu,0) < a.advogados then raise exception 'Os advogados custam % MT e só tens % MT de mula.', a.advogados, coalesce(j.kumbu,0); end if;
    update jogadores set kumbu = kumbu - a.advogados where id = u; update apreensoes set resolvida = true where id = a.id;
    if random() < 0.4 then
      update jogadores set kumbu = kumbu + a.valor where id = u;
      return _ret(u, '⚖️ Ganhaste em tribunal: o Governo devolveu tudo (' || a.valor || ' MT).', 'bom');
    end if;
    return _ret(u, '⚖️ Perdeste em tribunal e ainda pagaste os advogados.', 'mau');
  end if;
  raise exception 'Escolha inválida.';
end $function$
;

CREATE OR REPLACE FUNCTION public.apreensao_pendente()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
AS $function$
  select coalesce((select jsonb_build_object('id', id, 'valor', valor, 'devolve', devolve, 'advogados', advogados)
    from apreensoes where jogador = auth.uid() and not resolvida order by id desc limit 1), '{}'::jsonb) $function$
;

CREATE OR REPLACE FUNCTION public.arranque()
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ select public.estado() $function$
;

CREATE OR REPLACE FUNCTION public.arranque_tudo(p_disp text DEFAULT NULL::text, p_ua text DEFAULT NULL::text, p_sessao text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_r jsonb;
begin
  v_r := public.estado();
  perform public.registar_dispositivo(p_disp, p_ua);
  perform public.reclamar_sessao(p_sessao);
  return v_r;
end $function$
;

CREATE OR REPLACE FUNCTION public.arrendar(p_casa text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); j jogadores%rowtype; c casas%rowtype; v_nb text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  SELECT * INTO c FROM casas WHERE id = p_casa;
  IF NOT FOUND THEN RAISE EXCEPTION 'Essa casa não existe.'; END IF;
  IF c.preco_ouro IS NOT NULL OR c.renda <= 0 THEN RAISE EXCEPTION 'Esta casa não se arrenda à imobiliária.'; END IF;
  SELECT * INTO j FROM jogadores WHERE id = v_uid FOR UPDATE;
  IF j.bairro IS DISTINCT FROM c.bairro THEN
    SELECT nome INTO v_nb FROM bairros WHERE id = c.bairro;
    RAISE EXCEPTION 'Essa casa fica em %. Vai até lá primeiro.', COALESCE(v_nb, c.bairro);
  END IF;
  IF COALESCE(j.kumbu, 0) < c.renda THEN RAISE EXCEPTION 'Não tens mula suficiente: o primeiro dia custa % MT.', c.renda; END IF;
  PERFORM public._casa_sair(v_uid);
  UPDATE jogadores SET kumbu = kumbu - c.renda, casa = c.id, propriedade = NULL, lar = NULL,
         renda_agencia_dia = public.sorte_agora()::date WHERE id = v_uid;
  RETURN jsonb_build_object('ok', true, 'tipo', 'bom', 'msg', '🏠 Arrendaste ' || c.nome || ' (' || c.renda || ' MT/dia).', 'jogador', public.jogador_json(v_uid));
END $function$
;

CREATE OR REPLACE FUNCTION public.arrendar_imovel(p_prop bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); pr propriedades%rowtype; j jogadores%rowtype; c casas%rowtype; v_nb text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  SELECT * INTO pr FROM propriedades WHERE id = p_prop FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Esse imóvel já não existe.'; END IF;
  IF pr.dono = v_uid THEN RAISE EXCEPTION 'Esta casa é tua.'; END IF;
  IF pr.renda IS NULL OR pr.npc OR pr.inquilino IS NOT NULL THEN RAISE EXCEPTION 'Esta casa já não está para arrendar.'; END IF;
  SELECT * INTO j FROM jogadores WHERE id = v_uid FOR UPDATE;
  IF j.bairro IS DISTINCT FROM pr.bairro THEN
    SELECT nome INTO v_nb FROM bairros WHERE id = pr.bairro;
    RAISE EXCEPTION 'Essa casa fica em %. Vai até lá primeiro.', COALESCE(v_nb, pr.bairro);
  END IF;
  IF COALESCE(j.kumbu, 0) < pr.renda THEN RAISE EXCEPTION 'Não tens mula suficiente: o primeiro dia custa % MT.', pr.renda; END IF;
  SELECT * INTO c FROM casas WHERE id = pr.casa;
  PERFORM public._casa_sair(v_uid);
  UPDATE jogadores SET kumbu = kumbu - pr.renda WHERE id = v_uid;
  UPDATE jogadores SET kumbu = kumbu + pr.renda WHERE id = pr.dono;
  UPDATE propriedades SET inquilino = v_uid, arrendado_em = now(), renda_ate = public.sorte_agora()::date WHERE id = pr.id;
  UPDATE jogadores SET casa = pr.casa, propriedade = pr.id, renda_paga_ate = now(), lar = NULL WHERE id = v_uid;
  PERFORM public._notificar(pr.dono, 'bom', '🔑 ' || j.nome || ' arrendou ' || c.nome || ': ' || pr.renda || ' MT por dia.');
  RETURN jsonb_build_object('ok', true, 'tipo', 'bom', 'msg', '🏠 Arrendaste ' || c.nome || ' a ' || pr.renda || ' MT por dia.', 'jogador', public.jogador_json(v_uid));
END $function$
;

CREATE OR REPLACE FUNCTION public.aviso_manutencao()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ select null::jsonb $function$
;

CREATE OR REPLACE FUNCTION public.aviso_visto(p_aviso text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  UPDATE jogadores
  SET avisos_vistos = array_append(COALESCE(avisos_vistos, '{}'), p_aviso)
  WHERE id = auth.uid()
    AND NOT (avisos_vistos @> ARRAY[p_aviso]);
  RETURN jsonb_build_object('ok', true);
END; $function$
;

CREATE OR REPLACE FUNCTION public.bairros_ver()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  result jsonb;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id',       b.id,
      'nome',     b.nome,
      'emoji',    b.emoji,
      'x',        b.x,
      'y',        b.y,
      'provincia', b.provincia,
      'descricao', b.descricao
    ) ORDER BY b.ordem
  ) INTO result
  FROM bairros b;

  RETURN jsonb_build_object('bairros', COALESCE(result, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.banco(p_acao text, p_valor bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  j jogadores%rowtype;
  novo_kumbu   bigint;
  nova_poupanca bigint;
  nova_divida  bigint;
  comissao     bigint;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Sem personagem'; END IF;
  IF p_valor IS NULL OR p_valor < 100 THEN RAISE EXCEPTION 'Valor mínimo: 100 MT'; END IF;

  IF p_acao = 'depositar' THEN
    IF j.kumbu < p_valor THEN RAISE EXCEPTION 'Não tens MT suficiente (tens %).', j.kumbu; END IF;
    UPDATE jogadores SET kumbu = kumbu - p_valor, poupanca = COALESCE(poupanca, 0) + p_valor WHERE id = j.id;

  ELSIF p_acao = 'levantar' THEN
    IF COALESCE(j.poupanca, 0) < p_valor THEN RAISE EXCEPTION 'Não tens esse valor na poupança (tens %).', COALESCE(j.poupanca, 0); END IF;
    UPDATE jogadores SET kumbu = kumbu + p_valor, poupanca = poupanca - p_valor WHERE id = j.id;

  ELSIF p_acao = 'emprestar' THEN
    -- Only at the Baixa branch
    IF j.bairro IS DISTINCT FROM 'baixa' THEN
      RAISE EXCEPTION 'Os empréstimos só se pedem ao balcão, na Baixa (Banco de Moçambique).';
    END IF;
    IF j.divida > 0 THEN RAISE EXCEPTION 'Já tens uma dívida activa de % MT. Paga primeiro.', j.divida; END IF;
    -- Credit limit: base 50k + reputação × 2k + estudo × 5k + salário × 10 + patrimônio × 0.1
    DECLARE
      limite bigint;
    BEGIN
      SELECT LEAST(360000,
        3600
        + COALESCE(j.reputacao,0) * 140
        + COALESCE(j.nivel_edu,0) * 360
        + COALESCE((SELECT e.salario FROM empregos e WHERE e.id = j.emprego), 0) * 10
        + COALESCE(j.poupanca,0) / 10
      ) INTO limite;
      IF p_valor > limite THEN RAISE EXCEPTION 'Limite de crédito: % MT.', limite; END IF;
    END;
    comissao := CEIL(p_valor * 0.05);
    UPDATE jogadores SET
      kumbu = kumbu + p_valor - comissao,
      divida = p_valor + comissao,
      divida_prazo = NOW() + INTERVAL '7 days'
    WHERE id = j.id;

  ELSIF p_acao = 'pagar' THEN
    IF j.divida = 0 THEN RAISE EXCEPTION 'Não tens dívidas.'; END IF;
    DECLARE pagar bigint; BEGIN
      pagar := LEAST(p_valor, j.divida);
      IF j.kumbu < pagar THEN RAISE EXCEPTION 'Não tens MT suficiente (tens %).', j.kumbu; END IF;
      UPDATE jogadores SET
        kumbu = kumbu - pagar,
        divida = divida - pagar,
        divida_prazo = CASE WHEN divida - pagar <= 0 THEN NULL ELSE divida_prazo END
      WHERE id = j.id;
    END;

  ELSE
    RAISE EXCEPTION 'Ação desconhecida: %', p_acao;
  END IF;

  RETURN public.estado();
END;
$function$
;

CREATE OR REPLACE FUNCTION public.banco_depositar(p_valor bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
BEGIN
  IF p_valor <= 0 THEN RETURN jsonb_build_object('erro', 'valor_invalido'); END IF;

  UPDATE jogadores SET kumbu = kumbu - p_valor WHERE id = uid_me AND kumbu >= p_valor;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_dinheiro'); END IF;

  INSERT INTO banco_contas (jogador_id, poupanca)
  VALUES (uid_me, p_valor)
  ON CONFLICT (jogador_id) DO UPDATE SET poupanca = banco_contas.poupanca + p_valor;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'depositado', p_valor, 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.banco_estado()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  uid_me uuid := auth.uid();
  bc     banco_contas%rowtype;
  j      jogadores%rowtype;
begin
  select * into j  from jogadores    where id = uid_me;
  select * into bc from banco_contas where jogador_id = uid_me;

  if not found then
    insert into banco_contas (jogador_id) values (uid_me) returning * into bc;
  end if;

  return jsonb_build_object(
    'carteira',   j.kumbu,
    'poupanca',   bc.poupanca,
    'emprestimo', bc.emprestimo,
    'emp_vence',  bc.emp_vence,
    'total',      j.kumbu + bc.poupanca
  );
end;
$function$
;

CREATE OR REPLACE FUNCTION public.banco_juros_diarios()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
begin
  -- 0.5% por dia (primeiro milhão)
  update banco_contas
  set poupanca = poupanca + round(least(poupanca, 71000) * 0.005)
  where poupanca > 0;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.banco_levantar(p_valor bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
BEGIN
  UPDATE banco_contas SET poupanca = poupanca - p_valor
  WHERE jogador_id = uid_me AND poupanca >= p_valor;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_saldo'); END IF;

  UPDATE jogadores SET kumbu = kumbu + p_valor WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'levantado', p_valor, 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.banco_pagar_emprestimo()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  bc     banco_contas%rowtype;
  jj     jogadores%rowtype;
  total  bigint;
BEGIN
  SELECT * INTO bc FROM banco_contas WHERE jogador_id = uid_me;
  IF bc.emprestimo = 0 OR bc.emprestimo IS NULL THEN
    RETURN jsonb_build_object('erro', 'sem_emprestimo');
  END IF;

  -- 1.5% por dia de juros
  total := bc.emprestimo + ROUND(bc.emprestimo * 0.015 *
    EXTRACT(epoch FROM (now() - bc.emp_data)) / 86400);

  UPDATE jogadores SET kumbu = kumbu - total WHERE id = uid_me AND kumbu >= total;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_dinheiro', 'total', total); END IF;

  UPDATE banco_contas SET emprestimo = 0, emp_data = NULL, emp_vence = NULL
  WHERE jogador_id = uid_me;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'pago', total, 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.banco_pedir_emprestimo(p_valor bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me  uuid := auth.uid();
  bc      banco_contas%rowtype;
  jj      jogadores%rowtype;
  max_emp bigint := 36000;
BEGIN
  SELECT * INTO bc FROM banco_contas WHERE jogador_id = uid_me;
  IF bc.emprestimo > 0 THEN RETURN jsonb_build_object('erro', 'ja_tem_emprestimo'); END IF;
  IF p_valor <= 0 OR p_valor > max_emp THEN
    RETURN jsonb_build_object('erro', 'valor_invalido', 'max', max_emp);
  END IF;

  UPDATE banco_contas SET
    emprestimo = p_valor,
    emp_data   = now(),
    emp_vence  = now() + interval '7 days'
  WHERE jogador_id = uid_me;

  IF NOT FOUND THEN
    INSERT INTO banco_contas (jogador_id, poupanca, emprestimo, emp_data, emp_vence)
    VALUES (uid_me, 0, p_valor, now(), now() + interval '7 days');
  END IF;

  UPDATE jogadores SET kumbu = kumbu + p_valor WHERE id = uid_me;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object(
    'ok',       true,
    'emprestimo', p_valor,
    'vence_em', now() + interval '7 days',
    'jogador',  to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.banco_ver()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  bc     banco_contas%rowtype;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;

  SELECT * INTO bc FROM banco_contas WHERE jogador_id = uid_me;

  RETURN jsonb_build_object(
    'kumbu',      jj.kumbu,
    'poupanca',   COALESCE(bc.poupanca, 0),
    'emprestimo', COALESCE(bc.emprestimo, 0),
    'emp_vence',  bc.emp_vence,
    'jogador',    to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.banho_animal(p_animal_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  an     animais%rowtype;
  custo  bigint := 140;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  SELECT * INTO an FROM animais WHERE id = p_animal_id AND jogador_id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'animal_nao_encontrado'); END IF;
  IF COALESCE(jj.kumbu, 0) < custo THEN RETURN jsonb_build_object('erro', 'sem_dinheiro'); END IF;
  UPDATE jogadores SET kumbu = kumbu - custo WHERE id = uid_me;
  UPDATE animais
  SET saude = LEAST(100, saude + 15),
      felicidade = LEAST(100, felicidade + 10)
  WHERE id = p_animal_id;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '🛁 ' || an.nome || ' tomou banho! -' || custo || ' MT.',
    'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.biscato()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me   uuid := auth.uid();
  j        jogadores%rowtype;
  paga     bigint;
  msg_txt  text;
  ultima   timestamptz;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'jogador_nao_encontrado'); END IF;
  IF j.energia < 15 THEN RETURN jsonb_build_object('erro', 'sem_energia'); END IF;

  SELECT MAX(criado_em) INTO ultima
  FROM eventos
  WHERE jogador_id = uid_me AND tipo = 'biscato';

  IF ultima IS NOT NULL AND ultima > now() - interval '1 hour' THEN
    RETURN jsonb_build_object('erro', 'ja_trabalhou');
  END IF;

  paga := 36 + floor(random() * 180)::bigint;

  IF random() < 0.2 THEN
    paga := paga + floor(random() * 140)::bigint;
    msg_txt := 'O patrão ficou contente e pagou um extra! 💪';
  ELSIF random() < 0.1 THEN
    paga := greatest(paga - 36, 14);
    msg_txt := 'O patrão cortou no pagamento. Mas alguma coisa é alguma coisa.';
  ELSE
    msg_txt := 'Trabalho feito, dinheiro recebido.';
  END IF;

  UPDATE jogadores
  SET energia = energia - 15,
      kumbu   = kumbu + paga
  WHERE id = uid_me;

  INSERT INTO eventos (jogador_id, tipo, dados, criado_em)
  VALUES (uid_me, 'biscato', jsonb_build_object('paga', paga), now())
  ON CONFLICT DO NOTHING;

  RETURN jsonb_build_object(
    'ok',     true,
    'paga',   paga,
    'msg',    msg_txt,
    'jogador', (SELECT row_to_json(j2) FROM jogadores j2 WHERE id = uid_me)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.blackjack_acao(p_acao text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); m blackjack_maos%rowtype; c int; extra bigint;
begin
  if me is null then raise exception 'Sem sessão.'; end if;
  perform 1 from jogadores where id = me for update;
  select * into m from blackjack_maos where jogador_id = me for update;
  if not found or m.estado <> 'ativa' then raise exception 'Não tens nenhuma mão a decorrer.'; end if;

  if p_acao = 'pedir' then
    c := m.baralho[1];
    update blackjack_maos set jogador = jogador || c, baralho = baralho[2:array_length(baralho, 1)], atualizado_em = now() where jogador_id = me returning * into m;
    if _bj_total(m.jogador) >= 21 then m := _bj_fechar(me); end if;
  elsif p_acao = 'parar' then
    m := _bj_fechar(me);
  elsif p_acao = 'dobrar' then
    if array_length(m.jogador, 1) <> 2 or m.dobrou then raise exception 'Só podes dobrar com as duas primeiras cartas.'; end if;
    extra := m.aposta;
    update jogadores set kumbu = kumbu - extra where id = me and kumbu >= extra;
    if not found then raise exception 'Não tens dinheiro para dobrar (% MT).', extra; end if;
    c := m.baralho[1];
    update blackjack_maos set aposta = aposta * 2, dobrou = true, jogador = jogador || c, baralho = baralho[2:array_length(baralho, 1)], atualizado_em = now() where jogador_id = me;
    update blackjack_log set valor = valor + extra where id = (select max(id) from blackjack_log where jogador_id = me);
    m := _bj_fechar(me);
  else
    raise exception 'Jogada inválida.';
  end if;
  return jsonb_build_object('ok', true, 'mao', public._bj_json(m), 'jogador', (select to_jsonb(jj) from jogadores jj where id = me));
end $function$
;

CREATE OR REPLACE FUNCTION public.blackjack_apostar(p_valor bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); j jogadores%rowtype; m blackjack_maos%rowtype; v_hoje bigint;
  b int[]; pj int[]; pb int[]; tj int; tb int; res text; pr bigint := 0; fim boolean := false;
begin
  if me is null then raise exception 'Sem sessão.'; end if;
  select * into j from jogadores where id = me for update;
  if not found then raise exception 'Ainda não tens personagem.'; end if;
  if j.comprou_kz then raise exception 'Os jogos a dinheiro estão fechados para ti.'; end if;
  select * into m from blackjack_maos where jogador_id = me;
  if found and m.estado = 'ativa' then raise exception 'Tens uma mão por acabar.'; end if;
  if p_valor is null or p_valor < 36 then raise exception 'A aposta mínima é 36 MT.'; end if;
  if p_valor > 3600 then raise exception 'A aposta máxima é 3.600 MT.'; end if;
  select coalesce(sum(valor), 0) into v_hoje from blackjack_log where jogador_id = me and criado_em >= (public.sorte_agora()::date::timestamp at time zone 'Africa/Maputo');
  if v_hoje + p_valor > 36000 then raise exception 'Passavas o limite de 36.000 MT em blackjack por dia.'; end if;
  update jogadores set kumbu = kumbu - p_valor where id = me and kumbu >= p_valor;
  if not found then raise exception 'Não tens dinheiro para apostar % MT.', p_valor; end if;

  select array_agg(g % 52 order by random()) into b from generate_series(0, 207) g;
  pj := array[b[1], b[3]]; pb := array[b[2], b[4]]; b := b[5:208];
  tj := _bj_total(pj); tb := _bj_total(pb);
  if tj = 21 or tb = 21 then
    fim := true;
    if tj = 21 and tb = 21 then res := 'empate'; pr := p_valor;
    elsif tj = 21 then res := 'blackjack'; pr := p_valor + (p_valor * 3) / 2;
    else res := 'perdeu'; end if;
  end if;
  insert into blackjack_maos (jogador_id, aposta, baralho, jogador, banca, estado, resultado, premio, dobrou, atualizado_em)
    values (me, p_valor, b, pj, pb, case when fim then 'fim' else 'ativa' end, res, pr, false, now())
    on conflict (jogador_id) do update set aposta = excluded.aposta, baralho = excluded.baralho, jogador = excluded.jogador, banca = excluded.banca,
      estado = excluded.estado, resultado = excluded.resultado, premio = excluded.premio, dobrou = false, atualizado_em = now();
  insert into blackjack_log (jogador_id, valor, premio) values (me, p_valor, pr);
  if pr > 0 then update jogadores set kumbu = kumbu + pr where id = me; end if;
  select * into m from blackjack_maos where jogador_id = me;
  return jsonb_build_object('ok', true, 'mao', public._bj_json(m), 'jogador', (select to_jsonb(jj) from jogadores jj where id = me));
end $function$
;

CREATE OR REPLACE FUNCTION public.blackjack_estado()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := auth.uid(); m blackjack_maos%rowtype; v_hoje bigint;
begin
  if me is null then raise exception 'Sem sessão.'; end if;
  select coalesce(sum(valor), 0) into v_hoje from blackjack_log where jogador_id = me and criado_em >= (public.sorte_agora()::date::timestamp at time zone 'Africa/Maputo');
  select * into m from blackjack_maos where jogador_id = me;
  return jsonb_build_object('ok', true, 'min', 36, 'max', 3600, 'limite', 36000, 'hoje', v_hoje,
    'mao', case when found then public._bj_json(m) else null end);
end $function$
;

CREATE OR REPLACE FUNCTION public.bloquear(p_alvo uuid, p_bloquear boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  nome_alvo text;
BEGIN
  SELECT nome INTO nome_alvo FROM jogadores WHERE id = p_alvo;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'alvo_nao_encontrado'); END IF;

  IF p_bloquear THEN
    INSERT INTO bloqueios (origem, alvo) VALUES (uid_me, p_alvo)
    ON CONFLICT DO NOTHING;
    DELETE FROM relacoes WHERE (a = uid_me AND b = p_alvo) OR (a = p_alvo AND b = uid_me);
    SELECT * INTO jj FROM jogadores WHERE id = uid_me;
    RETURN jsonb_build_object('ok', true, 'msg', '🚫 ' || nome_alvo || ' bloqueado.', 'tipo', 'neutro', 'jogador', to_jsonb(jj));
  ELSE
    DELETE FROM bloqueios WHERE origem = uid_me AND alvo = p_alvo;
    SELECT * INTO jj FROM jogadores WHERE id = uid_me;
    RETURN jsonb_build_object('ok', true, 'msg', '✅ ' || nome_alvo || ' desbloqueado.', 'tipo', 'bom', 'jogador', to_jsonb(jj));
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.bloquear_jogador(p_outro uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me   uuid := auth.uid();
  jj       jogadores%rowtype;
  bloqueado boolean;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  IF p_outro = uid_me THEN RETURN jsonb_build_object('erro', 'nao_podes_bloquear_a_ti'); END IF;

  bloqueado := EXISTS (SELECT 1 FROM bloqueios WHERE de = uid_me AND para = p_outro);

  IF bloqueado THEN
    DELETE FROM bloqueios WHERE de = uid_me AND para = p_outro;
  ELSE
    INSERT INTO bloqueios (de, para) VALUES (uid_me, p_outro) ON CONFLICT DO NOTHING;
    -- Desseguir automaticamente
    DELETE FROM seguir WHERE quem = uid_me AND alvo = p_outro;
  END IF;

  RETURN jsonb_build_object('ok', true, 'bloqueado', NOT bloqueado, 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.boleia_convidar(p_passageiro uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me   uuid := auth.uid();
  jj       jogadores%rowtype;
  passageiro jogadores%rowtype;
  ped_id   uuid;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_personagem'); END IF;

  IF p_passageiro = uid_me THEN
    RETURN jsonb_build_object('erro', 'nao_podes_convidar_a_ti');
  END IF;

  SELECT * INTO passageiro FROM jogadores WHERE id = p_passageiro;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'jogador_nao_encontrado'); END IF;

  -- Verificar se tem veículo
  IF jj.veiculo IS NULL THEN
    RETURN jsonb_build_object('erro', 'sem_veiculo');
  END IF;

  -- Criar pedido de boleia
  INSERT INTO pedidos (de, para, tipo, estado, dados)
  VALUES (uid_me, p_passageiro, 'boleia', 'pendente',
    jsonb_build_object(
      'bairro_de', jj.bairro,
      'veiculo',   jj.veiculo,
      'nome_motorista', jj.nome
    )
  )
  RETURNING id INTO ped_id;

  -- Notificar passageiro
  INSERT INTO notificacoes (jogador_id, tipo, dados)
  VALUES (p_passageiro, 'boleia',
    jsonb_build_object('de', uid_me, 'nome', jj.nome, 'pedido_id', ped_id));

  RETURN jsonb_build_object(
    'ok',       true,
    'msg',      '🚗 Convite de boleia enviado a ' || passageiro.nome || '!',
    'tipo',     'neutro',
    'pedido_id', ped_id,
    'jogador',  to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.brincar_animal(p_animal_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  an     animais%rowtype;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  SELECT * INTO an FROM animais WHERE id = p_animal_id AND jogador_id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'animal_nao_encontrado'); END IF;
  UPDATE animais
  SET felicidade = LEAST(100, felicidade + 30),
      fome = GREATEST(0, fome - 10)
  WHERE id = p_animal_id;
  -- Brincar com animal aumenta o humor do jogador
  UPDATE jogadores SET humor = LEAST(100, COALESCE(humor,50) + 5) WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '🎾 Brincaste com ' || an.nome || '! +5 humor.',
    'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.brincar_bebe()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  IF NOT COALESCE(jj.bebe, false) THEN RETURN jsonb_build_object('erro', 'sem_bebe'); END IF;
  UPDATE jogadores
  SET bebe_felicidade = LEAST(100, COALESCE(bebe_felicidade,0) + 30),
      felicidade = LEAST(100, COALESCE(felicidade,50) + 10)
  WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '🧸 Brincaste com ' || jj.bebe_nome || '! +10 felicidade.',
    'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cadeia(p_acao text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare u uuid := auth.uid(); j jogadores%rowtype; resta numeric; custo bigint;
begin
  select * into j from jogadores where id = u for update;
  if not found then raise exception 'Ainda não tens personagem'; end if;
  if j.preso_ate is null or j.preso_ate <= now() then raise exception 'Já não estás preso/a.'; end if;
  resta := extract(epoch from (j.preso_ate - now())) / 3600.0;
  if p_acao = 'comer' then
    if j.racao_em is not null and j.racao_em > now() - interval '3 hours' then raise exception 'Ainda não é hora da próxima refeição.'; end if;
    update jogadores set fome = least(100, fome + 40), racao_em = now(), bom_comp = least(100, bom_comp + 2) where id = u;
    return _ret(u, '🥣 Comeste funge com feijão.', 'bom');
  elsif p_acao = 'trabalhar' then
    if coalesce(j.energia,0) < 25 then raise exception 'Estás sem energia (precisas de 25).'; end if;
    update jogadores set kumbu = kumbu + 21, energia = energia - 25, bom_comp = least(100, bom_comp + 5),
      preso_ate = greatest(now(), preso_ate - interval '30 minutes') where id = u;
    return _ret(u, '🔨 Trabalhaste na oficina: +21 MT e −30 min de pena.', 'bom');
  elsif p_acao = 'treinar' then
    if coalesce(j.energia,0) < 15 then raise exception 'Estás sem energia (precisas de 15).'; end if;
    update jogadores set forma = least(100, forma + 6), energia = energia - 15, bom_comp = least(100, bom_comp + 2) where id = u;
    return _ret(u, '💪 Exercício no pátio: forma +6.', 'bom');
  elsif p_acao = 'cartas' then
    if j.cartas_em is not null and j.cartas_em > now() - interval '1 hour' then raise exception 'Os colegas só jogam outra vez daqui a pouco.'; end if;
    update jogadores set humor = least(100, humor + 6), stress = greatest(0, stress - 6), solidao = greatest(0, solidao - 6),
      cartas_em = now(), bom_comp = least(100, bom_comp + 1) where id = u;
    return _ret(u, '🃏 Uma sueca com os colegas de cela. Sentes-te melhor.', 'bom');
  elsif p_acao = 'precaria' then
    if j.precaria_usada then raise exception 'Já pediste a saída precária nesta pena.'; end if;
    if j.bom_comp < 60 then raise exception 'Precisas de 60 de bom comportamento.'; end if;
    update jogadores set preso_ate = now() + make_interval(secs => (resta * 1800)::double precision), precaria_usada = true where id = u;
    return _ret(u, '📋 Saída precária concedida: a pena que falta passou para metade.', 'bom');
  elsif p_acao = 'fianca' then
    custo := ceil(resta)::bigint * 1100;
    if coalesce(j.kumbu,0) < custo then raise exception 'A fiança é % MT e só tens % MT de mula.', custo, coalesce(j.kumbu,0); end if;
    update jogadores set kumbu = kumbu - custo, preso_ate = null, precaria_usada = false where id = u;
    return _ret(u, '🔓 Fiança paga. Estás livre.', 'bom');
  end if;
  raise exception 'Ação desconhecida.';
end $function$
;

CREATE OR REPLACE FUNCTION public.cambio_comprar(p_moeda text, p_amount integer, p_oficial boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  uid_me uuid := auth.uid();
  j      jogadores%rowtype;
  taxa   numeric;
  custo  bigint;
  taxa_j jsonb;
  col    text;
begin
  select * into j from jogadores where id = uid_me;
  taxa_j := cambio_hoje();

  if p_moeda = 'USD' then
    taxa := (taxa_j->'USD'->'venda')::numeric;
    col  := 'dolares';
    if p_oficial and p_amount > 200 then
      return jsonb_build_object('erro', 'limite_200_USD_oficial');
    end if;
  elsif p_moeda = 'EUR' then
    taxa := (taxa_j->'EUR'->'venda')::numeric;
    col  := 'dolares';
  else
    return jsonb_build_object('erro', 'moeda_invalida');
  end if;

  if not p_oficial then taxa := taxa * 1.03; end if;

  custo := round(taxa * p_amount)::bigint;

  if j.kumbu < custo then return jsonb_build_object('erro', 'sem_dinheiro', 'precisa', custo); end if;

  update jogadores set
    kumbu   = kumbu   - custo,
    dolares = dolares + p_amount
  where id = uid_me;

  insert into cambio_hist (jogador_id, tipo, moeda, mzn, amount, taxa)
  values (uid_me, 'compra', p_moeda, custo, p_amount, taxa);

  return jsonb_build_object(
    'ok', true,
    'custo_mzn', custo,
    'taxa', taxa,
    'jogador', (SELECT to_jsonb(jj) FROM jogadores jj WHERE id = uid_me)
  );
end;
$function$
;

CREATE OR REPLACE FUNCTION public.cambio_hoje()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
declare
  seed numeric := extract(doy from current_date) + extract(year from current_date) * 365;
  usd  numeric := 63.5 + ((seed * 7919) % 100) / 100.0 * 4;   -- 63.5–67.5 MZN/USD
  eur  numeric := 70.0 + ((seed * 6271) % 100) / 100.0 * 5;   -- 70–75 MZN/EUR
  zar  numeric := 3.4  + ((seed * 3511) % 100) / 1000.0 * 0.5; -- 3.4–3.9 MZN/ZAR
begin
  return jsonb_build_object(
    'USD', jsonb_build_object('compra', round(usd, 2), 'venda', round(usd * 1.025, 2)),
    'EUR', jsonb_build_object('compra', round(eur, 2), 'venda', round(eur * 1.025, 2)),
    'ZAR', jsonb_build_object('compra', round(zar, 3), 'venda', round(zar * 1.025, 3)),
    'data', current_date
  );
end;
$function$
;

CREATE OR REPLACE FUNCTION public.cambio_vender(p_moeda text, p_amount integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  uid_me uuid := auth.uid();
  j      jogadores%rowtype;
  taxa   numeric;
  recebe bigint;
  taxa_j jsonb;
begin
  select * into j from jogadores where id = uid_me;
  if j.dolares < p_amount then return jsonb_build_object('erro', 'sem_moeda'); end if;

  taxa_j := cambio_hoje();
  taxa   := (taxa_j->p_moeda->'compra')::numeric;
  recebe := round(taxa * p_amount)::bigint;

  update jogadores set
    kumbu   = kumbu   + recebe,
    dolares = dolares - p_amount
  where id = uid_me;

  insert into cambio_hist (jogador_id, tipo, moeda, mzn, amount, taxa)
  values (uid_me, 'venda', p_moeda, recebe, p_amount, taxa);

  return jsonb_build_object(
    'ok', true,
    'recebeu_mzn', recebe,
    'taxa', taxa,
    'jogador', (SELECT to_jsonb(jj) FROM jogadores jj WHERE id = uid_me)
  );
end;
$function$
;

CREATE OR REPLACE FUNCTION public.campanha(p_tipo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype; e eleicoes%rowtype; mid text := _mun(auth.uid()); custo int; pts int; msg text;
begin
  select * into j from jogadores where id = auth.uid() for update;
  select * into e from eleicoes where municipio = mid and not resolvida order by id desc limit 1;
  if not found then raise exception 'Não há eleição aberta.'; end if;
  if not exists (select 1 from candidatos where eleicao_id = e.id and jogador_id = j.id) then raise exception 'Não és candidato.'; end if;
  if p_tipo = 'comicio' then custo := 1800; pts := 60; msg := '📣 Comício feito. A multidão gostou.';
  elsif p_tipo = 'porta' then custo := 0; pts := 15; msg := '🚪 Bateste de porta em porta.';
  elsif p_tipo = 'camisolas' then custo := 3600; pts := 120; msg := '👕 Camisolas distribuídas.';
  else raise exception 'Campanha desconhecida.'; end if;
  if coalesce(j.kumbu,0) < custo then raise exception 'Isso custa % MT e só tens % MT de mula.', custo, coalesce(j.kumbu,0); end if;
  update jogadores set kumbu = kumbu - custo where id = j.id;
  if p_tipo = 'camisolas' and random() < .25 then
    update candidatos set campanha = greatest(0, campanha - 60) where eleicao_id = e.id and jogador_id = j.id;
    return _ret(j.id, '🚨 Apanharam-te a comprar votos. Perdeste apoio.', 'mau');
  end if;
  update candidatos set campanha = campanha + pts where eleicao_id = e.id and jogador_id = j.id;
  return _ret(j.id, msg, 'bom');
end $function$
;

CREATE OR REPLACE FUNCTION public.canal_ver(p_limite integer DEFAULT 10)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  result jsonb;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id',          cp.id,
      'titulo',      cp.titulo,
      'corpo',       cp.corpo,
      'imagem',      cp.imagem,
      'publicar_em', cp.publicar_em
    ) ORDER BY cp.publicar_em DESC
  ) INTO result
  FROM canal_posts cp
  WHERE cp.ativo = true
    AND cp.publicar_em <= now()
  LIMIT LEAST(p_limite, 30);

  RETURN jsonb_build_object('posts', COALESCE(result, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.candidatar(p_lema text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype; e eleicoes%rowtype; mid text := _mun(auth.uid());
begin
  select * into j from jogadores where id = auth.uid() for update;
  select * into e from eleicoes where municipio = mid and not resolvida order by id desc limit 1;
  if not found then raise exception 'Não há eleição aberta.'; end if;
  if j.reputacao < 10 then raise exception 'Precisas de reputação 10 para te candidatares.'; end if;
  if coalesce(j.cadastro,0) > 0 then raise exception 'Com cadastro criminal não podes candidatar-te.'; end if;
  if exists (select 1 from candidatos where eleicao_id = e.id and jogador_id = j.id) then raise exception 'Já és candidato.'; end if;
  if coalesce(j.kumbu,0) < 1400 then raise exception 'A candidatura custa 1400 MT e só tens % MT de mula.', coalesce(j.kumbu,0); end if;
  update jogadores set kumbu = kumbu - 1400 where id = j.id;
  insert into candidatos (eleicao_id, jogador_id, nome, lema) values (e.id, j.id, j.nome, left(coalesce(p_lema,''), 80));
  return _ret(j.id, '🏛️ Candidatura registada. Faz campanha!', 'bom');
end $function$
;

CREATE OR REPLACE FUNCTION public.candidatar_empresa(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  emp    empresas%rowtype;
  n_emp  int;
  sal    bigint;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  SELECT * INTO emp FROM empresas WHERE id = p_id AND NOT falida;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'empresa_nao_encontrada'); END IF;
  IF emp.dono = uid_me THEN RETURN jsonb_build_object('erro', 'e_teu_negocio'); END IF;
  IF COALESCE(emp.vaga_salario, 0) = 0 THEN RETURN jsonb_build_object('erro', 'sem_vaga'); END IF;
  SELECT COUNT(*) INTO n_emp FROM empregados WHERE empresa_id = p_id;
  IF n_emp >= COALESCE(emp.nivel, 1) * 2 - 1 THEN RETURN jsonb_build_object('erro', 'vagas_preenchidas'); END IF;

  IF jj.empresa_id IS NOT NULL THEN
    DELETE FROM empregados WHERE jogador_id = uid_me;
  END IF;

  sal := COALESCE(emp.vaga_salario, 360);
  INSERT INTO empregados (empresa_id, jogador_id, cargo, salario_dia)
  VALUES (p_id, uid_me, 'ajudante', sal)
  ON CONFLICT (empresa_id, jogador_id) DO UPDATE SET salario_dia = sal;
  UPDATE jogadores SET empresa_id = p_id WHERE id = uid_me;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '🤝 Candidatura aceite!', 'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.casa_porta(p_aberta boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); j jogadores%rowtype; v_dono uuid;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  SELECT * INTO j FROM jogadores WHERE id = v_uid;
  v_dono := CASE WHEN j.casa IS NULL AND j.lar IS NOT NULL THEN j.lar::uuid ELSE v_uid END;
  UPDATE jogadores SET casa_aberta = p_aberta WHERE id = v_dono;
  RETURN jsonb_build_object('ok', true, 'aberta', p_aberta);
END $function$
;

CREATE OR REPLACE FUNCTION public.casa_renda_processar(p_uid uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE j jogadores%rowtype; c casas%rowtype; v_dias int; v_hoje date := public.sorte_agora()::date; v_pagos int;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = p_uid FOR UPDATE;
  IF NOT FOUND OR j.casa IS NULL OR j.propriedade IS NOT NULL OR j.renda_agencia_dia IS NULL THEN RETURN; END IF;
  v_dias := LEAST(7, v_hoje - j.renda_agencia_dia);
  IF v_dias <= 0 THEN RETURN; END IF;
  SELECT * INTO c FROM casas WHERE id = j.casa;
  IF NOT FOUND THEN RETURN; END IF;
  v_pagos := LEAST(v_dias, (COALESCE(j.kumbu, 0) / GREATEST(c.renda, 1))::int);
  IF v_pagos <= 0 THEN
    PERFORM public._casa_sair(p_uid);
    PERFORM public._notificar(p_uid, 'mau', '🏚️ Não pagaste a renda de ' || c.nome || ' e ficaste sem casa.');
    RETURN;
  END IF;
  UPDATE jogadores SET kumbu = kumbu - c.renda * v_pagos, renda_agencia_dia = renda_agencia_dia + v_pagos WHERE id = p_uid;
  IF v_pagos < v_dias THEN
    PERFORM public._casa_sair(p_uid);
    PERFORM public._notificar(p_uid, 'mau', '🏚️ Sem dinheiro para a renda de ' || c.nome || ': ficaste sem casa.');
  END IF;
END $function$
;

CREATE OR REPLACE FUNCTION public.casa_sair()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  PERFORM public._casa_sair(v_uid);
  UPDATE jogadores SET lar = NULL WHERE id = v_uid;
  RETURN jsonb_build_object('ok', true, 'msg', '🚪 Saíste de casa.', 'tipo', 'info', 'jogador', public.jogador_json(v_uid));
END $function$
;

CREATE OR REPLACE FUNCTION public.casamento_anunciar(p_outro uuid, p_sim boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
BEGIN
  -- Marca o pedido como anunciado
  UPDATE pedidos
  SET dados = COALESCE(dados, '{}'::jsonb) || jsonb_build_object('anunciado', true)
  WHERE de = p_outro
    AND para = uid_me
    AND tipo IN ('casamento', 'noivado')
    AND estado = 'aceite';

  IF p_sim THEN
    -- Atualiza estado civil de ambos se ainda não estiver casado
    UPDATE jogadores
    SET estado_civil = 'casado',
        casado_com   = p_outro,
        casado_em    = COALESCE(casado_em, now()),
        namorado     = NULL
    WHERE id = uid_me AND casado_com IS DISTINCT FROM p_outro;

    UPDATE jogadores
    SET estado_civil = 'casado',
        casado_com   = uid_me,
        casado_em    = COALESCE(casado_em, now()),
        namorado     = NULL
    WHERE id = p_outro AND casado_com IS DISTINCT FROM uid_me;

    SELECT * INTO jj FROM jogadores WHERE id = uid_me;
    RETURN jsonb_build_object('ok', true, 'msg', '💍 Casamento anunciado a toda a gente!', 'tipo', 'bom', 'jogador', to_jsonb(jj));
  ELSE
    RETURN jsonb_build_object('ok', true, 'msg', '🤫 Mantido em segredo.', 'tipo', 'neutro');
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.casamento_por_decidir()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  resultado jsonb;
BEGIN
  SELECT jsonb_agg(jsonb_build_object(
    'outro', p.de,
    'nome', j.nome,
    'pedido_id', p.id
  ))
  INTO resultado
  FROM pedidos p
  JOIN jogadores j ON j.id = p.de
  WHERE p.para = uid_me
    AND p.tipo IN ('casamento', 'noivado')
    AND p.estado = 'aceite'
    AND (p.dados IS NULL OR (p.dados->>'anunciado') IS NULL OR (p.dados->>'anunciado') = 'false');

  RETURN COALESCE(resultado, '[]'::jsonb);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.casas_ver(p_bairro text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  result jsonb;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id',       c.id,
      'nome',     c.nome,
      'bairro',   c.bairro,
      'renda',    c.renda,
      'conforto', c.conforto,
      'largura',  c.largura,
      'fundo',    c.fundo,
      'descricao',c.descricao,
      'emoji',    c.emoji
    ) ORDER BY c.renda
  ) INTO result
  FROM casas c
  WHERE (p_bairro IS NULL OR c.bairro = p_bairro);

  RETURN jsonb_build_object('casas', COALESCE(result, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.cemiterio_campas()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
BEGIN
  -- Tabela campas ainda não existe; retorna estrutura vazia
  RETURN jsonb_build_object(
    'campas', '[]'::jsonb,
    'total',  0
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.chamar_morar(p_alvo uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); j jogadores%rowtype; t jogadores%rowtype; v_ok boolean;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  IF p_alvo = v_uid THEN RAISE EXCEPTION 'Escolhe outra pessoa.'; END IF;
  SELECT * INTO j FROM jogadores WHERE id = v_uid;
  SELECT * INTO t FROM jogadores WHERE id = p_alvo;
  IF NOT FOUND THEN RAISE EXCEPTION 'Essa pessoa não existe.'; END IF;
  IF j.casa IS NULL THEN RAISE EXCEPTION 'Precisas de uma casa tua para convidar alguém.'; END IF;
  v_ok := COALESCE(p_alvo IN (j.casado_com, j.namorado, j.par), false) OR COALESCE(t.casado_com = v_uid OR t.namorado = v_uid OR t.par = v_uid, false)
          OR EXISTS (SELECT 1 FROM relacoes r WHERE ((r.a = v_uid AND r.b = p_alvo) OR (r.a = p_alvo AND r.b = v_uid)) AND (COALESCE(r.familia, false) OR r.romance IS NOT NULL));
  IF NOT v_ok THEN RAISE EXCEPTION 'Só podes convidar o teu par ou a tua família.'; END IF;
  IF t.lar = v_uid::text THEN RAISE EXCEPTION '% já mora contigo.', t.nome; END IF;
  UPDATE jogadores SET lar_convite = v_uid, lar_convite_em = now() WHERE id = p_alvo;
  PERFORM public._notificar(p_alvo, 'info', '🏠 ' || j.nome || ' convidou-te para morar lá em casa.');
  RETURN jsonb_build_object('ok', true, 'tipo', 'info', 'msg', '🏠 Convite enviado a ' || t.nome || '.', 'jogador', public.jogador_json(v_uid));
END $function$
;

CREATE OR REPLACE FUNCTION public.clima_hoje()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  mes int := date_part('month', now())::int;
  epoca text;
  tipos text[] := ARRAY['sol','nublado','chuva','tempestade'];
  -- Mapeamento de regiões de Moçambique
  regioes jsonb;
BEGIN
  -- Época das chuvas: Nov-Abr; seca: Mai-Out
  IF mes >= 11 OR mes <= 4 THEN
    epoca := 'chuvas';
  ELSE
    epoca := 'seca';
  END IF;

  -- Gerar clima por região com base na época e uma seed diária
  -- Seed baseada na data para ser consistente ao longo do dia
  WITH seed AS (
    SELECT date_part('doy', now())::int AS doy
  ),
  clima_regioes AS (
    SELECT
      CASE
        WHEN epoca = 'seca' THEN
          CASE ((doy + 1) % 4)
            WHEN 0 THEN 'sol'
            WHEN 1 THEN 'sol'
            WHEN 2 THEN 'nublado'
            ELSE 'sol'
          END
        ELSE
          CASE ((doy + 1) % 4)
            WHEN 0 THEN 'chuva'
            WHEN 1 THEN 'nublado'
            WHEN 2 THEN 'tempestade'
            ELSE 'chuva'
          END
      END AS maputo,
      CASE
        WHEN epoca = 'seca' THEN
          CASE ((doy + 2) % 4)
            WHEN 0 THEN 'sol'
            WHEN 1 THEN 'nublado'
            WHEN 2 THEN 'sol'
            ELSE 'sol'
          END
        ELSE
          CASE ((doy + 2) % 4)
            WHEN 0 THEN 'nublado'
            WHEN 1 THEN 'chuva'
            WHEN 2 THEN 'chuva'
            ELSE 'tempestade'
          END
      END AS sofala,
      CASE
        WHEN epoca = 'seca' THEN
          CASE ((doy + 3) % 4)
            WHEN 0 THEN 'nublado'
            WHEN 1 THEN 'sol'
            WHEN 2 THEN 'sol'
            ELSE 'nublado'
          END
        ELSE
          CASE ((doy + 3) % 4)
            WHEN 0 THEN 'chuva'
            WHEN 1 THEN 'tempestade'
            WHEN 2 THEN 'nublado'
            ELSE 'chuva'
          END
      END AS nampula,
      CASE
        WHEN epoca = 'seca' THEN 'sol'
        ELSE
          CASE ((doy + 0) % 3)
            WHEN 0 THEN 'chuva'
            WHEN 1 THEN 'tempestade'
            ELSE 'nublado'
          END
      END AS zambezia,
      CASE
        WHEN epoca = 'seca' THEN 'sol'
        ELSE
          CASE ((doy + 1) % 3)
            WHEN 0 THEN 'tempestade'
            WHEN 1 THEN 'chuva'
            ELSE 'chuva'
          END
      END AS cabo_delgado,
      CASE
        WHEN epoca = 'seca' THEN
          CASE ((doy + 0) % 3)
            WHEN 0 THEN 'sol'
            WHEN 1 THEN 'nublado'
            ELSE 'sol'
          END
        ELSE
          CASE ((doy + 2) % 3)
            WHEN 0 THEN 'chuva'
            WHEN 1 THEN 'nublado'
            ELSE 'chuva'
          END
      END AS niassa,
      CASE
        WHEN epoca = 'seca' THEN 'sol'
        ELSE
          CASE ((doy + 3) % 4)
            WHEN 0 THEN 'chuva'
            WHEN 1 THEN 'nublado'
            WHEN 2 THEN 'chuva'
            ELSE 'tempestade'
          END
      END AS inhambane,
      doy
    FROM seed
  )
  SELECT jsonb_build_object(
    'maputo',      maputo,
    'sofala',      sofala,
    'nampula',     nampula,
    'zambezia',    zambezia,
    'cabo_delgado',cabo_delgado,
    'niassa',      niassa,
    'inhambane',   inhambane
  ) INTO regioes
  FROM clima_regioes;

  RETURN jsonb_build_object(
    'regioes', regioes,
    'epoca',   epoca
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.colher()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me  uuid := auth.uid();
  jj      jogadores%rowtype;
  premio  bigint := 1400;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  IF COALESCE(jj.planta_estado, '') <> 'pronto' THEN
    RETURN jsonb_build_object('erro', 'nao_pronta', 'estado', jj.planta_estado);
  END IF;
  UPDATE jogadores
  SET kumbu = kumbu + premio,
      colheitas = COALESCE(colheitas, 0) + 1,
      planta_estado = 'colhida',
      planta_em = NULL
  WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '🌾 Colheste! +' || premio || ' MT. Colheitas: ' || jj.colheitas, 'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.colocar_movel(p_id uuid, p_x integer, p_y integer, p_rot integer DEFAULT 0, p_andar integer DEFAULT 0, p_prop bigint DEFAULT NULL::bigint, p_dono uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype; mb mobilia%rowtype; alvo uuid; lug text; casa_id text; lar uuid; cs casas%rowtype; mv moveis%rowtype; w int; d int;
begin
  select * into j from jogadores where id = auth.uid();
  if not found then raise exception 'Ainda não tens personagem'; end if;
  select * into mb from mobilia where id = p_id and dono = j.id for update;
  if not found then raise exception 'Esse móvel não é teu'; end if;
  select * into mv from moveis where id = mb.movel;
  if not found then raise exception 'Móvel desconhecido'; end if;
  w := case when coalesce(p_rot,0) % 2 = 1 then mv.d else mv.w end; d := case when coalesce(p_rot,0) % 2 = 1 then mv.w else mv.d end;
  if p_prop is not null then
    lug := 'p:' || p_prop; alvo := null;
  else
    lar := nullif(j.lar, '')::uuid;
    alvo := coalesce(p_dono, j.id);
    if alvo <> j.id and alvo is distinct from lar and alvo is distinct from j.casado_com then raise exception 'Não podes decorar a casa de outra pessoa'; end if;
    select casa into casa_id from jogadores where id = alvo;
    if casa_id is null then raise exception 'Essa casa não existe'; end if;
    select * into cs from casas where id = casa_id;
    if p_x < 0 or p_y < 0 or p_x + w > cs.largura or p_y + d > cs.fundo then raise exception 'O móvel não cabe aí'; end if;
    lug := 'r:' || alvo || ':' || casa_id;
  end if;
  update mobilia set x = p_x, y = p_y, rot = coalesce(p_rot, 0) % 4, andar = coalesce(p_andar, 0), propriedade = p_prop, lar_de = alvo, lugar = lug where id = p_id;
  select * into j from jogadores where id = j.id;
  return jsonb_build_object('ok', true, 'msg', '✅ Móvel colocado.', 'tipo', 'bom', 'jogador', to_jsonb(j));
end $function$
;

CREATE OR REPLACE FUNCTION public.comentar(p_post bigint, p_texto text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); a uuid; t text := btrim(coalesce(p_texto,'')); h text;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  IF t = '' THEN RAISE EXCEPTION 'Escreve alguma coisa.'; END IF;
  IF EXISTS (SELECT 1 FROM comentarios WHERE autor = u AND criado_em > now() - interval '3 seconds') THEN RAISE EXCEPTION 'Calma! Espera uns segundos.'; END IF;
  SELECT autor INTO a FROM posts WHERE id = p_post; IF NOT FOUND THEN RAISE EXCEPTION 'Esse post já não existe.'; END IF;
  INSERT INTO comentarios (post_id, autor, texto) VALUES (p_post, u, left(t, 160));
  UPDATE posts SET comentarios = comentarios + 1 WHERE id = p_post;
  IF a <> u THEN
    UPDATE jogadores SET fas = fas + 1 WHERE id = a;
    SELECT handle INTO h FROM jogadores WHERE id = u;
    PERFORM public._notificar(a, 'info', '💬 @' || h || ' comentou: ' || left(t, 40));
  END IF;
  RETURN jsonb_build_object('ok', true);
END $function$
;

CREATE OR REPLACE FUNCTION public.comer(p_comida text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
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
  IF jj.kumbu < c.preco THEN RETURN jsonb_build_object('erro', 'sem_kumbu', 'precisa', c.preco); END IF;

  UPDATE jogadores SET
    kumbu      = kumbu - c.preco,
    fome       = LEAST(100, COALESCE(fome, 0) + c.fome),
    felicidade = LEAST(100, COALESCE(felicidade, 50) + COALESCE(c.felicidade, 0)),
    stress     = GREATEST(0, COALESCE(stress, 0) - GREATEST(0, COALESCE(c.felicidade, 0) / 2)),
    energia    = LEAST(100, COALESCE(energia, 0) + COALESCE(c.energia, 0))
  WHERE id = uid_me;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object(
    'ok',      true,
    'msg',     '🍽️ Comeste ' || c.nome || '! +' || c.fome || ' fome.',
    'tipo',    'bom',
    'jogador', to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.comida_comer(p_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  cm     comidas%rowtype;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;

  SELECT * INTO cm FROM comidas WHERE id = p_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'comida_nao_encontrada'); END IF;
  IF jj.kumbu < cm.preco THEN RETURN jsonb_build_object('erro', 'sem_kumbu'); END IF;

  UPDATE jogadores SET
    kumbu     = kumbu - cm.preco,
    fome      = LEAST(100, COALESCE(fome, 0) + cm.fome),
    humor     = LEAST(100, COALESCE(humor, 0) + cm.felicidade),
    energia   = LEAST(100, COALESCE(energia, 0) + cm.energia)
  WHERE id = uid_me;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;

  RETURN jsonb_build_object(
    'ok',      true,
    'comida',  cm.nome,
    'jogador', to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.comidas_ver()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  result jsonb;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id',         c.id,
      'nome',       c.nome,
      'preco',      c.preco,
      'fome',       c.fome,
      'felicidade', c.felicidade,
      'energia',    c.energia,
      'emoji',      c.emoji,
      'caseira',    c.caseira
    ) ORDER BY c.preco
  ) INTO result
  FROM comidas c;

  RETURN jsonb_build_object('comidas', COALESCE(result, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.comprar(p_item text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype; it itens%rowtype; v_p jsonb; v_ok boolean := false;
begin
  select * into j from jogadores where id = auth.uid() for update;
  if not found then raise exception 'Ainda não tens personagem'; end if;
  select * into it from itens where id = p_item;
  v_ok := found;
  if not v_ok and p_item ~ '^\d{4}w\d{2}_(popular|centro|luxo)-\d$' then
    v_p := public._moda_peca(p_item);
    if v_p is null or not public._moda_semana_ok(p_item) then raise exception 'Essa peça já não está à venda.'; end if;
    it.id := p_item; it.nome := v_p->>'nome'; it.preco := (v_p->>'preco')::bigint; it.categoria := 'moda'; v_ok := true;
  end if;
  if not v_ok then raise exception 'Esse item não existe.'; end if;
  if it.preco is null or it.preco = 0 then raise exception 'Este item não se compra com MT.'; end if;
  if p_item = any(coalesce(j.itens, '{}')) then raise exception 'Já tens isto.'; end if;
  if it.categoria = 'veiculo' and it.onde = 'stand' and j.bairro <> 'sommerschield' then raise exception 'Este carro compra-se no Stand Automóvel (Sommerschield) ou encomenda-se na app Loja.'; end if;
  if coalesce(j.kumbu, 0) < it.preco then raise exception 'O/a % custa % MT e só tens % MT de mula.', it.nome, it.preco, coalesce(j.kumbu, 0); end if;
  update jogadores set kumbu = kumbu - it.preco, itens = array_append(coalesce(itens, '{}'), p_item) where id = j.id;
  return public._ret(j.id, '✅ ' || it.nome || ' comprado!' || case when it.categoria = 'veiculo' then ' Está na tua garagem (se tiveres).' else '' end);
end $function$
;

CREATE OR REPLACE FUNCTION public.comprar_acabamento(p_carro text, p_tipo text, p_valor text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  custo  bigint;
  msg    text;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  IF COALESCE(jj.veiculo, '') = '' THEN RETURN jsonb_build_object('erro', 'sem_veiculo'); END IF;

  custo := CASE p_tipo
    WHEN 'cor'    THEN 1400
    WHEN 'jantes' THEN 3600
    WHEN 'vidros' THEN 2100
    WHEN 'som'    THEN 2900
    ELSE 1100
  END;

  IF COALESCE(jj.kumbu, 0) < custo THEN RETURN jsonb_build_object('erro', 'sem_dinheiro'); END IF;

  UPDATE jogadores SET kumbu = kumbu - custo WHERE id = uid_me;
  -- Guardar acabamento num campo JSON (se existir) ou só debitar
  BEGIN
    UPDATE jogadores
    SET veiculo_extras = COALESCE(veiculo_extras::jsonb, '{}'::jsonb) || jsonb_build_object(p_tipo, p_valor)
    WHERE id = uid_me;
  EXCEPTION WHEN undefined_column THEN NULL;
  END;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  msg := '🎨 Acabamento ' || p_tipo || ' aplicado!';
  RETURN jsonb_build_object('ok', true, 'msg', msg, 'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.comprar_agua()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype; hj date := (now() at time zone 'Africa/Maputo')::date;
begin
  select * into j from jogadores where id = auth.uid() for update;
  if not found then raise exception 'Ainda não tens personagem'; end if;
  if j.agua_dia = hj then raise exception 'Já tens água para hoje.'; end if;
  if coalesce(j.kumbu,0) < 71 then raise exception 'A água custa 71 MT e só tens % MT de mula.', coalesce(j.kumbu,0); end if;
  update jogadores set kumbu = kumbu - 71, agua_dia = hj where id = j.id;
  return _ret(j.id, '🚰 Compraste água a um vizinho. Dá para hoje.', 'bom');
end $function$
;

CREATE OR REPLACE FUNCTION public.comprar_armazem(p_bairro text, p_preco bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_id uuid := auth.uid();
  v_kumbu bigint;
BEGIN
  IF v_id IS NULL THEN RETURN jsonb_build_object('erro', 'Não autenticado'); END IF;
  SELECT kumbu INTO v_kumbu FROM jogadores WHERE id = v_id;
  IF v_kumbu < p_preco THEN RETURN jsonb_build_object('erro', 'Saldo insuficiente'); END IF;
  UPDATE jogadores SET kumbu = kumbu - p_preco WHERE id = v_id;
  INSERT INTO propriedades(dono, tipo, bairro, preco_compra)
  VALUES (v_id, 'armazem', p_bairro, p_preco);
  RETURN jsonb_build_object('ok', true);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.comprar_armazem()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  custo  bigint := 14000;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  IF COALESCE(jj.tem_armazem, false) THEN
    RETURN jsonb_build_object('erro', 'ja_tem_armazem');
  END IF;
  IF COALESCE(jj.kumbu, 0) < custo THEN RETURN jsonb_build_object('erro', 'sem_dinheiro'); END IF;
  UPDATE jogadores
  SET kumbu = kumbu - custo,
      tem_armazem = true
  WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '🏚️ Armazém comprado! Podes guardar mais colheitas.', 'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.comprar_bilhete(p_numero integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  j      jogadores%rowtype;
  preco  bigint := 71;
  v_dia  date;
  v_num  text;
  v_n    int;
  v_pote bigint;
  v_id   uuid;
BEGIN
  IF uid_me IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  SELECT * INTO j FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ainda não tens personagem.'; END IF;
  IF j.comprou_kz THEN RAISE EXCEPTION 'Os jogos a dinheiro estão fechados para ti.'; END IF;
  IF p_numero IS NOT NULL AND (p_numero < 0 OR p_numero > 71) THEN RAISE EXCEPTION 'O número tem de estar entre 000 e 71.'; END IF;

  PERFORM public.sorte_processar();
  v_dia := public.sorte_dia_sorteio();
  PERFORM public.lotaria_garantir(v_dia);

  PERFORM pg_advisory_xact_lock(hashtext('lotaria:' || uid_me::text));
  SELECT count(*) INTO v_n FROM bilhetes WHERE jogador_id = uid_me AND tipo = 'lotaria' AND dia = v_dia;
  IF v_n >= 10 THEN RAISE EXCEPTION 'Já tens 10 bilhetes para este sorteio. Volta depois das 20h.'; END IF;

  v_num := lpad(COALESCE(p_numero, floor(random() * 1000)::int)::text, 3, '0');
  IF p_numero IS NULL THEN
    FOR i IN 1..30 LOOP
      EXIT WHEN NOT EXISTS (SELECT 1 FROM bilhetes WHERE jogador_id = uid_me AND tipo = 'lotaria' AND dia = v_dia AND numero = v_num);
      v_num := lpad(floor(random() * 1000)::int::text, 3, '0');
    END LOOP;
  END IF;
  IF EXISTS (SELECT 1 FROM bilhetes WHERE jogador_id = uid_me AND tipo = 'lotaria' AND dia = v_dia AND numero = v_num) THEN
    RAISE EXCEPTION 'Já tens o bilhete % neste sorteio. Escolhe outro número.', v_num;
  END IF;

  UPDATE jogadores SET kumbu = kumbu - preco WHERE id = uid_me AND kumbu >= preco;
  IF NOT FOUND THEN RAISE EXCEPTION 'Não tens dinheiro: o bilhete custa % MT.', preco; END IF;

  INSERT INTO bilhetes (jogador_id, tipo, valor, premio, ganhou, numero, dia)
  VALUES (uid_me, 'lotaria', preco, 0, false, v_num, v_dia) RETURNING id INTO v_id;

  UPDATE lotaria_sorteios SET pote = pote + preco WHERE dia = v_dia AND NOT sorteado RETURNING pote INTO v_pote;

  RETURN jsonb_build_object(
    'ok', true, 'numero', v_num, 'bilhete_id', v_id, 'pote', v_pote, 'dia', v_dia,
    'msg', '🎟️ Bilhete ' || v_num || ' comprado! O pote subiu para ' || replace(to_char(v_pote, 'FM999,71,71,71'), ',', '.') || ' MT. Sorteio às 20h.',
    'tipo', 'neutro',
    'jogador', (SELECT to_jsonb(jj) FROM jogadores jj WHERE id = uid_me));
END $function$
;

CREATE OR REPLACE FUNCTION public.comprar_casa(p_casa text, p_morar boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); j jogadores%rowtype; c casas%rowtype; v_base bigint; v_preco bigint; v_pid bigint; v_nb text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  SELECT * INTO c FROM casas WHERE id = p_casa;
  IF NOT FOUND THEN RAISE EXCEPTION 'Essa casa não existe.'; END IF;
  IF c.preco_ouro IS NOT NULL THEN RAISE EXCEPTION 'Esta casa VIP só se compra com Ouro.'; END IF;
  SELECT * INTO j FROM jogadores WHERE id = v_uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ainda não tens personagem.'; END IF;
  IF j.bairro IS DISTINCT FROM c.bairro THEN
    SELECT nome INTO v_nb FROM bairros WHERE id = c.bairro;
    RAISE EXCEPTION 'Essa casa fica em %. Vai até lá primeiro.', COALESCE(v_nb, c.bairro);
  END IF;
  IF EXISTS (SELECT 1 FROM propriedades WHERE dono = v_uid AND casa = p_casa) THEN RAISE EXCEPTION 'Já és dono/a de uma casa aqui.'; END IF;
  v_base := c.renda * 60;
  v_preco := v_base + floor(v_base * public.meu_preco_kota() / 100.0)::bigint;
  IF COALESCE(j.kumbu, 0) < v_preco THEN RAISE EXCEPTION 'Não tens mula suficiente: custa % MT.', v_preco; END IF;
  UPDATE jogadores SET kumbu = kumbu - v_preco WHERE id = v_uid;
  INSERT INTO propriedades (dono, casa, bairro) VALUES (v_uid, c.id, c.bairro) RETURNING id INTO v_pid;
  IF p_morar THEN
    PERFORM public._casa_sair(v_uid);
    UPDATE jogadores SET casa = c.id, propriedade = v_pid, lar = NULL WHERE id = v_uid;
  END IF;
  RETURN jsonb_build_object('ok', true, 'prop_id', v_pid, 'tipo', 'bom',
    'msg', '🔑 Compraste ' || c.nome || ' por ' || v_preco || ' MT!' || CASE WHEN p_morar THEN ' Bem-vindo/a a casa.' ELSE ' Podes arrendá-la a outros.' END,
    'jogador', public.jogador_json(v_uid));
END $function$
;

CREATE OR REPLACE FUNCTION public.comprar_casa_ouro(p_casa text, p_morar boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); j jogadores%rowtype; c casas%rowtype; v_pid bigint; v_nb text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  SELECT * INTO c FROM casas WHERE id = p_casa AND preco_ouro IS NOT NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Essa casa não é VIP.'; END IF;
  SELECT * INTO j FROM jogadores WHERE id = v_uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ainda não tens personagem.'; END IF;
  IF j.bairro IS DISTINCT FROM c.bairro THEN
    SELECT nome INTO v_nb FROM bairros WHERE id = c.bairro;
    RAISE EXCEPTION 'Essa casa fica em %. Vai até lá primeiro.', COALESCE(v_nb, c.bairro);
  END IF;
  IF EXISTS (SELECT 1 FROM propriedades WHERE dono = v_uid AND casa = p_casa) THEN RAISE EXCEPTION 'Já és dono/a de uma casa aqui.'; END IF;
  IF COALESCE(j.ouro, 0) < c.preco_ouro THEN RAISE EXCEPTION 'Precisas de % Ouro. Tens %.', c.preco_ouro, COALESCE(j.ouro, 0); END IF;
  UPDATE jogadores SET ouro = ouro - c.preco_ouro WHERE id = v_uid;
  INSERT INTO propriedades (dono, casa, bairro) VALUES (v_uid, c.id, c.bairro) RETURNING id INTO v_pid;
  IF p_morar THEN
    PERFORM public._casa_sair(v_uid);
    UPDATE jogadores SET casa = c.id, propriedade = v_pid, lar = NULL WHERE id = v_uid;
  END IF;
  RETURN jsonb_build_object('ok', true, 'prop_id', v_pid, 'tipo', 'bom', 'msg', '👑 ' || c.nome || ' é tua!', 'jogador', public.jogador_json(v_uid));
END $function$
;

CREATE OR REPLACE FUNCTION public.comprar_com_ouro(p_item text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  custo  int;
  msg    text;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  IF p_item = 'energia_total' THEN
    custo := 50;
    IF COALESCE(jj.ouro, 0) < custo THEN RETURN jsonb_build_object('erro', 'sem_ouro'); END IF;
    UPDATE jogadores SET ouro = ouro - custo, energia = COALESCE(energia_max, 100) WHERE id = uid_me;
    msg := '⚡ Energia totalmente restaurada!';
  ELSIF p_item = 'fome_total' THEN
    custo := 30;
    IF COALESCE(jj.ouro, 0) < custo THEN RETURN jsonb_build_object('erro', 'sem_ouro'); END IF;
    UPDATE jogadores SET ouro = ouro - custo, fome = 100 WHERE id = uid_me;
    msg := '🍽️ Fome totalmente satisfeita!';
  ELSIF p_item = 'saude_total' THEN
    custo := 100;
    IF COALESCE(jj.ouro, 0) < custo THEN RETURN jsonb_build_object('erro', 'sem_ouro'); END IF;
    UPDATE jogadores SET ouro = ouro - custo, saude = 100 WHERE id = uid_me;
    msg := '❤️ Saúde totalmente restaurada!';
  ELSE
    RETURN jsonb_build_object('erro', 'item_invalido');
  END IF;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', msg, 'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.comprar_com_ouro(p_tipo text, p_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype; v_nome text; v_ouro int; v_p jsonb;
begin
  if p_tipo <> 'item' then raise exception 'Isso não se compra com Ouro.'; end if;
  select * into j from jogadores where id = auth.uid() for update;
  if not found then raise exception 'Ainda não tens personagem'; end if;
  if p_id ~ '^\d{4}w\d{2}_(popular|centro|luxo)-\d$' then
    v_p := public._moda_peca(p_id);
    if v_p is null or not public._moda_semana_ok(p_id) then raise exception 'Essa peça já não está à venda.'; end if;
    v_nome := v_p->>'nome'; v_ouro := (v_p->>'preco_ouro')::int;
  else
    select nome, preco_ouro into v_nome, v_ouro from itens where id = p_id;
    if v_nome is null then raise exception 'Esse item não existe.'; end if;
  end if;
  if v_ouro is null then raise exception 'Este item não se compra com Ouro.'; end if;
  if p_id = any(coalesce(j.itens,'{}')) then raise exception 'Já tens isto.'; end if;
  if coalesce(j.ouro,0) < v_ouro then raise exception 'Não tens Ouro que chegue (precisas de % e tens %).', v_ouro, coalesce(j.ouro,0); end if;
  update jogadores set ouro = ouro - v_ouro, itens = array_append(coalesce(itens,'{}'), p_id) where id = j.id;
  return public._ret(j.id, '✅ ' || v_nome || ' comprado com ' || v_ouro || ' Ouro!');
end $function$
;

CREATE OR REPLACE FUNCTION public.comprar_imovel(p_prop bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); pr propriedades%rowtype; j jogadores%rowtype; c casas%rowtype;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  SELECT * INTO pr FROM propriedades WHERE id = p_prop FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Esse imóvel já não existe.'; END IF;
  IF pr.dono = v_uid THEN RAISE EXCEPTION 'Esta casa já é tua.'; END IF;
  IF NOT pr.a_venda OR pr.preco_venda IS NULL THEN RAISE EXCEPTION 'Esta casa já não está à venda.'; END IF;
  SELECT * INTO j FROM jogadores WHERE id = v_uid FOR UPDATE;
  IF COALESCE(j.kumbu, 0) < pr.preco_venda THEN RAISE EXCEPTION 'Não tens mula suficiente: custa % MT.', pr.preco_venda; END IF;
  SELECT * INTO c FROM casas WHERE id = pr.casa;
  UPDATE jogadores SET kumbu = kumbu - pr.preco_venda WHERE id = v_uid;
  UPDATE jogadores SET kumbu = kumbu + pr.preco_venda WHERE id = pr.dono;
  UPDATE mobilia SET propriedade = NULL WHERE propriedade = pr.id AND dono = pr.dono;
  UPDATE propriedades SET dono = v_uid, a_venda = false, preco_venda = NULL, npc = false,
         renda = CASE WHEN inquilino IS NULL THEN NULL ELSE renda END WHERE id = pr.id;
  PERFORM public._notificar(pr.dono, 'bom', '💰 ' || j.nome || ' comprou ' || c.nome || ' por ' || pr.preco_venda || ' MT.');
  RETURN jsonb_build_object('ok', true, 'tipo', 'bom', 'msg', '🔑 Compraste ' || c.nome || ' por ' || pr.preco_venda || ' MT.', 'jogador', public.jogador_json(v_uid));
END $function$
;

CREATE OR REPLACE FUNCTION public.comprar_item(p_item_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  it     itens%rowtype;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_personagem'); END IF;

  SELECT * INTO it FROM itens WHERE id = p_item_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'item_nao_encontrado'); END IF;

  -- Já tem?
  IF p_item_id = ANY(COALESCE(jj.itens, '{}'::text[])) THEN
    RETURN jsonb_build_object('erro', 'ja_tens');
  END IF;

  -- Verificar nível mínimo
  IF COALESCE(it.nivel, 1) > COALESCE(jj.nivel, 1) THEN
    RETURN jsonb_build_object('erro', 'nivel_insuficiente', 'precisa_nivel', it.nivel);
  END IF;

  -- Verificar dinheiro
  IF COALESCE(jj.kumbu, 0) < it.preco THEN
    RETURN jsonb_build_object('erro', 'sem_dinheiro', 'precisa', it.preco);
  END IF;

  UPDATE jogadores SET
    kumbu = kumbu - it.preco,
    itens = array_append(COALESCE(itens, '{}'::text[]), p_item_id)
  WHERE id = uid_me;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object(
    'ok',     true,
    'msg',    COALESCE(it.emoji, '🛍️') || ' ' || it.nome || ' comprado por ' || it.preco || ' MT!',
    'tipo',   'bom',
    'jogador', to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.comprar_item_bebe(p_item text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); me jogadores%rowtype; custo bigint; nm text;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  custo := CASE p_item WHEN 'berco' THEN 2100 WHEN 'fraldas' THEN 430 WHEN 'carrinho' THEN 1800 WHEN 'cadeira' THEN 1300 END;
  IF custo IS NULL THEN RAISE EXCEPTION 'Item inválido.'; END IF;
  nm := CASE p_item WHEN 'berco' THEN 'o berço' WHEN 'fraldas' THEN 'as fraldas' WHEN 'carrinho' THEN 'o carrinho' ELSE 'a cadeira do carro' END;
  SELECT * INTO me FROM jogadores WHERE id = u FOR UPDATE;
  IF EXISTS (SELECT 1 FROM bebe_itens WHERE jogador_id = u AND item = p_item) THEN RAISE EXCEPTION 'Já compraste isso.'; END IF;
  IF me.kumbu < custo THEN RAISE EXCEPTION 'Não tens dinheiro suficiente (% MT).', custo; END IF;
  UPDATE jogadores SET kumbu = kumbu - custo WHERE id = u RETURNING * INTO me;
  INSERT INTO bebe_itens (jogador_id, item) VALUES (u, p_item);
  RETURN jsonb_build_object('ok', true, 'msg', '🧸 Compraste ' || nm || '.', 'tipo', 'bom', 'jogador', to_jsonb(me));
END $function$
;

CREATE OR REPLACE FUNCTION public.comprar_movel(p_movel text, p_online boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype; m moveis%rowtype; lim int; n int; custo bigint;
begin
  select * into j from jogadores where id = auth.uid() for update;
  if not found then raise exception 'Ainda não tens personagem'; end if;
  select * into m from moveis where id = p_movel and preco > 0;
  if not found then raise exception 'Esse móvel não existe'; end if;
  custo := case when p_online then ceil(m.preco * 115 / 100.0)::bigint + 36 else m.preco end;
  lim := 60 + coalesce(j.armazem_extra, 0);
  select count(*) into n from mobilia where dono = j.id and x is null;
  if n >= lim then raise exception 'O armazém está cheio (% móveis). Põe móveis na casa ou amplia o armazém.', lim; end if;
  if coalesce(j.kumbu, 0) < custo then raise exception 'O/a % custa % MT e só tens % MT de mula.', m.nome, custo, coalesce(j.kumbu, 0); end if;
  update jogadores set kumbu = kumbu - custo where id = j.id;
  insert into mobilia (dono, tipo, nome, movel) values (j.id, m.tipo, m.nome, m.id);
  return public._ret(j.id, '🛋️ ' || m.nome || ' comprado! Está no armazém: carrega em 🔨 Decorar para o pôr em casa.');
end $function$
;

CREATE OR REPLACE FUNCTION public.comprar_online(p_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  custo  bigint;
  msg    text;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  custo := CASE p_id
    WHEN 'roupas_casuais' THEN 570
    WHEN 'roupas_formais' THEN 1800
    WHEN 'sapatos'        THEN 860
    WHEN 'fragancia'      THEN 1100
    WHEN 'mochila'        THEN 710
    WHEN 'oculos'         THEN 1400
    ELSE NULL
  END;
  IF custo IS NULL THEN RETURN jsonb_build_object('erro', 'produto_invalido'); END IF;
  IF COALESCE(jj.kumbu, 0) < custo THEN RETURN jsonb_build_object('erro', 'sem_dinheiro'); END IF;
  UPDATE jogadores
  SET kumbu = kumbu - custo,
      aparencia_nivel = LEAST(100, COALESCE(aparencia_nivel, 50) + 5)
  WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  msg := '🛍️ Comprado ' || p_id || '! Aparência +5.';
  RETURN jsonb_build_object('ok', true, 'msg', msg, 'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.comprar_protecao()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  custo  bigint := 1800;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  IF COALESCE(jj.kumbu, 0) < custo THEN RETURN jsonb_build_object('erro', 'sem_dinheiro'); END IF;
  UPDATE jogadores
  SET kumbu = kumbu - custo,
      protecao = true,
      protecao_ate = now() + interval '24 hours'
  WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '🔒 Proteção ativa por 24h.', 'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.comprar_seguro()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype; custo bigint := 1100; base timestamptz;
begin
  select * into j from jogadores where id = auth.uid() for update;
  if not found then raise exception 'Ainda não tens personagem'; end if;
  if coalesce(j.kumbu, 0) < custo then raise exception 'O seguro custa % MT e só tens % MT de mula.', custo, coalesce(j.kumbu, 0); end if;
  base := greatest(now(), coalesce(j.seguro_ate, now()));
  update jogadores set kumbu = kumbu - custo, seguro = true, seguro_ate = base + interval '7 days' where id = j.id;
  select * into j from jogadores where id = j.id;
  return jsonb_build_object('ok', true, 'msg', '🛡️ Seguro de saúde ativo por mais 7 dias.', 'tipo', 'bom', 'jogador', to_jsonb(j));
end $function$
;

CREATE OR REPLACE FUNCTION public.comprar_vantagem(p_tipo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  custo  bigint;
  msg    text;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  IF p_tipo = 'energia_max' THEN
    custo := 3600;
    IF COALESCE(jj.kumbu, 0) < custo THEN RETURN jsonb_build_object('erro', 'sem_dinheiro'); END IF;
    UPDATE jogadores SET kumbu = kumbu - custo, energia_max = COALESCE(energia_max, 100) + 20 WHERE id = uid_me;
    msg := '⚡ Energia máxima aumentada!';
  ELSIF p_tipo = 'fome_lenta' THEN
    custo := 2100;
    IF COALESCE(jj.kumbu, 0) < custo THEN RETURN jsonb_build_object('erro', 'sem_dinheiro'); END IF;
    UPDATE jogadores SET kumbu = kumbu - custo, fome_lenta = true WHERE id = uid_me;
    msg := '🍽️ Metabolismo lento ativo!';
  ELSE
    RETURN jsonb_build_object('erro', 'tipo_invalido');
  END IF;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', msg, 'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.conta_casal(p_valor bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); r relacoes%rowtype; j jogadores%rowtype;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  SELECT * INTO r FROM relacoes WHERE romance = 'casados' AND (a = v_uid OR b = v_uid) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Só casais casados têm conta conjunta.'; END IF;
  IF p_valor IS NULL OR p_valor = 0 THEN RAISE EXCEPTION 'Escreve um valor.'; END IF;
  SELECT * INTO j FROM jogadores WHERE id = v_uid FOR UPDATE;
  IF p_valor > 0 THEN
    IF COALESCE(j.kumbu, 0) < p_valor THEN RAISE EXCEPTION 'Não tens mula suficiente: precisas de % MT.', p_valor; END IF;
  ELSE
    IF r.cofre < -p_valor THEN RAISE EXCEPTION 'A conta do casal só tem % MT.', r.cofre; END IF;
  END IF;
  UPDATE jogadores SET kumbu = kumbu - p_valor WHERE id = v_uid;
  UPDATE relacoes SET cofre = cofre + p_valor WHERE id = r.id;
  RETURN jsonb_build_object('ok', true, 'tipo', 'info', 'msg', CASE WHEN p_valor > 0 THEN '🏦 Puseste ' || p_valor || ' MT na conta do casal.' ELSE '🏦 Tiraste ' || (-p_valor) || ' MT da conta do casal.' END,
                            'jogador', public.jogador_json(v_uid));
END $function$
;

CREATE OR REPLACE FUNCTION public.contratar_ama(p_id bigint, p_dias integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); f filhos%rowtype; me jogadores%rowtype; custo bigint;
BEGIN
  f := public._filho_meu(p_id); PERFORM public._bebe_tick(p_id);
  IF p_dias IS NULL OR p_dias < 1 OR p_dias > 7 THEN RAISE EXCEPTION 'Escolhe entre 1 e 7 dias.'; END IF;
  custo := 290 * p_dias; SELECT * INTO me FROM jogadores WHERE id = u FOR UPDATE;
  IF me.kumbu < custo THEN RAISE EXCEPTION 'Não tens dinheiro suficiente (% MT).', custo; END IF;
  UPDATE jogadores SET kumbu = kumbu - custo WHERE id = u RETURNING * INTO me;
  UPDATE bebes_estado SET ama_ate = greatest(coalesce(ama_ate, now()), now()) + make_interval(days => p_dias) WHERE filho_id = p_id;
  RETURN jsonb_build_object('ok', true, 'msg', '🤝 A ama cuida de ' || f.nome || ' durante ' || p_dias || ' dia(s).', 'tipo', 'bom', 'jogador', to_jsonb(me));
END $function$
;

CREATE OR REPLACE FUNCTION public.contratar_empregado(p_tipo text, p_sim boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype; sal bigint;
begin
  select * into j from jogadores where id = auth.uid() for update;
  if not found then raise exception 'Ainda não tens personagem'; end if;
  sal := case p_tipo when 'empregada' then 430 when 'cozinheiro' then 570 when 'seguranca' then 860 when 'motorista' then 1100 else null end;
  if sal is null then raise exception 'Esse trabalho não existe'; end if;
  if not p_sim then
    delete from empregados_casa where dono = j.id and tipo = p_tipo;
    if not found then raise exception 'Não tens esse empregado'; end if;
    return jsonb_build_object('ok', true, 'msg', 'Despediste o/a empregado/a.', 'tipo', 'neutro', 'jogador', to_jsonb(j));
  end if;
  if j.casa is null then raise exception 'Primeiro precisas de uma casa (arrenda ou compra em Imóveis).'; end if;
  if exists (select 1 from empregados_casa where dono = j.id and tipo = p_tipo) then raise exception 'Já tens esse empregado'; end if;
  if coalesce(j.kumbu, 0) < sal * 3 then raise exception 'Para contratar precisas de pelo menos % MT de reserva (3 dias de salário). Tens % MT.', sal * 3, coalesce(j.kumbu, 0); end if;
  insert into empregados_casa (dono, tipo, salario) values (j.id, p_tipo, sal);
  return jsonb_build_object('ok', true, 'msg', '✅ Contrataste! O salário de ' || sal || ' MT/dia paga-se sozinho.', 'tipo', 'bom', 'jogador', to_jsonb(j));
end $function$
;

CREATE OR REPLACE FUNCTION public.convidar_encontro(p_para uuid, p_tipo text, p_local text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare uid_me uuid := auth.uid();
begin
  insert into pedidos (de, para, tipo, dados)
  values (uid_me, p_para, 'encontro',
    jsonb_build_object('tipo', p_tipo, 'local', p_local));
  return jsonb_build_object('ok', true);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.corrupcao_dia()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare m record; j jogadores%rowtype;
begin
  update municipios set corrupcao = greatest(0, least(100, corrupcao + case when corrupcao > 20 then -1 else 1 end)),
    energia = greatest(0, energia - corrupcao / 100.0), agua = greatest(0, agua - corrupcao / 100.0) where true;
  update agentes a set integridade = greatest(0, least(100, a.integridade + case when (select corrupcao from municipios where id = a.municipio) > 40 then -1 else 1 end)) where true;
  for m in select * from municipios where admin is not null loop
    select * into j from jogadores where id = m.admin;
    if j.corrupcao >= 30 and random() * 100 < j.corrupcao / 4.0 then
      perform _exonerar(m.id, 'Uma auditoria do Tribunal Administrativo encontrou fundos desviados.');
    end if;
  end loop;
end $function$
;

CREATE OR REPLACE FUNCTION public.credito_pagar(p_valor bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  cr     creditos_empresa%rowtype;
  falta  bigint;
  pagar  bigint;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  SELECT * INTO cr FROM creditos_empresa WHERE jogador = uid_me AND pago_em IS NULL LIMIT 1;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_credito'); END IF;
  falta := cr.devido - cr.pago;
  pagar := LEAST(p_valor, falta, COALESCE(jj.kumbu, 0));
  IF pagar <= 0 THEN RETURN jsonb_build_object('erro', 'sem_dinheiro'); END IF;
  UPDATE jogadores SET kumbu = kumbu - pagar WHERE id = uid_me;
  UPDATE creditos_empresa
  SET pago = pago + pagar,
      pago_em = CASE WHEN pago + pagar >= devido THEN now() ELSE NULL END
  WHERE id = cr.id;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '🏦 Pagaste ' || pagar || ' MT ao banco.', 'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.criar_empresa(p_tipo text, p_nome text, p_gasosa boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me     uuid := auth.uid();
  jj         jogadores%rowtype;
  custo      bigint;
  licenca    bigint := 1800;
  total      bigint;
  pede       text;
  n_negocios int;
  ouro_extra int := 900;
  novo_id    uuid;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;

  IF _emp_custo(p_tipo) IS NULL THEN RETURN jsonb_build_object('erro', 'tipo_invalido'); END IF;

  pede := _emp_pede(p_tipo);
  IF pede IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM empresas WHERE dono = uid_me AND tipo = pede AND NOT falida) THEN
      RETURN jsonb_build_object('erro', 'precisa_' || pede);
    END IF;
  END IF;

  IF NOT _emp_req_ok(p_tipo, COALESCE(jj.estudo,0), COALESCE(jj.reputacao,0)) THEN
    RETURN jsonb_build_object('erro', 'requisitos_nao_cumpridos');
  END IF;

  custo := _emp_custo(p_tipo);
  IF p_gasosa THEN licenca := licenca + 2900; END IF;
  total := custo + licenca;

  SELECT COUNT(*) INTO n_negocios FROM empresas WHERE dono = uid_me AND NOT falida AND matriz IS NULL;
  IF n_negocios >= 3 THEN
    IF COALESCE(jj.ouro, 0) < ouro_extra THEN
      RETURN jsonb_build_object('erro', 'sem_ouro_extra');
    END IF;
  END IF;

  IF COALESCE(jj.kumbu, 0) < total THEN RETURN jsonb_build_object('erro', 'sem_dinheiro'); END IF;

  UPDATE jogadores SET kumbu = kumbu - total WHERE id = uid_me;
  IF n_negocios >= 3 THEN
    UPDATE jogadores SET ouro = ouro - ouro_extra WHERE id = uid_me;
  END IF;

  INSERT INTO empresas (dono, nome, tipo, bairro, caixa, nivel, tamanho, contas_desde, staff)
  VALUES (uid_me, p_nome, p_tipo, jj.bairro, 0, 1, 'quiosque', (now() + interval '7 days')::date, 2)
  RETURNING id INTO novo_id;

  IF NOT p_gasosa THEN
    UPDATE empresas SET licenca_ate = now() + interval '2 hours' WHERE id = novo_id;
  END IF;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '🏪 Negócio aberto!', 'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.criar_empresa_credito(p_tipo text, p_nome text, p_gasosa boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me  uuid := auth.uid();
  jj      jogadores%rowtype;
  custo   bigint;
  licenca bigint := 1800;
  total   bigint;
  falta   bigint;
  pct     numeric;
  novo_id uuid;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;

  IF EXISTS (SELECT 1 FROM empresas WHERE dono = uid_me AND NOT falida) THEN
    RETURN jsonb_build_object('erro', 'ja_tem_negocio');
  END IF;

  custo := _emp_custo(p_tipo);
  IF custo IS NULL OR custo > 71000 THEN RETURN jsonb_build_object('erro', 'custo_alto'); END IF;
  IF p_gasosa THEN licenca := licenca + 2900; END IF;
  total := custo + licenca;
  falta := GREATEST(0, total - COALESCE(jj.kumbu, 0));
  IF falta = 0 THEN RETURN jsonb_build_object('erro', 'nao_precisa_credito'); END IF;

  pct := CASE WHEN custo < 14000 THEN 0.25 WHEN custo < 29000 THEN 0.30 ELSE 0.35 END;
  IF p_gasosa THEN pct := pct + 0.10; END IF;

  UPDATE jogadores SET kumbu = 0 WHERE id = uid_me;

  INSERT INTO empresas (dono, nome, tipo, bairro, caixa, nivel, tamanho, contas_desde, staff)
  VALUES (uid_me, p_nome, p_tipo, jj.bairro, 0, 1, 'quiosque', (now() + interval '7 days')::date, 2)
  RETURNING id INTO novo_id;

  IF NOT p_gasosa THEN
    UPDATE empresas SET licenca_ate = now() + interval '2 hours' WHERE id = novo_id;
  END IF;

  INSERT INTO creditos_empresa (jogador, empresa, devido, pago, pct)
  VALUES (uid_me, novo_id, CEIL(falta * 1.15), 0, pct);

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '🏦 Crédito aprovado! Negócio aberto.', 'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.criar_empresa_ouro(p_tipo text, p_nome text, p_gasosa boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me  uuid := auth.uid();
  jj      jogadores%rowtype;
  custo   bigint;
  licenca bigint := 25000;
  total   bigint;
  falta   bigint;
  ouro_f  int;
  novo_id uuid;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;

  custo := _emp_custo(p_tipo);
  IF custo IS NULL THEN RETURN jsonb_build_object('erro', 'tipo_invalido'); END IF;
  IF p_gasosa THEN licenca := licenca + 40000; END IF;
  total := custo + licenca;
  falta := GREATEST(0, total - COALESCE(jj.kumbu, 0));
  ouro_f := CEIL(falta::numeric / 100);

  IF COALESCE(jj.ouro, 0) < ouro_f THEN RETURN jsonb_build_object('erro', 'sem_ouro'); END IF;

  UPDATE jogadores
  SET kumbu = GREATEST(0, kumbu - total),
      ouro  = ouro - ouro_f
  WHERE id = uid_me;

  INSERT INTO empresas (dono, nome, tipo, bairro, caixa, nivel, tamanho, contas_desde, staff)
  VALUES (uid_me, p_nome, p_tipo, jj.bairro, 0, 1, 'quiosque', (now() + interval '7 days')::date, 2)
  RETURNING id INTO novo_id;

  IF NOT p_gasosa THEN
    UPDATE empresas SET licenca_ate = now() + interval '2 hours' WHERE id = novo_id;
  END IF;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '🏪 Negócio aberto com Ouro!', 'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.criar_grupo(p_tipo text, p_nome text, p_descricao text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype; gid bigint; v_nome text := trim(coalesce(p_nome,''));
begin
  select * into j from jogadores where id = auth.uid() for update;
  if not found then raise exception 'Ainda não tens personagem'; end if;
  if p_tipo not in ('igreja','clube','associacao') then raise exception 'Tipo de grupo inválido'; end if;
  if char_length(v_nome) < 3 then raise exception 'O nome tem de ter pelo menos 3 letras.'; end if;
  if exists (select 1 from grupos g where g.criado_por = j.id) then raise exception 'Já fundaste um grupo.'; end if;
  if exists (select 1 from grupos g where lower(g.nome) = lower(v_nome)) then raise exception 'Já existe um grupo com esse nome.'; end if;
  if coalesce(j.kumbu,0) < 3600 then raise exception 'Fundar um grupo custa 3600 MT e só tens % MT de mula.', coalesce(j.kumbu,0); end if;
  update jogadores set kumbu = kumbu - 3600 where id = j.id;
  insert into grupos(nome, tipo, bairro, descricao, criado_por) values (left(v_nome, 40), p_tipo, j.bairro, left(nullif(trim(coalesce(p_descricao,'')),''), 140), j.id) returning id into gid;
  insert into membros(grupo_id, jogador_id, papel) values (gid, j.id, 'lider');
  return public._ret(j.id, '🤝 Grupo "' || left(v_nome,40) || '" fundado! (−3600 MT)');
end $function$
;

CREATE OR REPLACE FUNCTION public.criar_personagem(p_nome text, p_aparencia jsonb, p_maior boolean, p_disp text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_r numeric := random();
  v_classe text; v_kumbu bigint; v_bairro text; v_pais text; v_prov text; v_itens text[];
  v_bairros text[]; v_pai text[] := array['Armando','Carlos','Domingos','Eduardo','Filipe','Gilberto','Horácio','Ivan','João','Lúcio','Manuel','Nelson','Orlando','Paulo','Rafael','Sérgio','Tomás','Vasco','Zacarias','Alberto','Benedito','Celestino'];
  v_mae text[] := array['Amélia','Beatriz','Celeste','Dina','Esperança','Fátima','Graça','Helena','Inês','Joana','Lurdes','Maria','Noémia','Olga','Paula','Rosa','Sofia','Teresa','Vitória','Zaida','Ana','Conceição','Dulce','Eugénia'];
  v_ap text[] := array['Machava','Tembe','Mondlane','Sitoe','Cossa','Nhantumbo','Bila','Macamo','Muianga','Mangue','Zitha','Chirindza','Mabunda','Guambe','Mavie','Nuvunga','Chissano','Langa','Mazive','Cumbe','Mucavel','Nhaca','Mahanjane'];
  v_provs text[] := array['Gaza','Inhambane','Zambézia','Nampula','Sofala','Manica','Tete','Cabo Delgado','Niassa'];
begin
  if v_uid is null then raise exception 'Sessão inválida. Entra de novo.'; end if;
  if exists (select 1 from public.jogadores where id = v_uid) then raise exception 'Já tens personagem.'; end if;
  if not coalesce(p_maior, false) then raise exception 'Confirma que tens 18 anos ou mais para jogar.'; end if;
  if p_nome is null or p_nome !~ '^[A-Za-z0-9_]{3,16}$' then raise exception 'O nome deve ter 3 a 16 caracteres: letras, números ou _'; end if;
  if exists (select 1 from public.jogadores where lower(nome) = lower(p_nome)) then raise exception 'Esse nome já está em uso.'; end if;
  if p_disp is not null and (select count(*) from public.dispositivos where disp = p_disp and jogador_id <> v_uid) >= 3 then
    raise exception 'Este aparelho já tem 3 contas, o máximo.';
  end if;

  -- Lotaria da vida: 60% bairro, 30% cidade, 10% elite
  v_classe := case when v_r < 0.60 then 'musseque' when v_r < 0.90 then 'media' else 'rica' end;
  v_kumbu  := case v_classe when 'musseque' then 1400 when 'media' then 11000 else 110000 end;
  v_itens := case v_classe when 'musseque' then array['radio','mochila'] when 'media' then array['telemovel','bicicleta','mochila'] else array['telemovel','laptop','tv','carro_velho'] end;
  v_bairros := case v_classe
    when 'musseque' then array['polana_canico','maxaquene','magoanine','mussequene','catembe']
    when 'media' then array['alto_mae','baixa','bairro_central','costa_do_sol']
    else array['sommerschield','costa_do_sol'] end;
  select b into v_bairro from unnest(v_bairros) b where exists (select 1 from public.bairros x where x.id = b) order by random() limit 1;
  if v_bairro is null then select id into v_bairro from public.bairros order by ordem limit 1; end if;
  v_pais := v_pai[1 + floor(random() * array_length(v_pai, 1))::int] || ' ' || v_ap[1 + floor(random() * array_length(v_ap, 1))::int]
    || ' & ' || v_mae[1 + floor(random() * array_length(v_mae, 1))::int] || ' ' || v_ap[1 + floor(random() * array_length(v_ap, 1))::int];
  v_prov := case when random() < 0.65 then 'maputo' else lower(v_provs[1 + floor(random() * array_length(v_provs, 1))::int]) end;

  begin
    insert into public.jogadores (id, nome, aparencia, bairro, maior, classe, kumbu, pais_nome, itens)
    values (v_uid, p_nome, coalesce(p_aparencia, '{}'::jsonb), v_bairro, true, v_classe, v_kumbu, v_pais, v_itens);
  exception when unique_violation then
    raise exception 'Esse nome já está em uso.';
  end;
  if p_disp is not null then
    insert into public.dispositivos (disp, jogador_id) values (left(p_disp, 100), v_uid) on conflict do nothing;
  end if;
  return jsonb_build_object('classe', v_classe, 'kumbu', v_kumbu, 'bairro', v_bairro, 'pais', v_pais, 'provincia', v_prov, 'itens', to_jsonb(v_itens),
    'chance', case v_classe when 'musseque' then 60 when 'media' then 30 else 10 end);
end $function$
;

CREATE OR REPLACE FUNCTION public.criar_personagem(p_nome text, p_bairro text DEFAULT 'polana_canico'::text, p_aparenca jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  novo_id uuid := auth.uid();
  j       jogadores%rowtype;
begin
  if novo_id is null then
    return jsonb_build_object('erro', 'sem_auth');
  end if;
  if exists (select 1 from jogadores where id = novo_id) then
    return jsonb_build_object('erro', 'ja_existe');
  end if;

  insert into jogadores (id, nome, bairro, aparencia, nasceu_em)
  values (novo_id, p_nome, p_bairro, p_aparenca, current_date)
  returning * into j;

  -- criar conta bancária
  insert into banco_contas (jogador_id) values (novo_id) on conflict do nothing;

  -- evento de boas-vindas
  insert into sms (jogador_id, remetente, texto)
  values (novo_id, 'Vida em Moz', 'Bem-vindo/a a Maputo! A vida é uma luta — mas tem graça. 🌴');

  return jsonb_build_object('jogador', to_jsonb(j), 'ok', true);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.criar_sala_privada()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE sala_num integer;
BEGIN
  sala_num := 71 + FLOOR(RANDOM() * 9000)::integer;
  UPDATE jogadores SET sala = sala_num WHERE id = auth.uid();
  RETURN jsonb_build_object('sala', sala_num);
END; $function$
;

CREATE OR REPLACE FUNCTION public.criar_sala_privada(p_nome text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me  uuid := auth.uid();
  jj      jogadores%rowtype;
  sala_id uuid;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  INSERT INTO salas (nome, bairro, tipo, dono_id)
  VALUES (p_nome, jj.bairro, 'privada', uid_me)
  RETURNING id INTO sala_id;
  INSERT INTO salas_membros (sala_id, jogador_id)
  VALUES (sala_id, uid_me)
  ON CONFLICT DO NOTHING;
  RETURN jsonb_build_object('ok', true, 'msg', '🔐 Sala privada criada!',
    'tipo', 'bom', 'sala_id', sala_id, 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crime(p_tipo text, p_alvo uuid DEFAULT NULL::uuid, p_estrelas integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare u uuid := auth.uid(); j jogadores%rowtype; a jogadores%rowtype; m municipios%rowtype;
  risco numeric; en int; grav int; nome text; ganho bigint := 0; vit uuid; sv bigint; smsid uuid; tel text; investe bigint := 0;
  hora int := extract(hour from (now() at time zone 'Africa/Maputo'))::int; est int := least(3, greatest(0, coalesce(p_estrelas,0)));
begin
  select * into j from jogadores where id = u for update;
  if not found then raise exception 'Ainda não tens personagem'; end if;
  if j.preso_ate is not null and j.preso_ate > now() then raise exception 'Estás preso/a.'; end if;
  if j.detencao is not null then raise exception 'Estás detido/a: decide primeiro o que fazer (📱 Justiça).'; end if;
  case p_tipo
    when 'carteira' then risco := 15; en := 15; grav := 1; nome := 'Furto de carteiras';
    when 'burla' then risco := 10; en := 10; grav := 1; nome := 'Burla';
    when 'assalto' then risco := 25; en := 20; grav := 2; nome := 'Assalto';
    when 'contrabando' then risco := 22; en := 30; grav := 2; nome := 'Contrabando'; investe := 1400;
    else raise exception 'Esse esquema não existe.';
  end case;
  if coalesce(j.energia,0) < en then raise exception 'Estás sem energia (precisas de %).', en; end if;
  if investe > 0 and coalesce(j.kumbu,0) < investe then raise exception 'O carregamento custa % MT e só tens % MT de mula.', investe, coalesce(j.kumbu,0); end if;
  if p_tipo = 'assalto' then
    if p_alvo is null or p_alvo = u then raise exception 'Escolhe quem assaltar.'; end if;
    select * into a from jogadores where id = p_alvo for update;
    if not found then raise exception 'Jogador não encontrado.'; end if;
    if a.bairro is distinct from j.bairro then raise exception 'Essa pessoa não está no teu bairro.'; end if;
    if a.criado_em > now() - interval '3 days' then raise exception 'Jogador/a novo/a: protegido/a nos primeiros 3 dias.'; end if;
    if a.protecao_ate is not null and a.protecao_ate > now() then raise exception '% está protegido/a.', a.nome; end if;
    if public._bloqueados(u, p_alvo) then raise exception 'Não podes fazer isso.'; end if;
    if coalesce(a.kumbu,0) < 36 then raise exception '% não tem nada que valha a pena roubar.', a.nome; end if;
    ganho := least(2800, greatest(36, a.kumbu * (10 + floor(random()*15)::int) / 100));
  elsif p_tipo = 'carteira' then ganho := 110 + floor(random()*320)::bigint;
  elsif p_tipo = 'burla' then ganho := 140 + floor(random()*360)::bigint;
  else ganho := 3200 + floor(random()*1800)::bigint; end if;
  select * into m from municipios where id = public._mun(u);
  risco := risco + (coalesce(m.policia,50) - 50) / 5.0 + case when hora >= 22 or hora < 5 then -5 else 0 end + j.procurado / 8.0 - est * 5;
  risco := greatest(3, least(85, risco));
  update jogadores set energia = greatest(0, energia - en) where id = u;
  if random() * 100 < risco then
    if investe > 0 then update jogadores set kumbu = kumbu - investe where id = u; end if;
    insert into crimes (autor, vitima, tipo, valor, bairro, grav, resolvido) values (u, null, p_tipo, 0, j.bairro, grav, false);
    update jogadores set detencao = jsonb_build_object('desde', now(), 'nome', nome, 'grav', grav),
      procurado = least(100, procurado + 10), procurado_em = now() where id = u;
    return _ret(u, '🚔 Foste apanhado/a! Decide o que fazer na app Justiça.', 'mau');
  end if;
  if p_tipo = 'burla' then
    select id into vit from jogadores where id <> u and criado_em < now() - interval '3 days' and (protecao_ate is null or protecao_ate < now()) and kumbu >= 140 and visto_em > now() - interval '48 hours' and not public._bloqueados(u, id) order by random() limit 1;
    if vit is not null then
      sv := greatest(71, least(570, (select kumbu / 10 from jogadores where id = vit)));
      tel := '+258 8' || (2 + floor(random()*5))::int || ' ' || lpad(floor(random()*10000000)::text, 7, '0');
      insert into sms (jogador_id, remetente, texto, estado, tipo, valor) values (vit, tel, 'Mano, a minha conta foi bloqueada e preciso de ajuda urgente: manda-me ' || sv || ' MT, devolvo amanhã. Kanimambo!', 'novo', 'burla', sv) returning id into smsid;
      insert into sms_burlas (sms_id, autor) values (smsid, u);
      perform public._notificar(vit, 'info', '💬 Nova mensagem de ' || tel);
      update jogadores set procurado = least(100, procurado + 4), procurado_em = now() where id = u;
      return _ret(u, '📲 Mensagem enviada a alguém. Se cair, o dinheiro chega-te; se denunciar, a polícia vai atrás de ti.', 'neutro');
    end if;
  end if;
  if p_tipo = 'assalto' then
    update jogadores set kumbu = kumbu - ganho where id = p_alvo;
    perform _notificar(p_alvo, 'mau', '🔪 Foste assaltado/a: levaram-te ' || ganho || ' MT. Podes fazer queixa na app Justiça.');
  end if;
  insert into crimes (autor, vitima, tipo, valor, bairro, grav, resolvido) values (u, case when p_tipo = 'assalto' then p_alvo end, p_tipo, ganho, j.bairro, grav, false);
  update jogadores set kumbu = kumbu + ganho - investe, reputacao = greatest(0, reputacao - 1),
    procurado = least(100, procurado + grav * 8), procurado_em = now() where id = u;
  return _ret(u, '💰 Resultou! Ganhas ' || (ganho - investe) || ' MT.', 'bom');
end $function$
;

CREATE OR REPLACE FUNCTION public.crime_cometer(p_tipo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me   uuid := auth.uid();
  jj       jogadores%rowtype;
  vitima   jogadores%rowtype;
  ganho    bigint;
  prob_suc int;
  prob_det int;
  sucesso  boolean;
  detido   boolean;
  msg      text;
  tipo_msg text := 'neutro';
  cooldown interval := interval '30 minutes';
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_personagem'); END IF;

  -- Já está preso?
  IF jj.preso_ate IS NOT NULL AND jj.preso_ate > now() THEN
    RETURN jsonb_build_object('erro', 'ja_preso');
  END IF;

  -- Cooldown de crimes (usar visto_em como proxy de último crime)
  -- (sem campo dedicado, aceitar sempre)

  CASE p_tipo
    WHEN 'carteirista' THEN
      ganho    := 140 + floor(random() * 360)::int;
      prob_suc := 65; -- 65% sucesso
      prob_det := 25; -- 25% detenção se sucesso, 60% se falha

    WHEN 'assalto_carro' THEN
      ganho    := 1100 + floor(random() * 1400)::int;
      prob_suc := 45;
      prob_det := 40;

    WHEN 'assalto_casa' THEN
      ganho    := 710 + floor(random() * 1100)::int;
      prob_suc := 50;
      prob_det := 35;

    WHEN 'trafico' THEN
      ganho    := 1800 + floor(random() * 2100)::int;
      prob_suc := 40;
      prob_det := 50;

    WHEN 'fraude' THEN
      ganho    := 570 + floor(random() * 860)::int;
      prob_suc := 60;
      prob_det := 20;

    ELSE
      RETURN jsonb_build_object('erro', 'tipo_invalido');
  END CASE;

  sucesso := floor(random() * 100)::int < prob_suc;
  detido  := floor(random() * 100)::int < (CASE WHEN sucesso THEN prob_det ELSE prob_det + 30 END);

  IF sucesso THEN
    -- Escolher vítima aleatória (pode ser sem vítima)
    SELECT * INTO vitima FROM jogadores
    WHERE id != uid_me AND kumbu >= ganho / 2
    ORDER BY random() LIMIT 1;

    IF FOUND AND vitima.id IS NOT NULL THEN
      UPDATE jogadores SET kumbu = kumbu - ganho / 2 WHERE id = vitima.id;
    END IF;

    UPDATE jogadores SET
      kumbu      = kumbu + ganho,
      reputacao  = GREATEST(-100, COALESCE(reputacao, 0) - 3)
    WHERE id = uid_me;

    -- Registar crime
    INSERT INTO crimes (autor, vitima, tipo, valor, resolvido)
    VALUES (uid_me, CASE WHEN vitima.id IS NOT NULL THEN vitima.id ELSE NULL END,
            p_tipo, ganho, false);

    msg := '💰 Conseguiste! +' || ganho || ' MT. ';
    tipo_msg := 'bom';
  ELSE
    UPDATE jogadores SET
      reputacao = GREATEST(-100, COALESCE(reputacao, 0) - 5)
    WHERE id = uid_me;
    msg := '😤 Falhaste o crime. ';
    tipo_msg := 'mau';
  END IF;

  IF detido THEN
    UPDATE jogadores SET
      preso_ate = now() + interval '2 hours',
      detencao  = true
    WHERE id = uid_me;
    msg := msg || '🚔 A polícia apanhou-te! Estás detido por 2h.';
    tipo_msg := 'mau';
  END IF;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object(
    'ok',       true,
    'sucesso',  sucesso,
    'detido',   detido,
    'msg',      msg,
    'tipo',     tipo_msg,
    'jogador',  to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.crime_jogador(p_u uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype; h numeric;
begin
  select * into j from jogadores where id = p_u;
  if not found or (j.crime_check is not null and j.crime_check > now() - interval '10 minutes') then return; end if;
  h := extract(epoch from (now() - coalesce(j.procurado_em, now()))) / 3600.0;
  update jogadores set crime_check = now(), procurado_em = now(),
    procurado = greatest(0, procurado - h * 3), corrupcao = greatest(0, corrupcao - h * 0.1) where id = p_u;
  perform _detencao_expira(p_u); perform _sms_npc(p_u);
  select * into j from jogadores where id = p_u;
  if j.procurado >= 50 and j.detencao is null and (j.preso_ate is null or j.preso_ate <= now()) and random() < 0.3 then
    update jogadores set detencao = jsonb_build_object('desde', now(), 'nome', 'Mandado de captura', 'grav', 2) where id = p_u;
    perform _notificar(p_u, 'mau', '🚔 A polícia bateu-te à porta com um mandado.');
  end if;
end $function$
;

CREATE OR REPLACE FUNCTION public.cuidar_bebe(p_id bigint, p_acao text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); f filhos%rowtype; me jogadores%rowtype; custo bigint := 0; msg text;
BEGIN
  f := public._filho_meu(p_id); PERFORM public._bebe_tick(p_id);
  IF f.nascido_em > now() THEN RAISE EXCEPTION 'O bebé ainda não nasceu.'; END IF;
  SELECT * INTO me FROM jogadores WHERE id = u FOR UPDATE;
  CASE p_acao
    WHEN 'comer' THEN custo := 21; UPDATE bebes_estado SET fome = 100 WHERE filho_id = p_id; msg := '🍼 ' || f.nome || ' comeu e ficou saciado/a.';
    WHEN 'banho' THEN UPDATE bebes_estado SET higiene = 100 WHERE filho_id = p_id; msg := '🚿 ' || f.nome || ' está limpinho/a.';
    WHEN 'fralda' THEN IF NOT EXISTS (SELECT 1 FROM bebe_itens WHERE jogador_id IN (f.p1, f.p2) AND item = 'fraldas') THEN custo := 14; END IF; UPDATE bebes_estado SET fralda = 100 WHERE filho_id = p_id; msg := '💧 Fralda mudada.';
    WHEN 'dormir' THEN UPDATE bebes_estado SET sono = 100 WHERE filho_id = p_id; msg := '😴 ' || f.nome || ' adormeceu.';
    WHEN 'passear' THEN
      IF NOT EXISTS (SELECT 1 FROM bebe_itens WHERE jogador_id IN (f.p1, f.p2) AND item = 'carrinho') THEN RAISE EXCEPTION 'Precisas de um carrinho de bebé.'; END IF;
      UPDATE filhos SET felicidade = least(100, felicidade + 12) WHERE id = p_id; msg := '🌅 Passeio lindo com ' || f.nome || '!';
    ELSE RAISE EXCEPTION 'Ação inválida.';
  END CASE;
  IF custo > 0 THEN
    IF me.kumbu < custo THEN RAISE EXCEPTION 'Não tens dinheiro (% MT).', custo; END IF;
    UPDATE jogadores SET kumbu = kumbu - custo WHERE id = u;
  END IF;
  UPDATE filhos SET felicidade = least(100, felicidade + 2) WHERE id = p_id;
  UPDATE jogadores SET solidao = greatest(0, coalesce(solidao,0) - 3) WHERE id = u RETURNING * INTO me;
  RETURN jsonb_build_object('ok', true, 'msg', msg, 'tipo', 'bom', 'jogador', to_jsonb(me));
END $function$
;

CREATE OR REPLACE FUNCTION public.cuidar_filho(p_id bigint, p_acao text, p_valor bigint DEFAULT NULL::bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); f filhos%rowtype; me jogadores%rowtype; msg text;
BEGIN
  f := public._filho_meu(p_id); SELECT * INTO me FROM jogadores WHERE id = u FOR UPDATE;
  IF p_acao = 'herdeiro' THEN UPDATE jogadores SET herdeiro = p_id WHERE id = u RETURNING * INTO me; msg := '📜 ' || f.nome || ' vai herdar a tua vida.';
  ELSIF p_acao = 'mesada' THEN
    IF p_valor IS NULL OR p_valor < 1 THEN RAISE EXCEPTION 'Escolhe um valor.'; END IF;
    IF me.kumbu < p_valor THEN RAISE EXCEPTION 'Não tens dinheiro suficiente.'; END IF;
    UPDATE jogadores SET kumbu = kumbu - p_valor WHERE id = u RETURNING * INTO me; UPDATE filhos SET poupanca = poupanca + p_valor, felicidade = least(100, felicidade + 3) WHERE id = p_id;
    msg := '💰 Deste ' || p_valor || ' MT a ' || f.nome || '.';
  ELSIF p_acao = 'publica' OR EXISTS (SELECT 1 FROM colegios WHERE id = p_acao AND propina > 0) THEN
    UPDATE filhos SET escola = p_acao, pagador = CASE WHEN p_acao = 'publica' THEN NULL ELSE u END WHERE id = p_id; msg := '🎒 ' || f.nome || ' mudou de escola.';
  ELSE RAISE EXCEPTION 'Ação inválida.'; END IF;
  RETURN jsonb_build_object('ok', true, 'msg', msg, 'tipo', 'bom', 'jogador', to_jsonb(me));
END $function$
;

CREATE OR REPLACE FUNCTION public.cuidar_filho2(p_id bigint, p_acao text, p_estrelas integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); f filhos%rowtype; hoje date := public.sorte_agora()::date; st int := greatest(0, least(3, coalesce(p_estrelas, 0))); msg text;
BEGIN
  f := public._filho_meu(p_id);
  IF p_acao NOT IN ('brincar','tpc') THEN RAISE EXCEPTION 'Ação inválida.'; END IF;
  IF EXISTS (SELECT 1 FROM interacoes WHERE de = u AND para = u AND acao = p_acao || '_' || p_id AND dia = hoje) THEN RAISE EXCEPTION 'Já fizeste isto hoje com %.', f.nome; END IF;
  INSERT INTO interacoes (de, para, acao, dia) VALUES (u, u, p_acao || '_' || p_id, hoje);
  IF p_acao = 'brincar' THEN UPDATE filhos SET felicidade = least(100, felicidade + 5 + st * 2) WHERE id = p_id; msg := '🧸 Brincaste com ' || f.nome || '!';
  ELSE UPDATE filhos SET notas = least(20, notas + 0.3 + 0.2 * st), felicidade = least(100, felicidade + 1) WHERE id = p_id; msg := '📚 ' || f.nome || ' fez os trabalhos de casa.'; END IF;
  UPDATE jogadores SET solidao = greatest(0, coalesce(solidao,0) - 4) WHERE id = u;
  RETURN jsonb_build_object('ok', true, 'msg', msg, 'tipo', 'bom');
END $function$
;

CREATE OR REPLACE FUNCTION public.curso_curto(p_id text, p_online boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid := auth.uid(); j jogadores%rowtype; c cursos_curtos%rowtype; hoje date := (now() at time zone 'Africa/Maputo')::date; n int; nivel int; feitas int; custo bigint; msg text; novo numeric;
begin
  if v_id is null then raise exception 'Sessão inválida. Entra de novo.'; end if;
  select * into j from jogadores where id = v_id for update; if not found then raise exception 'Ainda não tens personagem.'; end if;
  select * into c from cursos_curtos where id = p_id; if not found then raise exception 'Esse curso não existe.'; end if;
  if j.preso_ate is not null and j.preso_ate > now() then raise exception 'Estás preso/a.'; end if;
  nivel := floor(coalesce((j.pericias->>c.pericia)::numeric, 0))::int;
  if c.pericia = 'carta' and nivel >= 1 then raise exception 'Já tens a carta de condução.'; end if;
  if nivel >= 3 and c.pericia <> 'carta' then raise exception 'Já fizeste o máximo de cursos desta área. O resto aprende-se a trabalhar.'; end if;
  n := case when j.estudo_dia = hoje then coalesce(j.estudo_hoje,0) else 0 end;
  if n >= 3 then raise exception 'Hoje já tiveste 3 aulas. Descansa a cabeça: amanhã há mais.'; end if;
  if coalesce(j.energia,0) < 15 then raise exception 'Estás cansado/a demais para uma aula (precisas de 15 de energia).'; end if;
  if coalesce(p_online,false) then
    if not c.online then raise exception 'Este curso só se faz presencialmente.'; end if;
    if _sem_luz(v_id) then raise exception 'Há um apagão: sem eletricidade não dá para assistir à distância.'; end if;
  else
    if j.bairro is distinct from c.bairro then raise exception 'Este curso dá-se em % (ou à distância, se estiver disponível).', coalesce((select nome from bairros where id = c.bairro), c.bairro); end if;
    if _hora_maputo() not between 7 and 19 then raise exception 'As aulas são das 7h às 20h (hora de Maputo).'; end if;
  end if;
  custo := round(c.custo * (nivel + 1)::numeric / c.aulas * case when coalesce(p_online,false) then 0.75 else 1 end);
  if coalesce(j.kumbu,0) < custo then raise exception 'Faltam % MT para a aula.', custo - coalesce(j.kumbu,0); end if;
  feitas := coalesce((j.cursos_curtos->p_id->>'aulas')::int, 0) + 1;
  if feitas >= c.aulas then
    novo := case when c.pericia = 'carta' then 1 else least(5, nivel + 1) end;
    update jogadores set pericias = coalesce(pericias,'{}'::jsonb) || jsonb_build_object(c.pericia, novo), cursos_curtos = coalesce(cursos_curtos,'{}'::jsonb) || jsonb_build_object(p_id, jsonb_build_object('aulas', 0)) where id = v_id;
    msg := '🏅 Concluíste «' || c.nome || '»' || case when c.pericia = 'carta' then ': já tens a carta de condução!' else ': ' || c.pericia || ' passa a nível ' || novo::int || '.' end;
  else
    update jogadores set cursos_curtos = coalesce(cursos_curtos,'{}'::jsonb) || jsonb_build_object(p_id, jsonb_build_object('aulas', feitas)) where id = v_id;
    msg := '📘 ' || c.nome || ': aula ' || feitas || '/' || c.aulas;
  end if;
  update jogadores set kumbu = kumbu - custo, energia = greatest(0, energia - 15), stress = least(100, coalesce(stress,0) + 3), estudo_dia = hoje, estudo_hoje = n + 1 where id = v_id;
  return _ret(v_id, msg || ' · −' || custo || ' MT', 'bom');
end $function$
;

CREATE OR REPLACE FUNCTION public.curtir(p_pub_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me   uuid := auth.uid();
  jj       jogadores%rowtype;
  autor_id uuid;
  ja_curtiu boolean;
  n_gostos  int;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;

  SELECT p.autor_id INTO autor_id FROM publicacoes p WHERE p.id = p_pub_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'publicacao_nao_encontrada'); END IF;

  ja_curtiu := EXISTS (SELECT 1 FROM gostos WHERE post_id = p_pub_id AND jogador_id = uid_me);

  IF ja_curtiu THEN
    DELETE FROM gostos WHERE post_id = p_pub_id AND jogador_id = uid_me;
  ELSE
    INSERT INTO gostos (post_id, jogador_id) VALUES (p_pub_id, uid_me)
    ON CONFLICT DO NOTHING;

    -- Notificar autor (não me notificar a mim)
    IF autor_id != uid_me THEN
      INSERT INTO notificacoes (jogador_id, tipo, texto, origem_id, referencia)
      VALUES (autor_id, 'gosto', jj.nome || ' curtiu a tua publicação.', uid_me, p_pub_id);
    END IF;
  END IF;

  SELECT COUNT(*) INTO n_gostos FROM gostos WHERE post_id = p_pub_id;

  RETURN jsonb_build_object(
    'ok',       true,
    'curtiu',   NOT ja_curtiu,
    'n_gostos', n_gostos,
    'jogador',  to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.decidir_detencao(p_escolha text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare u uuid := auth.uid(); j jogadores%rowtype; m municipios%rowtype; g int; custo bigint; chance numeric;
begin
  select * into j from jogadores where id = u for update;
  if not found then raise exception 'Ainda não tens personagem'; end if;
  if j.detencao is null then raise exception 'Não estás detido/a.'; end if;
  g := coalesce((j.detencao->>'grav')::int, 1);
  select * into m from municipios where id = public._mun(u);
  if p_escolha = 'gasosa' then
    custo := g * 360;
    if coalesce(j.kumbu,0) < custo then raise exception 'A gasosa custa % MT e só tens % MT de mula.', custo, coalesce(j.kumbu,0); end if;
    chance := least(92, 65 + coalesce(m.corrupcao,20) / 4.0);
    update jogadores set kumbu = kumbu - custo, corrupcao = least(100, corrupcao + 6) where id = u;
    update municipios set corrupcao = least(100, corrupcao + 0.5) where id = m.id;
    if random() * 100 < chance then
      update jogadores set detencao = null, procurado = greatest(0, procurado - 20) where id = u;
      return _ret(u, '🤝 A gasosa resultou. O agente olhou para o outro lado.', 'bom');
    end if;
    perform _sentenciar(u, 2 * g);
    return _ret(u, '😬 O agente era honesto: dar gasosa é crime. Foste condenado/a a ' || (2 * g) || ' h.', 'mau');
  elsif p_escolha = 'advogado' then
    custo := g * 1100;
    if coalesce(j.kumbu,0) < custo then raise exception 'O advogado custa % MT e só tens % MT de mula.', custo, coalesce(j.kumbu,0); end if;
    update jogadores set kumbu = kumbu - custo where id = u;
    if random() < 0.7 then
      update jogadores set detencao = null, reputacao = least(100, reputacao + 2) where id = u;
      return _ret(u, '⚖️ O advogado ganhou: absolvido/a.', 'bom');
    end if;
    perform _sentenciar(u, g);
    return _ret(u, '⚖️ Perdeste em tribunal, mas a pena ficou reduzida: ' || g || ' h.', 'mau');
  elsif p_escolha = 'defensor' then
    if random() < 0.15 then
      update jogadores set detencao = null where id = u;
      return _ret(u, '📂 Milagre: o defensor oficioso ganhou o caso.', 'bom');
    end if;
    perform _sentenciar(u, 2 * g);
    return _ret(u, '📂 O defensor oficioso perdeu. Pena: ' || (2 * g) || ' h de cadeia.', 'mau');
  end if;
  raise exception 'Escolha inválida.';
end $function$
;

CREATE OR REPLACE FUNCTION public.decorar(p_parede text DEFAULT NULL::text, p_chao text DEFAULT NULL::text, p_parede_ext text DEFAULT NULL::text, p_chao_ext text DEFAULT NULL::text, p_cor_div text DEFAULT NULL::text, p_salas jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype; alvo uuid; lar uuid; custo bigint := 36; k text; v text; novo jsonb;
  chaos text[] := array['cimento','madeira','mosaico','xadrez','tijoleira','alcatifa','marmore','madeira_escura','ardosia','azulejo_azul','bambu','borracha'];
  chaos_ext text[] := array['relva','pedra','areia','terra','cimento'];
begin
  select * into j from jogadores where id = auth.uid() for update;
  if not found then raise exception 'Ainda não tens personagem'; end if;
  if j.casa is null then raise exception 'Ainda não tens casa'; end if;
  if p_parede is not null and p_parede !~ '^#[0-9a-fA-F]{6}$' then raise exception 'Cor da parede inválida'; end if;
  if p_parede_ext is not null and p_parede_ext !~ '^#[0-9a-fA-F]{6}$' then raise exception 'Cor da fachada inválida'; end if;
  if p_cor_div is not null and p_cor_div !~ '^#[0-9a-fA-F]{6}$' then raise exception 'Cor das divisórias inválida'; end if;
  if p_chao is not null and not (p_chao = any(chaos)) then raise exception 'Chão inválido'; end if;
  if p_chao_ext is not null and not (p_chao_ext = any(chaos_ext)) then raise exception 'Chão do quintal inválido'; end if;
  lar := nullif(j.lar, '')::uuid; alvo := coalesce(lar, j.id);
  novo := coalesce((select chaos_salas from jogadores where id = alvo), '{}'::jsonb);
  if p_salas is not null then
    if jsonb_typeof(p_salas) <> 'object' then raise exception 'Divisões inválidas'; end if;
    for k, v in select key, value #>> '{}' from jsonb_each(p_salas) loop
      if k !~ '^[0-9]-[A-Za-zÀ-ÿ ]{2,20}-[0-9]$' then raise exception 'Divisão inválida'; end if;
      if v is null or v = '' then novo := novo - k;
      elsif v = any(chaos) or v = any(chaos_ext) then novo := novo || jsonb_build_object(k, v);
      else raise exception 'Chão inválido'; end if;
    end loop;
  end if;
  if coalesce(j.kumbu, 0) < custo then raise exception 'A tinta custa % MT e só tens % MT de mula.', custo, coalesce(j.kumbu, 0); end if;
  update jogadores set parede = coalesce(p_parede, parede), chao = coalesce(p_chao, chao), parede_ext = coalesce(p_parede_ext, parede_ext), chao_ext = coalesce(p_chao_ext, chao_ext), cor_div = coalesce(p_cor_div, cor_div), chaos_salas = case when p_salas is null then chaos_salas else novo end where id = alvo;
  update jogadores set kumbu = kumbu - custo where id = j.id;
  select * into j from jogadores where id = j.id;
  return jsonb_build_object('ok', true, 'msg', '🎨 Casa pintada!', 'tipo', 'bom', 'jogador', to_jsonb(j));
end $function$
;

CREATE OR REPLACE FUNCTION public.definir_bio(p_bio text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  UPDATE jogadores SET bio = NULLIF(left(btrim(coalesce(p_bio,'')), 120), '') WHERE id = auth.uid();
  RETURN jsonb_build_object('ok', true, 'msg', 'Bio guardada.', 'tipo', 'bom');
END $function$
;

CREATE OR REPLACE FUNCTION public.definir_handle(p_handle text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); j jogadores%rowtype; h text := lower(btrim(coalesce(p_handle,''))); prox timestamptz;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  h := ltrim(h, '@');
  IF h !~ '^[a-z0-9_.]{3,20}$' THEN RAISE EXCEPTION 'O @ deve ter 3 a 20 letras minúsculas, números, _ ou ponto.'; END IF;
  IF h ~ '^[._]|[._]$|\.\.' THEN RAISE EXCEPTION 'O @ não pode começar nem acabar com ponto ou _.'; END IF;
  IF h ~ '(admin|moderador|suporte|mbilu|vidaemmoz|staff)' THEN RAISE EXCEPTION 'Esse @ está reservado. Escolhe outro.'; END IF;
  SELECT * INTO j FROM jogadores WHERE id = u FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ainda não tens personagem.'; END IF;
  IF lower(coalesce(j.handle,'')) = h THEN
    UPDATE jogadores SET handle_definido = true WHERE id = u;
    RETURN jsonb_build_object('ok', true, 'handle', h, 'msg', '@' || h || ' guardado.');
  END IF;
  IF j.handle_definido AND j.handle_mudado_em IS NOT NULL AND j.handle_mudado_em > now() - interval '14 days' THEN
    prox := j.handle_mudado_em + interval '14 days';
    RAISE EXCEPTION 'Só podes mudar o @ outra vez em %.', to_char(prox AT TIME ZONE 'Africa/Maputo', 'DD/MM/YYYY');
  END IF;
  IF EXISTS (SELECT 1 FROM jogadores WHERE lower(handle) = h AND id <> u) THEN RAISE EXCEPTION 'O @% já está em uso. Escolhe outro.', h; END IF;
  UPDATE jogadores SET handle = h, handle_definido = true,
    handle_mudado_em = CASE WHEN j.handle_definido THEN now() ELSE NULL END
  WHERE id = u;
  RETURN jsonb_build_object('ok', true, 'handle', h, 'msg', '✅ O teu @ agora é @' || h || '.' || CASE WHEN j.handle_definido THEN ' Só o podes mudar outra vez daqui a 14 dias.' ELSE '' END);
END $function$
;

CREATE OR REPLACE FUNCTION public.demitir_me()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE j jogadores%rowtype;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Sem personagem'; END IF;
  IF j.emprego IS NULL THEN RAISE EXCEPTION 'Não tens emprego para abandonar.'; END IF;
  UPDATE jogadores SET emprego = NULL, cargo_nivel = 1, turnos = 0 WHERE id = j.id;
  RETURN public.estado();
END;
$function$
;

CREATE OR REPLACE FUNCTION public.denunciar(p_alvo uuid, p_motivo text, p_texto text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid();
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  IF u = p_alvo THEN RAISE EXCEPTION 'Não te podes denunciar a ti próprio/a.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM jogadores WHERE id = p_alvo) THEN RAISE EXCEPTION 'Jogador não encontrado.'; END IF;
  IF (SELECT count(*) FROM denuncias WHERE de = u AND criado_em > now() - interval '1 day') >= 10 THEN RAISE EXCEPTION 'Já enviaste muitas denúncias hoje.'; END IF;
  INSERT INTO denuncias (de, alvo, motivo, texto) VALUES (u, p_alvo, left(coalesce(p_motivo,'outro'), 30), left(p_texto, 500));
  RETURN jsonb_build_object('ok', true, 'msg', '🚩 Denúncia enviada. Obrigado!', 'tipo', 'bom');
END $function$
;

CREATE OR REPLACE FUNCTION public.denunciar_administrador()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare u uuid := auth.uid(); m municipios%rowtype; a jogadores%rowtype; hj date := (now() at time zone 'Africa/Maputo')::date;
begin
  select * into m from municipios where id = _mun(u);
  if not found or m.admin is null then raise exception 'Não há administrador para denunciar.'; end if;
  if m.admin = u then raise exception 'Não podes denunciar-te a ti próprio/a.'; end if;
  begin insert into denuncias_adm (de, municipio, dia) values (u, m.id, hj);
  exception when unique_violation then raise exception 'Já fizeste uma denúncia hoje.'; end;
  select * into a from jogadores where id = m.admin;
  if a.corrupcao >= 15 and random() * 100 < least(90, a.corrupcao * 0.8 + 10) then
    perform _exonerar(m.id, 'Uma denúncia de cidadãos levou a uma investigação aos desvios.');
    update jogadores set reputacao = least(100, reputacao + 5) where id = u;
    return _ret(u, '🕵️ A tua denúncia foi confirmada: o administrador foi exonerado. +5 reputação.', 'bom');
  end if;
  update jogadores set reputacao = greatest(0, reputacao - 3) where id = u;
  return _ret(u, '📂 Sem provas suficientes: a denúncia foi arquivada. −3 reputação.', 'mau');
end $function$
;

CREATE OR REPLACE FUNCTION public.desafio_meu()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me   uuid := auth.uid();
  enviados jsonb;
  recebidos jsonb;
BEGIN
  -- Desafios enviados por mim
  SELECT jsonb_agg(
    jsonb_build_object(
      'id',         p.id,
      'para',       p.para,
      'nome_para',  jj.nome,
      'tipo',       p.tipo,
      'estado',     p.estado,
      'dados',      p.dados,
      'criado_em',  p.criado_em
    ) ORDER BY p.criado_em DESC
  ) INTO enviados
  FROM pedidos p
  LEFT JOIN jogadores jj ON jj.id = p.para
  WHERE p.de = uid_me AND p.tipo LIKE 'desafio%'
  AND p.criado_em > now() - interval '24 hours';

  -- Desafios recebidos por mim
  SELECT jsonb_agg(
    jsonb_build_object(
      'id',        p.id,
      'de',        p.de,
      'nome_de',   jj.nome,
      'tipo',      p.tipo,
      'estado',    p.estado,
      'dados',     p.dados,
      'criado_em', p.criado_em
    ) ORDER BY p.criado_em DESC
  ) INTO recebidos
  FROM pedidos p
  LEFT JOIN jogadores jj ON jj.id = p.de
  WHERE p.para = uid_me AND p.tipo LIKE 'desafio%'
  AND p.criado_em > now() - interval '24 hours';

  RETURN jsonb_build_object(
    'enviados',  COALESCE(enviados, '[]'::jsonb),
    'recebidos', COALESCE(recebidos, '[]'::jsonb)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.desafio_por_ver()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  result jsonb;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id',        p.id,
      'de',        p.de,
      'nome_de',   jj.nome,
      'tipo',      p.tipo,
      'dados',     p.dados,
      'criado_em', p.criado_em
    ) ORDER BY p.criado_em DESC
  ) INTO result
  FROM pedidos p
  LEFT JOIN jogadores jj ON jj.id = p.de
  WHERE p.para = uid_me
    AND p.tipo LIKE 'desafio%'
    AND p.estado = 'pendente'
    AND p.criado_em > now() - interval '24 hours';

  RETURN COALESCE(result, 'null'::jsonb);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.desafio_resultado(p_id uuid, p_resultado jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  ped    pedidos%rowtype;
  vencedor uuid;
  aposta bigint;
  jj     jogadores%rowtype;
BEGIN
  SELECT * INTO ped FROM pedidos WHERE id = p_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'desafio_nao_encontrado'); END IF;
  IF ped.estado != 'pendente' THEN RETURN jsonb_build_object('erro', 'ja_resolvido'); END IF;
  IF uid_me NOT IN (ped.de, ped.para) THEN RETURN jsonb_build_object('erro', 'nao_e_teu'); END IF;

  -- Marcar como resolvido
  UPDATE pedidos SET estado = 'resolvido', dados = dados || p_resultado WHERE id = p_id;

  -- Se havia aposta, transferir
  aposta := COALESCE((ped.dados->>'aposta')::bigint, 0);
  vencedor := (p_resultado->>'vencedor')::uuid;

  IF aposta > 0 AND vencedor IS NOT NULL AND vencedor IN (ped.de, ped.para) THEN
    UPDATE jogadores SET kumbu = kumbu + aposta * 2 WHERE id = vencedor;
    -- Ambos já pagaram aposta quando criaram o desafio
  END IF;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object(
    'ok',       true,
    'msg',      '🏆 Resultado registado!',
    'tipo',     'bom',
    'vencedor', vencedor,
    'premio',   aposta * 2,
    'jogador',  to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.desafio_transporte(p_tipo text DEFAULT 'chapa'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me   uuid := auth.uid();
  jj       jogadores%rowtype;
  custo    bigint;
  ganho    bigint;
  duracao  int;
  rota_de  text;
  rota_ate text;
  bairros  text[] := ARRAY['Baixa','Polana','Sommerschield','Maxaquene','Matola','Benfica','Malhangalene','Xipamanine'];
  idx1     int;
  idx2     int;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_personagem'); END IF;

  CASE p_tipo
    WHEN 'chapa' THEN
      custo   := 36;
      ganho   := 110 + floor(random() * 140)::int;
      duracao := 30 + floor(random() * 30)::int; -- 30-60 min
    WHEN 'taxi' THEN
      custo   := 140;
      ganho   := 360 + floor(random() * 360)::int;
      duracao := 20 + floor(random() * 20)::int;
    WHEN 'boleia' THEN
      custo   := 0;
      ganho   := 71 + floor(random() * 70)::int;
      duracao := 45 + floor(random() * 30)::int;
    ELSE
      RETURN jsonb_build_object('erro', 'tipo_invalido');
  END CASE;

  IF COALESCE(jj.kumbu, 0) < custo THEN
    RETURN jsonb_build_object('erro', 'sem_dinheiro', 'precisa', custo);
  END IF;

  -- Rota aleatória
  idx1 := 1 + floor(random() * array_length(bairros, 1))::int;
  LOOP
    idx2 := 1 + floor(random() * array_length(bairros, 1))::int;
    EXIT WHEN idx2 != idx1;
  END LOOP;
  rota_de  := bairros[idx1];
  rota_ate := bairros[idx2];

  -- Cobrar custo e dar ganho
  UPDATE jogadores SET
    kumbu  = kumbu - custo + ganho,
    humor  = LEAST(100, COALESCE(humor, 50) + 10),
    energia = GREATEST(0, COALESCE(energia, 100) - 10)
  WHERE id = uid_me;

  -- Registar como pedido/desafio concluído
  INSERT INTO pedidos (de, para, tipo, estado, dados)
  VALUES (uid_me, uid_me, 'desafio_transporte', 'resolvido',
    jsonb_build_object('tipo', p_tipo, 'de', rota_de, 'ate', rota_ate, 'ganho', ganho, 'duracao', duracao));

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object(
    'ok',      true,
    'msg',     '🚌 Viagem de ' || rota_de || ' → ' || rota_ate || '! +' || ganho || ' MT.',
    'tipo',    'bom',
    'rota_de', rota_de,
    'rota_ate', rota_ate,
    'ganho',   ganho,
    'jogador', to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.desfazer_amizade(p_alvo uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  nome_alvo text;
BEGIN
  SELECT nome INTO nome_alvo FROM jogadores WHERE id = p_alvo;
  DELETE FROM relacoes
  WHERE (a = uid_me AND b = p_alvo) OR (a = p_alvo AND b = uid_me);
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '👋 Amizade com ' || COALESCE(nome_alvo,'jogador') || ' terminada.', 'tipo', 'neutro', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.despedir(p_jogador uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me   uuid := auth.uid();
  jj       jogadores%rowtype;
  emp_id_v uuid;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;

  SELECT e.id INTO emp_id_v
  FROM empresas e
  JOIN empregados f ON f.empresa_id = e.id
  WHERE e.dono = uid_me AND f.jogador_id = p_jogador AND NOT e.falida
  LIMIT 1;

  IF emp_id_v IS NULL THEN RETURN jsonb_build_object('erro', 'nao_encontrado'); END IF;

  DELETE FROM empregados WHERE empresa_id = emp_id_v AND jogador_id = p_jogador;
  UPDATE jogadores SET empresa_id = NULL WHERE id = p_jogador AND empresa_id = emp_id_v;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '👋 Jogador/a despedido/a.', 'tipo', 'neutro', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.dia_das_posses()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); v_hoje date := public.sorte_agora()::date; pr propriedades%rowtype; c casas%rowtype;
        v_dias int; v_total bigint := 0; v_cobra bigint; v_kum bigint; v_despejos int := 0;
BEGIN
  IF v_uid IS NULL THEN RETURN jsonb_build_object('ok', true); END IF;
  UPDATE jogadores SET posses_dia = v_hoje WHERE id = v_uid AND posses_dia IS DISTINCT FROM v_hoje;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', true); END IF;
  FOR pr IN SELECT * FROM propriedades WHERE dono = v_uid AND renda IS NOT NULL AND (npc OR inquilino IS NOT NULL) FOR UPDATE LOOP
    v_dias := LEAST(7, v_hoje - COALESCE(pr.renda_ate, v_hoje));
    IF v_dias <= 0 THEN CONTINUE; END IF;
    v_cobra := pr.renda * v_dias;
    IF pr.npc THEN
      v_total := v_total + v_cobra;
    ELSE
      SELECT kumbu INTO v_kum FROM jogadores WHERE id = pr.inquilino FOR UPDATE;
      IF COALESCE(v_kum, 0) >= v_cobra THEN
        UPDATE jogadores SET kumbu = kumbu - v_cobra WHERE id = pr.inquilino;
        v_total := v_total + v_cobra;
      ELSE
        SELECT * INTO c FROM casas WHERE id = pr.casa;
        PERFORM public._despejar(pr.id, '🏚️ Não pagaste a renda de ' || c.nome || ' e tiveste de sair.');
        v_despejos := v_despejos + 1;
      END IF;
    END IF;
    UPDATE propriedades SET renda_ate = v_hoje WHERE id = pr.id;
  END LOOP;
  IF v_total > 0 THEN UPDATE jogadores SET kumbu = kumbu + v_total WHERE id = v_uid; END IF;
  IF v_total <= 0 AND v_despejos = 0 THEN RETURN jsonb_build_object('ok', true); END IF;
  RETURN jsonb_build_object('ok', true, 'renda', v_total, 'tipo', CASE WHEN v_total > 0 THEN 'bom' ELSE 'info' END,
    'msg', CASE WHEN v_total > 0 THEN '🏘️ Recebeste ' || v_total || ' MT de renda das tuas casas.' ELSE '🏚️ Um inquilino não pagou e saiu.' END
           || CASE WHEN v_total > 0 AND v_despejos > 0 THEN ' (um inquilino não pagou e saiu)' ELSE '' END,
    'jogador', public.jogador_json(v_uid));
END $function$
;

CREATE OR REPLACE FUNCTION public.dia_do_bairro()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  custo  bigint;
  bname  text;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;

  SELECT b.custo_vida, b.nome INTO custo, bname
  FROM bairros b WHERE b.id = jj.bairro;
  custo := COALESCE(custo, 0);

  IF custo = 0 THEN
    RETURN jsonb_build_object('ok', true, 'custo', 0, 'jogador', to_jsonb(jj));
  END IF;

  IF jj.kumbu < custo THEN
    -- Sem dinheiro para manter o estilo de vida: muda para bairro mais barato
    UPDATE jogadores
    SET bairro = 'maxaquene',
        felicidade = GREATEST(0, felicidade - 15),
        stress = LEAST(100, stress + 20)
    WHERE id = uid_me;
    SELECT * INTO jj FROM jogadores WHERE id = uid_me;
    RETURN jsonb_build_object(
      'ok',      false,
      'msg',     '😔 Não conseguiste pagar o custo de vida em ' || bname || '. Foste para Maxaquene.',
      'tipo',    'mau',
      'jogador', to_jsonb(jj)
    );
  END IF;

  UPDATE jogadores
  SET kumbu = kumbu - custo
  WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;

  RETURN jsonb_build_object(
    'ok',    true,
    'custo', custo,
    'bairro', bname,
    'msg',   '🏘️ Custo de vida em ' || bname || ': ' || custo || ' MT.',
    'tipo',  'info',
    'jogador', to_jsonb(jj)
  );
END; $function$
;

CREATE OR REPLACE FUNCTION public.dia_do_sugar()
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ SELECT jsonb_build_object('ok', true) $function$
;

CREATE OR REPLACE FUNCTION public.dia_dos_empregados()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare uid_me uuid := auth.uid(); v_hoje date := public.sorte_agora()::date; jj jogadores%rowtype; total bigint; n_emp int;
  t text; h int := 0; s int := 0; f int := 0; r int := 0; e int := 0;
begin
  if uid_me is null then return jsonb_build_object('ok', true); end if;
  update jogadores set empregados_dia = v_hoje where id = uid_me and empregados_dia is distinct from v_hoje;
  if not found then return jsonb_build_object('ok', true); end if;
  select count(*), coalesce(sum(salario), 0) into n_emp, total from empregados_casa where dono = uid_me;
  if n_emp = 0 then return jsonb_build_object('ok', true); end if;
  select * into jj from jogadores where id = uid_me;
  if coalesce(jj.kumbu, 0) < total then
    delete from empregados_casa where id = (select id from empregados_casa where dono = uid_me order by salario desc limit 1);
    return jsonb_build_object('ok', false, 'msg', '😤 Sem dinheiro para pagar! Um empregado foi embora.', 'tipo', 'mau', 'jogador', to_jsonb(jj));
  end if;
  for t in select tipo from empregados_casa where dono = uid_me loop
    if t = 'empregada' then h := h + 5; s := s + 3; elsif t = 'cozinheiro' then f := f + 40; elsif t = 'seguranca' then r := r + 1; h := h + 2; elsif t = 'motorista' then e := e + 15; end if;
  end loop;
  update jogadores set kumbu = kumbu - total, humor = least(100, coalesce(humor, 50) + h), saude = least(100, coalesce(saude, 50) + s),
    fome = least(100, coalesce(fome, 0) + f), reputacao = coalesce(reputacao, 0) + r, energia = least(coalesce(energia_max, 100), coalesce(energia, 0) + e) where id = uid_me;
  return jsonb_build_object('ok', true, 'pago', total, 'n_emp', n_emp, 'msg', '💼 Pagaste ' || total || ' MT a ' || n_emp || ' empregado(s) e a casa agradece.', 'tipo', 'neutro', 'jogador', (select to_jsonb(j2) from jogadores j2 where id = uid_me));
end $function$
;

CREATE OR REPLACE FUNCTION public.diario()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN IF auth.uid() IS NULL THEN RETURN NULL; END IF; RETURN public._diario(auth.uid()); END $function$
;

CREATE OR REPLACE FUNCTION public.diario_bau()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare u uuid := auth.uid(); d diario_estado%rowtype; h date := public._hoje_mz(); kz bigint; ou int; me jogadores%rowtype; v jsonb;
begin
  if u is null then raise exception 'Sem sessão.'; end if;
  v := public._diario(u); select * into d from diario_estado where jogador_id = u for update;
  if d.bau_dia = h then raise exception 'Já abriste o baú hoje.'; end if;
  kz := public._bau_kz((v->>'dias')::int); ou := public._bau_ouro((v->>'dias')::int);
  update diario_estado set bau_dia = h where jogador_id = u;
  update jogadores set kumbu = kumbu + kz, ouro = coalesce(ouro,0) + ou where id = u returning * into me;
  return jsonb_build_object('ok', true, 'msg', '🎁 Baú aberto: +' || kz || ' MT' || case when ou > 0 then ' e +' || ou || ' Rubi' else '' end || '.', 'tipo', 'bom', 'jogador', to_jsonb(me));
end $function$
;

CREATE OR REPLACE FUNCTION public.diario_gelo()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare u uuid := auth.uid(); d diario_estado%rowtype; me jogadores%rowtype;
begin
  if u is null then raise exception 'Sem sessão.'; end if;
  perform public._diario(u); select * into d from diario_estado where jogador_id = u for update;
  if d.gelos_extra >= 3 then raise exception 'Já tens 3 escudos comprados.'; end if;
  select * into me from jogadores where id = u for update;
  if coalesce(me.ouro,0) < 2 then raise exception 'Precisas de 2 Rubi.'; end if;
  update jogadores set ouro = ouro - 2 where id = u returning * into me;
  update diario_estado set gelos_extra = gelos_extra + 1 where jogador_id = u;
  return jsonb_build_object('ok', true, 'msg', '🛡️ Escudo de streak comprado.', 'tipo', 'bom', 'jogador', to_jsonb(me));
end $function$
;

CREATE OR REPLACE FUNCTION public.diario_roda()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); d diario_estado%rowtype; h date := public._hoje_mz(); r float := random(); i int; p jsonb; me jogadores%rowtype; msg text; v jsonb;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  v := public._diario(u); SELECT * INTO d FROM diario_estado WHERE jogador_id = u FOR UPDATE;
  IF d.roda_dia = h THEN RAISE EXCEPTION 'Já rodaste hoje.'; END IF;
  i := CASE WHEN r < .32 THEN 0 WHEN r < .54 THEN 1 WHEN r < .64 THEN 2 WHEN r < .72 THEN 3 WHEN r < .82 THEN 4 WHEN r < .92 THEN 5 WHEN r < .96 THEN 7 ELSE 6 END;
  p := public._roda((v->>'dias')::int) -> i;
  UPDATE diario_estado SET roda_dia = h WHERE jogador_id = u;
  UPDATE jogadores SET kumbu = kumbu + coalesce((p->>'kz')::bigint, 0), ouro = coalesce(ouro,0) + coalesce((p->>'ouro')::int, 0),
    energia = least(100, energia + coalesce((p->>'energia')::int, 0)), humor = least(100, humor + coalesce((p->>'humor')::int, 0)), fome = least(100, fome + coalesce((p->>'fome')::int, 0))
    WHERE id = u RETURNING * INTO me;
  msg := '🎡 Ganhaste ' || CASE WHEN p ? 'kz' THEN (p->>'kz') || ' MT' WHEN p ? 'ouro' THEN (p->>'ouro') || ' Rubi' WHEN p ? 'energia' THEN 'energia cheia' WHEN p ? 'humor' THEN 'humor em cheio' ELSE 'barriga cheia' END || '!';
  RETURN jsonb_build_object('ok', true, 'i', i, 'msg', msg, 'tipo', 'bom', 'jogador', to_jsonb(me));
END $function$
;

CREATE OR REPLACE FUNCTION public.dica_agentes()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare u uuid := auth.uid(); lista jsonb; a record; v text;
begin
  perform _pagar(u, 140);
  lista := '[]'::jsonb;
  for a in select * from agentes where municipio = public._mun(u) order by nome loop
    v := case when (a.integridade < 50) <> (random() < 0.15) then 'costuma aceitar «ajudas»' else 'é de confiança e não aceita gasosa' end;
    lista := lista || jsonb_build_object('nome', a.nome, 'dica', v);
  end loop;
  return jsonb_build_object('ok', true, 'msg', '🗣️ Um conhecido contou-te o que se diz da polícia do bairro (a informação pode estar errada).', 'tipo', 'neutro',
    'jogador', (select to_jsonb(j) from jogadores j where j.id = u), 'agentes', lista);
end $function$
;

CREATE OR REPLACE FUNCTION public.divertir(p_lazer text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype; l lazer%rowtype;
begin
  select * into j from jogadores where id = auth.uid() for update;
  if not found then raise exception 'Ainda não tens personagem'; end if;
  select * into l from lazer where id = p_lazer;
  if not found then raise exception 'Essa atividade não existe.'; end if;
  if coalesce(j.kumbu,0) < l.preco then raise exception 'Custa % MT e só tens % MT de mula.', l.preco, coalesce(j.kumbu,0); end if;
  if coalesce(j.energia,0) < l.energia then raise exception 'Estás sem energia para isto (precisas de %).', l.energia; end if;
  update jogadores set kumbu = kumbu - l.preco, energia = energia - l.energia,
    felicidade = least(100, coalesce(felicidade,0) + l.felicidade), humor = least(100, coalesce(humor,0) + l.felicidade),
    stress = greatest(0, coalesce(stress,0) - l.stress), solidao = greatest(0, coalesce(solidao,0) - l.solidao),
    forma = least(100, coalesce(forma,0) + l.forma) where id = j.id;
  return public._ret(j.id, l.emoji || ' ' || l.nome || ': stress −' || l.stress || ', humor +' || l.felicidade || case when l.preco > 0 then ' (−' || l.preco || ' MT)' else '' end);
end $function$
;

CREATE OR REPLACE FUNCTION public.dormir()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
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
      humor    = LEAST(100, COALESCE(humor, 50) + 5)
  WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object(
    'ok', true,
    'msg', '😴 Dormiste bem! Energia +' || ganho || '.',
    'tipo', 'bom',
    'jogador', to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.dormir_bebe()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  IF NOT COALESCE(jj.bebe, false) THEN RETURN jsonb_build_object('erro', 'sem_bebe'); END IF;

  UPDATE jogadores
  SET bebe_sono = LEAST(100, COALESCE(bebe_sono, 0) + 50)
  WHERE id = uid_me;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object(
    'ok',     true,
    'msg',    '😴 ' || jj.bebe_nome || ' foi dormir! +50 sono.',
    'tipo',   'bom',
    'jogador', to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.empregado_casa_contratar(p_tipo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me  uuid := auth.uid();
  jj      jogadores%rowtype;
  salario bigint;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;

  CASE p_tipo
    WHEN 'empregada' THEN salario := 570;
    WHEN 'seguranca' THEN salario := 860;
    WHEN 'jardineiro'THEN salario := 500;
    WHEN 'motorista' THEN salario := 1100;
    ELSE RETURN jsonb_build_object('erro', 'tipo_invalido');
  END CASE;

  IF jj.kumbu < salario * 3 THEN RETURN jsonb_build_object('erro', 'sem_kumbu'); END IF;

  IF EXISTS(SELECT 1 FROM empregados_casa WHERE dono = uid_me AND tipo = p_tipo) THEN
    RETURN jsonb_build_object('erro', 'ja_contratado');
  END IF;

  INSERT INTO empregados_casa (dono, tipo, salario) VALUES (uid_me, p_tipo, salario);

  RETURN jsonb_build_object('ok', true, 'tipo', p_tipo, 'salario', salario, 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.empregado_casa_demitir(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  DELETE FROM empregados_casa WHERE id = p_id AND dono = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'nao_encontrado'); END IF;
  RETURN jsonb_build_object('ok', true, 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.empregados_casa_ver()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  result jsonb;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id',         e.id,
      'tipo',       e.tipo,
      'salario',    e.salario,
      'criado_em',  e.criado_em
    ) ORDER BY e.criado_em
  ) INTO result
  FROM empregados_casa e
  WHERE e.dono = uid_me;

  RETURN jsonb_build_object('empregados', COALESCE(result, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.emprego_abandonar()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  IF jj.emprego IS NULL THEN RETURN jsonb_build_object('erro', 'sem_emprego'); END IF;

  UPDATE jogadores SET emprego = NULL, cargo = NULL WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;

  RETURN jsonb_build_object('ok', true, 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.emprego_pedir(p_emprego_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  emp    empregos%rowtype;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;

  SELECT * INTO emp FROM empregos WHERE id = p_emprego_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'emprego_nao_encontrado'); END IF;

  IF COALESCE(jj.estudo, 0) < COALESCE(emp.estudo_min, 0) THEN
    RETURN jsonb_build_object('erro', 'estudo_insuficiente',
      'precisas', emp.estudo_min, 'tens', jj.estudo);
  END IF;

  UPDATE jogadores SET emprego = p_emprego_id, cargo = emp.cargo_base WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;

  RETURN jsonb_build_object(
    'ok',      true,
    'emprego', emp.nome,
    'cargo',   emp.cargo_base,
    'jogador', to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.empregos_ver(p_bairro text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  result jsonb;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;

  SELECT jsonb_agg(
    jsonb_build_object(
      'id',          e.id,
      'nome',        e.nome,
      'bairro',      e.bairro,
      'salario',     e.salario,
      'energia',     e.energia,
      'estudo_min',  e.estudo_min,
      'descricao',   e.descricao,
      'emoji',       e.emoji,
      'meu_emprego', (jj.emprego = e.id)
    ) ORDER BY e.ordem
  ) INTO result
  FROM empregos e
  WHERE (p_bairro IS NULL OR e.bairro = p_bairro);

  RETURN jsonb_build_object(
    'empregos',       COALESCE(result, '[]'::jsonb),
    'emprego_atual',  jj.emprego,
    'cargo',          jj.cargo
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.empresa_candidatar(p_empresa_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  emp    empresas%rowtype;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_personagem'); END IF;

  SELECT * INTO emp FROM empresas WHERE id = p_empresa_id AND NOT falida AND ativa;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'empresa_nao_encontrada'); END IF;

  IF emp.dono = uid_me THEN RETURN jsonb_build_object('erro', 'e_a_tua_empresa'); END IF;

  IF EXISTS (SELECT 1 FROM empregados WHERE empresa_id = p_empresa_id AND jogador_id = uid_me) THEN
    RETURN jsonb_build_object('erro', 'ja_trabalhas_aqui');
  END IF;

  -- Criar pedido de candidatura
  INSERT INTO pedidos (de, para, tipo, estado, dados)
  VALUES (uid_me, emp.dono, 'candidatura', 'pendente',
    jsonb_build_object('empresa_id', emp.id, 'empresa_nome', emp.nome, 'candidato', jj.nome));

  -- Notificar dono
  INSERT INTO notificacoes (jogador_id, tipo, dados)
  VALUES (emp.dono, 'candidatura',
    jsonb_build_object('empresa_id', emp.id, 'empresa_nome', emp.nome, 'de', uid_me, 'nome', jj.nome));

  RETURN jsonb_build_object(
    'ok',    true,
    'msg',   '📋 Candidatura enviada a ' || emp.nome || '!',
    'tipo',  'neutro',
    'jogador', to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.empresa_contas(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  emp    empresas%rowtype;
  n_emp  int;
  credito_devido bigint := 0;
  credito_pago   bigint := 0;
BEGIN
  SELECT * INTO emp FROM empresas WHERE id = p_id AND dono = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'empresa_nao_encontrada'); END IF;
  SELECT COUNT(*) INTO n_emp FROM empregados WHERE empresa_id = p_id;
  SELECT COALESCE(SUM(devido), 0), COALESCE(SUM(pago), 0)
  INTO credito_devido, credito_pago
  FROM creditos_empresa WHERE empresa = p_id AND pago_em IS NULL;
  RETURN jsonb_build_object(
    'ok', true,
    'caixa',           COALESCE(emp.caixa, 0),
    'nivel',           COALESCE(emp.nivel, 1),
    'tamanho',         COALESCE(emp.tamanho, 'quiosque'),
    'n_empregados',    n_emp,
    'receita_turno',   _emp_receita(emp.tipo),
    'credito_em_divida', credito_devido - credito_pago,
    'marketing',       emp.marketing,
    'marketing_ate',   emp.marketing_ate,
    'sonegar',         COALESCE(emp.sonegar, false),
    'ultimo_dia',      emp.ultimo_dia,
    'ultimas_vendas',  COALESCE(emp.ultimas_vendas, 0),
    'ultima_nota',     emp.ultima_nota
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.empresa_contratar(p_empresa_id uuid, p_jogador_id uuid, p_cargo text DEFAULT 'operario'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me   uuid := auth.uid();
  emp      empresas%rowtype;
  candidato jogadores%rowtype;
  jj       jogadores%rowtype;
  n_emp    int;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_personagem'); END IF;

  SELECT * INTO emp FROM empresas WHERE id = p_empresa_id AND dono = uid_me AND NOT falida;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'empresa_nao_encontrada'); END IF;

  SELECT * INTO candidato FROM jogadores WHERE id = p_jogador_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'candidato_nao_encontrado'); END IF;

  -- Já é empregado desta empresa?
  IF EXISTS (SELECT 1 FROM empregados WHERE empresa_id = p_empresa_id AND jogador_id = p_jogador_id) THEN
    RETURN jsonb_build_object('erro', 'ja_empregado');
  END IF;

  -- Verificar vagas
  SELECT COUNT(*) INTO n_emp FROM empregados WHERE empresa_id = p_empresa_id;
  IF n_emp >= COALESCE(emp.vagas, 1) + COALESCE(emp.staff, 0) THEN
    RETURN jsonb_build_object('erro', 'sem_vagas');
  END IF;

  -- Contratar
  INSERT INTO empregados (empresa_id, jogador_id, cargo, salario_dia)
  VALUES (p_empresa_id, p_jogador_id, p_cargo, COALESCE(emp.salario, 1100));

  -- Atualizar emprego do candidato
  UPDATE jogadores SET emprego = emp.nome, cargo = p_cargo WHERE id = p_jogador_id;

  -- Notificar candidato
  INSERT INTO notificacoes (jogador_id, tipo, dados)
  VALUES (p_jogador_id, 'contratado',
    jsonb_build_object('empresa', emp.nome, 'cargo', p_cargo, 'salario', emp.salario));

  RETURN jsonb_build_object(
    'ok',    true,
    'msg',   '👔 ' || candidato.nome || ' contratado como ' || p_cargo || '!',
    'tipo',  'bom',
    'jogador', to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.empresa_criar(p_nome text, p_tipo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me   uuid := auth.uid();
  jj       jogadores%rowtype;
  custo    bigint;
  emp_id   uuid;
  n_empres int;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_personagem'); END IF;

  -- Validar tipo
  custo := _emp_custo(p_tipo);
  IF custo IS NULL THEN
    RETURN jsonb_build_object('erro', 'tipo_invalido',
      'tipos', ARRAY['cantina','salao','loja','candongueiros','discoteca','construtora','importadora','petrolifera','porto','telecom']);
  END IF;

  -- Verificar requisitos (estudo e reputação)
  IF NOT _emp_req_ok(p_tipo, COALESCE(jj.nivel_edu, 0), COALESCE(jj.reputacao, 0)) THEN
    RETURN jsonb_build_object('erro', 'requisitos_nao_cumpridos', 'tipo', p_tipo);
  END IF;

  -- Verificar dinheiro
  IF COALESCE(jj.kumbu, 0) < custo THEN
    RETURN jsonb_build_object('erro', 'sem_dinheiro', 'precisa', custo);
  END IF;

  -- Máximo de empresas (sem ser filiais)
  SELECT COUNT(*) INTO n_empres FROM empresas WHERE dono = uid_me AND NOT falida AND matriz IS NULL;
  IF n_empres >= 5 THEN
    RETURN jsonb_build_object('erro', 'max_empresas');
  END IF;

  -- Já tem empresa deste tipo no bairro?
  IF EXISTS (SELECT 1 FROM empresas WHERE dono = uid_me AND tipo = p_tipo AND bairro = jj.bairro AND NOT falida) THEN
    RETURN jsonb_build_object('erro', 'ja_tens_este_tipo_no_bairro');
  END IF;

  -- Cobrar e criar empresa
  UPDATE jogadores SET kumbu = kumbu - custo WHERE id = uid_me;

  INSERT INTO empresas (dono, nome, tipo, bairro, caixa, nivel, tamanho, falida, ativa, staff, vagas, salario)
  VALUES (uid_me, p_nome, p_tipo, COALESCE(jj.bairro, 'Baixa'), 0, 1, 'quiosque', false, true, 2, 1, 1100)
  RETURNING id INTO emp_id;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object(
    'ok',       true,
    'msg',      '🏪 ' || p_nome || ' aberta! Custo: ' || custo || ' MT.',
    'tipo',     'bom',
    'empresa_id', emp_id,
    'jogador',  to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.empresa_demitir(p_empresa_id uuid, p_jogador_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  emp    empresas%rowtype;
  ex_emp jogadores%rowtype;
  jj     jogadores%rowtype;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_personagem'); END IF;

  SELECT * INTO emp FROM empresas WHERE id = p_empresa_id AND dono = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'empresa_nao_encontrada'); END IF;

  IF NOT EXISTS (SELECT 1 FROM empregados WHERE empresa_id = p_empresa_id AND jogador_id = p_jogador_id) THEN
    RETURN jsonb_build_object('erro', 'nao_e_empregado');
  END IF;

  SELECT * INTO ex_emp FROM jogadores WHERE id = p_jogador_id;

  -- Remover de empregados
  DELETE FROM empregados WHERE empresa_id = p_empresa_id AND jogador_id = p_jogador_id;

  -- Limpar emprego do ex-empregado
  UPDATE jogadores SET emprego = NULL, cargo = NULL WHERE id = p_jogador_id;

  -- Notificar
  INSERT INTO notificacoes (jogador_id, tipo, dados)
  VALUES (p_jogador_id, 'demitido',
    jsonb_build_object('empresa', emp.nome, 'motivo', 'decisao_dono'));

  RETURN jsonb_build_object(
    'ok',    true,
    'msg',   '👋 ' || COALESCE(ex_emp.nome, 'Empregado') || ' foi demitido.',
    'tipo',  'neutro',
    'jogador', to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.empresa_estado(p_empresa_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  emp    empresas%rowtype;
  emps   jsonb;
  jj     jogadores%rowtype;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  SELECT * INTO emp FROM empresas WHERE id = p_empresa_id AND dono = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'nao_encontrada'); END IF;

  SELECT jsonb_agg(jsonb_build_object(
    'jogador_id', e.jogador_id,
    'nome',       j.nome,
    'cargo',      e.cargo,
    'salario_dia', e.salario_dia
  ) ORDER BY e.entrada_em)
  INTO emps
  FROM empregados e JOIN jogadores j ON j.id = e.jogador_id
  WHERE e.empresa_id = p_empresa_id;

  RETURN jsonb_build_object(
    'empresa',    to_jsonb(emp),
    'empregados', COALESCE(emps, '[]'::jsonb)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.empresa_filial(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me  uuid := auth.uid();
  jj      jogadores%rowtype;
  emp     empresas%rowtype;
  custo   bigint;
  novo_id uuid;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;

  SELECT * INTO emp FROM empresas WHERE id = p_id AND dono = uid_me AND NOT falida;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'empresa_nao_encontrada'); END IF;
  IF emp.matriz IS NOT NULL THEN RETURN jsonb_build_object('erro', 'ja_e_filial'); END IF;
  IF COALESCE(emp.filiais, 0) >= 4 THEN RETURN jsonb_build_object('erro', 'max_filiais'); END IF;

  IF EXISTS (
    SELECT 1 FROM empresas WHERE (id = p_id OR matriz = p_id) AND bairro = jj.bairro
  ) THEN
    RETURN jsonb_build_object('erro', 'bairro_ocupado');
  END IF;

  custo := _emp_custo(emp.tipo) + 1800;
  IF COALESCE(jj.kumbu, 0) < custo THEN RETURN jsonb_build_object('erro', 'sem_dinheiro'); END IF;

  UPDATE jogadores SET kumbu = kumbu - custo WHERE id = uid_me;

  INSERT INTO empresas (dono, nome, tipo, bairro, caixa, nivel, tamanho, contas_desde, staff, matriz)
  VALUES (uid_me, emp.nome || ' (' || jj.bairro || ')', emp.tipo, jj.bairro, 0, 1, 'quiosque', (now() + interval '7 days')::date, 2, p_id)
  RETURNING id INTO novo_id;

  UPDATE empresas SET filiais = COALESCE(filiais, 0) + 1 WHERE id = p_id;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '🏪 Filial aberta!', 'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.empresa_melhorar(p_id uuid, p_acao text, p_valor bigint DEFAULT NULL::bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  j      jogadores%rowtype;
  emp    record;
  custo  bigint;
  jj     jogadores%rowtype;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_personagem'); END IF;

  SELECT * INTO emp FROM empresas WHERE id = p_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'empresa_nao_encontrada'); END IF;
  IF emp.dono <> uid_me THEN RETURN jsonb_build_object('erro', 'nao_autorizado'); END IF;

  IF p_acao = 'nivel' THEN
    custo := COALESCE(emp.nivel, 1) * 710;
    IF j.kumbu < custo THEN RETURN jsonb_build_object('erro', 'sem_dinheiro', 'precisa', custo); END IF;
    UPDATE jogadores SET kumbu = kumbu - custo WHERE id = uid_me;
    UPDATE empresas SET nivel = COALESCE(nivel, 1) + 1 WHERE id = p_id;
    SELECT * INTO jj FROM jogadores WHERE id = uid_me;
    RETURN jsonb_build_object('ok', true,
      'msg', '📈 Empresa melhorada para nível ' || (COALESCE(emp.nivel, 1)+1) || '!',
      'tipo', 'bom', 'jogador', to_jsonb(jj));

  ELSIF p_acao = 'salario' THEN
    IF p_valor IS NULL OR p_valor < 71 THEN
      RETURN jsonb_build_object('erro', 'salario_invalido', 'minimo', 71);
    END IF;
    UPDATE empresas SET salario = p_valor WHERE id = p_id;
    RETURN jsonb_build_object('ok', true,
      'msg', '💰 Salário definido em ' || p_valor || ' MT', 'tipo', 'neutro');

  ELSE
    RETURN jsonb_build_object('erro', 'acao_invalida', 'acoes', ARRAY['nivel','salario']);
  END IF;
END; $function$
;

CREATE OR REPLACE FUNCTION public.empresa_melhorar(p_id uuid, p_acao text, p_valor text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  emp    empresas%rowtype;
  custo  bigint;
  msg    text;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  SELECT * INTO emp FROM empresas WHERE id = p_id AND dono = uid_me AND NOT falida;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'empresa_nao_encontrada'); END IF;

  IF p_acao = 'gerente' THEN
    UPDATE empresas SET gerente = true WHERE id = p_id;
    msg := '👔 Gerente contratado!';
  ELSIF p_acao = 'sem_gerente' THEN
    UPDATE empresas SET gerente = false WHERE id = p_id;
    msg := '👋 Gerente dispensado.';
  ELSIF p_acao = 'gerador' THEN
    custo := GREATEST(3600, (_emp_custo(emp.tipo) * 10 / 100)::bigint);
    IF COALESCE(jj.kumbu, 0) < custo THEN RETURN jsonb_build_object('erro', 'sem_dinheiro'); END IF;
    UPDATE jogadores SET kumbu = kumbu - custo WHERE id = uid_me;
    UPDATE empresas SET gerador = true WHERE id = p_id;
    msg := '🔌 Gerador comprado!';
  ELSIF p_acao = 'seguranca' THEN
    UPDATE empresas SET seguranca = true WHERE id = p_id;
    msg := '💂 Segurança contratado!';
  ELSIF p_acao = 'sem_seguranca' THEN
    UPDATE empresas SET seguranca = false WHERE id = p_id;
    msg := '👋 Segurança dispensado.';
  ELSIF p_acao = 'cao' THEN
    custo := 2100;
    IF COALESCE(jj.kumbu, 0) < custo THEN RETURN jsonb_build_object('erro', 'sem_dinheiro'); END IF;
    UPDATE jogadores SET kumbu = kumbu - custo WHERE id = uid_me;
    UPDATE empresas SET cao = true WHERE id = p_id;
    msg := '🐕 Cão de guarda!';
  ELSIF p_acao = 'cameras' THEN
    custo := GREATEST(2100, (_emp_custo(emp.tipo) * 10 / 100)::bigint);
    IF COALESCE(jj.kumbu, 0) < custo THEN RETURN jsonb_build_object('erro', 'sem_dinheiro'); END IF;
    UPDATE jogadores SET kumbu = kumbu - custo WHERE id = uid_me;
    UPDATE empresas SET cameras = true WHERE id = p_id;
    msg := '📹 Câmaras instaladas!';
  ELSIF p_acao = 'preco' THEN
    IF p_valor NOT IN ('barato','justo','premium') THEN RETURN jsonb_build_object('erro', 'preco_invalido'); END IF;
    UPDATE empresas SET preco = p_valor WHERE id = p_id;
    msg := '🏷️ Preço atualizado.';
  ELSIF p_acao = 'marketing' THEN
    IF p_valor NOT IN ('panfletos','radio','redes') THEN RETURN jsonb_build_object('erro', 'campanha_invalida'); END IF;
    custo := GREATEST(71, ((_emp_receita(emp.tipo) * 4 *
      CASE p_valor WHEN 'panfletos' THEN 0.08 WHEN 'radio' THEN 0.25 ELSE 0.60 END))::bigint);
    IF COALESCE(jj.kumbu, 0) < custo THEN RETURN jsonb_build_object('erro', 'sem_dinheiro'); END IF;
    UPDATE jogadores SET kumbu = kumbu - custo WHERE id = uid_me;
    UPDATE empresas
    SET marketing = p_valor,
        marketing_ate = (now() + (CASE p_valor WHEN 'panfletos' THEN 1 WHEN 'radio' THEN 2 ELSE 3 END || ' days')::interval)::date
    WHERE id = p_id;
    msg := '📣 Campanha lançada!';
  ELSE
    RETURN jsonb_build_object('erro', 'acao_invalida');
  END IF;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', msg, 'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.empresa_pagar(p_empresa_id uuid, p_valor bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  emp    empresas%rowtype;
  jj     jogadores%rowtype;
BEGIN
  SELECT * INTO emp FROM empresas WHERE id = p_empresa_id AND dono = uid_me AND NOT falida;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'empresa_nao_encontrada'); END IF;
  IF COALESCE(emp.caixa, 0) < p_valor THEN
    RETURN jsonb_build_object('erro', 'caixa_insuficiente', 'caixa', emp.caixa);
  END IF;

  UPDATE empresas SET caixa = caixa - p_valor WHERE id = p_empresa_id;
  UPDATE jogadores SET kumbu = kumbu + p_valor WHERE id = uid_me;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object(
    'ok',      true,
    'retirado', p_valor,
    'msg',     '💰 Retiraste ' || p_valor || ' MT da empresa!',
    'tipo',    'bom',
    'jogador', to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.empresa_upgrade(p_empresa_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me   uuid := auth.uid();
  emp      empresas%rowtype;
  jj       jogadores%rowtype;
  custo    bigint;
  novo_tam text;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  SELECT * INTO emp FROM empresas WHERE id = p_empresa_id AND dono = uid_me AND NOT falida;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'empresa_nao_encontrada'); END IF;
  IF emp.nivel >= 10 THEN RETURN jsonb_build_object('erro', 'nivel_maximo'); END IF;

  custo := _emp_custo(emp.tipo) * emp.nivel;

  IF COALESCE(jj.kumbu, 0) < custo THEN
    RETURN jsonb_build_object('erro', 'sem_dinheiro', 'precisa', custo);
  END IF;

  novo_tam := CASE emp.nivel + 1
    WHEN 1  THEN 'quiosque'
    WHEN 2  THEN 'pequena'
    WHEN 3  THEN 'media'
    WHEN 4  THEN 'grande'
    WHEN 5  THEN 'cadeia'
    ELSE 'conglomerado'
  END;

  UPDATE jogadores SET kumbu = kumbu - custo WHERE id = uid_me;
  UPDATE empresas SET
    nivel   = nivel + 1,
    tamanho = novo_tam,
    vagas   = COALESCE(vagas, 1) + 2,
    staff   = COALESCE(staff, 0) + 1
  WHERE id = p_empresa_id;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object(
    'ok',       true,
    'nivel',    emp.nivel + 1,
    'tamanho',  novo_tam,
    'custo',    custo,
    'msg',      '🏗️ Empresa melhorada para nível ' || (emp.nivel + 1) || '!',
    'tipo',     'bom',
    'jogador',  to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.empresa_vender(p_empresa_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  emp    empresas%rowtype;
  jj     jogadores%rowtype;
  valor  bigint;
BEGIN
  SELECT * INTO emp FROM empresas WHERE id = p_empresa_id AND dono = uid_me AND NOT falida;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'empresa_nao_encontrada'); END IF;

  valor := ROUND(_emp_custo(emp.tipo) * 0.5 * emp.nivel);

  UPDATE jogadores SET kumbu = kumbu + valor WHERE id = uid_me;
  UPDATE empresas SET falida = true, ativa = false WHERE id = p_empresa_id;

  -- Demitir todos os empregados
  UPDATE jogadores SET emprego = NULL, cargo = NULL
  WHERE id IN (SELECT jogador_id FROM empregados WHERE empresa_id = p_empresa_id);
  DELETE FROM empregados WHERE empresa_id = p_empresa_id;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object(
    'ok',      true,
    'vendido', valor,
    'msg',     '🤝 ' || emp.nome || ' vendida por ' || valor || ' MT.',
    'tipo',    'bom',
    'jogador', to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.empresa_ver()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  lista  jsonb;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id',           e.id,
      'nome',         e.nome,
      'tipo',         e.tipo,
      'bairro',       e.bairro,
      'nivel',        e.nivel,
      'tamanho',      e.tamanho,
      'caixa',        e.caixa,
      'saldo',        e.saldo,
      'falida',       e.falida,
      'ativa',        e.ativa,
      'staff',        e.staff,
      'vagas',        e.vagas,
      'salario',      e.salario,
      'reputacao',    e.reputacao,
      'lucro',        e.lucro,
      'tycoon_pct',   e.tycoon_pct,
      'ultimas_vendas', e.ultimas_vendas
    ) ORDER BY e.criado_em
  ) INTO lista
  FROM empresas e
  WHERE e.dono = uid_me AND NOT e.falida;

  RETURN jsonb_build_object('empresas', COALESCE(lista, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.empresas_bairro(p_bairro text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  result jsonb;
  bairro_alvo text;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  bairro_alvo := COALESCE(p_bairro, jj.bairro, 'Baixa');

  SELECT jsonb_agg(
    jsonb_build_object(
      'id',     e.id,
      'nome',   e.nome,
      'tipo',   e.tipo,
      'nivel',  e.nivel,
      'vagas',  GREATEST(0, COALESCE(e.vagas, 1) + COALESCE(e.staff, 0) -
                  (SELECT COUNT(*) FROM empregados WHERE empresa_id = e.id)),
      'salario', e.salario,
      'e_minha', (e.dono = uid_me)
    ) ORDER BY e.nivel DESC, e.nome
  ) INTO result
  FROM empresas e
  WHERE e.bairro = bairro_alvo AND NOT e.falida AND COALESCE(e.ativa, true);

  RETURN jsonb_build_object(
    'bairro',   bairro_alvo,
    'empresas', COALESCE(result, '[]'::jsonb)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.encomenda_fazer(p_item text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me  uuid := auth.uid();
  jj      jogadores%rowtype;
  it      itens%rowtype;
  nova_id uuid;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;

  SELECT * INTO it FROM itens WHERE id = p_item;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'item_nao_encontrado'); END IF;
  IF jj.kumbu < it.preco THEN RETURN jsonb_build_object('erro', 'sem_kumbu'); END IF;

  UPDATE jogadores SET kumbu = kumbu - it.preco WHERE id = uid_me;

  INSERT INTO encomendas (jogador_id, item, entregue)
  VALUES (uid_me, p_item, false)
  RETURNING id INTO nova_id;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;

  RETURN jsonb_build_object(
    'ok',      true,
    'id',      nova_id,
    'item',    p_item,
    'jogador', to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.encomendar_veiculo(p_item text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype; it itens%rowtype; custo bigint;
begin
  select * into j from jogadores where id = auth.uid() for update;
  if not found then raise exception 'Ainda não tens personagem'; end if;
  select * into it from itens where id = p_item and categoria = 'veiculo' and onde = 'stand';
  if not found then raise exception 'Esse veículo não se encomenda.'; end if;
  if p_item = any(coalesce(j.itens, '{}')) then raise exception 'Já tens isto.'; end if;
  if exists (select 1 from encomendas where jogador_id = j.id and item = p_item and not entregue) then raise exception 'Já encomendaste este veículo.'; end if;
  custo := ceil(it.preco * 11 / 10.0)::bigint;
  if coalesce(j.kumbu, 0) < custo then raise exception 'O/a % custa % MT (com entrega) e só tens % MT de mula.', it.nome, custo, coalesce(j.kumbu, 0); end if;
  update jogadores set kumbu = kumbu - custo where id = j.id;
  insert into encomendas(jogador_id, item, entregue) values (j.id, p_item, false);
  return public._ret(j.id, '🚚 ' || it.nome || ' encomendado por ' || custo || ' MT. Chega daqui a 2 dias.');
end $function$
;

CREATE OR REPLACE FUNCTION public.encomendas_ver()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  result jsonb;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id',         e.id,
      'item',       e.item,
      'entregue',   e.entregue,
      'criado_em',  e.criado_em
    ) ORDER BY e.criado_em DESC
  ) INTO result
  FROM encomendas e
  WHERE e.jogador_id = uid_me;

  RETURN jsonb_build_object('encomendas', COALESCE(result, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.encontro_meu()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN RETURN jsonb_build_object('encontro', NULL); END; $function$
;

CREATE OR REPLACE FUNCTION public.encontro_por_ver()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  lista  jsonb;
BEGIN
  SELECT jsonb_agg(jsonb_build_object('id', p.id, 'de_id', p.de, 'de_nome', j.nome, 'de_aparencia', j.aparencia,
                                      'tipo', p.tipo, 'dados', p.dados, 'criado_em', p.criado_em) ORDER BY p.criado_em DESC)
    INTO lista
    FROM pedidos p JOIN jogadores j ON j.id = p.de
   WHERE p.para = uid_me AND p.tipo IN ('encontro', 'convite', 'visita') AND p.estado = 'pendente';
  RETURN jsonb_build_object('encontros', COALESCE(lista, '[]'::jsonb));
END $function$
;

CREATE OR REPLACE FUNCTION public.energia_regenerar(p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  j       record;
  v_max   int;
  v_raw   numeric;
  v_seg   numeric;
  v_taxa  numeric;
  v_ganho int;
BEGIN
  SELECT energia, energia_max, energia_em INTO j FROM jogadores WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  v_max := COALESCE(j.energia_max, 100);
  IF j.energia_em IS NULL THEN UPDATE jogadores SET energia_em = now() WHERE id = p_id; RETURN; END IF;

  v_raw := extract(epoch FROM now() - j.energia_em);
  IF v_raw < 60 THEN RETURN; END IF;
  IF COALESCE(j.energia, 0) >= v_max THEN UPDATE jogadores SET energia_em = now() WHERE id = p_id; RETURN; END IF;

  v_seg   := LEAST(v_raw, 43200);
  v_taxa  := CASE WHEN v_raw <= 180 THEN 4 ELSE 10 END;
  v_ganho := floor(v_seg / 3600 * v_taxa)::int;
  IF v_ganho < 1 THEN RETURN; END IF;

  IF COALESCE(j.energia, 0) + v_ganho >= v_max OR v_raw > 43200 THEN
    UPDATE jogadores SET energia = LEAST(v_max, COALESCE(energia, 0) + v_ganho), energia_em = now() WHERE id = p_id;
  ELSE
    UPDATE jogadores SET energia = COALESCE(energia, 0) + v_ganho,
                         energia_em = energia_em + make_interval(secs => v_ganho / v_taxa * 3600) WHERE id = p_id;
  END IF;
END $function$
;

CREATE OR REPLACE FUNCTION public.entrar_fila()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN jsonb_build_object('entrar', true);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.entrar_grupo(p_grupo bigint, p_entrar boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare uid uuid := auth.uid(); g grupos%rowtype; m membros%rowtype; novo uuid;
begin
  select * into g from grupos where id = p_grupo;
  if not found then raise exception 'Esse grupo já não existe.'; end if;
  if p_entrar then
    if exists (select 1 from membros where grupo_id = g.id and jogador_id = uid) then raise exception 'Já estás neste grupo.'; end if;
    if (select count(*) from membros where grupo_id = g.id) >= 50 then raise exception 'O grupo está cheio.'; end if;
    insert into membros(grupo_id, jogador_id) values (g.id, uid);
    return public._ret(uid, '🤝 Entraste em "' || g.nome || '".');
  end if;
  select * into m from membros where grupo_id = g.id and jogador_id = uid;
  if not found then raise exception 'Não estás neste grupo.'; end if;
  delete from membros where grupo_id = g.id and jogador_id = uid;
  if m.papel = 'lider' then
    select jogador_id into novo from membros where grupo_id = g.id order by entrou_em limit 1;
    if novo is null then delete from grupos where id = g.id;
    else update membros set papel = 'lider' where grupo_id = g.id and jogador_id = novo; end if;
  end if;
  return public._ret(uid, 'Saíste de "' || g.nome || '".', 'neutro');
end $function$
;

CREATE OR REPLACE FUNCTION public.entregar_filho(p_id bigint, p_modo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); f filhos%rowtype; me jogadores%rowtype;
BEGIN
  f := public._filho_meu(p_id); SELECT * INTO me FROM jogadores WHERE id = u FOR UPDATE;
  IF p_modo NOT IN ('adocao','igreja') THEN RAISE EXCEPTION 'Escolhe como entregar.'; END IF;
  IF p_modo = 'adocao' THEN
    IF me.kumbu < 360 THEN RAISE EXCEPTION 'Os papéis custam 360 MT.'; END IF;
    UPDATE jogadores SET kumbu = kumbu - 360, reputacao = greatest(0, reputacao - 3) WHERE id = u;
  ELSE UPDATE jogadores SET reputacao = greatest(0, reputacao - 10) WHERE id = u; END IF;
  UPDATE filhos SET estado = 'entregue' WHERE id = p_id;
  UPDATE jogadores SET adocao_ate = now() + interval '5 days', herdeiro = CASE WHEN herdeiro = p_id THEN NULL ELSE herdeiro END WHERE id = u RETURNING * INTO me;
  RETURN jsonb_build_object('ok', true, 'msg', '🚪 ' || f.nome || ' saiu da tua família.', 'tipo', 'mau', 'jogador', to_jsonb(me));
END $function$
;

CREATE OR REPLACE FUNCTION public.enviar_dm(p_para uuid, p_texto text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare uid_me uuid := auth.uid(); t text := btrim(coalesce(p_texto, '')); nova dms%rowtype;
begin
  if char_length(t) = 0 then raise exception 'Escreve alguma coisa.'; end if;
  if char_length(t) > 500 then raise exception 'Mensagem demasiado grande (máx. 500).'; end if;
  if public._bloqueados(uid_me, p_para) then raise exception 'Não podes enviar mensagens a esta pessoa.'; end if;
  insert into dms (de, para, texto) values (uid_me, p_para, t) returning * into nova;
  return jsonb_build_object('dm', to_jsonb(nova), 'ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION public.enviar_kumbu(p_nome text, p_valor bigint, p_nota text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); me jogadores%rowtype; alvo_id uuid; n int; q text := lower(btrim(coalesce(p_nome,''))); alvo_nome text;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  IF p_valor IS NULL OR p_valor < 1 THEN RAISE EXCEPTION 'Escreve um valor maior que zero.'; END IF;
  IF q = '' THEN RAISE EXCEPTION 'Escreve o nome do jogador.'; END IF;
  IF left(q,1) = '@' THEN
    SELECT id, nome INTO alvo_id, alvo_nome FROM jogadores WHERE lower(handle) = substr(q, 2);
  ELSE
    SELECT count(*) INTO n FROM jogadores WHERE lower(nome) = q;
    IF n > 1 THEN RAISE EXCEPTION 'Há vários jogadores com esse nome. Usa o @ (por exemplo @%).', (SELECT handle FROM jogadores WHERE lower(nome) = q LIMIT 1); END IF;
    SELECT id, nome INTO alvo_id, alvo_nome FROM jogadores WHERE lower(nome) = q;
    IF alvo_id IS NULL THEN SELECT id, nome INTO alvo_id, alvo_nome FROM jogadores WHERE lower(handle) = q; END IF;
  END IF;
  IF alvo_id IS NULL THEN RAISE EXCEPTION 'Não encontrei esse jogador. Confirma o nome ou o @.'; END IF;
  IF alvo_id = u THEN RAISE EXCEPTION 'Não podes enviar dinheiro a ti próprio/a.'; END IF;
  IF public._bloqueados(u, alvo_id) THEN RAISE EXCEPTION 'Não podes enviar dinheiro a este jogador.'; END IF;
  PERFORM 1 FROM jogadores WHERE id IN (u, alvo_id) ORDER BY id FOR UPDATE;
  SELECT * INTO me FROM jogadores WHERE id = u;
  IF me.kumbu < p_valor THEN RAISE EXCEPTION 'Não tens saldo suficiente (tens % MT).', me.kumbu; END IF;
  UPDATE jogadores SET kumbu = kumbu - p_valor WHERE id = u RETURNING * INTO me;
  UPDATE jogadores SET kumbu = kumbu + p_valor WHERE id = alvo_id;
  INSERT INTO transferencias (de, para, valor, nota) VALUES (u, alvo_id, p_valor, left(p_nota, 80));
  PERFORM public._notificar(alvo_id, 'bom', '💸 ' || me.nome || ' enviou-te ' || p_valor || ' MT.');
  RETURN jsonb_build_object('ok', true, 'msg', '💸 Enviaste ' || p_valor || ' MT a ' || alvo_nome || '.', 'tipo', 'bom', 'jogador', to_jsonb(me));
END $function$
;

CREATE OR REPLACE FUNCTION public.enviar_mensagem(p_para uuid, p_texto text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  dest   jogadores%rowtype;
  msg_id uuid;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  IF p_para = uid_me THEN RETURN jsonb_build_object('erro', 'mensagem_para_si'); END IF;
  SELECT * INTO dest FROM jogadores WHERE id = p_para;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'destinatario_nao_encontrado'); END IF;
  IF char_length(p_texto) = 0 THEN RETURN jsonb_build_object('erro', 'texto_vazio'); END IF;
  INSERT INTO mensagens (de_id, para_id, texto)
  VALUES (uid_me, p_para, p_texto)
  RETURNING id INTO msg_id;
  INSERT INTO notificacoes (jogador_id, tipo, texto, origem_id, referencia)
  VALUES (p_para, 'mensagem', jj.nome || ': ' || LEFT(p_texto, 50), uid_me, msg_id);
  RETURN jsonb_build_object('ok', true, 'msg', '📨 Mensagem enviada!', 'tipo', 'bom',
    'mensagem_id', msg_id, 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.enviar_mensagem(p_texto text, p_sala text DEFAULT '1'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); j jogadores%rowtype; v_t text := btrim(COALESCE(p_texto, ''));
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  SELECT * INTO j FROM jogadores WHERE id = v_uid;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ainda não tens personagem.'; END IF;
  IF v_t = '' THEN RETURN jsonb_build_object('ok', true); END IF;
  IF EXISTS (SELECT 1 FROM chat_bairro WHERE jogador_id = v_uid AND criado_em > now() - interval '1 second') THEN
    RAISE EXCEPTION 'Calma! Espera um segundo antes de falares outra vez.';
  END IF;
  INSERT INTO chat_bairro (bairro, sala, jogador_id, nome, texto)
  VALUES (COALESCE(j.bairro, 'baixa'), COALESCE(NULLIF(p_sala,''), '1'), v_uid, j.nome, left(v_t, 200));
  DELETE FROM chat_bairro WHERE criado_em < now() - interval '1 day' AND random() < 0.02;
  RETURN jsonb_build_object('ok', true);
END $function$
;

CREATE OR REPLACE FUNCTION public.escolher_ambicao(p_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); a jsonb;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  SELECT x INTO a FROM jsonb_array_elements(public._obj_amb()) x WHERE x->>'id' = p_id;
  IF a IS NULL THEN RAISE EXCEPTION 'Ambição inválida.'; END IF;
  PERFORM public._obj_est(u); UPDATE obj_estado SET ambicao = p_id WHERE jogador_id = u;
  RETURN jsonb_build_object('ok', true, 'msg', '✨ Nova ambição: ' || (a->>'nome') || '.', 'tipo', 'bom');
END $function$
;

CREATE OR REPLACE FUNCTION public.escolher_emprego(p_emprego text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid := auth.uid(); j jogadores%rowtype; e empregos%rowtype; ocup int; media numeric; chance numeric; avgp numeric; roupa int; falta text; k text; v numeric;
begin
  if v_id is null then raise exception 'Sessão inválida. Entra de novo.'; end if;
  select * into j from jogadores where id = v_id for update; if not found then raise exception 'Ainda não tens personagem.'; end if;
  select * into e from empregos where id = p_emprego; if not found then raise exception 'Essa vaga não existe.'; end if;
  if j.preso_ate is not null and j.preso_ate > now() then raise exception 'Estás preso/a.'; end if;
  if j.emprego = p_emprego then raise exception 'Já trabalhas aqui.'; end if;
  if coalesce(j.estudo,0) < coalesce(e.estudo_min,0) then raise exception 'Precisas de Estudo % para esta vaga (tens %).', e.estudo_min, coalesce(j.estudo,0); end if;
  if coalesce(j.reputacao,0) < coalesce(e.reputacao_min,0) then raise exception 'Precisas de reputação % para esta vaga.', e.reputacao_min; end if;
  if e.publico and coalesce(j.cadastro,0) > 0 then raise exception 'O teu cadastro criminal impede-te de entrar no setor público.'; end if;
  if e.bairros is not null and not (j.bairro = any(e.bairros)) then raise exception 'Esta vaga não existe neste bairro.'; end if;
  if e.curso_req is not null then
    if e.grau_min is not null then
      if not _diploma_ok(j.diplomas, e.curso_req, e.grau_min) then raise exception 'Esta vaga pede % em %.', e.grau_min, (select string_agg(distinct uc.nome, ' ou ') from univ_cursos uc where uc.curso = any(e.curso_req)); end if;
      media := _media_diploma(j.diplomas, e.curso_req);
      if coalesce(e.media_min,0) > 0 and coalesce(media,0) < e.media_min then raise exception 'A vaga exige média % no curso (tens %).', e.media_min, coalesce(media,0); end if;
    else
      if not exists (select 1 from unnest(e.curso_req) c where coalesce((j.cursos_feitos->>c)::int,0) >= least(3, greatest(1, coalesce(e.estudo_min,1)))) then raise exception 'Esta vaga pede um curso na área.'; end if;
    end if;
  end if;
  if e.pericias_min is not null then
    for k, v in select key, value::text::numeric from jsonb_each(e.pericias_min) loop
      if coalesce((j.pericias->>k)::numeric,0) < v then falta := coalesce(falta || ', ', '') || k || ' ' || v; end if;
    end loop;
    if falta is not null then raise exception 'Faltam perícias: %.', falta; end if;
  end if;
  if e.vagas_max is not null then
    select count(*) into ocup from jogadores where emprego = p_emprego and id <> v_id;
    if ocup >= e.vagas_max then raise exception 'Sem vagas para % (% de % lugares ocupados). Volta quando alguém sair.', e.nome, ocup, e.vagas_max; end if;
  end if;
  if (coalesce(e.estudo_min,0) >= 2 or e.publico) then
    if j.entrevista_ate is not null and j.entrevista_ate > now() then raise exception 'Acabaste de ir a uma entrevista. Espera uns minutos antes da próxima.'; end if;
    select coalesce(avg(value::text::numeric),0) into avgp from jsonb_each(coalesce(j.pericias,'{}'::jsonb));
    roupa := coalesce((j.aparencia->>'roupa')::int, 0);
    chance := greatest(10, least(95, 45 + (coalesce(media, 10) - 10) * 4 + case when roupa in (2,3,5,6) then 12 else 0 end + least(15, coalesce(j.reputacao,0) / 2.0) - coalesce(j.stress,0) / 8.0 + avgp * 2));
    update jogadores set entrevista_ate = now() + interval '30 minutes' where id = v_id;
    if random() * 100 >= chance then
      return _ret(v_id, '😬 A entrevista para ' || e.nome || ' não correu bem (chance era ' || round(chance) || '%). ' || case when roupa in (2,3,5,6) then 'Tenta de novo daqui a 30 min.' else 'Vestir-te bem ajuda: um fato ou vestido dá +12%.' end, 'mau');
    end if;
  end if;
  update jogadores set emprego = p_emprego, emprego_bairro = case when e.bairros is null then null else bairro end, nivel_emp = 1, cargo_nivel = 1, turnos = 0, desempenho = 50 where id = v_id;
  return _ret(v_id, '💼 Contratado/a como ' || e.nome || '! Primeiros 3 turnos em período experimental (80% do salário).', 'bom');
end $function$
;

CREATE OR REPLACE FUNCTION public.escolher_sala(sala_id integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
AS $function$
  select jsonb_build_object('ok',true);
$function$
;

CREATE OR REPLACE FUNCTION public.escolher_sala(p_fuso text DEFAULT NULL::text, p_lingua text DEFAULT NULL::text, p_amigo uuid DEFAULT NULL::uuid, p_sala text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_sala_id text;
  v_bairro text;
BEGIN
  IF v_uid IS NULL THEN RETURN jsonb_build_object('erro', 'Não autenticado'); END IF;
  IF p_sala IS NOT NULL THEN
    v_sala_id := p_sala;
  ELSIF p_amigo IS NOT NULL THEN
    v_sala_id := 'dm_' || LEAST(v_uid::text, p_amigo::text) || '_' || GREATEST(v_uid::text, p_amigo::text);
  ELSE
    SELECT bairro INTO v_bairro FROM jogadores WHERE id = v_uid;
    v_sala_id := 'bairro_' || COALESCE(v_bairro, 'baixa');
  END IF;
  RETURN jsonb_build_object('ok', true, 'sala', v_sala_id);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.escolher_sala(p_sala_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  sala   salas%rowtype;
  n_mem  int;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  SELECT * INTO sala FROM salas WHERE id = p_sala_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sala_nao_encontrada'); END IF;
  SELECT COUNT(*) INTO n_mem FROM salas_membros WHERE sala_id = p_sala_id;
  IF n_mem >= COALESCE(sala.max_pessoas, 20) THEN
    RETURN jsonb_build_object('erro', 'sala_cheia');
  END IF;
  INSERT INTO salas_membros (sala_id, jogador_id)
  VALUES (p_sala_id, uid_me)
  ON CONFLICT (sala_id, jogador_id) DO NOTHING;
  RETURN jsonb_build_object('ok', true, 'msg', '✅ Entraste na sala "' || sala.nome || '"!',
    'tipo', 'bom', 'sala_id', p_sala_id, 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.esconder_da_lista_ricos(p_esconder boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  UPDATE jogadores SET esconder_ricos = p_esconder WHERE id = auth.uid();
  RETURN jsonb_build_object('ok', true);
END; $function$
;

CREATE OR REPLACE FUNCTION public.estado()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  j jogadores%rowtype;
  bc banco_contas%rowtype;
  res jsonb;
begin
  perform public.energia_regenerar(auth.uid());
  perform public.fome_descer(auth.uid()); perform public.governo_jogador(auth.uid());
  perform public.saude_tick(auth.uid());
  select * into j from jogadores where id = auth.uid();
  if not found then raise exception 'Ainda não tens personagem'; end if;
  select * into bc from banco_contas where jogador_id = j.id;
  update jogadores set online_em = now() where id = j.id;
  res := to_jsonb(j) || jsonb_build_object(
    'banco', coalesce(to_jsonb(bc), '{}'),
    'seguidores', (select count(*) from seguir where alvo = j.id),
    'seguindo', (select count(*) from seguir where quem = j.id),
    'posts_count', (select count(*) from posts where autor = j.id)
  );
  return jsonb_build_object('jogador', res);
end
$function$
;

CREATE OR REPLACE FUNCTION public.estado_bebes()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); f record; bb jsonb := '{}'::jsonb; it jsonb; e bebes_estado%rowtype;
BEGIN
  IF u IS NULL THEN RETURN jsonb_build_object('bebes', '{}'::jsonb, 'itens', '[]'::jsonb); END IF;
  FOR f IN SELECT id FROM filhos WHERE estado = 'vivo' AND (p1 = u OR p2 = u) AND nascido_em <= now() AND nascido_em > now() - interval '21 days' LOOP
    PERFORM public._bebe_tick(f.id);
    SELECT * INTO e FROM bebes_estado WHERE filho_id = f.id;
    bb := bb || jsonb_build_object(f.id::text, jsonb_build_object('fome', round(e.fome), 'higiene', round(e.higiene), 'fralda', round(e.fralda), 'sono', round(e.sono), 'ama_ate', e.ama_ate));
  END LOOP;
  SELECT coalesce(jsonb_agg(item), '[]'::jsonb) INTO it FROM bebe_itens WHERE jogador_id = u;
  RETURN jsonb_build_object('ok', true, 'bebes', bb, 'itens', it);
END $function$
;

CREATE OR REPLACE FUNCTION public.estado_corrupcao()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
AS $function$
  select jsonb_build_object('municipio', m.id, 'indice', round(m.corrupcao), 'policia', round(m.policia), 'meu_rasto', round(j.corrupcao))
  from jogadores j left join municipios m on m.id = public._mun(j.id) where j.id = auth.uid() $function$
;

CREATE OR REPLACE FUNCTION public.estudar(p_univ text, p_curso text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_id uuid := auth.uid();
  v_exists boolean;
BEGIN
  IF v_id IS NULL THEN RETURN jsonb_build_object('erro', 'Não autenticado'); END IF;
  SELECT EXISTS(
    SELECT 1 FROM univ_matriculas 
    WHERE jogador_id = v_id AND univ = p_univ AND curso = p_curso AND concluido = false
  ) INTO v_exists;
  IF v_exists THEN RETURN jsonb_build_object('erro', 'Já matriculado neste curso'); END IF;
  INSERT INTO univ_matriculas(jogador_id, univ, curso, semestre, pago_ate)
  VALUES (v_id, p_univ, p_curso, 1, now() + interval '30 days');
  RETURN jsonb_build_object('ok', true, 'curso', p_curso);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.estudar(p_univ text, p_curso text, p_online boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_id uuid := auth.uid(); j jogadores%rowtype; v_mult numeric; v_custo bigint; v_hoje date := public.sorte_agora()::date;
  v_n int; v_priv boolean; v_b text; v_bn text; v_mod int; v_feitos jsonb; v_novo int; v_nomec text; v_msg text;
begin
  if v_id is null then raise exception 'Sessão inválida. Entra de novo.'; end if;
  select * into j from jogadores where id = v_id for update;
  if not found then raise exception 'Ainda não tens personagem.'; end if;
  if j.preso_ate is not null and j.preso_ate > now() then raise exception 'Estás preso/a: não há aulas na cadeia.'; end if;
  select nome into v_nomec from univ_cursos where univ = p_univ and curso = p_curso;
  if v_nomec is null then raise exception 'Esse curso não existe nessa universidade.'; end if;
  if coalesce(j.estudo,0) >= 10 then raise exception 'Já completaste os 10 módulos de estudo.'; end if;
  v_n := case when j.estudo_dia = v_hoje then coalesce(j.estudo_hoje,0) else 0 end;
  if v_n >= 3 then raise exception 'Hoje já fizeste 3 módulos. Descansa a cabeça: amanhã há mais aulas.'; end if;
  if coalesce(j.energia,0) < 35 then raise exception 'Estás cansado/a demais para estudar (precisas de 35 de energia).'; end if;
  v_mult := case p_univ when 'uem' then 1.0 when 'upe' then 1.1 when 'isaf' then 1.2 when 'ustm' then 1.4 when 'uor' then 1.6 when 'isptec' then 2.0 else 1.0 end;
  v_priv := p_univ in ('ustm','uor','isptec');
  v_b := case p_univ when 'uem' then 'alto_mae' when 'upe' then 'maxaquene' when 'isaf' then 'baixa' when 'ustm' then 'costa_do_sol' when 'uor' then 'bairro_central' when 'isptec' then 'sommerschield' end;
  if not coalesce(p_online,false) and j.bairro is distinct from v_b then
    select nome into v_bn from bairros where id = v_b;
    raise exception 'Para estudar lá pessoalmente tens de ir a % (ou estuda à distância, +50%%).', coalesce(v_bn, v_b);
  end if;
  v_custo := round(360 * (coalesce(j.estudo,0) + 1) * v_mult * case when coalesce(p_online,false) then 1.5 else 1 end);
  if coalesce(j.kumbu,0) < v_custo then raise exception 'Faltam % MT para a propina.', (v_custo - coalesce(j.kumbu,0)); end if;
  v_feitos := coalesce(j.cursos_feitos, '{}'::jsonb);
  v_mod := coalesce((v_feitos ->> p_curso)::int, 0) + 1;
  v_feitos := v_feitos || jsonb_build_object(p_curso, v_mod);
  v_novo := least(coalesce(j.estudo,0) + 1, 10);
  update jogadores set kumbu = kumbu - v_custo, estudo = v_novo, nivel_edu = least(coalesce(nivel_edu,0) + 1, 10),
    energia = greatest(energia - 35, 0), stress = least(100, coalesce(stress,0) + 5),
    reputacao = case when v_priv then coalesce(reputacao,0) + 1 else reputacao end,
    universidade = p_univ, curso = p_curso, cursos_feitos = v_feitos,
    estudo_dia = v_hoje, estudo_hoje = v_n + 1
  where id = v_id;
  insert into univ_matriculas (jogador_id, univ, curso, semestre, pago_ate) values (v_id, p_univ, p_curso, v_novo, now() + interval '30 days') on conflict do nothing;
  v_msg := '🎓 Módulo ' || v_novo || ' feito em ' || v_nomec || ' (' || v_mod || '.º neste curso) · −' || v_custo || ' MT'
    || case when v_priv then ' · +1 reputação' else '' end || ' · hoje ' || (v_n + 1) || '/3';
  return jsonb_build_object('ok', true, 'curso', p_curso, 'estudo', v_novo, 'msg', v_msg, 'tipo', 'bom', 'jogador', public.jogador_json(v_id));
end $function$
;

CREATE OR REPLACE FUNCTION public.evento_resolver(p_opcao text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare u uuid := auth.uid(); j jogadores%rowtype; m municipios%rowtype; ev text; ok boolean; serv text; k bigint; msg text; tipo text := 'neutro';
begin
  select * into j from jogadores where id = u for update;
  if j.evento is null then raise exception 'Não há nenhum acontecimento pendente.'; end if;
  ev := j.evento->>'id';
  select * into m from municipios where id = public._mun(u);
  if not exists (select 1 from jsonb_array_elements(j.evento->'opcoes') o where o->>'k' = p_opcao) then raise exception 'Opção inválida.'; end if;
  if ev = 'transito' then
    if p_opcao = 'gasosa' then
      perform _pagar(u, 215); perform _rastro(u, 3, 0.3); perform _agente_aprende(j.evento, true);
      if random() * 100 < _chance_gasosa(j.evento, m.corrupcao) then msg := '🤝 O agente guardou o dinheiro e mandou-te seguir.'; tipo := 'bom';
      else update jogadores set kumbu = greatest(0, kumbu - 215) where id = u; msg := '😬 O agente quis mais: pagaste 430 MT no total.'; tipo := 'mau'; end if;
    elsif p_opcao = 'multa' then perform _pagar(u, 710); msg := '🧾 Pagaste a multa oficial (710 MT). Tudo legal.';
    elsif p_opcao = 'recusar' then
      if random() < 0.5 then msg := '😅 Discutiste tanto que o agente se cansou e deixou-te ir.'; tipo := 'bom';
      else update jogadores set kumbu = greatest(0, kumbu - 355), energia = greatest(0, energia - 20) where id = u; msg := '😮‍💨 Perdeste meia hora e pagaste 355 MT de multa.'; tipo := 'mau'; end if;
    else
      if random() < 0.55 then update jogadores set procurado = least(100, procurado + 8), procurado_em = now() where id = u; msg := '💨 Escapaste! Mas anotaram a matrícula.'; tipo := 'bom';
      else update jogadores set kumbu = greatest(0, kumbu - 1100), procurado = least(100, procurado + 20), procurado_em = now() where id = u; msg := '🚨 Apanharam-te: multa de 1.100 MT e ficas «de olho».'; tipo := 'mau'; end if;
    end if;
  elsif ev = 'chapa' then
    if p_opcao = 'pagar' then perform _pagar(u, 36); msg := '🚐 Pagaste mais 36 MT e seguiste viagem.';
    elsif p_opcao = 'discutir' then
      if random() < 0.5 then update jogadores set humor = least(100, humor + 2) where id = u; msg := '😎 O cobrador cedeu: ficou pelo preço normal.'; tipo := 'bom';
      else update jogadores set stress = least(100, stress + 6) where id = u; msg := '😤 Discussão feia, e pagaste na mesma. Stress +6.'; tipo := 'mau'; perform _pagar(u, 36); end if;
    else update jogadores set energia = greatest(0, energia - 10) where id = u; msg := '🚶 Desceste e foste a pé. −10 energia.'; end if;
  elsif ev = 'pneu' then
    if p_opcao = 'reparar' then perform _pagar(u, 140); msg := '🛞 O rapaz resolveu num instante: 140 MT.';
    else update jogadores set energia = greatest(0, energia - 15), stress = least(100, stress + 4) where id = u; msg := '🔧 Mudaste o pneu ao sol. −15 energia.'; end if;
  elsif ev = 'vendedor' then
    if p_opcao = 'comprar' then perform _pagar(u, 36); update jogadores set fome = least(100, fome + 15), humor = least(100, humor + 2) where id = u; msg := '🥜 Estava delicioso. Fome +15.'; tipo := 'bom';
    else msg := '👋 Agradeceste e seguiste.'; end if;
  elsif ev = 'vizinho' then
    if p_opcao = 'emprestar' then perform _pagar(u, 71); update jogadores set reputacao = least(100, reputacao + 2) where id = u; msg := '🤝 O Zeca ficou-te grato. +2 reputação.'; tipo := 'bom';
    else update jogadores set solidao = least(100, solidao + 2) where id = u; msg := 'O Zeca baixou a cabeça e foi-se embora.'; end if;
  elsif ev = 'fiscal' then
    if p_opcao = 'taxa' then perform _pagar(u, 71); update municipios set orcamento = orcamento + 71 where id = m.id; msg := '🧾 Taxa paga: o dinheiro foi para o município.';
    elsif p_opcao = 'gasosa' then
      perform _pagar(u, 36); perform _rastro(u, 2, 0.3);
      if random() < 0.85 then msg := '🤫 O fiscal guardou os 36 MT e esqueceu-se de ti.'; tipo := 'bom';
      else update jogadores set kumbu = greatest(0, kumbu - 71) where id = u; msg := '😬 Era um fiscal honesto: multa de 71 MT além da gasosa.'; tipo := 'mau'; end if;
    else
      if random() < 0.5 then msg := '🙅 Insististe e o fiscal foi-se embora.'; tipo := 'bom';
      else update jogadores set kumbu = greatest(0, kumbu - 142) where id = u; msg := '📋 Levaste uma multa de 142 MT.'; tipo := 'mau'; end if;
    end if;
  elsif ev = 'festa' then
    if p_opcao = 'dancar' then update jogadores set energia = greatest(0, energia - 10), humor = least(100, humor + 8), stress = greatest(0, stress - 8), solidao = greatest(0, solidao - 4) where id = u; msg := '🪘 Dançaste marrabenta até doer os pés! Humor +8.'; tipo := 'bom';
    else msg := '👀 Ficaste a ver, a bater o pé.'; end if;
  elsif ev = 'carteirista' then
    if p_opcao = 'agarrar' then
      if random() < 0.6 then update jogadores set reputacao = least(100, reputacao + 2) where id = u; msg := '💪 Apanhaste o ladrão! A multidão aplaudiu. +2 reputação.'; tipo := 'bom';
      else update jogadores set kumbu = greatest(0, kumbu - 110) where id = u; msg := '🏃 Fugiu com 110 MT.'; tipo := 'mau'; end if;
    elsif p_opcao = 'gritar' then update jogadores set kumbu = greatest(0, kumbu - 71) where id = u; msg := '📢 O ladrão largou a carteira mas levou 71 MT.'; tipo := 'mau';
    else update jogadores set kumbu = greatest(0, kumbu - 215) where id = u; msg := '🫳 Levou-te 215 MT.'; tipo := 'mau'; end if;
  elsif ev = 'agente_bi' then
    if p_opcao = 'refresco' then perform _pagar(u, 71); perform _rastro(u, 2, 0.2); perform _agente_aprende(j.evento, true); msg := '🥤 O agente agradeceu o «refresco» e devolveu-te o BI.';
    elsif p_opcao = 'documentos' then update jogadores set energia = greatest(0, energia - 5) where id = u; msg := '🪪 Documentos em ordem. O agente teve de te deixar ir.'; tipo := 'bom';
    else
      if random() < 0.5 then update jogadores set procurado = least(100, procurado + 5), procurado_em = now() where id = u; msg := '💨 Saíste dali sem olhar para trás.';
      else update jogadores set kumbu = greatest(0, kumbu - 355) where id = u; msg := '😮‍💨 Apanharam-te: multa de 355 MT.'; tipo := 'mau'; end if;
    end if;
  elsif ev = 'chuva' then
    if p_opcao = 'abrigar' then update jogadores set energia = greatest(0, energia - 5), stress = least(100, stress + 2) where id = u; msg := '☔ Esperaste a chuva passar debaixo de uma banca.';
    else perform _pagar(u, 71); msg := '🛵 O moto-táxi levou-te seco/a até casa. 71 MT.'; end if;
  elsif ev = 'apagao_edm' then
    if p_opcao = 'tecnico' then
      perform _pagar(u, 360); perform _rastro(u, 4, 0.5);
      if random() < 0.7 then update jogadores set luz_ate = now() + interval '8 hours' where id = u; msg := '💡 O técnico «resolveu»: tens luz durante 8 h.'; tipo := 'bom';
      else msg := '🙄 O técnico levou o dinheiro e nunca mais apareceu.'; tipo := 'mau'; end if;
    elsif p_opcao = 'gato' then
      ok := random() < 0.55;
      if ok then update jogadores set luz_ate = now() + interval '4 hours', humor = least(100, humor + 4) where id = u; msg := '⚡ O gato pegou: tens luz durante 4 h, ao preço de um bocadinho de consciência.'; tipo := 'bom';
      elsif random() < 0.65 then update jogadores set saude = greatest(0, saude - 15) where id = u; msg := '⚡ Apanhaste um choque! Saúde −15.'; tipo := 'mau';
      else update jogadores set kumbu = greatest(0, kumbu - 710), procurado = least(100, procurado + 10), procurado_em = now() where id = u; msg := '🚨 A EDM apanhou a ligação ilegal: multa de 710 MT.'; tipo := 'mau'; end if;
    elsif p_opcao = 'vela' then perform _pagar(u, 36); update jogadores set stress = greatest(0, stress - 3) where id = u; msg := '🕯️ Com velas, o escuro ficou mais calmo.';
    else update jogadores set stress = least(100, stress + 4) where id = u; msg := '😶 Esperaste às escuras. Stress +4.'; end if;
  elsif ev = 'empreiteiro' then
    if m.admin is distinct from u or m.orcamento < 5000 then raise exception 'Já não podes decidir isto.'; end if;
    serv := (array['energia','agua','estradas','seguranca'])[1 + floor(random() * 4)::int];
    update municipios set orcamento = orcamento - 5000 where id = m.id;
    if p_opcao = 'comissao' then
      execute format('update municipios set %1$I = least(100, %1$I + 3) where id = $1', serv) using m.id;
      update jogadores set kumbu = kumbu + 1400 where id = u; perform _rastro(u, 10, 2);
      msg := '🤫 Ficaste com 1.400 MT. A obra saiu mal-amanhada (+3 nos serviços).'; tipo := 'bom';
      if random() < 0.1 then perform _exonerar(m.id, 'Uma denúncia ligou-te ao empreiteiro e às comissões.'); msg := '🚔 Alguém falou das comissões: foste exonerado/a!'; tipo := 'mau'; end if;
    else
      execute format('update municipios set %1$I = least(100, %1$I + 7), corrupcao = greatest(0, corrupcao - 1) where id = $1', serv) using m.id;
      update jogadores set reputacao = least(100, reputacao + 1) where id = u; msg := '🏗️ Obra feita a sério (+7 nos serviços). +1 reputação.'; tipo := 'bom';
    end if;
  end if;
  update jogadores set evento = null where id = u;
  return _ret(u, msg, tipo);
end $function$
;

CREATE OR REPLACE FUNCTION public.evento_sortear(p_contexto text, p_meio text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare u uuid := auth.uid(); j jogadores%rowtype; m municipios%rowtype; cat jsonb := _eventos_cat(); e jsonb; lista jsonb[] := '{}'; tot int := 0; r numeric; acc int := 0; chance numeric;
begin
  select * into j from jogadores where id = u for update;
  if not found then return jsonb_build_object('evento', null); end if;
  if j.preso_ate is not null and j.preso_ate > now() or j.detencao is not null then return jsonb_build_object('evento', null); end if;
  if j.evento is not null and j.evento_em > now() - interval '15 minutes' then return jsonb_build_object('evento', j.evento); end if;
  if j.evento_em is not null and j.evento_em > now() - (case when p_contexto = 'apagao' then interval '20 minutes' else interval '3 minutes' end) then return jsonb_build_object('evento', null); end if;
  select * into m from municipios where id = public._mun(u);
  chance := case p_contexto when 'viagem' then 0.25 when 'rua' then 0.10 when 'governo' then 0.35 when 'apagao' then 1 else 0 end;
  if p_contexto = 'apagao' and not (coalesce(m.sem_luz,false) and (j.luz_ate is null or j.luz_ate < now())) then return jsonb_build_object('evento', null); end if;
  if random() > chance then return jsonb_build_object('evento', null); end if;
  for e in select * from jsonb_array_elements(cat) loop
    if e->>'ctx' <> p_contexto then continue; end if;
    if e ? 'meios' and (p_meio is null or not (e->'meios') ? p_meio) then continue; end if;
    if e->>'so' = 'admin' and (m.admin is distinct from u or coalesce(m.orcamento,0) < 5000) then continue; end if;
    lista := lista || e; tot := tot + (e->>'peso')::int;
  end loop;
  if tot = 0 then return jsonb_build_object('evento', null); end if;
  r := random() * tot;
  foreach e in array lista loop
    acc := acc + (e->>'peso')::int;
    if r <= acc then
      e := e - 'peso' - 'ctx' - 'meios' - 'so';
      if e->>'id' in ('transito', 'agente_bi') then e := _agente_sorte(u, e); end if;
      update jogadores set evento = e, evento_em = now() where id = u;
      return jsonb_build_object('evento', e);
    end if;
  end loop;
  return jsonb_build_object('evento', null);
end $function$
;

CREATE OR REPLACE FUNCTION public.familia_estado()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  parc   jsonb;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;

  SELECT jsonb_build_object('id', p.id, 'nome', p.nome, 'bairro', p.bairro, 'avatar', p.avatar)
  INTO parc
  FROM jogadores p WHERE p.id = COALESCE(jj.casado_com, jj.namorado, jj.par);

  RETURN jsonb_build_object(
    'parceiro',        parc,
    'bebe',            COALESCE(jj.bebe, false),
    'bebe_nome',       jj.bebe_nome,
    'bebe_fome',       jj.bebe_fome,
    'bebe_felicidade', jj.bebe_felicidade,
    'bebe_sono',       jj.bebe_sono,
    'bebe_nascido_em', jj.bebe_nascido_em,
    'estado_civil',    jj.estado_civil,
    'casado_com',      jj.casado_com,
    'casado_em',       jj.casado_em
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.feed(p_bairro text DEFAULT NULL::text, p_limite integer DEFAULT 20)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  pubs jsonb;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', p.id,
      'autor_id', p.autor_id,
      'autor_nome', jj.nome,
      'texto', p.texto,
      'tipo', p.tipo,
      'bairro', p.bairro,
      'criado_em', p.criado_em,
      'n_reacoes', (SELECT COUNT(*) FROM reacoes r WHERE r.publicacao_id = p.id),
      'n_comentarios', (SELECT COUNT(*) FROM comentarios c WHERE COALESCE(c.publicacao_id, c.post_id) = p.id)
    ) ORDER BY p.criado_em DESC
  ) INTO pubs
  FROM publicacoes p
  JOIN jogadores jj ON jj.id = p.autor_id
  WHERE (p_bairro IS NULL OR p.bairro = p_bairro)
  LIMIT LEAST(p_limite, 50);
  RETURN jsonb_build_object('ok', true, 'publicacoes', COALESCE(pubs, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.festejar(p_anfitriao uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); me jogadores%rowtype; h jogadores%rowtype; hoje date := public.sorte_agora()::date; rid uuid;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  IF u = p_anfitriao THEN RAISE EXCEPTION 'Não podes festejar contigo próprio/a.'; END IF;
  SELECT * INTO me FROM jogadores WHERE id = u FOR UPDATE; SELECT * INTO h FROM jogadores WHERE id = p_anfitriao;
  IF NOT FOUND THEN RAISE EXCEPTION 'Jogador não encontrado.'; END IF;
  IF public._bloqueados(u, p_anfitriao) THEN RAISE EXCEPTION 'Não podes fazer isso.'; END IF;
  IF me.kumbu < 110 THEN RAISE EXCEPTION 'Não tens dinheiro suficiente para as bebidas (110 MT).'; END IF;
  IF EXISTS (SELECT 1 FROM interacoes WHERE de = u AND para = p_anfitriao AND acao = 'festa' AND dia = hoje) THEN RAISE EXCEPTION 'Já festejaste com % hoje.', h.nome; END IF;
  INSERT INTO interacoes (de, para, acao, dia) VALUES (u, p_anfitriao, 'festa', hoje);
  rid := public._rel_garantir(u, p_anfitriao);
  UPDATE relacoes SET nivel = least(100, nivel + 4) WHERE id = rid;
  UPDATE jogadores SET kumbu = kumbu - 110, solidao = greatest(0, coalesce(solidao,0) - 10) WHERE id = u RETURNING * INTO me;
  PERFORM public._notificar(p_anfitriao, 'bom', '🎉 ' || me.nome || ' festejou contigo!');
  RETURN jsonb_build_object('ok', true, 'msg', '🎉 Festejaste com ' || h.nome || '! (-110 MT)', 'tipo', 'bom', 'jogador', to_jsonb(me));
END $function$
;

CREATE OR REPLACE FUNCTION public.filhos_ver()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  result jsonb;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id',         f.id,
      'nome',       f.nome,
      'idade',      f.idade,
      'escola',     f.escola,
      'saude',      f.saude,
      'felicidade', f.felicidade,
      'nascido_em', f.nascido_em,
      'estado',     f.estado
    ) ORDER BY f.nascido_em
  ) INTO result
  FROM filhos f
  WHERE f.p1 = uid_me OR f.p2 = uid_me;

  RETURN jsonb_build_object('filhos', COALESCE(result, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.filial_decidir(p_filial_id uuid, p_aceitar boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN public.estado() || jsonb_build_object('msg', 'Decisão registada.', 'tipo', 'neutro');
END; $function$
;

CREATE OR REPLACE FUNCTION public.filial_decidir(p_empresa uuid, p_opcao integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  emp    empresas%rowtype;
  v      bigint;
  msg    text;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  SELECT * INTO emp FROM empresas WHERE id = p_empresa AND dono = uid_me AND NOT falida;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'empresa_nao_encontrada'); END IF;
  IF emp.matriz IS NULL THEN RETURN jsonb_build_object('erro', 'nao_e_filial'); END IF;

  IF p_opcao = 1 THEN
    msg := '✅ Filial mantida.';
  ELSIF p_opcao = 2 THEN
    v := COALESCE(emp.caixa, 0) + FLOOR(_emp_custo(emp.tipo) * 0.15)::bigint;
    UPDATE empresas SET falida = true WHERE id = p_empresa;
    UPDATE empresas SET filiais = GREATEST(0, COALESCE(filiais,0) - 1) WHERE id = emp.matriz;
    UPDATE jogadores SET kumbu = kumbu + v WHERE id = uid_me;
    msg := '🔒 Filial fechada. Recebeste ' || v || ' MT.';
  ELSIF p_opcao = 3 THEN
    v := 3600;
    IF COALESCE(jj.kumbu, 0) < v THEN RETURN jsonb_build_object('erro', 'sem_dinheiro'); END IF;
    UPDATE jogadores SET kumbu = kumbu - v WHERE id = uid_me;
    UPDATE empresas SET caixa = caixa + v WHERE id = p_empresa;
    msg := '💼 Injetaste ' || v || ' MT na filial.';
  ELSE
    RETURN jsonb_build_object('erro', 'opcao_invalida');
  END IF;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', msg, 'tipo', 'neutro', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.filial_estado(p_empresa uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me  uuid := auth.uid();
  filiais jsonb;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM empresas WHERE id = p_empresa AND dono = uid_me) THEN
    RETURN jsonb_build_object('erro', 'empresa_nao_encontrada');
  END IF;
  SELECT jsonb_agg(jsonb_build_object(
    'id',      f.id, 'bairro',  f.bairro,
    'caixa',   f.caixa, 'nivel', f.nivel,
    'tamanho', f.tamanho, 'falida', f.falida
  )) INTO filiais FROM empresas f WHERE f.matriz = p_empresa;
  RETURN jsonb_build_object('ok', true, 'filiais', COALESCE(filiais, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.filial_inspecao(p_filial_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  emp    empresas%rowtype;
  n_emp  int;
BEGIN
  SELECT * INTO emp FROM empresas WHERE id = p_filial_id AND dono = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'empresa_nao_encontrada'); END IF;
  SELECT COUNT(*) INTO n_emp FROM empregados WHERE empresa_id = p_filial_id;
  RETURN jsonb_build_object(
    'ok', true, 'id', emp.id, 'bairro', emp.bairro,
    'caixa', COALESCE(emp.caixa, 0), 'nivel', COALESCE(emp.nivel, 1),
    'tamanho', COALESCE(emp.tamanho, 'quiosque'),
    'n_emp', n_emp, 'ultimo_dia', emp.ultimo_dia,
    'ultimas_vendas', COALESCE(emp.ultimas_vendas, 0)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.filial_licenca_ouro(p_tipo text DEFAULT 'basica'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE j jogadores%rowtype; custo integer;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Sem personagem'; END IF;
  custo := CASE p_tipo WHEN 'premium' THEN 50 ELSE 20 END;
  IF j.ouro < custo THEN RAISE EXCEPTION 'Ouro insuficiente'; END IF;
  UPDATE jogadores SET ouro = ouro - custo WHERE id = j.id;
  RETURN public.estado() || jsonb_build_object('msg', 'Licença adquirida!', 'tipo', 'bom');
END; $function$
;

CREATE OR REPLACE FUNCTION public.filial_licenca_ouro(p_empresa uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  custo  int := 200;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  IF COALESCE(jj.ouro, 0) < custo THEN RETURN jsonb_build_object('erro', 'sem_ouro'); END IF;
  UPDATE empresas SET licenca_ate = NULL WHERE id = p_empresa AND dono = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'empresa_nao_encontrada'); END IF;
  UPDATE jogadores SET ouro = ouro - custo WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '✅ Licença resolvida com Ouro!', 'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.fofoca_criar(p_texto text, p_tipo text DEFAULT 'geral'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  nova_id uuid;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  IF length(trim(p_texto)) < 5 THEN RETURN jsonb_build_object('erro', 'texto_curto'); END IF;
  IF length(trim(p_texto)) > 280 THEN RETURN jsonb_build_object('erro', 'texto_longo'); END IF;

  INSERT INTO fofocas (jogador_id, texto, tipo)
  VALUES (uid_me, trim(p_texto), p_tipo)
  RETURNING id INTO nova_id;

  RETURN jsonb_build_object(
    'ok',      true,
    'id',      nova_id,
    'jogador', to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.fofocas_ver(p_limite integer DEFAULT 20)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  result jsonb;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;

  SELECT jsonb_agg(
    jsonb_build_object(
      'id',        f.id,
      'texto',     f.texto,
      'tipo',      f.tipo,
      'criado_em', f.criado_em,
      'autor',     j.nome
    ) ORDER BY f.criado_em DESC
  ) INTO result
  FROM fofocas f
  JOIN jogadores j ON j.id = f.jogador_id
  WHERE NOT EXISTS (
    SELECT 1 FROM bloqueios b
    WHERE (b.de = uid_me AND b.para = f.jogador_id)
       OR (b.de = f.jogador_id AND b.para = uid_me)
  )
  LIMIT LEAST(p_limite, 50);

  RETURN jsonb_build_object('fofocas', COALESCE(result, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.fome_descer(p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  j       record;
  v_raw   numeric;
  v_seg   numeric;
  v_taxa  numeric;
  v_perda int;
BEGIN
  SELECT fome, fome_lenta, fome_em INTO j FROM jogadores WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  IF j.fome_em IS NULL THEN UPDATE jogadores SET fome_em = now() WHERE id = p_id; RETURN; END IF;

  v_raw := extract(epoch FROM now() - j.fome_em);
  IF v_raw < 60 THEN RETURN; END IF;
  IF COALESCE(j.fome, 100) <= 0 THEN UPDATE jogadores SET fome_em = now() WHERE id = p_id; RETURN; END IF;

  v_seg   := LEAST(v_raw, 43200);
  v_taxa  := CASE WHEN v_raw <= 180 THEN 4 ELSE 3 END * CASE WHEN COALESCE(j.fome_lenta, false) THEN 0.5 ELSE 1 END;
  v_perda := floor(v_seg / 3600 * v_taxa)::int;
  IF v_perda < 1 THEN RETURN; END IF;

  IF COALESCE(j.fome, 100) - v_perda <= 0 OR v_raw > 43200 THEN
    UPDATE jogadores SET fome = GREATEST(0, COALESCE(fome, 100) - v_perda), fome_em = now() WHERE id = p_id;
  ELSE
    UPDATE jogadores SET fome = COALESCE(fome, 100) - v_perda,
                         fome_em = fome_em + make_interval(secs => v_perda / v_taxa * 3600) WHERE id = p_id;
  END IF;
END $function$
;

CREATE OR REPLACE FUNCTION public.fugir_impostos(p_id uuid, p_fugir boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  UPDATE empresas SET sonegar = p_fugir WHERE id = p_id AND dono = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'empresa_nao_encontrada'); END IF;
  RETURN jsonb_build_object('ok', true,
    'msg', CASE WHEN p_fugir THEN '🤫 A fugir aos impostos.' ELSE '🧾 A pagar impostos correctamente.' END,
    'tipo', 'neutro', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.gerir_empresa(p_id uuid, p_acao text, p_valor bigint DEFAULT NULL::bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  j      jogadores%rowtype;
  emp    record;
  jj     jogadores%rowtype;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_personagem'); END IF;

  SELECT * INTO emp FROM empresas WHERE id = p_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'empresa_nao_encontrada'); END IF;
  IF emp.dono <> uid_me THEN RETURN jsonb_build_object('erro', 'nao_autorizado'); END IF;

  IF p_acao = 'depositar' THEN
    IF p_valor IS NULL OR p_valor <= 0 THEN RETURN jsonb_build_object('erro', 'valor_invalido'); END IF;
    IF j.kumbu < p_valor THEN RETURN jsonb_build_object('erro', 'sem_dinheiro', 'precisa', p_valor); END IF;
    UPDATE jogadores SET kumbu = kumbu - p_valor WHERE id = uid_me;
    UPDATE empresas SET caixa = COALESCE(caixa, 0) + p_valor,
                        saldo = COALESCE(saldo, 0) + p_valor WHERE id = p_id;
    SELECT * INTO jj FROM jogadores WHERE id = uid_me;
    RETURN jsonb_build_object('ok', true,
      'msg', '💳 ' || p_valor || ' MT depositados na empresa.', 'tipo', 'neutro',
      'jogador', to_jsonb(jj));

  ELSIF p_acao = 'levantar' THEN
    IF p_valor IS NULL OR p_valor <= 0 THEN RETURN jsonb_build_object('erro', 'valor_invalido'); END IF;
    IF COALESCE(emp.caixa, 0) < p_valor THEN
      RETURN jsonb_build_object('erro', 'empresa_sem_fundos', 'disponivel', COALESCE(emp.caixa, 0));
    END IF;
    UPDATE empresas SET caixa = caixa - p_valor,
                        saldo = COALESCE(saldo, 0) - p_valor WHERE id = p_id;
    UPDATE jogadores SET kumbu = kumbu + p_valor WHERE id = uid_me;
    SELECT * INTO jj FROM jogadores WHERE id = uid_me;
    RETURN jsonb_build_object('ok', true,
      'msg', '💸 ' || p_valor || ' MT levantados da empresa.', 'tipo', 'bom',
      'jogador', to_jsonb(jj));

  ELSIF p_acao = 'abrir_vagas' THEN
    UPDATE empresas SET vagas = COALESCE(vagas, 0) + COALESCE(p_valor, 1),
                        trabalhadores = COALESCE(trabalhadores, 0) WHERE id = p_id;
    RETURN jsonb_build_object('ok', true,
      'msg', '📋 ' || COALESCE(p_valor, 1) || ' vaga(s) abertas!', 'tipo', 'neutro');

  ELSIF p_acao = 'fechar' THEN
    IF COALESCE(emp.caixa, 0) > 0 THEN
      UPDATE jogadores SET kumbu = kumbu + emp.caixa WHERE id = uid_me;
    END IF;
    UPDATE empresas SET falida = true, caixa = 0, saldo = 0 WHERE id = p_id;
    SELECT * INTO jj FROM jogadores WHERE id = uid_me;
    RETURN jsonb_build_object('ok', true,
      'msg', '🔒 Empresa encerrada. Saldo devolvido.', 'tipo', 'mau',
      'jogador', to_jsonb(jj));

  ELSE
    RETURN jsonb_build_object('erro', 'acao_invalida',
      'acoes', ARRAY['depositar','levantar','abrir_vagas','fechar']);
  END IF;
END; $function$
;

CREATE OR REPLACE FUNCTION public.gerir_empresa(p_id uuid, p_acao text, p_valor text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me   uuid := auth.uid();
  jj       jogadores%rowtype;
  emp      empresas%rowtype;
  v        bigint;
  custo    bigint;
  novo_tam text;
  mult     numeric;
  msg      text;
  tipo_msg text := 'neutro';
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  SELECT * INTO emp FROM empresas WHERE id = p_id AND dono = uid_me AND NOT falida;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'empresa_nao_encontrada'); END IF;

  IF p_acao = 'injetar' THEN
    v := p_valor::bigint;
    IF v <= 0 THEN RETURN jsonb_build_object('erro', 'valor_invalido'); END IF;
    IF COALESCE(jj.kumbu, 0) < v THEN RETURN jsonb_build_object('erro', 'sem_dinheiro'); END IF;
    UPDATE jogadores SET kumbu = kumbu - v WHERE id = uid_me;
    UPDATE empresas SET caixa = caixa + v WHERE id = p_id;
    msg := '💼 Injetaste ' || v || ' MT na caixa.';

  ELSIF p_acao = 'levantar' THEN
    v := p_valor::bigint;
    IF v <= 0 THEN RETURN jsonb_build_object('erro', 'valor_invalido'); END IF;
    IF COALESCE(emp.caixa, 0) < v THEN RETURN jsonb_build_object('erro', 'caixa_insuficiente'); END IF;
    UPDATE empresas SET caixa = caixa - v WHERE id = p_id;
    UPDATE jogadores SET kumbu = kumbu + v WHERE id = uid_me;
    msg := '💵 Levantaste ' || v || ' MT.';
    tipo_msg := 'bom';

  ELSIF p_acao = 'vaga' THEN
    v := p_valor::bigint;
    IF v < 71 OR v > 7100 THEN RETURN jsonb_build_object('erro', 'salario_invalido'); END IF;
    UPDATE empresas SET vaga_salario = v WHERE id = p_id;
    msg := '📢 Vaga aberta: ' || v || ' MT/turno.';

  ELSIF p_acao = 'fecharvaga' THEN
    UPDATE empresas SET vaga_salario = NULL WHERE id = p_id;
    msg := '✋ Vaga fechada.';

  ELSIF p_acao = 'expandir' THEN
    IF emp.tamanho = 'quiosque' THEN
      novo_tam := 'loja'; mult := 2.0 * 1.6;
    ELSIF emp.tamanho = 'loja' THEN
      novo_tam := 'plaza'; mult := 5.0 * 1.6;
    ELSE
      RETURN jsonb_build_object('erro', 'ja_e_plaza');
    END IF;
    custo := FLOOR(_emp_custo(emp.tipo) * mult)::bigint;
    IF COALESCE(jj.kumbu, 0) < custo THEN RETURN jsonb_build_object('erro', 'sem_dinheiro'); END IF;
    UPDATE jogadores SET kumbu = kumbu - custo WHERE id = uid_me;
    UPDATE empresas SET tamanho = novo_tam, nivel = COALESCE(nivel,1) + 1 WHERE id = p_id;
    msg := '📈 Negócio expandido para ' || novo_tam || '!';
    tipo_msg := 'bom';

  ELSIF p_acao = 'fechar' THEN
    v := COALESCE(emp.caixa, 0) + FLOOR(_emp_custo(emp.tipo) * 0.30)::bigint;
    UPDATE empresas SET falida = true WHERE id = p_id;
    UPDATE jogadores SET kumbu = kumbu + v, empresa_id = NULL WHERE id = uid_me;
    DELETE FROM empregados WHERE empresa_id = p_id;
    msg := '🔒 Negócio fechado. Recebeste ' || v || ' MT.';

  ELSE
    RETURN jsonb_build_object('erro', 'acao_invalida');
  END IF;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', msg, 'tipo', tipo_msg, 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.gin_extract_query_trgm(text, internal, smallint, internal, internal, internal, internal)
 RETURNS internal
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$gin_extract_query_trgm$function$
;

CREATE OR REPLACE FUNCTION public.gin_extract_value_trgm(text, internal)
 RETURNS internal
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$gin_extract_value_trgm$function$
;

CREATE OR REPLACE FUNCTION public.gin_trgm_consistent(internal, smallint, text, integer, internal, internal, internal, internal)
 RETURNS boolean
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$gin_trgm_consistent$function$
;

CREATE OR REPLACE FUNCTION public.gin_trgm_triconsistent(internal, smallint, text, integer, internal, internal, internal)
 RETURNS "char"
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$gin_trgm_triconsistent$function$
;

CREATE OR REPLACE FUNCTION public.gostar(p_post bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); a uuid; h text;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  SELECT autor INTO a FROM posts WHERE id = p_post; IF NOT FOUND THEN RAISE EXCEPTION 'Esse post já não existe.'; END IF;
  IF EXISTS (SELECT 1 FROM gostos WHERE post_id = p_post AND jogador_id = u) THEN
    DELETE FROM gostos WHERE post_id = p_post AND jogador_id = u;
    UPDATE posts SET gostos = greatest(gostos - 1, 0) WHERE id = p_post;
    RETURN jsonb_build_object('gosto', false);
  END IF;
  INSERT INTO gostos (post_id, jogador_id) VALUES (p_post, u);
  UPDATE posts SET gostos = gostos + 1 WHERE id = p_post;
  IF a <> u THEN
    UPDATE jogadores SET fas = fas + 1 WHERE id = a;
    SELECT handle INTO h FROM jogadores WHERE id = u;
    PERFORM public._notificar(a, 'info', '❤️ @' || h || ' gostou do teu post no Mbilu.');
  END IF;
  RETURN jsonb_build_object('gosto', true);
END $function$
;

CREATE OR REPLACE FUNCTION public.governar(p_acao text, p_servico text DEFAULT NULL::text, p_valor integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare m municipios%rowtype; pts numeric; v int := greatest(0, coalesce(p_valor,0)); novo numeric; a jogadores%rowtype;
begin
  select * into m from municipios where id = _mun(auth.uid());
  if not found or m.admin is distinct from auth.uid() then raise exception 'Não és o administrador.'; end if;
  if p_acao = 'demitir' then
    update municipios set admin = null, admin_nome = 'Sem administrador' where id = m.id;
    return _ret(auth.uid(), 'Demitiste-te do cargo.', 'bom');
  elsif p_acao = 'investir' then
    if p_servico not in ('energia','agua','estradas','seguranca') then raise exception 'Serviço inválido.'; end if;
    if v < 710 then raise exception 'O mínimo é 710 MT.'; end if;
    if v > m.orcamento then raise exception 'O orçamento só tem % MT.', m.orcamento; end if;
    pts := v / 710.0;
    execute format('update municipios set orcamento = orcamento - $1, %1$I = least(100, %1$I + $2), corrupcao = greatest(0, corrupcao - $2 / 2.0) where id = $3', p_servico) using v, pts, m.id;
    if p_servico = 'seguranca' then update municipios set policia = least(100, policia + pts) where id = m.id; end if;
    return _ret(auth.uid(), format('Investiste %s MT. +%s no serviço e menos corrupção.', v, round(pts,1)), 'bom');
  elsif p_acao = 'taxa' then
    if v > 71 then raise exception 'A taxa vai de 0 a 71 MT.'; end if;
    update municipios set taxa = v where id = m.id;
    return _ret(auth.uid(), 'Taxa municipal atualizada.', 'bom');
  elsif p_acao = 'desviar' then
    if v < 1 or v > m.orcamento then raise exception 'Valor inválido.'; end if;
    update municipios set orcamento = orcamento - v, corrupcao = least(100, corrupcao + v / 1000.0) where id = m.id;
    update jogadores set corrupcao = least(100, corrupcao + v / 150.0) where id = auth.uid();
    select * into a from jogadores where id = auth.uid();
    if random() * 100 < a.corrupcao / 3.0 + v / 2000.0 then
      perform _exonerar(m.id, 'Uma auditoria apanhou desvios nas contas.');
      return _ret(auth.uid(), '🚔 Auditoria! Foste exonerado/a e ficaste com cadastro.', 'mau');
    end if;
    update jogadores set kumbu = kumbu + v where id = auth.uid();
    return _ret(auth.uid(), format('🤫 Desviaste %s MT. Deixaste rasto: quanto mais desvias, maior a hipótese de auditoria.', v), 'bom');
  end if;
  raise exception 'Ação desconhecida.';
end $function$
;

CREATE OR REPLACE FUNCTION public.governo_jogador(p_uid uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare hj date := (now() at time zone 'Africa/Maputo')::date; j jogadores%rowtype; m municipios%rowtype;
begin
  perform governo_tick();
  perform crime_jogador(p_uid);
  select * into j from jogadores where id = p_uid;
  if j.gov_check is not distinct from hj then return; end if;
  select * into m from municipios where id = _mun(p_uid);
  update jogadores set gov_check = hj where id = p_uid;
  if m.id is not null and m.taxa > 0 and coalesce(j.kumbu,0) >= m.taxa and m.admin is distinct from p_uid then
    update jogadores set kumbu = kumbu - m.taxa where id = p_uid;
    update municipios set orcamento = orcamento + m.taxa where id = m.id;
  end if;
end $function$
;

CREATE OR REPLACE FUNCTION public.governo_tick()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare hj date := (now() at time zone 'Africa/Maputo')::date; m record; e record; c record; prox timestamptz; comb int;
begin
  if not exists (select 1 from pais_comb where dia = hj) then perform public.corrupcao_dia();
    select combustivel into comb from pais_comb order by dia desc limit 1;
    insert into pais_comb values (hj, greatest(70, least(130, coalesce(comb,90) + (random()*12-6)::int))) on conflict do nothing;
    for m in select * from municipios loop
      update municipios set orcamento = orcamento + 11000,
        energia = greatest(0, energia - (1+random()*2)), agua = greatest(0, agua - (1+random()*2)),
        estradas = greatest(0, estradas - (random()*2)), seguranca = greatest(0, seguranca - (random()*2))
      where id = m.id;
      update municipios set sem_luz = random()*100 > energia + 25, sem_agua = random()*100 > agua + 25 where id = m.id;
      if m.admin is not null and m.orcamento >= 1800 then
        update jogadores set kumbu = kumbu + 1800 where id = m.admin;
        update municipios set orcamento = orcamento - 1800 where id = m.id;
      end if;
    end loop;
  end if;
  for m in select * from municipios loop
    prox := (date_trunc('week', now() at time zone 'Africa/Maputo') + interval '6 days 20 hours') at time zone 'Africa/Maputo';
    if prox <= now() then prox := prox + interval '7 days'; end if;
    for e in select * from eleicoes where municipio = m.id and not resolvida and fecha_em <= now() loop
      select * into c from candidatos where eleicao_id = e.id order by (votos*150 + campanha) desc limit 1;
      if c.id is not null and (c.votos*150 + c.campanha) > e.npc_votos*150 then
        update municipios set admin = c.jogador_id, admin_nome = coalesce(c.nome,'Administrador') where id = m.id;
        update jogadores set reputacao = reputacao + 3 where id = c.jogador_id;
      elsif c.id is null or true then
        if c.id is null then null; else update municipios set admin = null, admin_nome = e.npc_nome where id = m.id; end if;
      end if;
      update eleicoes set resolvida = true where id = e.id;
    end loop;
    if not exists (select 1 from eleicoes where municipio = m.id and not resolvida) then
      insert into eleicoes (municipio, fecha_em, npc_nome, npc_votos)
      values (m.id, prox, (array['Sr. Chissano (MKT)','Dona Graça (PLS)','Eng. Tembe (UBU)','Mano Zeca (FDF)'])[1+floor(random()*4)::int], 2 + floor(random()*5)::int);
    end if;
  end loop;
end $function$
;

CREATE OR REPLACE FUNCTION public.grupo_enviar(p_grupo bigint, p_texto text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_uid uuid := auth.uid(); t text := btrim(coalesce(p_texto, '')); nova grupo_msgs%rowtype;
begin
  if not exists (select 1 from membros where grupo_id = p_grupo and jogador_id = v_uid) then
    raise exception 'Só os membros podem escrever no grupo.';
  end if;
  if char_length(t) = 0 then raise exception 'Escreve alguma coisa.'; end if;
  if char_length(t) > 500 then raise exception 'Mensagem demasiado grande (máx. 500).'; end if;
  if (select count(*) from grupo_msgs where de = v_uid and criado_em > now() - interval '20 seconds') >= 8 then
    raise exception 'Calma! Estás a mandar mensagens depressa demais.';
  end if;
  insert into grupo_msgs(grupo_id, de, texto) values (p_grupo, v_uid, t) returning * into nova;
  update membros set lido_ate = now() where grupo_id = p_grupo and jogador_id = v_uid;
  return jsonb_build_object('ok', true, 'id', nova.id);
end $function$
;

CREATE OR REPLACE FUNCTION public.grupo_membros(p_grupo bigint)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.jogador_id, 'nome', j.nome, 'papel', m.papel, 'entrou_em', m.entrou_em)
         order by (m.papel = 'lider') desc, m.entrou_em), '[]'::jsonb)
  from membros m left join jogadores j on j.id = m.jogador_id where m.grupo_id = p_grupo $function$
;

CREATE OR REPLACE FUNCTION public.grupo_mensagens(p_grupo bigint, p_depois bigint DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_uid uuid := auth.uid(); r jsonb;
begin
  if not exists (select 1 from membros where grupo_id = p_grupo and jogador_id = v_uid) then
    raise exception 'Só os membros veem as mensagens do grupo.';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'de', t.de, 'nome', t.nome, 'texto', t.texto, 'criado_em', t.criado_em) order by t.id), '[]'::jsonb) into r
  from (select m.id, m.de, j.nome, m.texto, m.criado_em from grupo_msgs m left join jogadores j on j.id = m.de
        where m.grupo_id = p_grupo and (p_depois = 0 or m.id > p_depois)
        order by m.id desc limit case when p_depois = 0 then 60 else 100 end) t;
  if p_depois = 0 or jsonb_array_length(r) > 0 then
    update membros set lido_ate = now() where grupo_id = p_grupo and jogador_id = v_uid;
  end if;
  return r;
end $function$
;

CREATE OR REPLACE FUNCTION public.grupos_resumo()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'nome', g.nome, 'tipo', g.tipo, 'bairro', g.bairro, 'descricao', g.descricao, 'criado_por', g.criado_por,
    'n', (select count(*) from membros m where m.grupo_id = g.id),
    'eu', (select jsonb_build_object('papel', m.papel, 'ultima_presenca', m.ultima_presenca) from membros m where m.grupo_id = g.id and m.jogador_id = auth.uid()),
    'ultima', (select jsonb_build_object('texto', x.texto, 'em', x.criado_em, 'de', x.de, 'nome', j.nome)
               from grupo_msgs x left join jogadores j on j.id = x.de
               where x.grupo_id = g.id and exists (select 1 from membros mm where mm.grupo_id = g.id and mm.jogador_id = auth.uid())
               order by x.id desc limit 1),
    'novas', (select count(*) from (select 1 from grupo_msgs x join membros mm on mm.grupo_id = x.grupo_id and mm.jogador_id = auth.uid()
               where x.grupo_id = g.id and x.de <> auth.uid() and x.criado_em > mm.lido_ate limit 100) s)
  ) order by g.id), '[]'::jsonb) from grupos g $function$
;

CREATE OR REPLACE FUNCTION public.gtrgm_compress(internal)
 RETURNS internal
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$gtrgm_compress$function$
;

CREATE OR REPLACE FUNCTION public.gtrgm_consistent(internal, text, smallint, oid, internal)
 RETURNS boolean
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$gtrgm_consistent$function$
;

CREATE OR REPLACE FUNCTION public.gtrgm_decompress(internal)
 RETURNS internal
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$gtrgm_decompress$function$
;

CREATE OR REPLACE FUNCTION public.gtrgm_distance(internal, text, smallint, oid, internal)
 RETURNS double precision
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$gtrgm_distance$function$
;

CREATE OR REPLACE FUNCTION public.gtrgm_in(cstring)
 RETURNS gtrgm
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$gtrgm_in$function$
;

CREATE OR REPLACE FUNCTION public.gtrgm_options(internal)
 RETURNS void
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE
AS '$libdir/pg_trgm', $function$gtrgm_options$function$
;

CREATE OR REPLACE FUNCTION public.gtrgm_out(gtrgm)
 RETURNS cstring
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$gtrgm_out$function$
;

CREATE OR REPLACE FUNCTION public.gtrgm_penalty(internal, internal, internal)
 RETURNS internal
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$gtrgm_penalty$function$
;

CREATE OR REPLACE FUNCTION public.gtrgm_picksplit(internal, internal)
 RETURNS internal
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$gtrgm_picksplit$function$
;

CREATE OR REPLACE FUNCTION public.gtrgm_same(gtrgm, gtrgm, internal)
 RETURNS internal
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$gtrgm_same$function$
;

CREATE OR REPLACE FUNCTION public.gtrgm_union(internal, internal)
 RETURNS gtrgm
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$gtrgm_union$function$
;

CREATE OR REPLACE FUNCTION public.guardar_movel(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype;
begin
  update mobilia set x = null, y = null, rot = 0, andar = 0, propriedade = null, lar_de = null, lugar = null where id = p_id and dono = auth.uid();
  if not found then raise exception 'Esse móvel não é teu'; end if;
  select * into j from jogadores where id = auth.uid();
  return jsonb_build_object('ok', true, 'msg', '📦 Móvel guardado no armazém.', 'tipo', 'neutro', 'jogador', to_jsonb(j));
end $function$
;

CREATE OR REPLACE FUNCTION public.guia_dia()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_hoje date := public.sorte_agora()::date; v_ok boolean;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  UPDATE jogadores SET kumbu = kumbu + 36, energia = LEAST(100, energia + 20), guia_dia_em = v_hoje
   WHERE id = auth.uid() AND guia_dia_em IS DISTINCT FROM v_hoje;
  v_ok := FOUND;
  RETURN public.estado() || jsonb_build_object('guia', (SELECT g.guia FROM jogadores g WHERE g.id = auth.uid()))
         || CASE WHEN v_ok THEN jsonb_build_object('msg', 'Novo dia! +36 MT e +20 energia ☀️', 'tipo', 'bom')
                 ELSE jsonb_build_object('msg', 'Já recebeste o prémio de hoje.', 'tipo', 'neutro') END;
END $function$
;

CREATE OR REPLACE FUNCTION public.guia_estado()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE j jogadores%rowtype;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = auth.uid();
  IF NOT FOUND THEN RETURN NULL; END IF;
  RETURN j.guia;
END; $function$
;

CREATE OR REPLACE FUNCTION public.guia_fim()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  UPDATE jogadores SET
    kumbu = kumbu + 140,
    guia = guia || '{"feito":true}'::jsonb
  WHERE id = auth.uid();
  RETURN public.estado() || jsonb_build_object(
    'guia', (SELECT g.guia FROM jogadores g WHERE g.id = auth.uid()),
    'msg', 'Tutorial completo! +140 MT de bónus! 🎉',
    'tipo', 'bom'
  );
END; $function$
;

CREATE OR REPLACE FUNCTION public.guia_lembrar()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN jsonb_build_object('ok', true);
END; $function$
;

CREATE OR REPLACE FUNCTION public.guia_oferta_vista()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  UPDATE jogadores SET guia = guia || '{"oferta_vista":true}'::jsonb WHERE id = auth.uid();
  RETURN jsonb_build_object('ok', true);
END; $function$
;

CREATE OR REPLACE FUNCTION public.guia_receber(p_passo integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE j jogadores%rowtype; recompensa integer;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Sem personagem'; END IF;
  -- Already claimed
  IF (j.guia->'recebidos'->>(p_passo::text)) IS NOT NULL THEN
    RETURN jsonb_build_object('guia', j.guia);
  END IF;
  recompensa := p_passo * 36; -- 36 MT per step
  UPDATE jogadores SET
    kumbu = kumbu + recompensa,
    guia = guia
      || jsonb_build_object('passo', GREATEST((j.guia->>'passo')::int, p_passo))
      || jsonb_build_object('recebidos', COALESCE(j.guia->'recebidos', '{}'::jsonb) || jsonb_build_object(p_passo::text, true))
  WHERE id = j.id;
  RETURN public.estado() || jsonb_build_object(
    'guia', (SELECT g.guia FROM jogadores g WHERE g.id = j.id),
    'msg', 'Tutorial: +' || recompensa || ' MT',
    'tipo', 'bom'
  );
END; $function$
;

CREATE OR REPLACE FUNCTION public.guia_saltar()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  UPDATE jogadores SET guia = guia || '{"saltou":true,"feito":true}'::jsonb WHERE id = auth.uid();
  RETURN jsonb_build_object('ok', true);
END; $function$
;

CREATE OR REPLACE FUNCTION public.historico_transferencias(p_pagina integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare uid_me uuid := auth.uid();
begin
  return (
    select jsonb_agg(row_to_json(r))
    from (
      select t.*,
        jd.nome as de_nome,
        jp.nome as para_nome
      from transferencias t
      join jogadores jd on jd.id = t.de
      join jogadores jp on jp.id = t.para
      where t.de = uid_me or t.para = uid_me
      order by t.criado_em desc
      limit 30 offset p_pagina * 30
    ) r
  );
end;
$function$
;

CREATE OR REPLACE FUNCTION public.influencer(p_tipo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); j jogadores%rowtype; hoje date := public.sorte_agora()::date; v bigint; m text[];
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  SELECT * INTO j FROM jogadores WHERE id = u FOR UPDATE;
  m := coalesce(j.tel_melhorias, '{}');
  IF p_tipo = 'receita' THEN
    IF j.fas < 14 THEN RAISE EXCEPTION 'Precisas de 14 fãs (tens %).', j.fas; END IF;
    IF j.influencer_dia = hoje THEN RAISE EXCEPTION 'Já recebeste a receita de hoje.'; END IF;
    IF NOT EXISTS (SELECT 1 FROM posts WHERE autor = u AND criado_em > now() - interval '2 days') THEN RAISE EXCEPTION 'Para receberes, publica algo nos últimos 2 dias.'; END IF;
    IF 'dados' = ANY(m) THEN v := least(20000, j.fas * 4); ELSE v := least(14000, j.fas * 3); END IF;
    UPDATE jogadores SET kumbu = kumbu + v, influencer_dia = hoje WHERE id = u RETURNING * INTO j;
    RETURN jsonb_build_object('ok', true, 'msg', '💸 Receita do Mbilu: +' || v || ' MT', 'tipo', 'bom', 'jogador', to_jsonb(j));
  ELSIF p_tipo = 'patrocinio' THEN
    IF j.fas < 71 THEN RAISE EXCEPTION 'Precisas de 71 fãs (tens %).', j.fas; END IF;
    IF j.patrocinio_dia = hoje THEN RAISE EXCEPTION 'Já fizeste o post patrocinado de hoje.'; END IF;
    v := 180; IF 'estudio' = ANY(m) THEN v := 300; END IF;
    INSERT INTO posts (autor, texto, bairro, patrocinado, marca, npc) VALUES (u, '🤝 Parceria paga no Mbilu — obrigado aos meus fãs! 💛 #publicidade', j.bairro, true, 'Parceiro Mbilu', floor(j.fas * 0.2)::int);
    UPDATE jogadores SET kumbu = kumbu + v, patrocinio_dia = hoje WHERE id = u RETURNING * INTO j;
    RETURN jsonb_build_object('ok', true, 'msg', '🤝 Post patrocinado: +' || v || ' MT', 'tipo', 'bom', 'jogador', to_jsonb(j));
  END IF;
  RAISE EXCEPTION 'Opção inválida.';
END $function$
;

CREATE OR REPLACE FUNCTION public.interagir(p_alvo uuid, p_acao text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); me jogadores%rowtype; alvo jogadores%rowtype; rid uuid; d int; msg text; hoje date := public.sorte_agora()::date; custo bigint := 0;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  IF u = p_alvo THEN RAISE EXCEPTION 'Não podes fazer isso contigo próprio/a.'; END IF;
  SELECT * INTO me FROM jogadores WHERE id = u FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Ainda não tens personagem.'; END IF;
  SELECT * INTO alvo FROM jogadores WHERE id = p_alvo; IF NOT FOUND THEN RAISE EXCEPTION 'Jogador não encontrado.'; END IF;
  IF public._bloqueados(u, p_alvo) THEN RAISE EXCEPTION 'Não podes interagir com este jogador.'; END IF;
  CASE p_acao
    WHEN 'conversar'  THEN d := 2;  msg := '💬 Conversaste com ' || alvo.nome || '.';
    WHEN 'elogiar'    THEN d := 3;  msg := '🌟 Elogiaste ' || alvo.nome || '.';
    WHEN 'piada'      THEN d := 2;  msg := '😂 Contaste uma piada a ' || alvo.nome || '.';
    WHEN 'presente'   THEN d := 5;  msg := '🎁 Deste um presente a ' || alvo.nome || '.'; custo := 140;
    WHEN 'insultar'   THEN d := -4; msg := '😤 Insultaste ' || alvo.nome || '.';
    WHEN 'namoriscar' THEN d := 4;  msg := '😍 Namoriscaste com ' || alvo.nome || '.';
    ELSE RAISE EXCEPTION 'Ação inválida.';
  END CASE;
  IF p_acao = 'namoriscar' AND (coalesce(me.maior, true) = false OR coalesce(alvo.maior, true) = false) THEN RAISE EXCEPTION 'Só entre maiores de 18 anos.'; END IF;
  IF EXISTS (SELECT 1 FROM interacoes WHERE de = u AND para = p_alvo AND acao = p_acao AND dia = hoje) THEN
    RAISE EXCEPTION 'Já fizeste isto hoje com %. Volta amanhã!', alvo.nome;
  END IF;
  IF custo > 0 AND me.kumbu < custo THEN RAISE EXCEPTION 'Não tens dinheiro suficiente para o presente (140 MT).'; END IF;
  INSERT INTO interacoes (de, para, acao, dia) VALUES (u, p_alvo, p_acao, hoje);
  rid := public._rel_garantir(u, p_alvo);
  UPDATE relacoes SET nivel = greatest(-100, least(100, nivel + d)),
    romance = CASE WHEN p_acao = 'namoriscar' AND romance IS NULL THEN 'paquera' ELSE romance END WHERE id = rid;
  UPDATE jogadores SET kumbu = kumbu - custo, solidao = greatest(0, coalesce(solidao,0) - 5) WHERE id = u RETURNING * INTO me;
  IF p_acao IN ('elogiar','presente','namoriscar') THEN PERFORM public._notificar(p_alvo, 'bom', CASE p_acao WHEN 'elogiar' THEN '🌟 ' || me.nome || ' elogiou-te.' WHEN 'presente' THEN '🎁 ' || me.nome || ' deu-te um presente.' ELSE '😍 ' || me.nome || ' está a namoriscar contigo.' END); END IF;
  RETURN jsonb_build_object('ok', true, 'msg', msg, 'tipo', CASE WHEN d < 0 THEN 'mau' ELSE 'bom' END, 'jogador', to_jsonb(me));
END $function$
;

CREATE OR REPLACE FUNCTION public.irt_simular(p_rendimento bigint DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE imposto bigint;
BEGIN
  imposto := CASE
    WHEN p_rendimento <= 20000  THEN 0
    WHEN p_rendimento <= 50000  THEN ROUND(p_rendimento * 0.10)
    WHEN p_rendimento <= 100000 THEN ROUND(p_rendimento * 0.15)
    ELSE ROUND(p_rendimento * 0.20)
  END;
  RETURN jsonb_build_object('rendimento', p_rendimento, 'imposto', imposto, 'liquido', p_rendimento - imposto);
END; $function$
;

CREATE OR REPLACE FUNCTION public.irt_simular(p_empresa uuid, p_valor bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me  uuid := auth.uid();
  emp     empresas%rowtype;
  taxa    numeric;
  imposto bigint;
  liquido bigint;
BEGIN
  SELECT * INTO emp FROM empresas WHERE id = p_empresa AND dono = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'empresa_nao_encontrada'); END IF;
  taxa := CASE
    WHEN p_valor < 100000  THEN 0.10
    WHEN p_valor < 500000  THEN 0.20
    WHEN p_valor < 1000000 THEN 0.25
    ELSE 0.32
  END;
  IF COALESCE(emp.sonegar, false) THEN taxa := taxa * 0.4; END IF;
  imposto := FLOOR(p_valor * taxa)::bigint;
  liquido  := p_valor - imposto;
  RETURN jsonb_build_object(
    'ok', true, 'bruto', p_valor, 'taxa', taxa,
    'imposto', imposto, 'liquido', liquido,
    'sonegar', COALESCE(emp.sonegar, false)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.jetski_ranking(p_periodo text DEFAULT 'semana'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  result jsonb;
  minha_pos bigint;
BEGIN
  WITH ranked AS (
    SELECT j.id, j.nome, j.kumbu, j.bairro,
           ROW_NUMBER() OVER (ORDER BY j.kumbu DESC) AS pos
    FROM jogadores j
    WHERE j.kumbu > 0
  )
  SELECT jsonb_agg(
    jsonb_build_object('pos', pos, 'nome', nome, 'bairro', bairro, 'pontos', kumbu / 10000)
    ORDER BY pos
  ) INTO result FROM ranked WHERE pos <= 20;

  SELECT pos INTO minha_pos FROM (
    SELECT id, ROW_NUMBER() OVER (ORDER BY kumbu DESC) AS pos FROM jogadores
  ) sub WHERE id = uid_me;

  RETURN jsonb_build_object(
    'lista', COALESCE(result, '[]'::jsonb),
    'eu',    CASE WHEN minha_pos IS NOT NULL THEN jsonb_build_object('pos', minha_pos) ELSE NULL END
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.jogador_json(p_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
AS $function$
  SELECT to_jsonb(j) FROM public.jogadores j WHERE j.id = p_id;
$function$
;

CREATE OR REPLACE FUNCTION public.jogadores_bairro(p_bairro text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare uid_me uuid := auth.uid();
begin
  return (
    select jsonb_agg(row_to_json(r))
    from (
      select j.id, j.nome, j.aparencia, j.emprego, j.reputacao,
             r.tipo as relacao
      from jogadores j
      left join relacoes r on r.de = uid_me and r.para = j.id
      where j.bairro = p_bairro
        and j.id != uid_me
        and j.online_em > now() - interval '10 minutes'
      order by j.online_em desc
      limit 30
    ) r
  );
end;
$function$
;

CREATE OR REPLACE FUNCTION public.jogadores_hoje()
 RETURNS integer
 LANGUAGE sql
 SECURITY DEFINER
AS $function$
  select count(*)::integer from jogadores where visto_em >= now() - interval '5 minutes' $function$
;

CREATE OR REPLACE FUNCTION public.jogo_mesa_comecar(p_jogo text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE novo_id uuid := gen_random_uuid();
BEGIN
  RETURN novo_id;
END; $function$
;

CREATE OR REPLACE FUNCTION public.jogo_mesa_resultado(p_id uuid, p_ganhou boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  premio bigint;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_personagem'); END IF;

  premio := CASE WHEN p_ganhou THEN 36 ELSE 0 END;

  IF premio > 0 THEN
    UPDATE jogadores SET
      kumbu = kumbu + premio,
      humor = LEAST(100, COALESCE(humor, 50) + 15)
    WHERE id = uid_me;
  ELSE
    UPDATE jogadores SET
      humor = GREATEST(0, COALESCE(humor, 50) - 5)
    WHERE id = uid_me;
  END IF;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object(
    'ok',     true,
    'ganhou', p_ganhou,
    'premio', premio,
    'msg',    CASE WHEN p_ganhou THEN '🎉 Ganhaste! +36 MT' ELSE '😅 Boa tentativa!' END,
    'tipo',   CASE WHEN p_ganhou THEN 'bom' ELSE 'neutro' END,
    'jogador', to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.jogos_hoje()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  result jsonb;
  agora  timestamp;
BEGIN
  PERFORM public.sorte_processar();
  agora := public.sorte_agora();
  SELECT jsonb_agg(jsonb_build_object(
      'id', g.id, 'casa', g.casa, 'fora', g.fora, 'odd1', g.odd1, 'oddx', g.oddx, 'odd2', g.odd2,
      'hora', g.hora::text, 'dia', g.data::text,
      'aberto', (g.resultado IS NULL AND g.data + g.hora > agora),
      'resultado', g.resultado,
      'golos_casa', g.golos_casa, 'golos_fora', g.golos_fora
    ) ORDER BY g.data, g.hora)
  INTO result
  FROM jogos_liga g
  WHERE g.data BETWEEN agora::date - 3 AND agora::date + 3;

  RETURN jsonb_build_object('jogos', COALESCE(result, '[]'::jsonb), 'data', agora::date::text,
                            'agora', to_char(agora, 'YYYY-MM-DD"T"HH24:MI:SS'));
END $function$
;

CREATE OR REPLACE FUNCTION public.jornal_inserir_noticia(p_titulo text, p_corpo text, p_categoria text DEFAULT 'geral'::text, p_bairro text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
begin
  insert into jornal_noticias (titulo, corpo, categoria, bairro,
    semana, ano)
  values (p_titulo, p_corpo, p_categoria, p_bairro,
    extract(week from current_date)::int,
    extract(year from current_date)::int);
  return jsonb_build_object('ok', true);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.jornal_semana()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  semana_num int := extract(week from current_date)::int;
  ano_num    int := extract(year from current_date)::int;
begin
  return (
    select jsonb_agg(row_to_json(r))
    from (
      select * from jornal_noticias
      where semana = semana_num and ano = ano_num
      order by criado_em desc
      limit 20
    ) r
  );
end;
$function$
;

CREATE OR REPLACE FUNCTION public.kart_corrida(p_pista text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me   uuid := auth.uid();
  jj       jogadores%rowtype;
  custo    bigint;
  premio   bigint;
  nivel_min int;
  nome_pista text;
  prob_vit   int;
  ganhou     boolean;
  pos        int;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_personagem'); END IF;

  CASE p_pista
    WHEN 'pista_baixa'    THEN custo:=360;  premio:=1100; nivel_min:=1; nome_pista:='Circuito da Baixa';
    WHEN 'pista_polana'   THEN custo:=710; premio:=2100; nivel_min:=3; nome_pista:='Pista Polana';
    WHEN 'pista_matola'   THEN custo:=570;  premio:=1600; nivel_min:=2; nome_pista:='Circuito Matola';
    WHEN 'pista_marginal' THEN custo:=1100; premio:=3200; nivel_min:=5; nome_pista:='Marginal de Maputo';
    WHEN 'pista_catembe'  THEN custo:=1400; premio:=4300; nivel_min:=7; nome_pista:='Pista Catembe';
    ELSE RETURN jsonb_build_object('erro', 'pista_invalida');
  END CASE;

  IF COALESCE(jj.nivel, 1) < nivel_min THEN
    RETURN jsonb_build_object('erro', 'nivel_insuficiente', 'precisa_nivel', nivel_min);
  END IF;
  IF COALESCE(jj.kumbu, 0) < custo THEN
    RETURN jsonb_build_object('erro', 'sem_dinheiro', 'precisa', custo);
  END IF;

  -- Probabilidade baseada em nível e habilidade do jogador
  prob_vit := LEAST(70, 30 + (COALESCE(jj.nivel, 1) - nivel_min) * 8);
  ganhou   := floor(random() * 100)::int < prob_vit;
  pos      := CASE WHEN ganhou THEN 1 + floor(random() * 2)::int ELSE 3 + floor(random() * 5)::int END;

  UPDATE jogadores SET
    kumbu   = kumbu - custo + (CASE WHEN ganhou THEN premio ELSE 0 END),
    energia = GREATEST(0, COALESCE(energia, 100) - 20),
    humor   = LEAST(100, COALESCE(humor, 50) + (CASE WHEN ganhou THEN 20 ELSE -5 END))
  WHERE id = uid_me;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object(
    'ok',      true,
    'ganhou',  ganhou,
    'pos',     pos,
    'msg',     CASE WHEN ganhou
                 THEN '🏎️ ' || nome_pista || ': ' || pos || 'º lugar! +' || premio || ' MT!'
                 ELSE '🏎️ ' || nome_pista || ': ' || pos || 'º lugar. Melhor sorte!'
               END,
    'tipo',    CASE WHEN ganhou THEN 'bom' ELSE 'neutro' END,
    'premio',  CASE WHEN ganhou THEN premio ELSE 0 END,
    'jogador', to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.kart_mapa()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;

  RETURN jsonb_build_object(
    'pistas', jsonb_build_array(
      jsonb_build_object('id','pista_baixa',   'nome','Circuito da Baixa',    'bairro','Baixa',        'custo',360,  'premio',1100, 'nivel',1),
      jsonb_build_object('id','pista_polana',  'nome','Pista Polana',         'bairro','Polana',        'custo',710, 'premio',2100, 'nivel',3),
      jsonb_build_object('id','pista_matola',  'nome','Circuito Matola',      'bairro','Matola',        'custo',570,  'premio',1600, 'nivel',2),
      jsonb_build_object('id','pista_marginal','nome','Marginal de Maputo',   'bairro','Malhangalene',  'custo',1100, 'premio',3200, 'nivel',5),
      jsonb_build_object('id','pista_catembe', 'nome','Pista Catembe',        'bairro','Catembe',       'custo',1400, 'premio',4300, 'nivel',7)
    ),
    'meu_bairro', COALESCE(jj.bairro, 'Baixa'),
    'nivel',      COALESCE(jj.nivel,  1)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.kart_ranking(p_periodo text DEFAULT 'semana'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  result jsonb;
  minha_pos bigint;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;

  -- Ranking por kumbu (proxy para habilidade em jogos)
  WITH ranked AS (
    SELECT j.id, j.nome, j.kumbu, j.bairro,
           ROW_NUMBER() OVER (ORDER BY j.kumbu DESC) AS pos
    FROM jogadores j
    WHERE j.kumbu > 0
  )
  SELECT jsonb_agg(
    jsonb_build_object('pos', pos, 'nome', nome, 'bairro', bairro, 'pontos', kumbu / 10000)
    ORDER BY pos
  ) INTO result FROM ranked WHERE pos <= 20;

  SELECT pos INTO minha_pos FROM (
    SELECT id, ROW_NUMBER() OVER (ORDER BY kumbu DESC) AS pos FROM jogadores
  ) sub WHERE id = uid_me;

  RETURN jsonb_build_object(
    'lista', COALESCE(result, '[]'::jsonb),
    'eu',    CASE WHEN minha_pos IS NOT NULL THEN jsonb_build_object('pos', minha_pos) ELSE NULL END
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.lavra_colher(p_lavra_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me  uuid := auth.uid();
  jj      jogadores%rowtype;
  lv      lavras%rowtype;
  ganho   bigint;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;

  SELECT * INTO lv FROM lavras WHERE id = p_lavra_id AND jogador_id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'lavra_nao_encontrada'); END IF;
  IF lv.colhida THEN RETURN jsonb_build_object('erro', 'ja_colhida'); END IF;
  IF lv.pronta_em > now() THEN RETURN jsonb_build_object('erro', 'ainda_nao_pronta'); END IF;

  CASE lv.cultura
    WHEN 'milho'    THEN ganho := 110;
    WHEN 'feijao'   THEN ganho := 180;
    WHEN 'mandioca' THEN ganho := 290;
    WHEN 'amendoim' THEN ganho := 500;
    WHEN 'caju'     THEN ganho := 1300;
    ELSE ganho := 71;
  END CASE;

  UPDATE lavras SET colhida = true, fase = 'colhida' WHERE id = p_lavra_id;
  UPDATE jogadores SET kumbu = kumbu + ganho, xp = xp + 10 WHERE id = uid_me;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;

  RETURN jsonb_build_object(
    'ok',      true,
    'ganho',   ganho,
    'cultura', lv.cultura,
    'jogador', to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.lavra_plantar(p_cultura text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me    uuid := auth.uid();
  jj        jogadores%rowtype;
  custo     bigint;
  dur_horas int;
  ganho     bigint;
  nova_id   uuid;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;

  -- Culturas disponíveis com custo e duração
  CASE p_cultura
    WHEN 'milho'      THEN custo := 36;  dur_horas := 2;  ganho := 110;
    WHEN 'feijao'     THEN custo := 57;  dur_horas := 4;  ganho := 180;
    WHEN 'mandioca'   THEN custo := 86; dur_horas := 8;  ganho := 290;
    WHEN 'amendoim'   THEN custo := 140; dur_horas := 12; ganho := 500;
    WHEN 'caju'       THEN custo := 360; dur_horas := 24; ganho := 1300;
    ELSE RETURN jsonb_build_object('erro', 'cultura_invalida');
  END CASE;

  IF jj.kumbu < custo THEN RETURN jsonb_build_object('erro', 'sem_kumbu'); END IF;

  -- Máximo 3 lavras activas
  IF (SELECT COUNT(*) FROM lavras WHERE jogador_id = uid_me AND NOT colhida) >= 3 THEN
    RETURN jsonb_build_object('erro', 'lavras_cheias');
  END IF;

  UPDATE jogadores SET kumbu = kumbu - custo WHERE id = uid_me;

  INSERT INTO lavras (jogador_id, bairro, cultura, fase, plantada_em, pronta_em, colhida)
  VALUES (uid_me, jj.bairro, p_cultura, 'crescendo',
          now(), now() + (dur_horas || ' hours')::interval, false)
  RETURNING id INTO nova_id;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;

  RETURN jsonb_build_object(
    'ok',       true,
    'id',       nova_id,
    'pronta_em', (now() + (dur_horas || ' hours')::interval),
    'jogador',  to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.lavra_ver()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  result jsonb;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id',         l.id,
      'cultura',    l.cultura,
      'fase',       l.fase,
      'plantada_em',l.plantada_em,
      'pronta_em',  l.pronta_em,
      'colhida',    l.colhida,
      'pronta',     (l.pronta_em <= now() AND NOT l.colhida)
    ) ORDER BY l.plantada_em DESC
  ) INTO result
  FROM lavras l
  WHERE l.jogador_id = uid_me;

  RETURN jsonb_build_object('lavras', COALESCE(result, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.lazer_fazer(p_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  lz     lazer%rowtype;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;

  SELECT * INTO lz FROM lazer WHERE id = p_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'atividade_nao_encontrada'); END IF;
  IF jj.kumbu < lz.preco THEN RETURN jsonb_build_object('erro', 'sem_kumbu'); END IF;
  IF COALESCE(jj.energia, 0) < 10 THEN RETURN jsonb_build_object('erro', 'sem_energia'); END IF;

  UPDATE jogadores SET
    kumbu   = kumbu - lz.preco,
    humor   = LEAST(100, COALESCE(humor, 0) + lz.felicidade),
    energia = GREATEST(0, COALESCE(energia, 0) - 10),
    stress  = GREATEST(0, COALESCE(stress, 0) - 15)
  WHERE id = uid_me;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;

  RETURN jsonb_build_object(
    'ok',       true,
    'atividade', lz.nome,
    'jogador',  to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.lazer_ver()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  result jsonb;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id',         l.id,
      'nome',       l.nome,
      'preco',      l.preco,
      'felicidade', l.felicidade,
      'descricao',  l.descricao,
      'emoji',      l.emoji
    ) ORDER BY l.preco
  ) INTO result
  FROM lazer l;

  RETURN jsonb_build_object('lazer', COALESCE(result, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ler_dms(p_de uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null then raise exception 'Sem sessão.'; end if;
  update public.dms set lida = true where para = auth.uid() and de = p_de and lida = false;
end $function$
;

CREATE OR REPLACE FUNCTION public.ligar_familia()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype; v_hoje date := (now() at time zone 'Africa/Maputo')::date;
begin
  select * into j from jogadores where id = auth.uid() for update;
  if not found then raise exception 'Ainda não tens personagem'; end if;
  if j.familia_dia = v_hoje then raise exception 'Já ligaste hoje. Amanhã há mais.'; end if;
  update jogadores set stress = greatest(0, coalesce(stress, 0) - 20), solidao = greatest(0, coalesce(solidao, 0) - 30),
    felicidade = least(100, coalesce(felicidade, 50) + 5), humor = least(100, coalesce(humor, 50) + 5), familia_dia = v_hoje where id = j.id;
  return public._ret(j.id, '📞 Falaste com a família. Stress −20, solidão −30, humor +5.');
end $function$
;

CREATE OR REPLACE FUNCTION public.lista_amigos()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  lista  jsonb;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', jj.id, 'nome', jj.nome, 'bairro', jj.bairro,
      'nivel', jj.estudo, 'amizade_desde', a.criado_em
    )
  ) INTO lista
  FROM amigos a
  JOIN jogadores jj ON jj.id = CASE WHEN a.jogador_a = uid_me THEN a.jogador_b ELSE a.jogador_a END
  WHERE (a.jogador_a = uid_me OR a.jogador_b = uid_me) AND a.estado = 'aceite';
  RETURN jsonb_build_object('ok', true, 'amigos', COALESCE(lista, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.lotaria_estado()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  p      lotaria_sorteios%rowtype;
  u      lotaria_sorteios%rowtype;
  meus   jsonb;
  v_meu  bigint := 0;
  v_n    int := 0;
BEGIN
  IF uid_me IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  PERFORM public.sorte_processar();
  SELECT * INTO p FROM lotaria_sorteios WHERE NOT sorteado ORDER BY dia LIMIT 1;
  SELECT * INTO u FROM lotaria_sorteios WHERE sorteado ORDER BY dia DESC LIMIT 1;

  SELECT COALESCE(jsonb_agg(jsonb_build_object('numero', numero, 'premio', premio, 'ganhou', ganhou) ORDER BY criado_em), '[]'::jsonb)
    INTO meus FROM bilhetes WHERE jogador_id = uid_me AND tipo = 'lotaria' AND dia = p.dia;
  IF u.id IS NOT NULL THEN
    SELECT COALESCE(sum(premio), 0), count(*) INTO v_meu, v_n FROM bilhetes
     WHERE jogador_id = uid_me AND tipo = 'lotaria' AND dia = u.dia;
  END IF;

  RETURN jsonb_build_object(
    'agora', to_char(public.sorte_agora(), 'YYYY-MM-DD"T"HH24:MI:SS'),
    'proxima', CASE WHEN p.id IS NULL THEN NULL ELSE jsonb_build_object(
        'dia', p.dia, 'pote', p.pote,
        'sorteio_ms', (extract(epoch FROM ((p.dia + time '20:00') AT TIME ZONE 'Africa/Maputo')) * 1000)::bigint) END,
    'ultima', CASE WHEN u.id IS NULL THEN NULL ELSE jsonb_build_object(
        'dia', u.dia, 'numero', u.numero, 'vencedores', u.vencedores, 'pote', u.pote,
        'premio_cada', u.premio_cada, 'meus_bilhetes', v_n, 'meu_premio', v_meu) END,
    'bilhetes', meus);
END $function$
;

CREATE OR REPLACE FUNCTION public.lotaria_garantir(p_dia date)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ INSERT INTO lotaria_sorteios (dia, pote, sorteado) VALUES (p_dia, 71000, false) ON CONFLICT (dia) DO NOTHING $function$
;

CREATE OR REPLACE FUNCTION public.ludo_estado(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN jsonb_build_object('id', p_id, 'estado', 'em_curso', 'turno', 1, 'pecas', '[]'::jsonb);
END; $function$
;

CREATE OR REPLACE FUNCTION public.marcar_origem(p_origem text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN jsonb_build_object('ok', true);
END; $function$
;

CREATE OR REPLACE FUNCTION public.mbilu_perfil(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE j jogadores%rowtype;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  SELECT * INTO j FROM jogadores WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Jogador não encontrado.'; END IF;
  RETURN jsonb_build_object('id', j.id, 'nome', j.nome, 'handle', j.handle, 'bio', j.bio, 'aparencia', j.aparencia,
    'nascido_em', j.nascido_em, 'idade_base', j.idade_base, 'bairro', j.bairro, 'fas', j.fas,
    'selo', (_tel_tier_de(j.tel_tier, j.classe) = 'imperial'),
    'seguidores', (SELECT count(*) FROM seguir WHERE alvo = p_id),
    'a_seguir', (SELECT count(*) FROM seguir WHERE quem = p_id),
    'n_posts', (SELECT count(*) FROM posts WHERE autor = p_id),
    'gostos', COALESCE((SELECT sum(gostos) FROM posts WHERE autor = p_id), 0),
    'sigo', EXISTS (SELECT 1 FROM seguir WHERE quem = auth.uid() AND alvo = p_id));
END $function$
;

CREATE OR REPLACE FUNCTION public.mercado(p_categoria text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  result jsonb;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_personagem'); END IF;

  SELECT jsonb_agg(
    jsonb_build_object(
      'id',         i.id,
      'nome',       i.nome,
      'preco',      i.preco,
      'preco_ouro', i.preco_ouro,
      'categoria',  i.categoria,
      'descricao',  i.descricao,
      'emoji',      i.emoji,
      'onde',       i.onde,
      'tens',       (i.id = ANY(COALESCE(jj.itens, '{}'::text[])))
    ) ORDER BY i.ordem, i.preco
  ) INTO result
  FROM itens i
  WHERE (p_categoria IS NULL OR i.categoria = p_categoria);

  RETURN jsonb_build_object(
    'itens',     COALESCE(result, '[]'::jsonb),
    'categoria', p_categoria,
    'meus_itens', COALESCE(array_to_json(jj.itens)::jsonb, '[]'::jsonb)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.meu_credito()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  j         jogadores%rowtype;
  limite    bigint;
  patrimonio bigint;
  val_prop  bigint;
  sal_emp   bigint;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = auth.uid();
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT COALESCE(SUM(p.renda * 30), 0) INTO val_prop FROM propriedades p WHERE p.dono = j.id;
  SELECT COALESCE(e.salario, 0) INTO sal_emp FROM empregos e WHERE e.id = j.emprego;
  patrimonio := COALESCE(j.kumbu, 0) + val_prop - COALESCE(j.divida, 0);
  limite := LEAST(360000, 3600 + COALESCE(j.reputacao, 0) * 140 + COALESCE(j.nivel_edu, 0) * 360 + sal_emp * 10 + val_prop / 10);
  RETURN jsonb_build_object('kumbu', j.kumbu, 'poupanca', COALESCE(j.poupanca, 0), 'divida', COALESCE(j.divida, 0), 'divida_prazo', j.divida_prazo, 'ouro', j.ouro, 'dolares', j.dolares, 'limite', limite, 'patrimonio', patrimonio);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.meu_id()
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
AS $function$
  select id from jogadores where id = auth.uid() limit 1;
$function$
;

CREATE OR REPLACE FUNCTION public.meu_preco_kota()
 RETURNS integer
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_total bigint; v_mais bigint; v_meu bigint;
BEGIN
  SELECT count(*) INTO v_total FROM jogadores;
  IF v_total < 20 THEN RETURN 0; END IF;
  SELECT COALESCE(kumbu, 0) + COALESCE(poupanca, 0) INTO v_meu FROM jogadores WHERE id = auth.uid();
  IF v_meu IS NULL THEN RETURN 0; END IF;
  SELECT count(*) INTO v_mais FROM jogadores WHERE COALESCE(kumbu, 0) + COALESCE(poupanca, 0) > v_meu;
  RETURN CASE WHEN v_mais * 100 / v_total < 10 THEN 20 WHEN v_mais * 100 / v_total < 25 THEN 10 ELSE 0 END;
END $function$
;

CREATE OR REPLACE FUNCTION public.meus_convites()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  uid_me uuid := auth.uid();
  cod    text;
  total  bigint;
  semana bigint;
begin
  cod   := encode(uid_me::text::bytea, 'base64');
  cod   := replace(replace(replace(cod, '+', '-'), '/', '_'), '=', '');
  cod   := left(cod, 10);

  select count(*) into total  from jogadores where email like '%' || uid_me::text || '%';
  select count(*) into semana from jogadores
  where criado_em > now() - interval '7 days';

  return jsonb_build_object('codigo', cod, 'total', total, 'semana', semana);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.meus_impostos()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  j        jogadores%rowtype;
  bruto    bigint;
  imposto  bigint;
  taxa     integer;
  proximo  bigint;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = auth.uid();
  IF NOT FOUND THEN RETURN NULL; END IF;

  -- Use weekly salary as the wage base (Mon–Sun cycle).
  -- turnos resets weekly; salario is per-shift.
  DECLARE
    e empregos%rowtype;
    turnos_semana integer;
    salario_semana bigint;
  BEGIN
    SELECT * INTO e FROM empregos WHERE id = j.emprego;
    turnos_semana := COALESCE(j.turnos, 0);
    salario_semana := COALESCE(e.salario, 0) * GREATEST(1, COALESCE(j.cargo_nivel, 1)) * turnos_semana;
    bruto := salario_semana;
  END;

  -- IRPS progressive brackets (weekly thresholds = monthly/4.3)
  IF bruto <= 117000 THEN       -- ≈504,000/4.3 annual
    taxa := 0; imposto := 0; proximo := 117000;
  ELSIF bruto <= 350000 THEN
    taxa := 10; imposto := CEIL((bruto - 117000) * 0.10); proximo := 350000;
  ELSIF bruto <= 1050000 THEN
    taxa := 17; imposto := CEIL(23300 + (bruto - 350000) * 0.17); proximo := 1050000;
  ELSIF bruto <= 3150000 THEN
    taxa := 20; imposto := CEIL(142300 + (bruto - 1050000) * 0.20); proximo := 3150000;
  ELSE
    taxa := 32; imposto := CEIL(562300 + (bruto - 3150000) * 0.32); proximo := NULL;
  END IF;

  RETURN jsonb_build_object(
    'bruto',    bruto,
    'imposto',  imposto,
    'taxa',     taxa,
    'proximo',  proximo
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.meus_roubos()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id::text, 'resultado', 'roubado', 'ladrao', 'Um desconhecido', 'roubado', c.valor,
    'queixa', case when c.resolvido then 'apanhado' when c.queixa then 'fugiu' else null end, 'criado_em', c.criado_em) order by c.criado_em desc), '[]'::jsonb)
  from crimes c where c.vitima = auth.uid() and c.criado_em > now() - interval '3 days' $function$
;

CREATE OR REPLACE FUNCTION public.minha_entrega()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE j jogadores%rowtype;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = auth.uid();
  IF NOT FOUND THEN RETURN NULL; END IF;
  -- No deliveries system yet — return null (no active delivery)
  RETURN NULL;
END; $function$
;

CREATE OR REPLACE FUNCTION public.minha_pena()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
AS $function$
  select jsonb_build_object('pontos', bom_comp, 'precaria', precaria_usada, 'cartas_em', cartas_em) from jogadores where id = auth.uid() $function$
;

CREATE OR REPLACE FUNCTION public.minha_suspensao()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE j jogadores%rowtype;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = auth.uid();
  IF NOT FOUND THEN RETURN NULL; END IF;
  RETURN j.suspensao;
END; $function$
;

CREATE OR REPLACE FUNCTION public.minha_ultima_despedida()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ SELECT '[]'::jsonb $function$
;

CREATE OR REPLACE FUNCTION public.minhas_boleias()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
BEGIN
  -- Sistema de boleias ainda não implementado na BD
  RETURN jsonb_build_object(
    'boleias',  '[]'::jsonb,
    'total',    0
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.mobilia_lugar(p_movel_id uuid, p_x integer, p_y integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  UPDATE mobilia SET x = p_x, y = p_y WHERE id = p_movel_id AND dono = auth.uid();
  RETURN public.estado();
END; $function$
;

CREATE OR REPLACE FUNCTION public.mobilia_lugar(p_prop bigint DEFAULT NULL::bigint, p_dono uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
AS $function$
  select coalesce(jsonb_agg(to_jsonb(m)), '[]'::jsonb) from mobilia m
   where m.x is not null and ((p_prop is not null and m.propriedade = p_prop) or (p_prop is null and m.propriedade is null and p_dono is not null and m.lar_de = p_dono))
$function$
;

CREATE OR REPLACE FUNCTION public.moda_loja(p_tipo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
declare uid_me uuid := auth.uid(); jj jogadores%rowtype; result jsonb; cols jsonb := '[]'::jsonb; minhas jsonb := '[]'::jsonb;
  d date; w int; tier text; cid text; pcs jsonb; pid text; nm text; it text;
begin
  select * into jj from jogadores where id = uid_me;
  if not found then return jsonb_build_object('itens','[]'::jsonb,'tipo',coalesce(p_tipo,'todos'),'colecoes','[]'::jsonb,'minhas','[]'::jsonb); end if;
  select jsonb_agg(jsonb_build_object('id',i.id,'nome',i.nome,'preco',i.preco,'preco_ouro',i.preco_ouro,'descricao',i.descricao,'emoji',i.emoji,'onde',i.onde,'tens',(i.id = any(coalesce(jj.itens,'{}'::text[])))) order by i.ordem, i.preco)
    into result from itens i where i.categoria = 'moda' and (p_tipo is null or i.onde = p_tipo);
  for w in 0..1 loop
    d := date_trunc('week', now() at time zone 'Africa/Maputo')::date - 7 * w;
    foreach tier in array array['popular','centro','luxo'] loop
      cid := to_char(d, 'IYYY"w"IW') || '_' || tier; pcs := '[]'::jsonb;
      for i in 0..5 loop
        pid := cid || '-' || i;
        pcs := pcs || (public._moda_peca(pid) || jsonb_build_object('tenho', pid = any(coalesce(jj.itens,'{}'::text[]))));
      end loop;
      nm := case tier when 'popular' then 'Coleção do bairro' when 'centro' then 'Coleção da cidade' else 'Alta-costura' end;
      cols := cols || jsonb_build_object('id', cid, 'nome', nm, 'pecas', pcs);
    end loop;
  end loop;
  foreach it in array coalesce(jj.itens,'{}'::text[]) loop
    if it ~ '^\d{4}w\d{2}_(popular|centro|luxo)-\d$' then minhas := minhas || (public._moda_peca(it) || '{"tenho":true}'::jsonb); end if;
  end loop;
  return jsonb_build_object('itens', coalesce(result,'[]'::jsonb), 'tipo', coalesce(p_tipo,'todos'), 'colecoes', cols, 'minhas', minhas);
end $function$
;

CREATE OR REPLACE FUNCTION public.morar_juntos()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); v_par uuid; sp jogadores%rowtype;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  SELECT CASE WHEN a = v_uid THEN b ELSE a END INTO v_par FROM relacoes WHERE romance = 'casados' AND (a = v_uid OR b = v_uid) LIMIT 1;
  IF v_par IS NULL THEN SELECT casado_com INTO v_par FROM jogadores WHERE id = v_uid; END IF;
  IF v_par IS NULL THEN RAISE EXCEPTION 'Só podes mudar-te para a casa de quem é casado/a contigo.'; END IF;
  SELECT * INTO sp FROM jogadores WHERE id = v_par;
  IF sp.casa IS NULL THEN RAISE EXCEPTION '% ainda não tem casa.', sp.nome; END IF;
  IF sp.lar = v_uid::text THEN RAISE EXCEPTION '% já mora contigo.', sp.nome; END IF;
  PERFORM public._casa_sair(v_uid);
  UPDATE jogadores SET lar = v_par::text, lar_convite = NULL WHERE id = v_uid;
  RETURN jsonb_build_object('ok', true, 'tipo', 'bom', 'msg', '🏠 Mudaste-te para a casa de ' || sp.nome || '.', 'jogador', public.jogador_json(v_uid));
END $function$
;

CREATE OR REPLACE FUNCTION public.moveis_meus()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  result jsonb;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id',       m.id,
      'nome',     m.nome,
      'tipo',     m.tipo,
      'slot',     m.slot,
      'colocado', m.colocado,
      'criado_em',m.criado_em
    ) ORDER BY m.criado_em DESC
  ) INTO result
  FROM moveis_jogador m
  WHERE m.jogador_id = uid_me;

  RETURN jsonb_build_object('moveis', COALESCE(result, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.moveis_ver()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  result jsonb;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id',    m.id,
      'nome',  m.nome,
      'ordem', m.ordem
    ) ORDER BY m.ordem
  ) INTO result
  FROM moveis m;

  RETURN jsonb_build_object('moveis', COALESCE(result, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.movel_comprar(p_nome text, p_tipo text, p_slot text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me  uuid := auth.uid();
  jj      jogadores%rowtype;
  custo   bigint;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;

  -- Preço base por tipo de móvel
  CASE p_tipo
    WHEN 'cama'       THEN custo := 1100;
    WHEN 'sofa'       THEN custo := 1800;
    WHEN 'mesa'       THEN custo := 710;
    WHEN 'cadeira'    THEN custo := 360;
    WHEN 'armario'    THEN custo := 1400;
    WHEN 'televisao'  THEN custo := 2500;
    WHEN 'frigorifico'THEN custo := 2100;
    WHEN 'decoracao'  THEN custo := 210;
    ELSE custo := 570;
  END CASE;

  IF jj.kumbu < custo THEN RETURN jsonb_build_object('erro', 'sem_kumbu'); END IF;

  UPDATE jogadores SET kumbu = kumbu - custo WHERE id = uid_me;

  INSERT INTO moveis_jogador (jogador_id, nome, tipo, slot, colocado)
  VALUES (uid_me, p_nome, p_tipo, p_slot, false);

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;

  RETURN jsonb_build_object(
    'ok',      true,
    'nome',    p_nome,
    'tipo',    p_tipo,
    'custo',   custo,
    'jogador', to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.mudar_aparencia(p_aparencia jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  UPDATE jogadores SET aparencia = p_aparencia WHERE id = auth.uid();
  RETURN public.estado();
END; $function$
;

CREATE OR REPLACE FUNCTION public.mudar_nome(p_nome text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE j jogadores%rowtype;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Sem personagem'; END IF;
  IF j.nome_forcado_motivo IS NOT NULL THEN
    RAISE EXCEPTION 'O teu nome foi forçado pelo suporte: %', j.nome_forcado_motivo;
  END IF;
  p_nome := trim(p_nome);
  IF length(p_nome) < 2 OR length(p_nome) > 24 THEN
    RAISE EXCEPTION 'Nome deve ter entre 2 e 24 caracteres';
  END IF;
  UPDATE jogadores SET nome = p_nome WHERE id = j.id;
  RETURN public.estado();
END; $function$
;

CREATE OR REPLACE FUNCTION public.mudar_para(p_prop bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); pr propriedades%rowtype; c casas%rowtype;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  SELECT * INTO pr FROM propriedades WHERE id = p_prop AND dono = v_uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Esse imóvel não é teu.'; END IF;
  IF pr.inquilino IS NOT NULL THEN RAISE EXCEPTION 'Tem um inquilino a viver lá.'; END IF;
  SELECT * INTO c FROM casas WHERE id = pr.casa;
  PERFORM public._casa_sair(v_uid);
  UPDATE propriedades SET renda = NULL, npc = false, a_venda = false, preco_venda = NULL WHERE id = pr.id;
  UPDATE jogadores SET casa = pr.casa, propriedade = pr.id, lar = NULL WHERE id = v_uid;
  RETURN jsonb_build_object('ok', true, 'tipo', 'bom', 'msg', '🏠 Mudaste-te para ' || c.nome || '.', 'jogador', public.jogador_json(v_uid));
END $function$
;

CREATE OR REPLACE FUNCTION public.mudar_relacao(p_alvo uuid, p_acao text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); r relacoes%rowtype; msg text;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  SELECT * INTO r FROM relacoes WHERE a = least(u, p_alvo) AND b = greatest(u, p_alvo);
  IF NOT FOUND OR coalesce(r.romance,'') NOT IN ('paquera','namoro','casados') THEN RAISE EXCEPTION 'Não têm uma relação.'; END IF;
  CASE p_acao
    WHEN 'pausa' THEN UPDATE relacoes SET fase = 'pausa' WHERE id = r.id; msg := '⏸️ Relação em pausa.';
    WHEN 'voltar' THEN UPDATE relacoes SET fase = NULL WHERE id = r.id; msg := '💞 Voltaram a estar juntos!';
    WHEN 'distancia' THEN UPDATE relacoes SET distancia = NOT distancia WHERE id = r.id; msg := '✈️ Relação à distância atualizada.';
    WHEN 'secreta' THEN UPDATE relacoes SET secreta = NOT secreta WHERE id = r.id; msg := '🤫 Segredo atualizado.';
    ELSE RAISE EXCEPTION 'Ação inválida.';
  END CASE;
  RETURN jsonb_build_object('ok', true, 'msg', msg, 'tipo', 'neutro');
END $function$
;

CREATE OR REPLACE FUNCTION public.municipios_ver()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  result jsonb;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id',        m.id,
      'nome',      m.nome,
      'descricao', m.descricao,
      'imagem',    m.imagem
    ) ORDER BY m.ordem
  ) INTO result
  FROM municipios m;

  RETURN jsonb_build_object('municipios', COALESCE(result, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.musicas_ver(p_onde text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  result jsonb;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id',      m.id,
      'artista', m.artista,
      'titulo',  m.titulo,
      'capa',    m.capa,
      'link',    m.link,
      'onde',    m.onde
    ) ORDER BY m.artista, m.titulo
  ) INTO result
  FROM musicas m
  WHERE m.ativo = true
    AND (p_onde IS NULL OR m.onde = p_onde);

  RETURN jsonb_build_object('musicas', COALESCE(result, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.nome_disponivel(p_nome text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if p_nome is null or p_nome !~ '^[A-Za-z0-9_]{3,16}$' then
    return jsonb_build_object('ok', false, 'msg', 'O nome deve ter 3 a 16 caracteres: letras, números ou _');
  end if;
  if exists (select 1 from public.jogadores where lower(nome) = lower(p_nome)) then
    return jsonb_build_object('ok', false, 'msg', 'Esse nome já está em uso.');
  end if;
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION public.notificacao_para_evento()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.texto IS NOT NULL AND NEW.jogador_id IS NOT NULL THEN
    INSERT INTO eventos (jogador_id, tipo, texto, criado_em) VALUES (NEW.jogador_id, COALESCE(NEW.tipo, 'info'), NEW.texto, NEW.criado_em);
  END IF;
  RETURN NEW;
END $function$
;

CREATE OR REPLACE FUNCTION public.objetivos()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN IF auth.uid() IS NULL THEN RETURN NULL; END IF; RETURN public._obj_dados(auth.uid()); END $function$
;

CREATE OR REPLACE FUNCTION public.objetivos_tudo()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN IF auth.uid() IS NULL THEN RETURN NULL; END IF; RETURN jsonb_build_object('objetivos', public._obj_dados(auth.uid()), 'diario', public._diario(auth.uid())); END $function$
;

CREATE OR REPLACE FUNCTION public.ouro_recarga(p_tipo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me   uuid := auth.uid();
  jj       jogadores%rowtype;
  ouro_add int;
  preco    bigint;
  msg      text;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;

  IF p_tipo = 'pequeno' THEN ouro_add := 500;  preco := 500000;
  ELSIF p_tipo = 'medio'  THEN ouro_add := 1200; preco := 1000000;
  ELSIF p_tipo = 'grande' THEN ouro_add := 3000; preco := 2000000;
  ELSE RETURN jsonb_build_object('erro', 'tipo_invalido');
  END IF;

  IF COALESCE(jj.kumbu, 0) < preco THEN RETURN jsonb_build_object('erro', 'sem_dinheiro'); END IF;
  UPDATE jogadores SET kumbu = kumbu - preco, ouro = COALESCE(ouro,0) + ouro_add WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  msg := '💎 +'||ouro_add||' Ouro adicionado!';
  RETURN jsonb_build_object('ok', true, 'msg', msg, 'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.outdoors_ver()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  result jsonb;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id',       o.id,
      'slot',     o.slot,
      'marca',    o.marca,
      'imagem',   o.imagem,
      'texto',    o.texto,
      'link',     o.link,
      'ativo_ate',o.ativo_ate
    ) ORDER BY o.slot
  ) INTO result
  FROM outdoors o
  WHERE o.ativo_ate > now();

  RETURN jsonb_build_object('outdoors', COALESCE(result, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.pagamento_local_ativo()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ select false $function$
;

CREATE OR REPLACE FUNCTION public.pagar_com_ouro(p_item text, p_quantidade integer DEFAULT 1)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE j jogadores%rowtype; custo integer;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Sem personagem'; END IF;
  custo := p_quantidade * 10;
  IF j.ouro < custo THEN RAISE EXCEPTION 'Ouro insuficiente'; END IF;
  UPDATE jogadores SET ouro = ouro - custo WHERE id = j.id;
  RETURN public.estado() || jsonb_build_object('msg', 'Compra feita com Ouro!', 'tipo', 'bom');
END; $function$
;

CREATE OR REPLACE FUNCTION public.participar(p_grupo bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype; g grupos%rowtype; m membros%rowtype; en int; ds int; dso int; df int; dfo int := 0; msg text;
begin
  select * into j from jogadores where id = auth.uid() for update;
  if not found then raise exception 'Ainda não tens personagem'; end if;
  select * into g from grupos where id = p_grupo;
  if not found then raise exception 'Esse grupo já não existe.'; end if;
  select * into m from membros where grupo_id = g.id and jogador_id = j.id;
  if not found then raise exception 'Não és membro deste grupo.'; end if;
  if j.bairro <> g.bairro then raise exception 'Tens de estar no bairro do grupo para participar.'; end if;
  if m.ultima_presenca is not null and now() - m.ultima_presenca < interval '6 hours' then raise exception 'Já participaste há pouco. Volta daqui a umas horas.'; end if;
  if g.tipo = 'igreja' then en := 8; ds := 20; dso := 15; df := 6; msg := '⛪ O culto foi bonito. Saíste mais leve.';
  elsif g.tipo = 'clube' then en := 20; ds := 15; dso := 10; df := 6; dfo := 4; msg := '⚽ Treino a sério com a equipa. Suaste, riste e ganhaste forma.';
  else en := 8; ds := 10; dso := 20; df := 6; msg := '🤝 Reunião animada. Fizeste companhia e sentes-te acompanhado/a.'; end if;
  if coalesce(j.energia,0) < en then raise exception 'Estás sem energia (precisas de % de energia).', en; end if;
  update jogadores set energia = energia - en, stress = greatest(0, coalesce(stress,0) - ds), solidao = greatest(0, coalesce(solidao,0) - dso),
    felicidade = least(100, coalesce(felicidade,0) + df), forma = least(100, coalesce(forma,0) + dfo) where id = j.id;
  update membros set ultima_presenca = now() where grupo_id = g.id and jogador_id = j.id;
  return public._ret(j.id, msg || ' (stress −' || ds || ', solidão −' || dso || ')');
end $function$
;

CREATE OR REPLACE FUNCTION public.pedir(p_alvo uuid, p_tipo text, p_grau text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); me jogadores%rowtype; alvo jogadores%rowtype; r relacoes%rowtype; texto text;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  IF u = p_alvo THEN RAISE EXCEPTION 'Não podes fazer isso contigo próprio/a.'; END IF;
  IF p_tipo NOT IN ('amizade','namoro','noivado','casamento','familia','visita','desafio','ludo','encontro','saida','filho') THEN RAISE EXCEPTION 'Pedido inválido.'; END IF;
  SELECT * INTO me FROM jogadores WHERE id = u; IF NOT FOUND THEN RAISE EXCEPTION 'Ainda não tens personagem.'; END IF;
  SELECT * INTO alvo FROM jogadores WHERE id = p_alvo; IF NOT FOUND THEN RAISE EXCEPTION 'Jogador não encontrado.'; END IF;
  IF public._bloqueados(u, p_alvo) THEN RAISE EXCEPTION 'Não podes enviar pedidos a este jogador.'; END IF;
  IF EXISTS (SELECT 1 FROM pedidos WHERE de = u AND para = p_alvo AND tipo = p_tipo AND estado = 'pendente') THEN RAISE EXCEPTION 'Já enviaste esse pedido. Espera que % responda.', alvo.nome; END IF;
  IF (SELECT count(*) FROM pedidos WHERE de = u AND criado_em > now() - interval '1 hour') >= 20 THEN RAISE EXCEPTION 'Muitos pedidos seguidos. Espera um pouco.'; END IF;
  SELECT * INTO r FROM relacoes WHERE a = least(u, p_alvo) AND b = greatest(u, p_alvo);
  IF p_tipo IN ('namoro','noivado','casamento','filho','encontro') AND (coalesce(me.maior, true) = false OR coalesce(alvo.maior, true) = false) THEN RAISE EXCEPTION 'Só entre maiores de 18 anos.'; END IF;
  IF p_tipo = 'namoro' AND r.romance IN ('namoro','casados') THEN RAISE EXCEPTION 'Já têm uma relação.'; END IF;
  IF p_tipo = 'noivado' THEN
    IF r.romance IS DISTINCT FROM 'namoro' OR r.fase IS NOT NULL THEN RAISE EXCEPTION 'Só podes pedir em noivado a quem namoras.'; END IF;
    IF me.kumbu < 3200 THEN RAISE EXCEPTION 'Não tens dinheiro suficiente para o anel (3.200 MT).'; END IF;
  END IF;
  IF p_tipo = 'casamento' THEN
    IF r.romance IS DISTINCT FROM 'namoro' OR r.fase = 'pausa' THEN RAISE EXCEPTION 'Só podes pedir em casamento a quem namoras.'; END IF;
    IF me.kumbu < 7100 THEN RAISE EXCEPTION 'Não tens dinheiro suficiente para o alambamento (7.100 MT).'; END IF;
  END IF;
  IF p_tipo = 'filho' AND coalesce(r.romance, '') NOT IN ('namoro','casados') THEN RAISE EXCEPTION 'Só podem ter um bebé quem namora ou é casado.'; END IF;
  IF p_tipo = 'visita' AND me.casa IS NULL THEN RAISE EXCEPTION 'Precisas de ter casa para convidar alguém.'; END IF;
  INSERT INTO pedidos (de, para, tipo, grau, estado) VALUES (u, p_alvo, p_tipo, left(p_grau, 30), 'pendente');
  texto := CASE p_tipo WHEN 'amizade' THEN 'quer ser teu amigo/a.' WHEN 'namoro' THEN 'quer namorar contigo. 💕' WHEN 'noivado' THEN 'pediu-te em noivado. 💍' WHEN 'casamento' THEN 'pediu-te em casamento. 💍'
    WHEN 'familia' THEN 'quer ser da tua família.' WHEN 'visita' THEN 'convidou-te para ir a casa dele/dela. 🏡' WHEN 'desafio' THEN 'desafiou-te para uma corrida. 🏁' WHEN 'ludo' THEN 'convidou-te para jogar Ludo. 🎲'
    WHEN 'encontro' THEN 'convidou-te para sair. 🌹' WHEN 'saida' THEN 'convidou-te para sair juntos. 🎉' ELSE 'quer ter um bebé contigo. 👶' END;
  PERFORM public._notificar(p_alvo, 'info', '📨 ' || me.nome || ' ' || texto);
  RETURN jsonb_build_object('ok', true, 'msg', '📨 Pedido enviado a ' || alvo.nome || '.', 'tipo', 'bom');
END $function$
;

CREATE OR REPLACE FUNCTION public.pedir_amizade(p_para uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare uid_me uuid := auth.uid();
begin
  if exists (select 1 from relacoes where de = uid_me and para = p_para and tipo = 'amigo') then
    return jsonb_build_object('erro', 'ja_amigos');
  end if;
  insert into pedidos (de, para, tipo) values (uid_me, p_para, 'amizade') on conflict do nothing;
  return jsonb_build_object('ok', true);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.pedir_amizade_email(p_email text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  alvo uuid;
begin
  select id into alvo from jogadores where email = p_email;
  if not found then return jsonb_build_object('erro', 'email_nao_encontrado'); end if;
  return pedir_amizade(alvo);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.pedir_casamento(p_para uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare uid_me uuid := auth.uid();
begin
  if exists (select 1 from pedidos where de = uid_me and para = p_para and tipo = 'casamento' and estado = 'pendente') then
    return jsonb_build_object('erro', 'ja_enviado');
  end if;
  insert into pedidos (de, para, tipo) values (uid_me, p_para, 'casamento');
  return jsonb_build_object('ok', true);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.pedir_demissao()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
begin
  update jogadores set emprego = null, nivel_emp = 1 where id = auth.uid();
  return jsonb_build_object('ok', true);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.pedir_dinheiro_pais()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare v_id uuid := auth.uid(); v_valor bigint; v_classe text; v_hoje date := (now() at time zone 'Africa/Maputo')::date;
begin
  if v_id is null then raise exception 'Sem sessão.'; end if;
  select classe into v_classe from jogadores where id = v_id;
  v_valor := case v_classe when 'rica' then 1400 when 'media' then 350 else 70 end;
  update jogadores set kumbu = kumbu + v_valor, pais_dia = v_hoje where id = v_id and pais_dia is distinct from v_hoje;
  if not found then raise exception 'Já pediste hoje. Amanhã há mais.'; end if;
  return public._ret(v_id, '💸 Os teus pais mandaram-te ' || v_valor || ' MT.');
end $function$
;

CREATE OR REPLACE FUNCTION public.pedir_pagamento_local(p_valor bigint, p_descricao text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN jsonb_build_object('ok', false, 'msg', 'Pagamentos locais não disponíveis de momento.');
END; $function$
;

CREATE OR REPLACE FUNCTION public.pedir_promocao()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid := auth.uid(); j jogadores%rowtype; e empregos%rowtype; n int; d int; minimo int; chance int; titulares int; slots int; mestre boolean;
begin
  if v_id is null then raise exception 'Sessão inválida. Entra de novo.'; end if;
  select * into j from jogadores where id = v_id for update; if not found then raise exception 'Ainda não tens personagem.'; end if;
  if j.emprego is null then raise exception 'Não tens emprego.'; end if;
  select * into e from empregos where id = j.emprego;
  n := coalesce(j.cargo_nivel,1);
  if n >= 5 then raise exception 'Já és chefe. Não há mais para subir.'; end if;
  minimo := 55 + 5 * n; d := coalesce(j.desempenho,50);
  if coalesce(j.turnos,0) < 4 * n then raise exception 'Precisas de % turnos neste cargo (tens %).', 4 * n, coalesce(j.turnos,0); end if;
  if d < minimo then raise exception 'Desempenho % insuficiente (precisas de %). Trabalha com a barriga cheia e sem stress.', d, minimo; end if;
  if n + 1 = 4 and e.curso_req is not null and e.grau_min is not null and not _diploma_ok(j.diplomas, e.curso_req, 'mestrado') then raise exception 'Para Sénior neste ramo precisas de mestrado.'; end if;
  if n + 1 = 5 then
    if coalesce((j.pericias->>'lideranca')::numeric,0) < 2 then raise exception 'Para chefe precisas de liderança nível 2 (faz o curso de Liderança).'; end if;
    select count(*) into titulares from jogadores where emprego = j.emprego and cargo_nivel = 5;
    slots := 1 + floor((select count(*) from jogadores where emprego = j.emprego) / 5.0)::int;
    if titulares >= slots then raise exception 'Não há vaga de chefe agora (% de % lugares). Espera que abra.', titulares, slots; end if;
  end if;
  chance := least(100, greatest(0, 60 + (d - minimo)));
  if floor(random() * 100)::int < chance then
    update jogadores set cargo_nivel = n + 1, turnos = 0 where id = v_id;
    return _ret(v_id, '🎉 Promovido/a a ' || _cargo_titulo(n + 1) || '! Salário ×' || _cargo_mult(n + 1), 'bom');
  end if;
  return _ret(v_id, '😔 O chefe disse que não desta vez. Tenta mais tarde.', 'mau');
end $function$
;

CREATE OR REPLACE FUNCTION public.pegar_emprego(p_emprego_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  uid_me uuid := auth.uid();
  j      jogadores%rowtype;
begin
  select * into j from jogadores where id = uid_me;

  update jogadores set emprego = p_emprego_id, nivel_emp = 1
  where id = uid_me;

  insert into eventos (jogador_id, tipo, dados)
  values (uid_me, 'emprego', jsonb_build_object('emprego', p_emprego_id));

  return jsonb_build_object('ok', true, 'emprego', p_emprego_id);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.perfil_de(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE alvo jogadores%rowtype; rel relacoes%rowtype;
BEGIN
  SELECT * INTO alvo FROM jogadores WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Jogador não encontrado'; END IF;
  SELECT * INTO rel FROM relacoes WHERE a = least(auth.uid(), p_id) AND b = greatest(auth.uid(), p_id);
  RETURN jsonb_build_object(
    'j', to_jsonb(alvo) - 'email' - 'sessao' - 'kumbu' - 'ouro' - 'dolares' - 'poupanca' - 'divida' - 'divida_prazo' - 'itens' - 'armazem_extra' - 'avisos_vistos' - 'suspensao' - 'nome_forcado_motivo' - 'pais_nome' - 'estudo' - 'guia',
    'r', CASE WHEN rel.id IS NOT NULL THEN to_jsonb(rel) ELSE NULL END, 'f', NULL, 'rc', 0);
END $function$
;

CREATE OR REPLACE FUNCTION public.perguntar(p_pergunta text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN jsonb_build_object('resposta', 'Sem resposta disponível de momento.');
END; $function$
;

CREATE OR REPLACE FUNCTION public.pintar_movel(p_id uuid, p_cor text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
begin
  if p_cor is not null and p_cor !~ '^#[0-9a-fA-F]{6}$' then raise exception 'Cor inválida'; end if;
  update mobilia set cor = p_cor where id = p_id and dono = auth.uid();
  if not found then raise exception 'Esse móvel não é teu'; end if;
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION public.plantar()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  custo  bigint := 360;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  IF jj.planta_estado IS NOT NULL AND jj.planta_estado <> 'colhida' THEN
    RETURN jsonb_build_object('erro', 'ja_tem_planta', 'estado', jj.planta_estado);
  END IF;
  IF COALESCE(jj.kumbu, 0) < custo THEN RETURN jsonb_build_object('erro', 'sem_dinheiro'); END IF;
  UPDATE jogadores
  SET kumbu = kumbu - custo,
      planta_estado = 'crescendo',
      planta_em = now()
  WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '🌱 Plantaste! Volta em 2h para regar.', 'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.policia(p_acao text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare u uuid := auth.uid(); j jogadores%rowtype; m municipios%rowtype; custo bigint;
begin
  select * into j from jogadores where id = u for update;
  if not found then raise exception 'Ainda não tens personagem'; end if;
  select * into m from municipios where id = public._mun(u);
  if p_acao = 'entregar' then
    if j.procurado <= 0 then raise exception 'Ninguém te procura.'; end if;
    if j.procurado < 30 then
      custo := round(j.procurado * 14);
      if coalesce(j.kumbu,0) < custo then raise exception 'A multa é % MT e só tens % MT de mula.', custo, coalesce(j.kumbu,0); end if;
      update jogadores set kumbu = kumbu - custo, procurado = 0, procurado_em = now() where id = u;
      return _ret(u, '🙋 Entregaste-te e pagaste ' || custo || ' MT de multa. Resolvido.', 'bom');
    end if;
    perform _sentenciar(u, 1);
    return _ret(u, '🙋 Entregaste-te: 1 hora de cadeia em vez de muito mais.', 'neutro');
  elsif p_acao = 'limpar_legal' then
    if j.cadastro <= 0 then raise exception 'O teu cadastro já está limpo.'; end if;
    custo := 14000 * j.cadastro;
    if coalesce(j.kumbu,0) < custo then raise exception 'A multa custa % MT e só tens % MT de mula.', custo, coalesce(j.kumbu,0); end if;
    update jogadores set kumbu = kumbu - custo, cadastro = 0, reputacao = least(100, reputacao + 5) where id = u;
    return _ret(u, '⚖️ Multa paga no tribunal. Cadastro limpo.', 'bom');
  elsif p_acao = 'limpar' then
    if j.cadastro <= 0 then raise exception 'O teu cadastro já está limpo.'; end if;
    custo := 3600 * j.cadastro;
    if coalesce(j.kumbu,0) < custo then raise exception 'O despachante pede % MT e só tens % MT de mula.', custo, coalesce(j.kumbu,0); end if;
    update jogadores set kumbu = kumbu - custo, corrupcao = least(100, corrupcao + 10) where id = u;
    update municipios set corrupcao = least(100, corrupcao + 1) where id = m.id;
    if random() * 100 < least(90, 55 + coalesce(m.corrupcao,20) / 3.0) then
      update jogadores set cadastro = 0 where id = u;
      return _ret(u, '🤫 O processo desapareceu. Cadastro limpo, por baixo da mesa.', 'bom');
    end if;
    perform _sentenciar(u, 4);
    return _ret(u, '🚨 Era uma operação anticorrupção! Foste detido/a: 4 h de cadeia.', 'mau');
  end if;
  raise exception 'Ação desconhecida.';
end $function$
;

CREATE OR REPLACE FUNCTION public.por_fora_de_casa(p_dono uuid, p_visitante uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  IF NOT (v_uid = p_dono OR EXISTS (SELECT 1 FROM jogadores WHERE id = v_uid AND lar = p_dono::text)) THEN RAISE EXCEPTION 'Só quem mora na casa pode pôr alguém na rua.'; END IF;
  RETURN jsonb_build_object('ok', true);
END $function$
;

CREATE OR REPLACE FUNCTION public.preparar_bebe(p_id bigint, p_nome text, p_pele integer, p_cabelo integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE f filhos%rowtype; ap jsonb;
BEGIN
  f := public._filho_meu(p_id);
  IF f.nascido_em <= now() THEN RAISE EXCEPTION 'O bebé já nasceu.'; END IF;
  ap := coalesce(f.aparencia, '{}'::jsonb);
  IF p_pele IS NOT NULL THEN ap := ap || jsonb_build_object('pele', greatest(0, least(5, p_pele))); END IF;
  IF p_cabelo IS NOT NULL THEN ap := ap || jsonb_build_object('corCabelo', greatest(0, least(5, p_cabelo))); END IF;
  IF p_nome IS NOT NULL AND NOT f.nome_mudado THEN
    IF char_length(btrim(p_nome)) < 2 THEN RAISE EXCEPTION 'Escreve um nome.'; END IF;
    UPDATE filhos SET nome = left(btrim(p_nome), 20), nome_mudado = true, aparencia = ap WHERE id = p_id;
  ELSE UPDATE filhos SET aparencia = ap WHERE id = p_id; END IF;
  RETURN jsonb_build_object('ok', true, 'msg', '🎨 Guardado!', 'tipo', 'bom');
END $function$
;

CREATE OR REPLACE FUNCTION public.processar(p_reu uuid, p_motivo text, p_valor bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); me jogadores%rowtype; r jogadores%rowtype; hoje date := public.sorte_agora()::date; pago bigint;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  IF u = p_reu THEN RAISE EXCEPTION 'Não te podes processar a ti próprio/a.'; END IF;
  SELECT * INTO me FROM jogadores WHERE id = u FOR UPDATE; SELECT * INTO r FROM jogadores WHERE id = p_reu FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Jogador não encontrado.'; END IF;
  IF r.criado_em > now() - interval '3 days' THEN RAISE EXCEPTION 'Jogador/a novo/a: protegido/a nos primeiros 3 dias.'; END IF;
  IF p_valor IS NULL OR p_valor < 1 THEN RAISE EXCEPTION 'Escolhe o valor da indemnização.'; END IF;
  IF me.kumbu < 71 THEN RAISE EXCEPTION 'Não tens dinheiro suficiente para as custas do tribunal (71 MT).'; END IF;
  IF EXISTS (SELECT 1 FROM interacoes WHERE de = u AND para = p_reu AND acao = 'processo' AND dia = hoje) THEN RAISE EXCEPTION 'Já processaste esta pessoa hoje.'; END IF;
  INSERT INTO interacoes (de, para, acao, dia) VALUES (u, p_reu, 'processo', hoje);
  UPDATE jogadores SET kumbu = kumbu - 71 WHERE id = u;
  IF random() < 0.5 THEN
    pago := least(p_valor, least(r.kumbu / 5, 3600));
    UPDATE jogadores SET kumbu = kumbu - pago WHERE id = p_reu; UPDATE jogadores SET kumbu = kumbu + pago WHERE id = u RETURNING * INTO me;
    PERFORM public._notificar(p_reu, 'mau', '⚖️ ' || me.nome || ' ganhou um processo contra ti: pagaste ' || pago || ' MT.');
    RETURN jsonb_build_object('ok', true, 'msg', '⚖️ Ganhaste o processo! Recebeste ' || pago || ' MT.', 'tipo', 'bom', 'jogador', to_jsonb(me));
  END IF;
  SELECT * INTO me FROM jogadores WHERE id = u;
  PERFORM public._notificar(p_reu, 'info', '⚖️ ' || me.nome || ' processou-te, mas o tribunal deu-te razão.');
  RETURN jsonb_build_object('ok', true, 'msg', '⚖️ Perdeste o processo. Ficaste só com as custas pagas.', 'tipo', 'mau', 'jogador', to_jsonb(me));
END $function$
;

CREATE OR REPLACE FUNCTION public.protecao_visto()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN jsonb_build_object('ok', true);
END; $function$
;

CREATE OR REPLACE FUNCTION public.prov_estado()
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
AS $function$
  select jsonb_build_object('ok',true);
$function$
;

CREATE OR REPLACE FUNCTION public.prov_medidas_lista()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  lista jsonb;
BEGIN
  SELECT jsonb_agg(jsonb_build_object(
    'id',        m.id,
    'nome',      m.nome,
    'descricao', m.descricao,
    'imagem',    m.imagem,
    'ordem',     m.ordem
  ) ORDER BY m.ordem ASC) INTO lista
  FROM municipios m;

  RETURN jsonb_build_object(
    'municipios', COALESCE(lista, '[]'::jsonb)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.publicar(p_texto text, p_foto text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); j jogadores%rowtype; t text := btrim(coalesce(p_texto,'')); v_viral boolean := false; v_ganho int; m text[]; tem_foto boolean; p_vir numeric; b_vir int;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  SELECT * INTO j FROM jogadores WHERE id = u FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ainda não tens personagem.'; END IF;
  IF t = '' THEN RAISE EXCEPTION 'Escreve alguma coisa.'; END IF;
  IF EXISTS (SELECT 1 FROM posts WHERE autor = u AND criado_em > now() - interval '10 seconds') THEN RAISE EXCEPTION 'Calma! Espera uns segundos antes de publicares outra vez.'; END IF;
  m := coalesce(j.tel_melhorias, '{}'); tem_foto := p_foto IS NOT NULL AND p_foto <> '';
  v_ganho := CASE WHEN tem_foto THEN 2 ELSE 1 END;
  IF 'sim' = ANY(m) THEN v_ganho := v_ganho + 1; END IF;
  IF 'sim2' = ANY(m) THEN v_ganho := v_ganho + 1; END IF;
  IF 'sim3' = ANY(m) THEN v_ganho := v_ganho + 1; END IF;
  IF 'memoria' = ANY(m) AND tem_foto THEN v_ganho := v_ganho + 1; END IF;
  p_vir := 0.1; b_vir := 50;
  IF 'camara' = ANY(m) THEN p_vir := 0.18; b_vir := 80; END IF;
  IF j.fas >= 14 AND random() < p_vir THEN v_viral := true; v_ganho := v_ganho + b_vir; END IF;
  INSERT INTO posts (autor, texto, foto, bairro, npc, viral)
  VALUES (u, left(t, 220), NULLIF(p_foto,''), j.bairro, floor(j.fas * 0.15 * random())::int, v_viral);
  UPDATE jogadores SET fas = fas + v_ganho WHERE id = u RETURNING * INTO j;
  RETURN jsonb_build_object('ok', true, 'msg', CASE WHEN v_viral THEN '🔥 O teu post ficou viral! +' || v_ganho || ' fãs' ELSE '📢 Publicado! +' || v_ganho || ' fã' || CASE WHEN v_ganho > 1 THEN 's' ELSE '' END END, 'tipo', 'bom', 'jogador', to_jsonb(j));
END $function$
;

CREATE OR REPLACE FUNCTION public.pulso(p_expo jsonb DEFAULT NULL::jsonb, p_vistas jsonb DEFAULT NULL::jsonb, p_sala boolean DEFAULT false, p_estado boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_uid uuid := auth.uid(); v_out jsonb; v_av jsonb;
begin
  if v_uid is null then return null; end if;
  begin perform public.sorte_processar(); exception when others then null; end;
  begin perform public.energia_regenerar(v_uid); exception when others then null; end;
  begin perform public.fome_descer(v_uid); exception when others then null; end;
  begin perform public.saude_por_fome(v_uid); exception when others then null; end;
  begin perform public.casa_renda_processar(v_uid); exception when others then null; end;
  update public.jogadores set visto_em = now() where id = v_uid;
  with ler as (
    update public.notificacoes set lida = true
     where jogador_id = v_uid and not lida and tipo in ('bom', 'mau', 'info') and criado_em > now() - interval '2 days'
    returning texto, tipo, criado_em)
  select jsonb_agg(jsonb_build_object('texto', texto, 'tipo', tipo) order by criado_em) into v_av from ler;
  v_out := jsonb_build_object('manut', null, 'sessao', (select sessao from public.jogadores where id = v_uid),
                              'sms', (select jsonb_build_object('n', count(*), 'u', max(criado_em)) from public.sms where jogador_id = v_uid and estado = 'novo'),
                              'dm', (select count(*) from public.dms where para = v_uid and lida = false),
                              'dil', null, 'vb', null, 'fof', '[]'::jsonb);
  if v_av is not null then v_out := v_out || jsonb_build_object('avisos', v_av); end if;
  if coalesce(p_estado, true) or v_av is not null then v_out := v_out || jsonb_build_object('jogador', public.jogador_json(v_uid)); end if;
  return v_out;
end $function$
;

CREATE OR REPLACE FUNCTION public.queixa_roubo(p_roubo text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
AS $function$
  select public.queixar(p_roubo) $function$
;

CREATE OR REPLACE FUNCTION public.queixar(p_crime text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare u uuid := auth.uid(); c crimes%rowtype; a jogadores%rowtype;
begin
  select * into c from crimes where id::text = p_crime;
  if not found then raise exception 'Esse crime não existe.'; end if;
  if c.vitima is distinct from u then raise exception 'Só a vítima pode fazer queixa.'; end if;
  if c.queixa then raise exception 'Já fizeste queixa.'; end if;
  if c.criado_em < now() - interval '3 days' then raise exception 'Já passou muito tempo: o caso foi arquivado.'; end if;
  update crimes set queixa = true where id = c.id;
  select * into a from jogadores where id = c.autor for update;
  update jogadores set procurado = least(100, procurado + 25), procurado_em = now() where id = c.autor;
  perform _notificar(c.autor, 'mau', '🚨 Fizeram queixa de ti: a polícia anda à tua procura.');
  if random() < 0.35 and coalesce(a.kumbu,0) >= c.valor then
    update jogadores set kumbu = kumbu - c.valor where id = c.autor;
    update jogadores set kumbu = kumbu + c.valor where id = u;
    update crimes set resolvido = true where id = c.id;
    return _ret(u, '🚓 A polícia apanhou o ladrão e devolveu-te ' || c.valor || ' MT.', 'bom');
  end if;
  return _ret(u, '📋 Queixa registada. A polícia vai investigar.', 'bom');
end $function$
;

CREATE OR REPLACE FUNCTION public.ranking()
 RETURNS TABLE(posicao bigint, jogador_id uuid, nome text, kumbu bigint, bairro text)
 LANGUAGE sql
 SECURITY DEFINER
AS $function$
  SELECT ROW_NUMBER() OVER (ORDER BY j.kumbu DESC) AS posicao,
    j.id, j.nome, j.kumbu, j.bairro
  FROM jogadores j
  ORDER BY j.kumbu DESC
  LIMIT 100;
$function$
;

CREATE OR REPLACE FUNCTION public.ranking_ricos()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 select coalesce(jsonb_agg(x order by (x->>'patrimonio')::bigint desc), '[]'::jsonb) from (
  select jsonb_build_object('id', j.id, 'nome', j.nome, 'bairro', j.bairro, 'classe', j.classe, 'emprego', j.emprego, 'aparencia', j.aparencia,
    'nascido_em', j.nascido_em, 'criado_em', j.criado_em, 'idade_base', j.idade_base,
    'imoveis', (select count(*) from propriedades p where p.dono = j.id),
    'patrimonio', coalesce(j.kumbu,0) + coalesce(j.poupanca,0) + coalesce((select sum(coalesce(p.preco_venda,0)) from propriedades p where p.dono = j.id),0) - coalesce(j.divida,0)) x
  from jogadores j where coalesce(j.suspensao::text,'') in ('','null','false') and not coalesce(j.esconder_ricos,false)
  order by (coalesce(j.kumbu,0) + coalesce(j.poupanca,0) - coalesce(j.divida,0)) desc limit 30) s $function$
;

CREATE OR REPLACE FUNCTION public.raspadinha()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  uid_me   uuid := auth.uid();
  j        jogadores%rowtype;
  preco    bigint := 36;
  r        numeric := random();
  v_premio bigint := 0;
  v_msg    text;
BEGIN
  IF uid_me IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  SELECT * INTO j FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ainda não tens personagem.'; END IF;
  IF j.comprou_kz THEN RAISE EXCEPTION 'Os jogos a dinheiro estão fechados para ti.'; END IF;

  UPDATE jogadores SET kumbu = kumbu - preco WHERE id = uid_me AND kumbu >= preco;
  IF NOT FOUND THEN RAISE EXCEPTION 'Não tens dinheiro: a raspadinha custa % MT.', preco; END IF;

  -- probabilidades: 7.100 (1 em 100 mil) · 3.600 (1 em 10 mil) · 710 (0,15%) · 180 (2%) · 71 (6%) · 36 (34%) · nada (57,8%)
  IF    r < 0.00001 THEN v_premio := 7100; v_msg := '🎉 JACKPOT! Ganhaste 7.100 MT!';
  ELSIF r < 0.00011 THEN v_premio := 3600;  v_msg := '🎉 Prémio enorme! Ganhaste 3.600 MT!';
  ELSIF r < 0.00161 THEN v_premio := 710;  v_msg := '💰 Sorte grande! Ganhaste 710 MT!';
  ELSIF r < 0.02161 THEN v_premio := 180;   v_msg := '😊 Ganhaste 180 MT!';
  ELSIF r < 0.08161 THEN v_premio := 71;   v_msg := '👍 Ganhaste 71 MT!';
  ELSIF r < 0.42161 THEN v_premio := 36;    v_msg := '🙂 Ganhaste o teu dinheiro de volta!';
  ELSE v_msg := '😔 Desta vez não foi. Tenta outra vez!';
  END IF;

  IF v_premio > 0 THEN UPDATE jogadores SET kumbu = kumbu + v_premio WHERE id = uid_me; END IF;

  INSERT INTO bilhetes (jogador_id, tipo, valor, premio, ganhou) VALUES (uid_me, 'raspadinha', preco, v_premio, v_premio > 0);

  RETURN jsonb_build_object('ok', true, 'premio', v_premio, 'msg', v_msg,
    'tipo', CASE WHEN v_premio > 0 THEN 'bom' ELSE 'neutro' END,
    'jogador', (SELECT to_jsonb(jj) FROM jogadores jj WHERE id = uid_me));
END $function$
;

CREATE OR REPLACE FUNCTION public.reagir(p_pub_id uuid, p_tipo text DEFAULT 'gosto'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  autor  uuid;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  SELECT autor_id INTO autor FROM publicacoes WHERE id = p_pub_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'publicacao_nao_encontrada'); END IF;
  INSERT INTO reacoes (publicacao_id, jogador_id, tipo)
  VALUES (p_pub_id, uid_me, p_tipo)
  ON CONFLICT (publicacao_id, jogador_id) DO UPDATE SET tipo = EXCLUDED.tipo;
  IF autor <> uid_me THEN
    INSERT INTO notificacoes (jogador_id, tipo, texto, origem_id, referencia)
    VALUES (autor, 'reacao', jj.nome || ' reagiu à tua publicação.', uid_me, p_pub_id);
  END IF;
  RETURN jsonb_build_object('ok', true, 'msg', '👍 Reação registada!', 'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.receber_encomendas()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype; e record; nomes text := ''; n int := 0;
begin
  if auth.uid() is null then return '{}'::jsonb; end if;
  select * into j from jogadores where id = auth.uid() for update;
  if not found then return '{}'::jsonb; end if;
  for e in select en.id, en.item, i.nome from encomendas en join itens i on i.id = en.item where en.jogador_id = j.id and not en.entregue and en.criado_em <= now() - interval '2 days' loop
    update jogadores set itens = case when e.item = any(coalesce(itens,'{}')) then itens else array_append(coalesce(itens,'{}'), e.item) end where id = j.id;
    update encomendas set entregue = true where id = e.id;
    nomes := nomes || case when n > 0 then ', ' else '' end || e.nome; n := n + 1;
  end loop;
  if n = 0 then return '{}'::jsonb; end if;
  return public._ret(j.id, '🚚 Chegou a tua encomenda: ' || nomes || '!');
end $function$
;

CREATE OR REPLACE FUNCTION public.reclamar_sessao(p_sessao text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null then return; end if;
  update public.jogadores set sessao = left(p_sessao, 100) where id = auth.uid();
end $function$
;

CREATE OR REPLACE FUNCTION public.recolher(p_tipo text, p_i integer DEFAULT NULL::integer, p_id text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); e obj_estado%rowtype; dados jsonb; kz bigint := 0; rep int := 0; hum int := 0; me jogadores%rowtype; x jsonb; msg text; cr jsonb; ouro_x int := 0;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  e := public._obj_est(u); dados := public._obj_dados(u);
  IF p_tipo = 'tarefa' THEN
    IF p_i IS NULL OR p_i < 0 OR p_i >= jsonb_array_length(dados->'hoje'->'lista') THEN RAISE EXCEPTION 'Tarefa inválida.'; END IF;
    x := dados->'hoje'->'lista'->p_i;
    IF (x->>'feito')::int < (x->>'n')::int THEN RAISE EXCEPTION 'Ainda não cumpriste esta tarefa.'; END IF;
    IF p_i = ANY (e.rec) THEN RAISE EXCEPTION 'Já recolheste este prémio.'; END IF;
    UPDATE obj_estado SET rec = rec || p_i WHERE jogador_id = u; kz := 110; hum := 5; msg := '⭐ Tarefa cumprida: +110 MT.'; IF coalesce(array_length(e.rec,1),0) + 1 >= 3 THEN cr := public._diario_credita(u); kz := kz + coalesce((cr->>'kz')::bigint,0); ouro_x := coalesce((cr->>'ouro')::int,0); msg := msg || ' ' || coalesce(cr->>'msg',''); END IF;
  ELSIF p_tipo = 'bonus' THEN
    IF e.bonus THEN RAISE EXCEPTION 'Já recolheste o bónus.'; END IF;
    IF coalesce(array_length(e.rec,1),0) < 3 THEN RAISE EXCEPTION 'Recolhe primeiro as três tarefas.'; END IF;
    UPDATE obj_estado SET bonus = true WHERE jogador_id = u; kz := 360; rep := 1; msg := '🌟 Dia completo: +360 MT e +1 reputação!';
  ELSIF p_tipo = 'marco' THEN
    IF e.ambicao IS NULL THEN RAISE EXCEPTION 'Escolhe uma ambição.'; END IF;
    SELECT m INTO x FROM jsonb_array_elements(dados->'marcos') m WHERE (m->>'i')::int = p_i;
    IF x IS NULL THEN RAISE EXCEPTION 'Marco inválido.'; END IF;
    IF NOT (x->>'feito')::boolean THEN RAISE EXCEPTION 'Marco ainda não cumprido.'; END IF;
    IF (x->>'recolhido')::boolean THEN RAISE EXCEPTION 'Já recolheste este marco.'; END IF;
    UPDATE obj_estado SET marcos_rec = marcos_rec || (e.ambicao || ':' || p_i) WHERE jogador_id = u; kz := (x->>'premio')::bigint; msg := '🏁 Marco cumprido: +' || kz || ' MT!';
  ELSIF p_tipo = 'conquista' THEN
    SELECT c INTO x FROM jsonb_array_elements(dados->'conquistas') c WHERE c->>'id' = p_id;
    IF x IS NULL THEN RAISE EXCEPTION 'Conquista inválida.'; END IF;
    IF NOT (x->>'tem')::boolean THEN RAISE EXCEPTION 'Ainda não conseguiste esta conquista.'; END IF;
    IF (x->>'recolhida')::boolean THEN RAISE EXCEPTION 'Já recolheste esta conquista.'; END IF;
    UPDATE obj_estado SET conq_rec = conq_rec || p_id WHERE jogador_id = u; kz := 210; msg := '🏆 Conquista: ' || (x->>'nome') || ' (+210 MT)!';
  ELSE RAISE EXCEPTION 'Tipo inválido.'; END IF;
  UPDATE jogadores SET ouro = coalesce(jogadores.ouro,0) + ouro_x, kumbu = kumbu + kz, reputacao = coalesce(reputacao,0) + rep, humor = least(100, coalesce(humor,0) + hum) WHERE id = u RETURNING * INTO me;
  RETURN jsonb_build_object('ok', true, 'msg', msg, 'tipo', 'bom', 'jogador', to_jsonb(me));
END $function$
;

CREATE OR REPLACE FUNCTION public.recolher_moveis()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype; aqui text; n int;
begin
  select * into j from jogadores where id = auth.uid();
  aqui := case when j.propriedade is not null then 'p:' || j.propriedade else 'r:' || j.id || ':' || j.casa end;
  update mobilia set x = null, y = null, rot = 0, andar = 0, propriedade = null, lar_de = null, lugar = null where dono = j.id and x is not null and lugar is not null and lugar <> aqui;
  get diagnostics n = row_count;
  return jsonb_build_object('ok', true, 'msg', '📦 ' || n || ' móveis trazidos para o armazém.', 'tipo', 'neutro', 'jogador', to_jsonb(j));
end $function$
;

CREATE OR REPLACE FUNCTION public.recorrer_suspensao(p_motivo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN jsonb_build_object('ok', true, 'msg', 'Recurso enviado. Será analisado em 48h.');
END; $function$
;

CREATE OR REPLACE FUNCTION public.reformar()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me       uuid := auth.uid();
  jj           jogadores%rowtype;
  salario_base bigint := 360;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  IF jj.emprego IS NULL AND jj.empresa_id IS NULL THEN
    RETURN jsonb_build_object('erro', 'sem_emprego');
  END IF;
  UPDATE jogadores
  SET pensao = salario_base,
      emprego = NULL,
      cargo_nivel = NULL,
      empresa_id = NULL
  WHERE id = uid_me;
  DELETE FROM empregados WHERE jogador_id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '🏖️ Reformado/a! Pensão: ' || salario_base || ' MT/dia.', 'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.regar()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  novo_estado text;
  msg text;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  IF jj.planta_estado IS NULL OR jj.planta_estado = 'colhida' THEN
    RETURN jsonb_build_object('erro', 'sem_planta');
  END IF;
  IF jj.planta_estado = 'pronto' THEN
    RETURN jsonb_build_object('erro', 'ja_pronta', 'msg', 'A planta já está pronta para colher!');
  END IF;
  IF jj.planta_estado = 'regada' THEN
    -- Verifica se já passaram 2h desde que regou (planta_em foi atualizado ao regar)
    IF now() - jj.planta_em < interval '2 hours' THEN
      RETURN jsonb_build_object('erro', 'ainda_a_crescer', 'msg', 'A planta ainda está a crescer. Volta daqui a pouco!');
    END IF;
    novo_estado := 'pronto';
    msg := '🌾 Planta pronta para colher!';
    UPDATE jogadores SET planta_estado = novo_estado WHERE id = uid_me;
  ELSE
    -- estado = 'crescendo': precisa 2h desde plantio
    IF now() - jj.planta_em < interval '2 hours' THEN
      RETURN jsonb_build_object('erro', 'muito_cedo', 'msg', 'Planta ainda muito nova. Volta em 2h após plantar!');
    END IF;
    novo_estado := 'regada';
    msg := '💧 Regaste! Volta em 2h para colher.';
    UPDATE jogadores SET planta_estado = novo_estado, planta_em = now() WHERE id = uid_me;
  END IF;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', msg, 'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.registar_dispositivo(p_disp text, p_ua text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null or p_disp is null then return; end if;
  insert into public.dispositivos (disp, jogador_id) values (left(p_disp, 100), auth.uid()) on conflict do nothing;
end $function$
;

CREATE OR REPLACE FUNCTION public.registar_erro(p_msg text, p_origem text DEFAULT NULL::text, p_pilha text DEFAULT NULL::text, p_ua text DEFAULT NULL::text, p_url text DEFAULT NULL::text, p_versao text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  insert into public.erros (msg, origem, pilha, ua, url, versao, jogador_id)
  values (left(p_msg, 500), left(p_origem, 300), left(p_pilha, 3000), left(p_ua, 300), left(p_url, 300), left(p_versao, 50), auth.uid());
end $function$
;

CREATE OR REPLACE FUNCTION public.registar_exposicao(p_tipo text, p_ref text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN jsonb_build_object('ok', true);
END; $function$
;

CREATE OR REPLACE FUNCTION public.registar_toque(p_zona text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN jsonb_build_object('ok', true);
END; $function$
;

CREATE OR REPLACE FUNCTION public.registo_criminal_de(p_id uuid)
 RETURNS TABLE(id uuid, tipo text, valor bigint, vitima uuid, resolvido boolean, criado_em timestamp with time zone)
 LANGUAGE sql
 SECURITY DEFINER
AS $function$
  SELECT c.id, c.tipo, c.valor, c.vitima, c.resolvido, c.criado_em
  FROM crimes c
  WHERE c.autor = p_id
  ORDER BY c.criado_em DESC
  LIMIT 50;
$function$
;

CREATE OR REPLACE FUNCTION public.relaxar(p_tipo text, p_estrelas integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype; est int := greatest(0, least(3, coalesce(p_estrelas, 0))); custo int; en int; ds int; dh int := 6; dfo int := 0; dsa int := 0; msg text;
begin
  select * into j from jogadores where id = auth.uid() for update;
  if not found then raise exception 'Ainda não tens personagem'; end if;
  if j.bairro <> 'sommerschield' then raise exception 'O Spa Zen fica na Sommerschield.'; end if;
  if p_tipo = 'meditar' then custo := 36; en := 3; ds := 15 + est * 5; msg := '🧘 Meditação guiada';
  elsif p_tipo = 'yoga' then custo := 110; en := 10; ds := 20 + est * 5; dfo := 2; msg := '🤸 Aula de yoga';
  elsif p_tipo = 'sauna' then custo := 210; en := 5; ds := 30; dsa := 2; msg := '🧖 Sauna';
  elsif p_tipo = 'massagem' then custo := 430; en := -10; ds := 45; dh := 10; msg := '💆 Massagem de pedras quentes';
  else raise exception 'Esse tratamento não existe.'; end if;
  if coalesce(j.kumbu, 0) < custo then raise exception 'Custa % MT e só tens % MT de mula.', custo, coalesce(j.kumbu, 0); end if;
  if en > 0 and coalesce(j.energia, 0) < en then raise exception 'Estás sem energia (precisas de %).', en; end if;
  update jogadores set kumbu = kumbu - custo, energia = least(coalesce(energia_max, 100), greatest(0, coalesce(energia, 0) - en)),
    stress = greatest(0, coalesce(stress, 0) - ds), felicidade = least(100, coalesce(felicidade, 0) + dh), humor = least(100, coalesce(humor, 0) + dh),
    forma = least(100, coalesce(forma, 0) + dfo), saude = least(100, coalesce(saude, 0) + dsa) where id = j.id;
  return public._ret(j.id, msg || ': stress −' || ds || ', humor +' || dh || ' (−' || custo || ' MT)');
end $function$
;

CREATE OR REPLACE FUNCTION public.responder_pedido(p_id uuid, p_aceitar boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); ped pedidos%rowtype; me jogadores%rowtype; de_j jogadores%rowtype; rid uuid; msg text; extra jsonb := '{}'::jsonb;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  SELECT * INTO ped FROM pedidos WHERE id = p_id AND para = u AND estado = 'pendente' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Esse pedido já não existe.'; END IF;
  SELECT * INTO me FROM jogadores WHERE id = u;
  SELECT * INTO de_j FROM jogadores WHERE id = ped.de FOR UPDATE;
  IF NOT p_aceitar THEN
    UPDATE pedidos SET estado = 'recusado' WHERE id = p_id;
    PERFORM public._notificar(ped.de, 'mau', '😕 ' || me.nome || ' recusou o teu pedido.');
    RETURN jsonb_build_object('ok', true, 'msg', 'Pedido recusado.', 'tipo', 'neutro');
  END IF;
  IF public._bloqueados(u, ped.de) THEN RAISE EXCEPTION 'Não podes aceitar este pedido.'; END IF;
  rid := public._rel_garantir(u, ped.de);
  IF ped.tipo = 'amizade' THEN
    UPDATE relacoes SET nivel = greatest(nivel, 40) WHERE id = rid; msg := '🤝 Agora és amigo/a de ' || de_j.nome || '!';
  ELSIF ped.tipo = 'namoro' THEN
    UPDATE relacoes SET romance = 'namoro', fase = NULL, nivel = greatest(nivel, 50) WHERE id = rid;
    UPDATE jogadores SET namorado = CASE WHEN id = u THEN ped.de ELSE u END WHERE id IN (u, ped.de);
    msg := '💕 Agora namoras com ' || de_j.nome || '!';
  ELSIF ped.tipo = 'noivado' THEN
    IF de_j.kumbu < 3200 THEN UPDATE pedidos SET estado = 'recusado' WHERE id = p_id; RAISE EXCEPTION '% já não tem dinheiro para o anel.', de_j.nome; END IF;
    UPDATE jogadores SET kumbu = kumbu - 3200 WHERE id = ped.de;
    UPDATE relacoes SET fase = 'noivos' WHERE id = rid; msg := '💍 Estão noivos!';
  ELSIF ped.tipo = 'casamento' THEN
    IF de_j.kumbu < 7100 THEN UPDATE pedidos SET estado = 'recusado' WHERE id = p_id; RAISE EXCEPTION '% já não tem dinheiro para o alambamento.', de_j.nome; END IF;
    UPDATE jogadores SET kumbu = kumbu - 7100 WHERE id = ped.de;
    UPDATE relacoes SET romance = 'casados', fase = NULL, casados_em = now(), nivel = greatest(nivel, 70) WHERE id = rid;
    UPDATE jogadores SET casado_com = CASE WHEN id = u THEN ped.de ELSE u END, par = CASE WHEN id = u THEN ped.de ELSE u END, casado_em = now(), estado_civil = 'casado' WHERE id IN (u, ped.de);
    msg := '💍 Casaste com ' || de_j.nome || '! Parabéns!';
  ELSIF ped.tipo = 'familia' THEN
    UPDATE relacoes SET familia = coalesce(ped.grau, 'irmaos'), familia_de = CASE WHEN coalesce(ped.grau,'') IN ('tio','padrinho','pai','avo') THEN ped.de ELSE NULL END, nivel = greatest(nivel, 60) WHERE id = rid;
    msg := '👨‍👩‍👧 Agora és da família de ' || de_j.nome || '!';
  ELSIF ped.tipo = 'visita' THEN
    msg := '🏡 Vais visitar ' || de_j.nome || '.';
    extra := jsonb_build_object('visita', jsonb_build_object('id', de_j.id, 'nome', de_j.nome, 'casa', de_j.casa, 'parede', de_j.parede, 'chao', de_j.chao, 'bairro', de_j.bairro, 'lar', de_j.lar, 'casa_aberta', de_j.casa_aberta, 'aparencia', de_j.aparencia));
  ELSIF ped.tipo = 'filho' THEN
    IF coalesce((SELECT romance FROM relacoes WHERE id = rid), '') NOT IN ('namoro','casados') THEN RAISE EXCEPTION 'Já não são um casal.'; END IF;
    INSERT INTO filhos (nome, sexo, p1, p2, g1, g2, bairro, nascido_em, criado_em, aparencia)
      VALUES (coalesce(nullif(btrim(ped.grau), ''), 'Bebé'), CASE WHEN random() < .5 THEN 'menino' ELSE 'menina' END, ped.de, u, de_j.geracao, me.geracao, de_j.bairro, now() + interval '5 days', now(),
        jsonb_build_object('pele', CASE WHEN random() < .5 THEN coalesce((de_j.aparencia->>'pele')::int, 2) ELSE coalesce((me.aparencia->>'pele')::int, 2) END, 'corCabelo', floor(random()*3)::int));
    msg := '👶 Vão ter um bebé! Nasce daqui a 5 dias.';
  ELSIF ped.tipo IN ('saida','encontro') THEN
    PERFORM public._efeito_saida(ped.de, u, ped.tipo);
    msg := CASE WHEN ped.tipo = 'encontro' THEN '🌹 Tiveram um encontro lindo com ' ELSE '🎉 Saíram juntos com ' END || de_j.nome || '!';
  ELSE
    msg := '✅ Pedido aceite!';
  END IF;
  UPDATE pedidos SET estado = 'aceite' WHERE id = p_id;
  PERFORM public._notificar(ped.de, 'bom', '✅ ' || me.nome || ' aceitou o teu pedido.');
  SELECT * INTO me FROM jogadores WHERE id = u;
  RETURN jsonb_build_object('ok', true, 'msg', msg, 'tipo', 'bom', 'jogador', to_jsonb(me)) || extra;
END $function$
;

CREATE OR REPLACE FUNCTION public.responder_regresso(p_aceitar boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN jsonb_build_object('ok', true);
END; $function$
;

CREATE OR REPLACE FUNCTION public.responder_sms(p_id uuid, p_acao text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare u uuid := auth.uid(); s sms%rowtype; autor uuid;
begin
  select * into s from sms where id = p_id and jogador_id = u for update;
  if not found then raise exception 'Mensagem não encontrada.'; end if;
  if s.estado <> 'novo' then raise exception 'Já respondeste a esta mensagem.'; end if;
  select b.autor into autor from sms_burlas b where b.sms_id = s.id;
  if p_acao = 'pagar' then
    perform _pagar(u, s.valor);
    update sms set estado = 'pago', lido = true where id = s.id;
    if autor is not null then
      update jogadores set kumbu = kumbu + s.valor where id = autor;
      insert into crimes (autor, vitima, tipo, valor, bairro, grav, resolvido) values (autor, u, 'burla', s.valor, (select bairro from jogadores where id = u), 1, false);
      perform _notificar(autor, 'bom', '📲 Alguém caiu na tua burla: +' || s.valor || ' MT!');
    end if;
    return _ret(u, '💸 Enviaste ' || s.valor || ' MT. Era uma burla? Podes fazer queixa na app Justiça.', 'mau');
  elsif p_acao = 'ignorar' then
    update sms set estado = 'ignorado', lido = true where id = s.id;
    return _ret(u, '🗑️ Mensagem apagada. Boa decisão!', 'bom');
  elsif p_acao = 'denunciar' then
    update sms set estado = 'denunciado', lido = true where id = s.id;
    update jogadores set reputacao = least(100, reputacao + 1) where id = u;
    if autor is not null then
      update jogadores set procurado = least(100, procurado + 20), procurado_em = now() where id = autor;
      perform _notificar(autor, 'mau', '🚨 Denunciaram a tua burla por SMS: a polícia está atenta.');
      if random() < 0.3 then
        update jogadores set detencao = jsonb_build_object('desde', now(), 'nome', 'Burla por SMS', 'grav', 1) where id = autor and detencao is null and (preso_ate is null or preso_ate <= now());
      end if;
    end if;
    return _ret(u, '🚩 Denunciaste a burla. +1 reputação.', 'bom');
  end if;
  raise exception 'Ação desconhecida.';
end $function$
;

CREATE OR REPLACE FUNCTION public.rezar()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype;
begin
  select * into j from jogadores where id = auth.uid() for update;
  if not found then raise exception 'Ainda não tens personagem'; end if;
  if j.rezou_em is not null and now() - j.rezou_em < interval '6 hours' then raise exception 'Já foste ao culto há pouco. Volta daqui a umas horas.'; end if;
  if coalesce(j.energia,0) < 5 then raise exception 'Estás sem energia.'; end if;
  update jogadores set rezou_em = now(), energia = energia - 5, stress = greatest(0, coalesce(stress,0) - 20), solidao = greatest(0, coalesce(solidao,0) - 15), felicidade = least(100, coalesce(felicidade,0) + 6) where id = j.id;
  return public._ret(j.id, '🙏 Rezaste e cantaste com o coro. Stress −20, solidão −15.');
end $function$
;

CREATE OR REPLACE FUNCTION public.risco_crimes()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
declare j jogadores%rowtype; m municipios%rowtype; hora int := extract(hour from (now() at time zone 'Africa/Maputo'))::int; r jsonb := '{}'; t text; b numeric;
begin
  select * into j from jogadores where id = auth.uid();
  select * into m from municipios where id = public._mun(auth.uid());
  foreach t in array array['carteira','burla','assalto','contrabando'] loop
    b := case t when 'carteira' then 15 when 'burla' then 10 when 'assalto' then 25 else 22 end;
    b := b + (coalesce(m.policia,50)-50)/5.0 + case when hora >= 22 or hora < 5 then -5 else 0 end + coalesce(j.procurado,0)/8.0;
    r := r || jsonb_build_object(t, round(greatest(3, least(85, b))));
  end loop;
  return jsonb_build_object('risco', r, 'noite', hora >= 22 or hora < 5, 'policia', coalesce(m.policia,50));
end $function$
;

CREATE OR REPLACE FUNCTION public.roubar_jogador(p_vitima uuid, p_valor bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); me jogadores%rowtype; v jogadores%rowtype; hoje date := public.sorte_agora()::date; teto bigint; ganho bigint;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  IF u = p_vitima THEN RAISE EXCEPTION 'Não podes roubar-te a ti próprio/a.'; END IF;
  SELECT * INTO me FROM jogadores WHERE id = u FOR UPDATE; SELECT * INTO v FROM jogadores WHERE id = p_vitima FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Jogador não encontrado.'; END IF;
  IF v.bairro IS DISTINCT FROM me.bairro THEN RAISE EXCEPTION 'A pessoa não está no teu bairro.'; END IF;
  IF v.criado_em > now() - interval '3 days' THEN RAISE EXCEPTION 'Jogador/a novo/a: protegido/a nos primeiros 3 dias.'; END IF;
  IF v.protecao_ate IS NOT NULL AND v.protecao_ate > now() THEN RAISE EXCEPTION '% está protegido/a.', v.nome; END IF;
  IF public._bloqueados(u, p_vitima) THEN RAISE EXCEPTION 'Não podes fazer isso.'; END IF;
  IF EXISTS (SELECT 1 FROM interacoes WHERE de = u AND para = p_vitima AND acao = 'roubo' AND dia = hoje) THEN RAISE EXCEPTION 'Já tentaste roubar esta pessoa hoje.'; END IF;
  teto := greatest(0, least(v.kumbu / 10, 1400)); IF teto < 1 THEN RAISE EXCEPTION '% não tem nada que valha a pena roubar.', v.nome; END IF;
  ganho := least(greatest(coalesce(p_valor, teto), 1), teto);
  INSERT INTO interacoes (de, para, acao, dia) VALUES (u, p_vitima, 'roubo', hoje);
  IF random() < 0.45 THEN
    UPDATE jogadores SET kumbu = kumbu - ganho WHERE id = p_vitima; UPDATE jogadores SET kumbu = kumbu + ganho, reputacao = greatest(0, reputacao - 3) WHERE id = u RETURNING * INTO me;
    PERFORM public._notificar(p_vitima, 'mau', '🦹 Alguém te roubou ' || ganho || ' MT!');
    RETURN jsonb_build_object('ok', true, 'msg', '🦹 Roubaste ' || ganho || ' MT a ' || v.nome || '.', 'tipo', 'bom', 'jogador', to_jsonb(me));
  END IF;
  UPDATE jogadores SET kumbu = greatest(0, kumbu - least(140, kumbu)), reputacao = greatest(0, reputacao - 5) WHERE id = u RETURNING * INTO me;
  PERFORM public._notificar(p_vitima, 'info', '🛡️ ' || me.nome || ' tentou roubar-te mas foi apanhado/a.');
  RETURN jsonb_build_object('ok', true, 'msg', '🚨 Foste apanhado/a! Pagaste uma multa e perdeste reputação.', 'tipo', 'mau', 'jogador', to_jsonb(me));
END $function$
;

CREATE OR REPLACE FUNCTION public.sair_empresa()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  IF jj.empresa_id IS NULL THEN RETURN jsonb_build_object('erro', 'nao_empregado'); END IF;
  DELETE FROM empregados WHERE jogador_id = uid_me;
  UPDATE jogadores SET empresa_id = NULL WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '👋 Saíste da empresa.', 'tipo', 'neutro', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.salas_bairro()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  lista  jsonb;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', s.id, 'nome', s.nome, 'tipo', s.tipo, 'bairro', s.bairro,
      'n_membros', (SELECT COUNT(*) FROM salas_membros sm WHERE sm.sala_id = s.id),
      'max_pessoas', s.max_pessoas
    ) ORDER BY s.criado_em DESC
  ) INTO lista
  FROM salas s
  WHERE (s.bairro IS NULL OR s.bairro = jj.bairro) AND s.tipo = 'publica'
  LIMIT 20;
  RETURN jsonb_build_object('ok', true, 'salas', COALESCE(lista, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.saude_por_fome(p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  j      record;
  v_dt   numeric;
  v_dano numeric;
  v_pts  int;
BEGIN
  SELECT fome, saude, saude_fome_em, fome_baixa_seg, fome_dano INTO j FROM jogadores WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;

  -- só conta o intervalo desde o pulso anterior, no máximo 2 min: o tempo fora do jogo nunca entra
  v_dt := CASE WHEN j.saude_fome_em IS NULL THEN 0 ELSE LEAST(extract(epoch FROM now() - j.saude_fome_em), 120) END;

  IF COALESCE(j.fome, 100) >= 15 THEN
    UPDATE jogadores SET saude_fome_em = now(), fome_baixa_seg = 0 WHERE id = p_id;
    RETURN;
  END IF;

  IF j.fome_baixa_seg + v_dt < 1800 THEN
    UPDATE jogadores SET saude_fome_em = now(), fome_baixa_seg = j.fome_baixa_seg + v_dt::int WHERE id = p_id;
    RETURN;
  END IF;

  v_dano := j.fome_dano + v_dt / 360.0;      -- 10 pontos por hora
  v_pts  := floor(v_dano)::int;
  UPDATE jogadores
     SET saude_fome_em = now(),
         fome_baixa_seg = LEAST(j.fome_baixa_seg + v_dt::int, 1800),
         fome_dano = v_dano - v_pts,
         saude = CASE WHEN v_pts > 0 THEN LEAST(COALESCE(saude, 100), GREATEST(10, COALESCE(saude, 100) - v_pts)) ELSE saude END
   WHERE id = p_id;
END $function$
;

CREATE OR REPLACE FUNCTION public.saude_tick(p_uid uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype; h numeric; conf int; ep text; r numeric; nova text;
begin
  select * into j from jogadores where id = p_uid;
  if not found then return; end if;
  if j.doenca is not null then
    h := least(8, extract(epoch from (now() - coalesce(j.doenca_tick, now()))) / 3600);
    if j.doenca = 'gripe' and now() - coalesce(j.doenca_tick, now()) > interval '0' and exists (select 1 where j.doenca_check is not null and now() - j.doenca_check > interval '24 hours') then
      update jogadores set doenca = null, doenca_tick = null where id = p_uid; return;
    end if;
    update jogadores set saude = greatest(5, coalesce(saude, 100) - floor(h * case j.doenca when 'malaria' then 3 when 'tifoide' then 2 else 0 end)::int), doenca_tick = now() where id = p_uid;
    return;
  end if;
  if j.doenca_check is not null and now() - j.doenca_check < interval '6 hours' then return; end if;
  select coalesce((select conforto from casas where id = j.casa), 0) into conf;
  ep := (public.clima_hoje()->>'epoca');
  r := random(); nova := null;
  if ep = 'chuvas' and r < (case when conf >= 3 then 0.06 else 0.18 end) then nova := 'malaria';
  elsif conf <= 1 and random() < 0.08 then nova := 'tifoide';
  elsif ep <> 'chuvas' and random() < 0.15 then nova := 'gripe'; end if;
  update jogadores set doenca_check = now(), doenca = nova, doenca_tick = case when nova is null then null else now() end where id = p_uid;
end $function$
;

CREATE OR REPLACE FUNCTION public.seguir_jogador(p_alvo uuid, p_sim boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); n text; h text;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  IF p_alvo = u THEN RAISE EXCEPTION 'Não te podes seguir a ti próprio/a.'; END IF;
  SELECT nome INTO n FROM jogadores WHERE id = p_alvo; IF NOT FOUND THEN RAISE EXCEPTION 'Jogador não encontrado.'; END IF;
  IF p_sim THEN
    INSERT INTO seguir (quem, alvo) VALUES (u, p_alvo) ON CONFLICT DO NOTHING;
    IF FOUND THEN
      UPDATE jogadores SET fas = fas + 1 WHERE id = p_alvo;
      SELECT handle INTO h FROM jogadores WHERE id = u;
      PERFORM public._notificar(p_alvo, 'info', '👥 @' || h || ' começou a seguir-te no Mbilu.');
    END IF;
    RETURN jsonb_build_object('ok', true, 'msg', 'Agora segues ' || n || '.');
  END IF;
  DELETE FROM seguir WHERE quem = u AND alvo = p_alvo;
  IF FOUND THEN UPDATE jogadores SET fas = greatest(fas - 1, 0) WHERE id = p_alvo; END IF;
  RETURN jsonb_build_object('ok', true, 'msg', 'Deixaste de seguir ' || n || '.');
END $function$
;

CREATE OR REPLACE FUNCTION public.set_limit(real)
 RETURNS real
 LANGUAGE c
 STRICT
AS '$libdir/pg_trgm', $function$set_limit$function$
;

CREATE OR REPLACE FUNCTION public.show_limit()
 RETURNS real
 LANGUAGE c
 STABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$show_limit$function$
;

CREATE OR REPLACE FUNCTION public.show_trgm(text)
 RETURNS text[]
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$show_trgm$function$
;

CREATE OR REPLACE FUNCTION public.similarity(text, text)
 RETURNS real
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$similarity$function$
;

CREATE OR REPLACE FUNCTION public.similarity_dist(text, text)
 RETURNS real
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$similarity_dist$function$
;

CREATE OR REPLACE FUNCTION public.similarity_op(text, text)
 RETURNS boolean
 LANGUAGE c
 STABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$similarity_op$function$
;

CREATE OR REPLACE FUNCTION public.sorte_agora()
 RETURNS timestamp without time zone
 LANGUAGE sql
 STABLE
AS $function$ SELECT now() AT TIME ZONE 'Africa/Maputo' $function$
;

CREATE OR REPLACE FUNCTION public.sorte_dia_sorteio()
 RETURNS date
 LANGUAGE sql
 STABLE
AS $function$ SELECT CASE WHEN extract(hour FROM public.sorte_agora()) >= 20 THEN public.sorte_agora()::date + 1 ELSE public.sorte_agora()::date END $function$
;

CREATE OR REPLACE FUNCTION public.sorte_garantir_jogos()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  equipas text[] := ARRAY['Ferroviário Maputo','Costa do Sol','UD Songo','Black Bulls','Maxaquene','Textáfrica',
                          'Desportivo Maputo','Ferroviário Beira','Liga Muçulmana','Ferroviário Nampula','Chingale Tete','Vilankulo FC'];
  agora   timestamp := public.sorte_agora();
  d       date;
  hh      time;
  v_a     text;
  v_b     text;
  ph      numeric;
  px      numeric;
  pa      numeric;
  marg    numeric := 1.2;
BEGIN
  FOR d IN SELECT generate_series(agora::date, agora::date + 3, interval '1 day')::date LOOP
    FOREACH hh IN ARRAY ARRAY['15:00'::time, '17:00'::time] LOOP
      IF (d + hh) > agora AND NOT EXISTS (SELECT 1 FROM jogos_liga WHERE data = d AND hora = hh) THEN
        v_a := equipas[1 + floor(random() * array_length(equipas, 1))::int];
        LOOP
          v_b := equipas[1 + floor(random() * array_length(equipas, 1))::int];
          EXIT WHEN v_b <> v_a;
        END LOOP;
        ph := 0.28 + random() * 0.30;
        px := 0.22 + random() * 0.08;
        pa := 1 - ph - px;
        INSERT INTO jogos_liga (casa, fora, odd1, oddx, odd2, hora, data, aberto)
        VALUES (v_a, v_b, round(1 / (ph * marg), 2), round(1 / (px * marg), 2), round(1 / (pa * marg), 2), hh, d, true);
      END IF;
    END LOOP;
  END LOOP;
END $function$
;

CREATE OR REPLACE FUNCTION public.sorte_liquidar_jogo(p_jogo integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  g jogos_liga%rowtype; tot numeric; r numeric; v_out text; gc int; gf int; a record; v_premio bigint;
BEGIN
  SELECT * INTO g FROM jogos_liga WHERE id = p_jogo AND resultado IS NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  tot := 1 / g.odd1 + 1 / g.oddx + 1 / g.odd2;
  r := random() * tot;
  IF r < 1 / g.odd1 THEN v_out := '1'; ELSIF r < 1 / g.odd1 + 1 / g.oddx THEN v_out := 'X'; ELSE v_out := '2'; END IF;
  IF v_out = '1' THEN gc := 1 + floor(random() * 3)::int; gf := floor(random() * gc)::int;
  ELSIF v_out = '2' THEN gf := 1 + floor(random() * 3)::int; gc := floor(random() * gf)::int;
  ELSE gc := floor(random() * 3)::int; gf := gc; END IF;
  UPDATE jogos_liga SET resultado = v_out, golos_casa = gc, golos_fora = gf, aberto = false WHERE id = p_jogo;
  FOR a IN SELECT id, jogador_id, escolha, valor, odd FROM apostas WHERE jogo_id = p_jogo AND premio IS NULL LOOP
    IF a.escolha = v_out THEN
      v_premio := round(a.valor * a.odd)::bigint;
      UPDATE apostas SET premio = v_premio WHERE id = a.id;
      UPDATE jogadores SET kumbu = kumbu + v_premio WHERE id = a.jogador_id;
      INSERT INTO notificacoes (jogador_id, tipo, texto)
      VALUES (a.jogador_id, 'bom', '⚽ ' || g.casa || ' ' || gc || '-' || gf || ' ' || g.fora || ': acertaste! Ganhaste ' || v_premio || ' MT.');
    ELSE
      UPDATE apostas SET premio = 0 WHERE id = a.id;
      INSERT INTO notificacoes (jogador_id, tipo, texto)
      VALUES (a.jogador_id, 'info', '⚽ ' || g.casa || ' ' || gc || '-' || gf || ' ' || g.fora || ': não acertaste (−' || a.valor || ' MT).');
    END IF;
  END LOOP;
END $function$
;

CREATE OR REPLACE FUNCTION public.sorte_processar()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  agora timestamp := public.sorte_agora();
  d     date;
  j     int;
BEGIN
  IF NOT (
       EXISTS (SELECT 1 FROM lotaria_sorteios WHERE NOT sorteado AND dia + time '20:00' <= agora)
    OR EXISTS (SELECT 1 FROM jogos_liga WHERE resultado IS NULL AND data + hora <= agora)
    OR NOT EXISTS (SELECT 1 FROM lotaria_sorteios WHERE NOT sorteado)
    OR (SELECT count(*) FROM jogos_liga WHERE data >= agora::date + 3) < 2
  ) THEN RETURN; END IF;

  IF NOT pg_try_advisory_xact_lock(727001) THEN RETURN; END IF;

  FOR d IN SELECT dia FROM lotaria_sorteios WHERE NOT sorteado AND dia + time '20:00' <= agora ORDER BY dia LOOP
    PERFORM sorte_sortear_dia(d);
  END LOOP;
  PERFORM lotaria_garantir(public.sorte_dia_sorteio());

  FOR j IN SELECT id FROM jogos_liga WHERE resultado IS NULL AND data + hora <= agora ORDER BY data, hora LOOP
    PERFORM sorte_liquidar_jogo(j);
  END LOOP;
  PERFORM sorte_garantir_jogos();
END $function$
;

CREATE OR REPLACE FUNCTION public.sorte_sortear_dia(p_dia date)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  s lotaria_sorteios%rowtype; v_num text; v_exato int; v_dois int; v_por2 bigint := 0; v_final bigint; v_premio bigint := 0; v_carry bigint; b record;
BEGIN
  SELECT * INTO s FROM lotaria_sorteios WHERE dia = p_dia AND NOT sorteado FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  v_num := lpad(floor(random() * 1000)::int::text, 3, '0');
  SELECT count(*) FILTER (WHERE numero = v_num),
         count(*) FILTER (WHERE numero <> v_num AND right(numero, 2) = right(v_num, 2))
    INTO v_exato, v_dois FROM bilhetes WHERE tipo = 'lotaria' AND dia = p_dia;
  IF v_dois > 0 THEN v_por2 := LEAST(710, floor(s.pote * 0.2 / v_dois)::bigint); END IF;
  v_final := s.pote - v_por2 * v_dois;
  IF v_exato > 0 THEN v_premio := floor(v_final / v_exato)::bigint; END IF;
  FOR b IN SELECT id, jogador_id, numero FROM bilhetes WHERE tipo = 'lotaria' AND dia = p_dia LOOP
    IF b.numero = v_num THEN
      UPDATE bilhetes SET ganhou = true, premio = v_premio WHERE id = b.id;
      UPDATE jogadores SET kumbu = kumbu + v_premio WHERE id = b.jogador_id;
      INSERT INTO notificacoes (jogador_id, tipo, texto)
      VALUES (b.jogador_id, 'bom', '🎰 Lotaria: o ' || v_num || ' saiu e era o teu! Ganhaste ' || v_premio || ' MT!');
    ELSIF right(b.numero, 2) = right(v_num, 2) THEN
      UPDATE bilhetes SET ganhou = true, premio = v_por2 WHERE id = b.id;
      UPDATE jogadores SET kumbu = kumbu + v_por2 WHERE id = b.jogador_id;
      INSERT INTO notificacoes (jogador_id, tipo, texto)
      VALUES (b.jogador_id, 'bom', '🎰 Lotaria: saiu o ' || v_num || '. Acertaste os 2 últimos e ganhaste ' || v_por2 || ' MT!');
    END IF;
  END LOOP;
  INSERT INTO notificacoes (jogador_id, tipo, texto)
  SELECT DISTINCT jogador_id, 'info', '🎰 Lotaria: saiu o ' || v_num || '. Desta vez não foi, amanhã há mais.'
    FROM bilhetes WHERE tipo = 'lotaria' AND dia = p_dia
     AND jogador_id NOT IN (SELECT jogador_id FROM bilhetes WHERE tipo = 'lotaria' AND dia = p_dia AND ganhou);
  IF v_exato = 0 THEN
    v_carry := GREATEST(v_final - 71000, 0);
    PERFORM lotaria_garantir(p_dia + 1);
    UPDATE lotaria_sorteios SET pote = pote + v_carry WHERE dia = p_dia + 1 AND NOT sorteado;
  END IF;
  UPDATE lotaria_sorteios SET numero = v_num, sorteado = true, vencedores = v_exato, sorteado_em = now(), premio_cada = v_premio, ultimos2 = v_dois WHERE id = s.id;
END $function$
;

CREATE OR REPLACE FUNCTION public.story_publicar(p_texto text, p_foto text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); t text := btrim(coalesce(p_texto,''));
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  IF t = '' THEN RAISE EXCEPTION 'Escreve alguma coisa para o story.'; END IF;
  IF (SELECT count(*) FROM stories WHERE autor = u AND criado_em > now() - interval '24 hours') >= 5 THEN RAISE EXCEPTION 'Máximo de 5 stories por dia.'; END IF;
  INSERT INTO stories (autor, texto, foto) VALUES (u, left(t,100), NULLIF(p_foto,''));
  DELETE FROM stories WHERE criado_em < now() - interval '3 days' AND random() < 0.05;
  RETURN jsonb_build_object('ok', true, 'msg', '✨ Story publicado por 24 horas!', 'tipo', 'bom');
END $function$
;

CREATE OR REPLACE FUNCTION public.streak_calendario()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare u uuid := auth.uid(); h date := public._hoje_mz(); ini date := date_trunc('month', public._hoje_mz())::date;
begin
  if u is null then return null; end if;
  return jsonb_build_object('hoje', h, 'inicio', ini,
    'dias', coalesce((select jsonb_agg(jsonb_build_object('dia', dia, 'tipo', tipo)) from diario_dias where jogador_id = u and dia >= ini and dia < ini + interval '1 month'), '[]'::jsonb));
end $function$
;

CREATE OR REPLACE FUNCTION public.streak_ranking(p_escopo text DEFAULT 'todos'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare u uuid := auth.uid(); h date := public._hoje_mz(); b text; r jsonb; eu jsonb;
begin
  if u is null then return null; end if;
  select bairro into b from jogadores where id = u;
  with v as (
    select j.id, j.nome, j.handle, j.bairro, j.aparencia, j.nascido_em, j.idade_base, d.melhor,
           case when d.ultimo >= h - 1 or (h - 1 - d.ultimo) <= (d.gelos + d.gelos_extra) then d.dias else 0 end as dias
    from diario_estado d join jogadores j on j.id = d.jogador_id
    where d.ultimo is not null
      and (p_escopo = 'todos'
        or (p_escopo = 'bairro' and j.bairro = b)
        or (p_escopo = 'seguidos' and (j.id = u or j.id in (select alvo from seguir where quem = u))))
  ), rk as (select v.*, row_number() over (order by dias desc, melhor desc, nome) pos from v where dias > 0)
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'handle', handle, 'bairro', bairro, 'aparencia', aparencia, 'nascido_em', nascido_em, 'idade_base', idade_base, 'dias', dias, 'melhor', melhor, 'pos', pos) order by pos) filter (where pos <= 30), '[]'::jsonb),
         (select to_jsonb(x) from (select id, nome, handle, bairro, aparencia, nascido_em, idade_base, dias, melhor, pos from rk where id = u) x)
    into r, eu from rk;
  return jsonb_build_object('lista', r, 'eu', eu, 'escopo', p_escopo);
end $function$
;

CREATE OR REPLACE FUNCTION public.strict_word_similarity(text, text)
 RETURNS real
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$strict_word_similarity$function$
;

CREATE OR REPLACE FUNCTION public.strict_word_similarity_commutator_op(text, text)
 RETURNS boolean
 LANGUAGE c
 STABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$strict_word_similarity_commutator_op$function$
;

CREATE OR REPLACE FUNCTION public.strict_word_similarity_dist_commutator_op(text, text)
 RETURNS real
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$strict_word_similarity_dist_commutator_op$function$
;

CREATE OR REPLACE FUNCTION public.strict_word_similarity_dist_op(text, text)
 RETURNS real
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$strict_word_similarity_dist_op$function$
;

CREATE OR REPLACE FUNCTION public.strict_word_similarity_op(text, text)
 RETURNS boolean
 LANGUAGE c
 STABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$strict_word_similarity_op$function$
;

CREATE OR REPLACE FUNCTION public.tel_comprar(p_tier text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid := auth.uid(); j jogadores%rowtype; preco bigint; po int; atual text;
begin
  if v_id is null then raise exception 'Sessão inválida. Entra de novo.'; end if;
  select * into j from jogadores where id = v_id for update; if not found then raise exception 'Ainda não tens personagem.'; end if;
  preco := _tel_preco(p_tier); po := _tel_preco_ouro(p_tier);
  if preco is null and po is null then raise exception 'Esse telemóvel não existe.'; end if;
  atual := _tel_tier_de(j.tel_tier, j.classe);
  if atual = p_tier or exists (select 1 from jsonb_array_elements(j.tel_guardados) e where e->>'tier' = p_tier) then
    raise exception 'Já tens um telemóvel deste tipo.'; end if;
  if po is not null then
    if coalesce(j.ouro,0) < po then raise exception 'Este telemóvel custa % Ouro e só tens % Ouro.', po, coalesce(j.ouro,0); end if;
    update jogadores set ouro = ouro - po, tel_tier = p_tier, tel_ecra = 0,
      tel_guardados = tel_guardados || jsonb_build_array(jsonb_build_object('tier', atual, 'ecra', coalesce(j.tel_ecra,0))) where id = v_id;
    return _ret(v_id, '👑 Telemóvel Imperial! Agora usas o ' || initcap(p_tier) || ' · −' || po || ' Ouro. O antigo ficou guardado.', 'bom');
  end if;
  if j.bairro not in ('baixa','maxaquene','bairro_central','costa_do_sol') then
    raise exception 'Ao preço da loja só numa loja de telemóveis (Baixa, Maxaquene, Bairro Central ou Costa do Sol). Online custa mais.'; end if;
  if coalesce(j.kumbu,0) < preco then raise exception 'Este telemóvel custa % MT e só tens % MT.', preco, coalesce(j.kumbu,0); end if;
  update jogadores set kumbu = kumbu - preco, tel_tier = p_tier, tel_ecra = 0,
    tel_guardados = tel_guardados || jsonb_build_array(jsonb_build_object('tier', atual, 'ecra', coalesce(j.tel_ecra,0)))
   where id = v_id;
  return _ret(v_id, '📱 Telemóvel novo! Agora usas o ' || initcap(p_tier) || ' · −' || preco || ' MT. O antigo ficou guardado.', 'bom');
end $function$
;

CREATE OR REPLACE FUNCTION public.tel_comprar_online(p_tier text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid := auth.uid(); j jogadores%rowtype; base bigint; preco bigint; atual text;
begin
  if v_id is null then raise exception 'Sessão inválida. Entra de novo.'; end if;
  select * into j from jogadores where id = v_id for update; if not found then raise exception 'Ainda não tens personagem.'; end if;
  base := _tel_preco(p_tier);
  if base is null or _tel_preco_ouro(p_tier) is not null then raise exception 'Esse telemóvel não se compra online.'; end if;
  preco := ceil(base * 115 / 100.0)::bigint + 36;
  atual := _tel_tier_de(j.tel_tier, j.classe);
  if atual = p_tier or exists (select 1 from jsonb_array_elements(j.tel_guardados) e where e->>'tier' = p_tier) then
    raise exception 'Já tens um telemóvel deste tipo.'; end if;
  if coalesce(j.kumbu,0) < preco then raise exception 'Este telemóvel custa % MT online e só tens % MT.', preco, coalesce(j.kumbu,0); end if;
  update jogadores set kumbu = kumbu - preco, tel_tier = p_tier, tel_ecra = 0,
    tel_guardados = tel_guardados || jsonb_build_array(jsonb_build_object('tier', atual, 'ecra', coalesce(j.tel_ecra,0)))
   where id = v_id;
  return _ret(v_id, '📱 Telemóvel encomendado online! Agora usas o ' || initcap(p_tier) || ' · −' || preco || ' MT. O antigo ficou guardado.', 'bom');
end $function$
;

CREATE OR REPLACE FUNCTION public.tel_estado()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare j jogadores%rowtype; g jsonb;
begin
  select * into j from jogadores where id = auth.uid(); if not found then return null; end if;
  select coalesce(jsonb_agg(jsonb_build_object('i', o.i - 1, 'tier', o.e->>'tier', 'ecra', coalesce((o.e->>'ecra')::int,0),
      'venda', _tel_venda(o.e->>'tier', coalesce((o.e->>'ecra')::int,0)), 'vendavel', (o.e->>'tier') <> 'imperial') order by o.i), '[]'::jsonb)
    into g from jsonb_array_elements(j.tel_guardados) with ordinality as o(e, i);
  return jsonb_build_object('tier', _tel_tier_de(j.tel_tier, j.classe), 'ecra', j.tel_ecra, 'custom', j.tel_custom, 'guardados', g,
    'venda_atual', _tel_venda(_tel_tier_de(j.tel_tier, j.classe), j.tel_ecra),
    'precos', jsonb_build_object('budget', 800, 'okay', 3500, 'good', 12000, 'flagship', 35000),
    'precos_ouro', jsonb_build_object('imperial', 150), 'reparo', jsonb_build_object('1', 400, '2', 1500, '3', 4000),
    'melhorias', to_jsonb(coalesce(j.tel_melhorias, '{}')),
    'melhorias_precos', jsonb_build_object('sim', 600, 'sim2', 2500, 'sim3', 7000, 'memoria', 1500, 'camara', 4000, 'estudio', 9000, 'dados', 15000, 'pelicula', 300, 'capa', 700),
    'bairro', j.bairro, 'lojas', jsonb_build_array('baixa','maxaquene','bairro_central','costa_do_sol'));
end $function$
;

CREATE OR REPLACE FUNCTION public.tel_melhoria_comprar(p_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid := auth.uid(); j jogadores%rowtype; preco bigint; m text[];
begin
  if v_id is null then raise exception 'Sessão inválida. Entra de novo.'; end if;
  select * into j from jogadores where id = v_id for update; if not found then raise exception 'Ainda não tens personagem.'; end if;
  preco := _mel_preco(p_id); if preco is null then raise exception 'Essa melhoria não existe.'; end if;
  if j.bairro not in ('baixa','maxaquene','bairro_central','costa_do_sol') then
    raise exception 'As melhorias só se compram numa loja de telemóveis (Baixa, Maxaquene, Bairro Central ou Costa do Sol).'; end if;
  m := coalesce(j.tel_melhorias,'{}');
  if p_id = any(m) then raise exception 'Já tens esta melhoria.'; end if;
  if p_id = 'sim2' and not ('sim' = any(m)) then raise exception 'Precisas primeiro do SIM Mbilu+ nível 1.'; end if;
  if p_id = 'sim3' and not ('sim2' = any(m)) then raise exception 'Precisas primeiro do SIM Mbilu+ nível 2.'; end if;
  if coalesce(j.kumbu,0) < preco then raise exception 'Esta melhoria custa % MT e só tens % MT.', preco, coalesce(j.kumbu,0); end if;
  update jogadores set kumbu = kumbu - preco, tel_melhorias = array_append(m, p_id) where id = v_id;
  return _ret(v_id, '✨ Melhoria instalada · −' || preco || ' MT', 'bom');
end $function$
;

CREATE OR REPLACE FUNCTION public.tel_personalizar(p_chave text, p_valor text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid := auth.uid(); j jogadores%rowtype; r int; ok boolean;
begin
  if v_id is null then raise exception 'Sessão inválida. Entra de novo.'; end if;
  select * into j from jogadores where id = v_id for update; if not found then raise exception 'Ainda não tens personagem.'; end if;
  r := _tel_rank(_tel_tier_de(j.tel_tier, j.classe));
  if p_chave = 'papel' then
    ok := p_valor in ('padrao','marrabenta','mar','noite') or (r >= 2 and p_valor in ('baobab','capulana','savana')) or (r >= 3 and p_valor in ('ilha','aurora')) or (r >= 5 and p_valor in ('dourado','platina','prata','grafite','rose','gelo'));
    if not ok then raise exception 'Este fundo não está disponível no teu telemóvel.'; end if;
  elsif p_chave = 'cor' then
    if r < 2 then raise exception 'As cores de destaque precisam de um telemóvel Okay ou melhor.'; end if;
    if p_valor not in ('ouro','verde','vermelho','azul','rosa','branco') then raise exception 'Cor inválida.'; end if;
  elsif p_chave = 'icones' then
    if r < 3 then raise exception 'A forma dos ícones precisa de um telemóvel Good ou melhor.'; end if;
    if p_valor not in ('redondo','quadrado','circulo','ouro','platina') then raise exception 'Forma inválida.'; end if;
    if p_valor in ('ouro','platina') and r < 5 then raise exception 'Os ícones Ouro são exclusivos do telemóvel Imperial.'; end if;
  elsif p_chave = 'toque' then
    if r < 3 then raise exception 'Os toques precisam de um telemóvel Good ou melhor.'; end if;
    if p_valor not in ('marrabenta','chapa','sino','silencio','imperial') then raise exception 'Toque inválido.'; end if;
    if p_valor = 'imperial' and r < 5 then raise exception 'O toque Imperial é exclusivo do telemóvel Imperial.'; end if;
  elsif p_chave = 'sons' then
    if p_valor not in ('padrao','imperial') then raise exception 'Valor inválido.'; end if;
    if p_valor = 'imperial' and r < 5 then raise exception 'Os sons Imperial são exclusivos do telemóvel Imperial.'; end if;
  elsif p_chave = 'esconde_relogio' then
    if r < 4 then raise exception 'Esconder o relógio é exclusivo do Flagship.'; end if;
    if p_valor not in ('sim','nao') then raise exception 'Valor inválido.'; end if;
  else raise exception 'Opção desconhecida.'; end if;
  update jogadores set tel_custom = coalesce(tel_custom,'{}'::jsonb) || jsonb_build_object(p_chave, p_valor) where id = v_id;
  return _ret(v_id, 'Guardado ✔', 'info');
end $function$
;

CREATE OR REPLACE FUNCTION public.tel_reparar()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid := auth.uid(); j jogadores%rowtype; preco bigint;
begin
  if v_id is null then raise exception 'Sessão inválida. Entra de novo.'; end if;
  select * into j from jogadores where id = v_id for update; if not found then raise exception 'Ainda não tens personagem.'; end if;
  if j.tel_ecra <= 0 then raise exception 'O ecrã está inteiro.'; end if;
  preco := case j.tel_ecra when 1 then 400 when 2 then 1500 else 4000 end;
  if coalesce(j.kumbu,0) < preco then raise exception 'A reparação custa % MT.', preco; end if;
  update jogadores set kumbu = kumbu - preco, tel_ecra = 0 where id = v_id;
  return _ret(v_id, '🔧 Ecrã reparado · −' || preco || ' MT', 'bom');
end $function$
;

CREATE OR REPLACE FUNCTION public.tel_usar(p_i integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid := auth.uid(); j jogadores%rowtype; e jsonb; atual text; novo jsonb;
begin
  if v_id is null then raise exception 'Sessão inválida. Entra de novo.'; end if;
  select * into j from jogadores where id = v_id for update; if not found then raise exception 'Ainda não tens personagem.'; end if;
  if p_i is null or p_i < 0 or p_i >= jsonb_array_length(j.tel_guardados) then raise exception 'Esse telemóvel já não está guardado.'; end if;
  e := j.tel_guardados -> p_i; atual := _tel_tier_de(j.tel_tier, j.classe);
  novo := (j.tel_guardados - p_i) || jsonb_build_array(jsonb_build_object('tier', atual, 'ecra', coalesce(j.tel_ecra,0)));
  update jogadores set tel_tier = e->>'tier', tel_ecra = coalesce((e->>'ecra')::int,0), tel_guardados = novo where id = v_id;
  return _ret(v_id, '🔄 Agora usas o telemóvel ' || initcap(e->>'tier') || '.', 'bom');
end $function$
;

CREATE OR REPLACE FUNCTION public.tel_vender(p_i integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid := auth.uid(); j jogadores%rowtype; e jsonb; val bigint;
begin
  if v_id is null then raise exception 'Sessão inválida. Entra de novo.'; end if;
  select * into j from jogadores where id = v_id for update; if not found then raise exception 'Ainda não tens personagem.'; end if;
  if p_i is null or p_i < 0 or p_i >= jsonb_array_length(j.tel_guardados) then raise exception 'Esse telemóvel já não está guardado.'; end if;
  e := j.tel_guardados -> p_i;
  if e->>'tier' = 'imperial' then raise exception 'O telemóvel Imperial não se vende.'; end if;
  val := _tel_venda(e->>'tier', coalesce((e->>'ecra')::int,0));
  update jogadores set kumbu = coalesce(kumbu,0) + val, tel_guardados = tel_guardados - p_i where id = v_id;
  return _ret(v_id, '💰 Vendeste o telemóvel ' || initcap(e->>'tier') || ' · +' || val || ' MT', 'bom');
end $function$
;

CREATE OR REPLACE FUNCTION public.ter_bebe(p_nome text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me      uuid := auth.uid();
  jj          jogadores%rowtype;
  parceiro_id uuid;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  IF COALESCE(jj.bebe, false) THEN RETURN jsonb_build_object('erro', 'ja_tem_bebe'); END IF;
  parceiro_id := COALESCE(jj.casado_com, jj.namorado, jj.par);
  IF parceiro_id IS NULL THEN RETURN jsonb_build_object('erro', 'sem_relacao'); END IF;
  IF char_length(TRIM(COALESCE(p_nome,''))) < 2 THEN RETURN jsonb_build_object('erro', 'nome_curto'); END IF;
  UPDATE jogadores
  SET bebe = true, bebe_nome = p_nome, bebe_nascido_em = now(),
      bebe_fome = 100, bebe_felicidade = 100, bebe_sono = 100
  WHERE id = uid_me;
  UPDATE jogadores
  SET bebe = true, bebe_nome = p_nome, bebe_nascido_em = now(),
      bebe_fome = 100, bebe_felicidade = 100, bebe_sono = 100
  WHERE id = parceiro_id;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '👶 O bebé ' || p_nome || ' nasceu!', 'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.terminar()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me    uuid := auth.uid();
  jj        jogadores%rowtype;
  parceiro  uuid;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  IF jj.namorado IS NULL AND jj.casado_com IS NULL THEN
    -- fallback: tentar campo 'par' se existir
    IF jj.par IS NULL THEN RETURN jsonb_build_object('erro', 'sem_relacao'); END IF;
    parceiro := jj.par;
    UPDATE jogadores SET par = NULL WHERE id IN (uid_me, parceiro);
  ELSE
    parceiro := COALESCE(jj.namorado, jj.casado_com);
    UPDATE jogadores
    SET namorado = NULL, casado_com = NULL, estado_civil = 'solteiro'
    WHERE id IN (uid_me, parceiro);
  END IF;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '💔 Relação terminada.', 'tipo', 'mau', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.terminar(p_alvo uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); r relacoes%rowtype; me jogadores%rowtype; custo bigint := 0; msg text; nome_a text;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  SELECT * INTO r FROM relacoes WHERE a = least(u, p_alvo) AND b = greatest(u, p_alvo) FOR UPDATE;
  IF NOT FOUND OR coalesce(r.romance,'') NOT IN ('paquera','namoro','casados') THEN RAISE EXCEPTION 'Não têm uma relação para acabar.'; END IF;
  SELECT * INTO me FROM jogadores WHERE id = u FOR UPDATE; SELECT nome INTO nome_a FROM jogadores WHERE id = p_alvo;
  IF r.romance = 'casados' THEN custo := least(1800, me.kumbu); END IF;
  UPDATE relacoes SET romance = 'ex', fase = NULL, distancia = false, secreta = false, foram_casados = (r.romance = 'casados' OR foram_casados), nivel = least(nivel, 10), cofre = 0 WHERE id = r.id;
  UPDATE jogadores SET namorado = NULL WHERE id IN (u, p_alvo) AND namorado IN (u, p_alvo);
  UPDATE jogadores SET casado_com = NULL, par = NULL, casado_em = NULL, estado_civil = 'divorciado' WHERE id IN (u, p_alvo) AND casado_com IN (u, p_alvo);
  UPDATE jogadores SET kumbu = kumbu - custo WHERE id = u RETURNING * INTO me;
  PERFORM public._notificar(p_alvo, 'mau', '💔 ' || me.nome || CASE WHEN r.romance = 'casados' THEN ' divorciou-se de ti.' ELSE ' acabou contigo.' END);
  msg := CASE WHEN r.romance = 'casados' THEN '💔 Divorciaste-te de ' || nome_a || '.' ELSE '💔 Acabaste com ' || nome_a || '.' END;
  RETURN jsonb_build_object('ok', true, 'msg', msg, 'tipo', 'mau', 'jogador', to_jsonb(me));
END $function$
;

CREATE OR REPLACE FUNCTION public.testamento(p_parte integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_parte NOT IN (0,25,50,75) THEN RAISE EXCEPTION 'Valor inválido.'; END IF;
  UPDATE jogadores SET parte_conjuge = p_parte WHERE id = auth.uid();
  RETURN jsonb_build_object('ok', true, 'msg', '📜 Testamento atualizado.', 'tipo', 'bom');
END $function$
;

CREATE OR REPLACE FUNCTION public.trabalhar()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid := auth.uid(); j jogadores%rowtype; e empregos%rowtype; h int := _hora_maputo(); ok_h boolean := true; formal boolean; sal numeric; ss numeric := 0; atraso bigint := 0; msg text; corr numeric; defer boolean := false; dn int; mestre boolean;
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
  if formal then ss := round(sal * 0.03); end if;
  msg := '💼 Turno feito! +' || (sal - ss) || ' MT' || case when ss > 0 then ' (−' || ss || ' segurança social)' else '' end || case when coalesce(j.turnos,0) < 3 then ' · período experimental' else '' end;
  if e.publico then
    select coalesce(corrupcao,0) into corr from municipios where id = _mun(v_id);
    if coalesce(corr,0) > 40 and random() < 0.3 then
      defer := true;
      msg := '⏳ Turno feito, mas o município atrasou o salário (' || (sal - ss) || ' MT ficam em atraso).';
    elsif coalesce(j.atraso_salario,0) > 0 then
      atraso := j.atraso_salario; msg := msg || ' · + ' || atraso || ' MT de salários em atraso pagos';
    end if;
  end if;
  update jogadores set
    kumbu = kumbu + case when defer then 0 else sal - ss end + atraso,
    atraso_salario = case when defer then coalesce(atraso_salario,0) + (sal - ss) when atraso > 0 then 0 else coalesce(atraso_salario,0) end,
    energia = greatest(0, energia - e.energia), stress = least(100, coalesce(stress,0) + greatest(0, e.energia / 3)),
    turnos = coalesce(turnos,0) + 1, turnos_total = coalesce(turnos_total,0) + 1, ultimo_trabalho = now(),
    desempenho = case when coalesce(stress,0) > 80 or coalesce(fome,100) < 20 then greatest(0, coalesce(desempenho,50) - 1) else least(100, coalesce(desempenho,50) + 2) end,
    pericias = case when e.pericia_ganha is not null then coalesce(pericias,'{}'::jsonb) || jsonb_build_object(e.pericia_ganha, least(5, round(coalesce((pericias->>e.pericia_ganha)::numeric,0) + 0.1, 1))) else pericias end
  where id = v_id;
  return _ret(v_id, msg, case when defer then 'mau' else 'bom' end);
end $function$
;

CREATE OR REPLACE FUNCTION public.trabalhar_empresa(p_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me  uuid := auth.uid();
  jj      jogadores%rowtype;
  emp     empresas%rowtype;
  salario bigint;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  IF COALESCE(jj.energia, 0) < 10 THEN RETURN jsonb_build_object('erro', 'sem_energia'); END IF;

  IF p_id IS NOT NULL THEN
    SELECT * INTO emp FROM empresas WHERE id = p_id AND dono = uid_me AND NOT falida;
  ELSE
    SELECT e.* INTO emp FROM empresas e WHERE e.id = jj.empresa_id AND NOT e.falida;
  END IF;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'empresa_nao_encontrada'); END IF;
  IF emp.bairro <> jj.bairro THEN RETURN jsonb_build_object('erro', 'bairro_errado'); END IF;
  IF emp.licenca_ate IS NOT NULL AND emp.licenca_ate > now() THEN
    RETURN jsonb_build_object('erro', 'licenca_pendente');
  END IF;

  IF emp.dono = uid_me THEN
    salario := _emp_receita(emp.tipo);
  ELSE
    SELECT salario_dia INTO salario FROM empregados WHERE empresa_id = emp.id AND jogador_id = uid_me;
    IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'nao_empregado'); END IF;
    IF COALESCE(emp.caixa, 0) < salario THEN RETURN jsonb_build_object('erro', 'caixa_vazia'); END IF;
    UPDATE empresas SET caixa = caixa - salario WHERE id = emp.id;
  END IF;

  UPDATE jogadores
  SET kumbu  = kumbu + salario,
      energia = GREATEST(0, energia - 10),
      turnos  = COALESCE(turnos, 0) + 1,
      turnos_total = COALESCE(turnos_total, 0) + 1
  WHERE id = uid_me;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '💪 Trabalhaste! +' || salario || ' MT.', 'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.transferencias_ver()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  result jsonb;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id',        t.id,
      'de',        jd.nome,
      'para',      jp.nome,
      'valor',     t.valor,
      'nota',      t.nota,
      'enviado',   (t.de = uid_me),
      'criado_em', t.criado_em
    ) ORDER BY t.criado_em DESC
  ) INTO result
  FROM transferencias t
  JOIN jogadores jd ON jd.id = t.de
  JOIN jogadores jp ON jp.id = t.para
  WHERE t.de = uid_me OR t.para = uid_me
  LIMIT 50;

  RETURN jsonb_build_object('transferencias', COALESCE(result, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.tratar(p_onde text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype; seguro boolean; custo bigint := 0; aqui boolean; msg text; cura boolean := true; sa int := 0;
  farm text[] := array['baixa','alto_mae','maxaquene','polana_canico','sommerschield','bairro_central','costa_do_sol','catembe','mussequene','magoanine'];
  cen text[] := array['maxaquene','polana_canico','magoanine','mussequene','catembe'];
  cli text[] := array['sommerschield','bairro_central','alto_mae'];
  hos text[] := array['alto_mae'];
  cur text[] := array['polana_canico','magoanine','mussequene','catembe'];
begin
  select * into j from jogadores where id = auth.uid() for update;
  if not found then raise exception 'Ainda não tens personagem'; end if;
  seguro := j.seguro_ate is not null and j.seguro_ate > now();
  if p_onde = 'farmacia' then
    if not (j.bairro = any(farm)) then raise exception 'Não há farmácia aqui.'; end if;
    if j.doenca is null then raise exception 'Não estás doente.'; end if;
    if j.doenca = 'tifoide' then raise exception 'A tifoide precisa de receita (centro de saúde ou clínica).'; end if;
    custo := case when j.doenca = 'malaria' then 430 else 110 end; sa := 10; msg := '💊 Tomaste os comprimidos e já estás melhor.';
  elsif p_onde = 'farmacia_online' then
    if j.doenca is null then raise exception 'Não estás doente.'; end if;
    if j.doenca = 'tifoide' then raise exception 'A tifoide precisa de receita (centro de saúde ou clínica).'; end if;
    custo := (case when j.doenca = 'malaria' then 430 else 110 end) + 140; sa := 10; msg := '🛵 A farmácia entregou os comprimidos. Já estás melhor.';
  elsif p_onde = 'centro' then
    if not (j.bairro = any(cen)) then raise exception 'Não há centro de saúde aqui.'; end if;
    if j.doenca is null and coalesce(j.saude, 100) >= 80 then raise exception 'Estás bem de saúde.'; end if;
    update jogadores set energia = greatest(0, coalesce(energia, 0) - 10) where id = j.id;
    if random() < 0.3 then
      select * into j from jogadores where id = j.id;
      return jsonb_build_object('ok', true, 'msg', '😮‍💨 Horas na fila e hoje não há médico. Volta mais tarde.', 'tipo', 'mau', 'jogador', to_jsonb(j));
    end if;
    sa := 20; msg := '🏥 O enfermeiro tratou-te de graça. Que fila!';
  elsif p_onde = 'clinica' then
    if not (j.bairro = any(cli)) then raise exception 'Não há clínica privada aqui.'; end if;
    custo := case when seguro then 0 else 1800 end; sa := 35; msg := '🩺 A clínica tratou-te de tudo. +35 de saúde.';
  elsif p_onde = 'hospital' then
    if not (j.bairro = any(hos)) then raise exception 'O hospital fica no Alto Maé.'; end if;
    if j.doenca is null and coalesce(j.saude, 100) >= 80 then raise exception 'Estás bem de saúde.'; end if;
    custo := case when seguro then 140 else 860 end; msg := '🚑 Passaste a noite internado/a e acordaste como novo/a.';
    update jogadores set energia = coalesce(energia_max, 100) where id = j.id;
  elsif p_onde = 'curandeiro' then
    if not (j.bairro = any(cur)) then raise exception 'Não há curandeiro aqui.'; end if;
    if j.doenca is null then raise exception 'Não estás doente.'; end if;
    custo := 140; sa := 8;
    if random() < 0.55 then msg := '🌿 O chá de raízes funcionou!'; else cura := false; msg := '🌿 O chá não resultou desta vez… mas ficaste mais tranquilo/a.'; end if;
  else raise exception 'Esse sítio não existe'; end if;
  if coalesce(j.kumbu, 0) < custo then raise exception 'Custa % MT e só tens % MT de mula.', custo, coalesce(j.kumbu, 0); end if;
  update jogadores set kumbu = kumbu - custo,
    saude = case when p_onde = 'hospital' then greatest(coalesce(saude, 0), 80) else least(100, coalesce(saude, 0) + sa) end,
    doenca = case when cura then null else doenca end, doenca_tick = case when cura then null else doenca_tick end where id = j.id;
  select * into j from jogadores where id = j.id;
  return jsonb_build_object('ok', true, 'msg', msg || case when custo > 0 then ' (−' || custo || ' MT)' else '' end, 'tipo', case when cura then 'bom' else 'neutro' end, 'jogador', to_jsonb(j));
end $function$
;

CREATE OR REPLACE FUNCTION public.treinar2(p_onde text, p_estrelas integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype; est int := greatest(0, least(3, coalesce(p_estrelas, 0))); custo int; en int; df int; ds int; msg text;
begin
  select * into j from jogadores where id = auth.uid() for update;
  if not found then raise exception 'Ainda não tens personagem'; end if;
  if p_onde = 'ginasio' then custo := 110; en := 20; df := 10 + est; ds := 15 + est * 2; msg := '🏋️ Séries no ginásio';
  elsif p_onde = 'boxe' then custo := 70; en := 18; df := 6 + est; ds := 22 + est * 3; msg := '🥊 Saco de boxe: descarregaste a raiva';
  elsif p_onde = 'correr' then custo := 0; en := 15; df := 7 + est; ds := 10 + est * 2; msg := '🏃 Corrida';
  else raise exception 'Esse treino não existe.'; end if;
  if coalesce(j.kumbu, 0) < custo then raise exception 'Custa % MT e só tens % MT de mula.', custo, coalesce(j.kumbu, 0); end if;
  if coalesce(j.energia, 0) < en then raise exception 'Estás sem energia (precisas de %).', en; end if;
  update jogadores set kumbu = kumbu - custo, energia = energia - en, forma = least(100, coalesce(forma, 0) + df), stress = greatest(0, coalesce(stress, 0) - ds) where id = j.id;
  return public._ret(j.id, msg || ': forma +' || df || ', stress −' || ds || case when custo > 0 then ' (−' || custo || ' MT)' else '' end);
end $function$
;

CREATE OR REPLACE FUNCTION public.trocar(p_onde text, p_acao text, p_usd integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  IF p_acao = 'comprar' THEN
    RETURN public.cambio_comprar('USD', p_usd, p_onde = 'banco');
  ELSIF p_acao = 'vender' THEN
    RETURN public.cambio_vender('USD', p_usd);
  ELSE
    RETURN jsonb_build_object('erro', 'acao_invalida');
  END IF;
END; $function$
;

CREATE OR REPLACE FUNCTION public.tycoon_bonus(p_empresa_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  emp    empresas%rowtype;
  jj     jogadores%rowtype;
  bonus  bigint;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  SELECT * INTO emp FROM empresas WHERE id = p_empresa_id AND dono = uid_me AND NOT falida;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'empresa_nao_encontrada'); END IF;

  IF emp.tycoon_dia = CURRENT_DATE THEN
    RETURN jsonb_build_object('erro', 'bonus_ja_recolhido_hoje');
  END IF;

  bonus := ROUND(COALESCE(emp.lucro, 710) * COALESCE(emp.tycoon_pct, 5) / 100.0);
  bonus := GREATEST(bonus, 71);

  UPDATE empresas SET tycoon_dia = CURRENT_DATE WHERE id = p_empresa_id;
  UPDATE jogadores SET kumbu = kumbu + bonus WHERE id = uid_me;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object(
    'ok',    true,
    'bonus', bonus,
    'msg',   '📈 Bónus Tycoon: +' || bonus || ' MT!',
    'tipo',  'bom',
    'jogador', to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.tycoon_completar(p_empresa_id uuid, p_obj text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me     uuid := auth.uid();
  emp        empresas%rowtype;
  jj         jogadores%rowtype;
  recompensa bigint;
  estado_atual jsonb;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  SELECT * INTO emp FROM empresas WHERE id = p_empresa_id AND dono = uid_me AND NOT falida;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'empresa_nao_encontrada'); END IF;

  estado_atual := COALESCE(emp.tycoon_estado, '{}'::jsonb);

  IF (estado_atual ->> p_obj) = 'completo' THEN
    RETURN jsonb_build_object('erro', 'ja_completo');
  END IF;

  recompensa := CASE p_obj
    WHEN 'primeira_venda'    THEN 360
    WHEN 'cinco_clientes'    THEN 1100
    WHEN 'primeiro_empregado' THEN 710
    WHEN 'nivel2'            THEN 1800
    WHEN 'nivel5'            THEN 7100
    WHEN 'filial'            THEN 3600
    ELSE 140
  END;

  UPDATE empresas SET
    tycoon_estado = estado_atual || jsonb_build_object(p_obj, 'completo'),
    tycoon_pct    = LEAST(50, COALESCE(tycoon_pct, 5) + 1)
  WHERE id = p_empresa_id;

  UPDATE jogadores SET kumbu = kumbu + recompensa WHERE id = uid_me;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object(
    'ok',         true,
    'objetivo',   p_obj,
    'recompensa', recompensa,
    'msg',        '🏆 Objectivo completo! +' || recompensa || ' MT',
    'tipo',       'bom',
    'jogador',    to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.tycoon_compras_de(p_empresa_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  emp    empresas%rowtype;
  lista  jsonb;
BEGIN
  SELECT * INTO emp FROM empresas WHERE id = p_empresa_id AND dono = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'empresa_nao_encontrada'); END IF;

  RETURN jsonb_build_object(
    'empresa_id',     p_empresa_id,
    'nome',           emp.nome,
    'caixa',          emp.caixa,
    'lucro',          emp.lucro,
    'ultimas_vendas', emp.ultimas_vendas,
    'tycoon_pct',     emp.tycoon_pct,
    'tycoon_estado',  COALESCE(emp.tycoon_estado, '{}'::jsonb),
    'semanas',        emp.semanas
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.tycoon_coroas(p_jogador uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  n_emp       int;
  n_filiais   int;
  total_caixa bigint;
  tipos       jsonb;
BEGIN
  SELECT COUNT(*), COALESCE(SUM(caixa),0)
  INTO n_emp, total_caixa
  FROM empresas WHERE dono = p_jogador AND NOT falida AND matriz IS NULL;
  SELECT COUNT(*) INTO n_filiais
  FROM empresas WHERE dono = p_jogador AND NOT falida AND matriz IS NOT NULL;
  SELECT jsonb_agg(tipo) INTO tipos
  FROM empresas WHERE dono = p_jogador AND NOT falida AND matriz IS NULL;
  RETURN jsonb_build_object(
    'ok', true,
    'n_empresas', n_emp, 'n_filiais', n_filiais,
    'total_caixa', total_caixa, 'tipos', COALESCE(tipos, '[]'::jsonb)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.tycoon_guardar(p_chave text, p_estado jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE eid uuid;
BEGIN
  SELECT id INTO eid FROM empresas 
  WHERE dono = auth.uid() AND (tycoon_chave = p_chave OR tycoon_chave IS NULL)
  LIMIT 1;
  IF eid IS NOT NULL THEN
    UPDATE empresas SET tycoon_estado = p_estado, tycoon_chave = p_chave WHERE id = eid;
  END IF;
  RETURN jsonb_build_object('ok', true);
END; $function$
;

CREATE OR REPLACE FUNCTION public.tycoon_ler(p_chave text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE e empresas%rowtype;
BEGIN
  SELECT * INTO e FROM empresas WHERE tycoon_chave = p_chave AND dono = auth.uid() LIMIT 1;
  IF NOT FOUND THEN RETURN NULL; END IF;
  RETURN e.tycoon_estado;
END; $function$
;

CREATE OR REPLACE FUNCTION public.tycoon_ouro(p_chave text, p_item text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE j jogadores%rowtype; custo integer;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Sem personagem'; END IF;
  custo := CASE p_item WHEN 'recolher_x2' THEN 20 ELSE 10 END;
  IF j.ouro < custo THEN 
    RAISE EXCEPTION 'Ouro insuficiente (tens %, precisas %)', j.ouro, custo; 
  END IF;
  UPDATE jogadores SET ouro = ouro - custo WHERE id = j.id;
  RETURN jsonb_build_object('ouro', j.ouro - custo, 'compras', jsonb_build_object(p_item, true));
END; $function$
;

CREATE OR REPLACE FUNCTION public.tycoon_problemas_de(p_empresa uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  emp    empresas%rowtype;
  lista  jsonb := '[]'::jsonb;
BEGIN
  SELECT * INTO emp FROM empresas WHERE id = p_empresa AND dono = uid_me;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('erro', 'empresa_nao_encontrada');
  END IF;

  -- Problema: sem empregados mas tem vagas preenchidas
  IF emp.staff = 0 AND emp.nivel > 1 THEN
    lista := lista || jsonb_build_array(jsonb_build_object(
      'tipo',      'sem_staff',
      'titulo',    'Sem empregados',
      'descricao', 'A empresa não tem staff. Contrata alguém!',
      'urgente',   true,
      'emoji',     '👷'
    ));
  END IF;

  -- Problema: caixa vazia
  IF emp.caixa < 710 THEN
    lista := lista || jsonb_build_array(jsonb_build_object(
      'tipo',      'caixa_baixa',
      'titulo',    'Caixa vazia',
      'descricao', 'A empresa tem menos de 710 MT. Recarrega a caixa.',
      'urgente',   emp.caixa < 71,
      'emoji',     '💸'
    ));
  END IF;

  -- Problema: reputação baixa
  IF emp.reputacao < 20 THEN
    lista := lista || jsonb_build_array(jsonb_build_object(
      'tipo',      'reputacao_baixa',
      'titulo',    'Má reputação',
      'descricao', 'A reputação da empresa está muito baixa. Melhora a qualidade!',
      'urgente',   emp.reputacao < 5,
      'emoji',     '⭐'
    ));
  END IF;

  -- Problema: empresa falida
  IF emp.falida THEN
    lista := lista || jsonb_build_array(jsonb_build_object(
      'tipo',      'falida',
      'titulo',    'Empresa falida',
      'descricao', 'Esta empresa está falida e encerrada.',
      'urgente',   true,
      'emoji',     '🔒'
    ));
  END IF;

  -- Problema: lucro negativo há várias semanas
  IF emp.lucro < 0 AND emp.semanas > 2 THEN
    lista := lista || jsonb_build_array(jsonb_build_object(
      'tipo',      'prejuizo',
      'titulo',    'Empresa com prejuízo',
      'descricao', 'Tens prejuízo há ' || emp.semanas || ' semanas. Reajusta os preços.',
      'urgente',   emp.semanas > 5,
      'emoji',     '📉'
    ));
  END IF;

  RETURN jsonb_build_object(
    'problemas', lista,
    'total',     jsonb_array_length(lista)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.tycoon_ranking(p_ambito text DEFAULT 'bairro'::text, p_periodo text DEFAULT 'semana'::text, p_tipo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE j jogadores%rowtype; resultado jsonb; minha_pos bigint;
BEGIN
  SELECT * INTO j FROM jogadores WHERE id = auth.uid();
  WITH ranked AS (
    SELECT e.dono, jj.nome, e.lucro,
           ROW_NUMBER() OVER (ORDER BY e.lucro DESC) AS pos
    FROM empresas e
    JOIN jogadores jj ON jj.id = e.dono
    WHERE e.falida = false
      AND (p_ambito <> 'bairro' OR e.bairro = j.bairro)
      AND (p_tipo IS NULL OR e.tipo = p_tipo)
  )
  SELECT jsonb_agg(jsonb_build_object('jogador_id', dono, 'nome', nome, 'lucro', lucro, 'pos', pos) ORDER BY pos)
  INTO resultado FROM ranked WHERE pos <= 20;

  SELECT pos INTO minha_pos FROM (
    SELECT e2.dono, ROW_NUMBER() OVER (ORDER BY e2.lucro DESC) AS pos
    FROM empresas e2 WHERE e2.falida = false
  ) sub WHERE dono = j.id LIMIT 1;

  RETURN jsonb_build_object(
    'bairro', j.bairro,
    'lista', COALESCE(resultado, '[]'::jsonb),
    'eu', CASE WHEN minha_pos IS NOT NULL THEN jsonb_build_object('pos', minha_pos) ELSE NULL END,
    'premio', 100
  );
END; $function$
;

CREATE OR REPLACE FUNCTION public.tycoon_receber(p_empresa integer, p_notas integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  eid uuid;
  lucro_atual bigint;
  max_hoje bigint := 36000;
  ganho integer;
BEGIN
  eid := p_empresa::text::uuid;
  SELECT lucro INTO lucro_atual FROM empresas WHERE id = eid AND dono = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Empresa não encontrada'; END IF;
  ganho := GREATEST(0, LEAST(p_notas, (max_hoje - COALESCE(lucro_atual, 0))::integer));
  UPDATE empresas SET lucro = lucro + ganho, caixa = caixa + ganho WHERE id = eid;
  UPDATE jogadores SET kumbu = kumbu + ganho WHERE id = auth.uid();
  RETURN jsonb_build_object('hoje', ganho, 'max', max_hoje);
EXCEPTION WHEN invalid_text_representation THEN
  -- p_empresa might not be a uuid
  SELECT lucro INTO lucro_atual FROM empresas WHERE dono = auth.uid() LIMIT 1;
  RETURN jsonb_build_object('hoje', 0, 'max', max_hoje);
END; $function$
;

CREATE OR REPLACE FUNCTION public.univ_admissao(p_univ text, p_curso text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid := auth.uid(); j jogadores%rowtype; cfg jsonb := _univ_cfg(p_univ); c univ_cursos%rowtype; nota numeric; hoje text := ((now() at time zone 'Africa/Maputo')::date)::text; k text := p_univ||':'||p_curso; tent int; passou boolean; ad jsonb;
begin
  if v_id is null then raise exception 'Sessão inválida. Entra de novo.'; end if;
  select * into j from jogadores where id = v_id for update; if not found then raise exception 'Ainda não tens personagem.'; end if;
  if cfg is null then raise exception 'Universidade desconhecida.'; end if;
  if not (cfg->>'publica')::boolean then raise exception 'As universidades privadas não têm exame de admissão: basta matricular.'; end if;
  select * into c from univ_cursos where univ = p_univ and curso = p_curso; if not found then raise exception 'Esse curso não existe nessa universidade.'; end if;
  if j.preso_ate is not null and j.preso_ate > now() then raise exception 'Estás preso/a.'; end if;
  if j.bairro is distinct from cfg->>'bairro' then raise exception 'O exame de admissão faz-se na universidade, em %.', coalesce((select nome from bairros where id = cfg->>'bairro'), cfg->>'bairro'); end if;
  if _hora_maputo() not between 7 and 17 then raise exception 'A secretaria só recebe candidatos das 7h às 18h (hora de Maputo).'; end if;
  ad := coalesce(j.admissoes->k, '{}'::jsonb);
  if ad->>'dia' = hoje then raise exception 'Já fizeste este exame hoje. Tenta amanhã.'; end if;
  if coalesce(j.kumbu,0) < 200 then raise exception 'A taxa do exame é 200 MT e só tens % MT.', coalesce(j.kumbu,0); end if;
  if coalesce(j.energia,0) < 15 then raise exception 'Estás cansado/a demais para fazer o exame (precisas de 15 de energia).'; end if;
  tent := coalesce((ad->>'tentativas')::int, 0);
  nota := greatest(0, least(20, round((5 + coalesce(j.estudo,0) * 0.7 + random() * 8 + least(3, tent * 0.5) - coalesce(j.stress,0) / 25.0 - case when coalesce(j.fome,100) < 30 then 2 else 0 end)::numeric, 1)));
  passou := nota >= c.exame_min;
  update jogadores set kumbu = kumbu - 200, energia = greatest(0, energia - 15), stress = least(100, coalesce(stress,0) + 5),
    admissoes = coalesce(admissoes,'{}'::jsonb) || jsonb_build_object(k, jsonb_build_object('nota', nota, 'dia', hoje, 'tentativas', tent + 1, 'passou', passou, 'ate', case when passou then now() + interval '30 days' else null end)) where id = v_id;
  return _ret(v_id, case when passou then '✅ Passaste no exame de admissão com ' || nota || '/20 (mínimo ' || c.exame_min || '). Tens 30 dias para te matricular.' else '❌ Nota ' || nota || '/20 — o mínimo é ' || c.exame_min || '. Estuda mais e tenta amanhã (cada tentativa ajuda um pouco).' end, case when passou then 'bom' else 'mau' end);
end $function$
;

CREATE OR REPLACE FUNCTION public.univ_aula(p_online boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid := auth.uid(); j jogadores%rowtype; m univ_matriculas%rowtype; cfg jsonb; hoje date := (now() at time zone 'Africa/Maputo')::date; n int; custo bigint;
begin
  if v_id is null then raise exception 'Sessão inválida. Entra de novo.'; end if;
  select * into j from jogadores where id = v_id for update; if not found then raise exception 'Ainda não tens personagem.'; end if;
  select * into m from univ_matriculas where jogador_id = v_id and estado = 'ativa' for update; if not found then raise exception 'Não estás matriculado/a em nenhum curso.'; end if;
  cfg := _univ_cfg(m.univ);
  if j.preso_ate is not null and j.preso_ate > now() then raise exception 'Estás preso/a: não há aulas na cadeia.'; end if;
  if m.aulas >= 3 then raise exception 'Já tens as aulas deste semestre. Vai fazer o exame (na universidade).'; end if;
  n := case when j.estudo_dia = hoje then coalesce(j.estudo_hoje,0) else 0 end;
  if n >= 3 then raise exception 'Hoje já tiveste 3 aulas. Descansa a cabeça: amanhã há mais.'; end if;
  if coalesce(j.energia,0) < 20 then raise exception 'Estás cansado/a demais para uma aula (precisas de 20 de energia).'; end if;
  if coalesce(p_online,false) then
    if _sem_luz(v_id) then raise exception 'Há um apagão: sem eletricidade não dá para assistir à distância. Vai à universidade.'; end if;
  else
    if j.bairro is distinct from cfg->>'bairro' then raise exception 'Para ir às aulas tens de estar na universidade, em % (ou assiste à distância).', coalesce((select nome from bairros where id = cfg->>'bairro'), cfg->>'bairro'); end if;
    if _hora_maputo() not between 7 and 19 then raise exception 'As aulas presenciais são das 7h às 20h (hora de Maputo).'; end if;
  end if;
  custo := round(900 * (cfg->>'mult')::numeric * case when m.grau = 'mestrado' then 1.6 else 1 end / 3 * case when m.bolsa then 0.5 else 1 end * case when coalesce(p_online,false) then 0.75 else 1 end);
  if coalesce(j.kumbu,0) < custo then raise exception 'Faltam % MT para a propina desta aula.', custo - coalesce(j.kumbu,0); end if;
  update univ_matriculas set aulas = aulas + 1 where id = m.id;
  update jogadores set kumbu = kumbu - custo, energia = greatest(0, energia - 20), stress = least(100, coalesce(stress,0) + 4), estudo_dia = hoje, estudo_hoje = n + 1 where id = v_id;
  return _ret(v_id, '📚 Aula ' || (m.aulas + 1) || '/3 do semestre ' || (m.semestre + 1) || ' de ' || m.total_semestres || case when coalesce(p_online,false) then ' (à distância)' else '' end || ' · −' || custo || ' MT' || case when m.aulas + 1 >= 3 then ' · Já podes fazer o exame.' else '' end);
end $function$
;

CREATE OR REPLACE FUNCTION public.univ_boletim()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid := auth.uid();
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'curso', m.curso, 'nome', uc.nome, 'univ', m.univ, 'grau', m.grau, 'estado', m.estado, 'semestre', m.semestre, 'total', m.total_semestres,
      'reprovacoes', m.reprovacoes, 'bolsa', m.bolsa, 'historico', m.historico, 'notas', m.notas,
      'media', (select round(avg(x::numeric),1) from jsonb_array_elements_text(coalesce(m.notas,'[]'::jsonb)) x), 'desde', m.criado_em) order by m.criado_em desc)
    from univ_matriculas m left join univ_cursos uc on uc.univ = m.univ and uc.curso = m.curso where m.jogador_id = v_id), '[]'::jsonb);
end $function$
;

CREATE OR REPLACE FUNCTION public.univ_desistir()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid := auth.uid(); m univ_matriculas%rowtype;
begin
  select * into m from univ_matriculas where jogador_id = v_id and estado = 'ativa' for update; if not found then raise exception 'Não estás matriculado/a em nenhum curso.'; end if;
  update univ_matriculas set estado = 'desistiu' where id = m.id;
  return _ret(v_id, 'Desististe do curso. Os semestres que passaste ficam contados se te matriculareres outra vez.', 'info');
end $function$
;

CREATE OR REPLACE FUNCTION public.univ_estado()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare uid_me uuid := auth.uid();
begin
  return (
    select jsonb_agg(row_to_json(r))
    from (
      select * from univ_matriculas
      where jogador_id = uid_me
      order by criado_em desc
    ) r
  );
end;
$function$
;

CREATE OR REPLACE FUNCTION public.univ_estudar()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid := auth.uid(); j jogadores%rowtype; m univ_matriculas%rowtype; hoje date := (now() at time zone 'Africa/Maputo')::date; n int; ganho int; nova int;
begin
  if v_id is null then raise exception 'Sessão inválida. Entra de novo.'; end if;
  select * into j from jogadores where id = v_id for update; if not found then raise exception 'Ainda não tens personagem.'; end if;
  select * into m from univ_matriculas where jogador_id = v_id and estado = 'ativa' for update; if not found then raise exception 'Não estás matriculado/a em nenhum curso.'; end if;
  if j.preso_ate is not null and j.preso_ate > now() then raise exception 'Estás preso/a.'; end if;
  n := case when m.conf_dia = hoje then m.conf_n else 0 end;
  if n >= 4 then raise exception 'Hoje já estudaste 4 vezes. A cabeça precisa de descansar: amanhã há mais.'; end if;
  if m.confianca >= 100 then raise exception 'Já estás com confiança máxima. Vai fazer o exame!'; end if;
  if coalesce(j.energia,0) < 10 then raise exception 'Estás cansado/a demais para estudar (precisas de 10 de energia).'; end if;
  if coalesce(j.fome,100) < 15 then raise exception 'Com tanta fome não consegues concentrar-te. Come primeiro.'; end if;
  ganho := 8 + floor(random() * 7)::int + case when coalesce(j.stress,0) < 40 then 3 else 0 end + case when m.aulas >= 3 then 2 else 0 end;
  nova := least(100, m.confianca + ganho);
  update univ_matriculas set confianca = nova, conf_dia = hoje, conf_n = n + 1 where id = m.id;
  update jogadores set energia = greatest(0, energia - 10), stress = least(100, coalesce(stress,0) + 2) where id = v_id;
  return _ret(v_id, '📖 Estudaste em casa: confiança ' || m.confianca || '% → ' || nova || '% (+' || round(ganho * 0.03, 1) || ' pontos no exame) · ' || (n + 1) || '/4 hoje', 'bom');
end $function$
;

CREATE OR REPLACE FUNCTION public.univ_exame()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid := auth.uid(); j jogadores%rowtype; m univ_matriculas%rowtype; cfg jsonb; c univ_cursos%rowtype; nota numeric; media numeric; novo int; msg text; priv boolean; b numeric; conf0 int;
begin
  if v_id is null then raise exception 'Sessão inválida. Entra de novo.'; end if;
  select * into j from jogadores where id = v_id for update; if not found then raise exception 'Ainda não tens personagem.'; end if;
  select * into m from univ_matriculas where jogador_id = v_id and estado = 'ativa' for update; if not found then raise exception 'Não estás matriculado/a em nenhum curso.'; end if;
  cfg := _univ_cfg(m.univ); priv := not (cfg->>'publica')::boolean;
  select * into c from univ_cursos where univ = m.univ and curso = m.curso;
  if j.preso_ate is not null and j.preso_ate > now() then raise exception 'Estás preso/a.'; end if;
  if m.aulas < 3 then raise exception 'Ainda não tiveste as 3 aulas deste semestre (tens %).', m.aulas; end if;
  if j.bairro is distinct from cfg->>'bairro' then raise exception 'Os exames são presenciais: vai à universidade, em %.', coalesce((select nome from bairros where id = cfg->>'bairro'), cfg->>'bairro'); end if;
  if _hora_maputo() not between 7 and 19 then raise exception 'Os exames fazem-se das 7h às 20h (hora de Maputo).'; end if;
  if coalesce(j.kumbu,0) < 60 then raise exception 'A taxa do exame é 60 MT.'; end if;
  if coalesce(j.energia,0) < 15 then raise exception 'Estás cansado/a demais para o exame (precisas de 15 de energia).'; end if;
  conf0 := m.confianca;
  b := _bonus_exame(v_id, m.curso, m.grau, conf0);
  nota := greatest(0, least(20, round((10 + random() * 6 + b)::numeric, 1)));
  if nota >= 10 then
    novo := m.semestre + 1;
    update univ_matriculas set semestre = novo, aulas = 0, notas = coalesce(notas,'[]'::jsonb) || to_jsonb(nota), bolsa = nota >= 15, confianca = round(conf0 * 0.25),
      historico = coalesce(historico,'[]'::jsonb) || jsonb_build_object('sem', novo, 'nota', nota, 'passou', true, 'confianca', conf0, 'em', now()) where id = m.id;
    update jogadores set kumbu = kumbu - 60, energia = greatest(0, energia - 15), stress = least(100, coalesce(stress,0) + 6), estudo = least(12, coalesce(estudo,0) + 1), nivel_edu = least(10, coalesce(nivel_edu,0) + 1),
      cursos_feitos = coalesce(cursos_feitos,'{}'::jsonb) || jsonb_build_object(m.curso, coalesce((cursos_feitos->>m.curso)::int,0) + 1), reputacao = coalesce(reputacao,0) + case when priv then 1 else 0 end where id = v_id;
    msg := '✅ Aprovado/a ao semestre ' || novo || '/' || m.total_semestres || ' com ' || nota || '/20 (confiança ' || conf0 || '%)' || case when nota >= 15 then ' · Bolsa de mérito: −50% nas propinas do próximo semestre!' else '' end;
    if novo >= m.total_semestres then
      select round(avg(x::numeric), 1) into media from jsonb_array_elements_text(coalesce(m.notas,'[]'::jsonb) || to_jsonb(nota)) x;
      update univ_matriculas set estado = 'concluida', concluido = true where id = m.id;
      update jogadores set diplomas = coalesce(diplomas,'[]'::jsonb) || jsonb_build_object('curso', m.curso, 'grau', m.grau, 'univ', m.univ, 'nota', media, 'em', now()), reputacao = coalesce(reputacao,0) + 3 where id = v_id;
      msg := '🎓 Parabéns! Concluíste ' || m.grau || ' em ' || coalesce(c.nome, m.curso) || ' com média ' || media || '/20. O diploma já está no teu perfil.';
    end if;
    return _ret(v_id, msg, 'bom');
  else
    update univ_matriculas set reprovacoes = reprovacoes + 1, aulas = 2, confianca = round(conf0 * 0.6),
      historico = coalesce(historico,'[]'::jsonb) || jsonb_build_object('sem', m.semestre + 1, 'nota', nota, 'passou', false, 'confianca', conf0, 'em', now()) where id = m.id;
    update jogadores set kumbu = kumbu - 60, energia = greatest(0, energia - 15), stress = least(100, coalesce(stress,0) + 8) where id = v_id;
    return _ret(v_id, '❌ Reprovaste com ' || nota || '/20 (mínimo 10, confiança era ' || conf0 || '%). Estuda mais em casa para subir a confiança e repete o exame.', 'mau');
  end if;
end $function$
;

CREATE OR REPLACE FUNCTION public.univ_matricular(p_curso_id text, p_univ text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_ma univ_matriculas%rowtype;
BEGIN
  IF EXISTS (SELECT 1 FROM univ_matriculas WHERE jogador_id = v_uid AND curso = p_curso_id AND concluido = false) THEN
    RETURN jsonb_build_object('erro', 'ja_matriculado');
  END IF;
  INSERT INTO univ_matriculas (jogador_id, curso, univ, pago_ate)
  VALUES (v_uid, p_curso_id, p_univ, now() + interval '30 days')
  RETURNING * INTO v_ma;
  UPDATE jogadores SET universidade = p_univ, curso = p_curso_id WHERE id = v_uid;
  RETURN jsonb_build_object('matricula', to_jsonb(v_ma), 'ok', true);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.univ_matricular_curso(p_univ text, p_curso text, p_grau text DEFAULT 'licenciatura'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid := auth.uid(); j jogadores%rowtype; cfg jsonb := _univ_cfg(p_univ); c univ_cursos%rowtype; ad jsonb; vagas int; ocup int; fee bigint; total int; inicio int; media numeric;
begin
  if v_id is null then raise exception 'Sessão inválida. Entra de novo.'; end if;
  select * into j from jogadores where id = v_id for update; if not found then raise exception 'Ainda não tens personagem.'; end if;
  if cfg is null then raise exception 'Universidade desconhecida.'; end if;
  select * into c from univ_cursos where univ = p_univ and curso = p_curso; if not found then raise exception 'Esse curso não existe nessa universidade.'; end if;
  if p_grau not in ('licenciatura','mestrado') then raise exception 'Grau inválido.'; end if;
  if exists (select 1 from univ_matriculas where jogador_id = v_id and estado = 'ativa') then raise exception 'Já estás matriculado/a num curso. Termina-o ou desiste primeiro.'; end if;
  if j.preso_ate is not null and j.preso_ate > now() then raise exception 'Estás preso/a.'; end if;
  if j.bairro is distinct from cfg->>'bairro' then raise exception 'A matrícula faz-se na secretaria da universidade, em %.', coalesce((select nome from bairros where id = cfg->>'bairro'), cfg->>'bairro'); end if;
  if p_grau = 'licenciatura' then
    if _diploma_ok(j.diplomas, array[p_curso], 'licenciatura') then raise exception 'Já tens a licenciatura em %.', c.nome; end if;
    ad := j.admissoes->(p_univ||':'||p_curso);
    if (cfg->>'publica')::boolean and not (coalesce((ad->>'passou')::boolean, false) and (ad->>'ate')::timestamptz > now()) then raise exception 'Nas universidades públicas precisas de passar primeiro no exame de admissão (válido 30 dias).'; end if;
  else
    if not c.mestrado then raise exception 'Este curso não tem mestrado.'; end if;
    if not _diploma_ok(j.diplomas, array[p_curso], 'licenciatura') then raise exception 'Para o mestrado precisas da licenciatura em %.', c.nome; end if;
    if _diploma_ok(j.diplomas, array[p_curso], 'mestrado') then raise exception 'Já tens o mestrado em %.', c.nome; end if;
    media := _media_diploma(j.diplomas, array[p_curso]);
    if coalesce(media,0) < 12 then raise exception 'A média da licenciatura tem de ser 12 ou mais (tens %).', coalesce(media,0); end if;
  end if;
  vagas := case when p_grau = 'mestrado' then greatest(1, ceil(c.vagas / 2.0)::int) else c.vagas end;
  select count(*) into ocup from univ_matriculas where univ = p_univ and curso = p_curso and grau = p_grau and estado = 'ativa';
  if ocup >= vagas then raise exception 'Sem vagas em % (% de % lugares ocupados). Volta quando alguém acabar ou desistir.', c.nome, ocup, vagas; end if;
  fee := round(400 * (cfg->>'mult')::numeric * case when p_grau = 'mestrado' then 1.6 else 1 end);
  if coalesce(j.kumbu,0) < fee then raise exception 'A matrícula custa % MT e só tens % MT.', fee, coalesce(j.kumbu,0); end if;
  total := case when p_grau = 'mestrado' then 3 else c.semestres end;
  inicio := case when p_grau = 'licenciatura' then least(coalesce((j.cursos_feitos->>p_curso)::int, 0), total - 1) else 0 end;
  insert into univ_matriculas (jogador_id, curso, univ, grau, semestre, aulas, estado, total_semestres, pago_ate) values (v_id, p_curso, p_univ, p_grau, inicio, 0, 'ativa', total, now() + interval '30 days');
  update jogadores set kumbu = kumbu - fee, universidade = p_univ, curso = p_curso where id = v_id;
  return _ret(v_id, '🎓 Matriculado/a em ' || c.nome || ' (' || p_grau || ', ' || total || ' semestres)' || case when inicio > 0 then ' — já tens ' || inicio || ' semestre(s) feitos.' else '.' end || ' · −' || fee || ' MT');
end $function$
;

CREATE OR REPLACE FUNCTION public.univ_painel()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid := auth.uid(); j jogadores%rowtype; m univ_matriculas%rowtype; hoje date := (now() at time zone 'Africa/Maputo')::date; ativa jsonb := null; cfg jsonb; b numeric;
begin
  select * into j from jogadores where id = v_id; if not found then return null; end if;
  select * into m from univ_matriculas where jogador_id = v_id and estado = 'ativa';
  if found then
    cfg := _univ_cfg(m.univ); b := _bonus_exame(v_id, m.curso, m.grau, m.confianca);
    ativa := (to_jsonb(m) - 'historico') || jsonb_build_object('cfg', cfg, 'nome', (select nome from univ_cursos where univ = m.univ and curso = m.curso),
      'custo_aula', round(900 * (cfg->>'mult')::numeric * case when m.grau = 'mestrado' then 1.6 else 1 end / 3 * case when m.bolsa then 0.5 else 1 end),
      'media', (select round(avg(x::numeric), 1) from jsonb_array_elements_text(coalesce(m.notas,'[]'::jsonb)) x),
      'estudos_hoje', case when m.conf_dia = hoje then m.conf_n else 0 end,
      'chance_exame', round(100 * greatest(0, least(1, (6 + b) / 6.0))),
      'bonus_confianca', round(m.confianca * 0.03, 1));
  end if;
  return jsonb_build_object('ativa', ativa, 'diplomas', coalesce(j.diplomas,'[]'::jsonb), 'admissoes', coalesce(j.admissoes,'{}'::jsonb), 'pericias', coalesce(j.pericias,'{}'::jsonb),
    'hoje', case when j.estudo_dia = hoje then coalesce(j.estudo_hoje,0) else 0 end, 'limite', 3, 'sem_luz', _sem_luz(v_id),
    'cursos', (select jsonb_agg(jsonb_build_object('univ', c.univ, 'curso', c.curso, 'nome', c.nome, 'emoji', c.emoji, 'vagas', c.vagas, 'exame_min', c.exame_min, 'semestres', c.semestres, 'mestrado', c.mestrado,
        'ocupadas', (select count(*) from univ_matriculas x where x.univ = c.univ and x.curso = c.curso and x.grau = 'licenciatura' and x.estado = 'ativa'),
        'ocupadas_m', (select count(*) from univ_matriculas x where x.univ = c.univ and x.curso = c.curso and x.grau = 'mestrado' and x.estado = 'ativa')) order by c.univ, c.nome) from univ_cursos c),
    'curtos', (select jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'emoji', c.emoji, 'custo', c.custo, 'aulas', c.aulas, 'pericia', c.pericia, 'bairro', c.bairro, 'online', c.online,
        'nivel', floor(coalesce((j.pericias->>c.pericia)::numeric, 0)), 'feitas', coalesce((j.cursos_curtos->c.id->>'aulas')::int, 0),
        'custo_aula', round(c.custo * (floor(coalesce((j.pericias->>c.pericia)::numeric, 0)) + 1) / c.aulas)) order by c.ordem) from cursos_curtos c));
end $function$
;

CREATE OR REPLACE FUNCTION public.usar_movel(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype; t text; msg text; nm text;
begin
  select * into j from jogadores where id = auth.uid();
  if not found then raise exception 'Ainda não tens personagem'; end if;
  select tipo, nome into t, nm from mobilia where id = p_id and x is not null;
  if not found then raise exception 'Esse móvel não está colocado'; end if;
  if t = 'cama' then update jogadores set energia = least(coalesce(energia_max,100), coalesce(energia,0) + 20) where id = j.id; msg := '😴 Descansaste na cama. Energia +20';
  elsif t = 'sofa' then update jogadores set energia = least(coalesce(energia_max,100), coalesce(energia,0) + 10) where id = j.id; msg := '🛋️ Descansaste no sofá. Energia +10';
  elsif t = 'espreguicadeira' then update jogadores set energia = least(coalesce(energia_max,100), coalesce(energia,0) + 12), humor = least(100, coalesce(humor,50) + 4) where id = j.id; msg := '🏖️ Apanhaste sol na espreguiçadeira. Energia +12, humor +4';
  elsif t = 'tv' then update jogadores set humor = least(100, coalesce(humor,50) + 5) where id = j.id; msg := '📺 Viste TV. Humor +5.';
  elsif t = 'som' then update jogadores set humor = least(100, coalesce(humor,50) + 4) where id = j.id; msg := '🔊 Ouviste marrabenta. Humor +4.';
  elsif t in ('banheira','chuveiro') then update jogadores set humor = least(100, coalesce(humor,50) + 4), saude = least(100, coalesce(saude,50) + 2) where id = j.id; msg := '🚿 Tomaste banho. Humor +4, saúde +2.';
  elsif t = 'churrasqueira' then
    if coalesce(j.fome,0) >= 100 then raise exception 'Não tens fome.'; end if;
    update jogadores set fome = least(100, coalesce(fome,0) + 25), humor = least(100, coalesce(humor,50) + 3) where id = j.id; msg := '🍖 Grelhaste uns espetinhos. Fome +25.';
  elsif t in ('passadeira','halteres','bicicleta') then
    if coalesce(j.energia,0) < 10 then raise exception 'Estás cansado/a demais para treinar.'; end if;
    update jogadores set energia = greatest(0, coalesce(energia,0) - 10), saude = least(100, coalesce(saude,50) + 3), humor = least(100, coalesce(humor,50) + 2) where id = j.id; msg := '🏋️ Treinaste em casa. Saúde +3, humor +2, energia -10.';
  else msg := '✅ Usaste: ' || coalesce(nm, t) || '.';
  end if;
  select * into j from jogadores where id = j.id;
  return jsonb_build_object('ok', true, 'msg', msg, 'tipo', 'bom', 'jogador', to_jsonb(j));
end $function$
;

CREATE OR REPLACE FUNCTION public.usar_piscina(p_tipo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype; en int; ds int; dfo int := 0; dh int; msg text;
begin
  select * into j from jogadores where id = auth.uid() for update;
  if not found then raise exception 'Ainda não tens personagem'; end if;
  if j.casa is null or j.casa not in ('casa_praia_costa_do_sol','vivenda_sommerschield','vivenda_vip_costa_do_sol') then raise exception 'A tua casa não tem piscina.'; end if;
  if p_tipo = 'nadar' then en := 12; ds := 20; dfo := 3; dh := 8; msg := '🏊 Nadaste uns bons comprimentos.';
  elsif p_tipo = 'boiar' then en := 0; ds := 12; dh := 6; msg := '🛟 Boiaste ao sol sem pensar em nada.';
  elsif p_tipo = 'mergulhar' then en := 5; ds := 10; dh := 10; msg := '🤽 Mergulho de cabeça! Que refrescante.';
  else raise exception 'Isso não se faz na piscina.'; end if;
  if coalesce(j.energia, 0) < en then raise exception 'Estás sem energia (precisas de %).', en; end if;
  update jogadores set energia = energia - en, stress = greatest(0, coalesce(stress,0) - ds), felicidade = least(100, coalesce(felicidade,0) + dh),
    humor = least(100, coalesce(humor,0) + dh), forma = least(100, coalesce(forma,0) + dfo) where id = j.id;
  return public._ret(j.id, msg || ' Stress −' || ds || ', humor +' || dh || '.');
end $function$
;

CREATE OR REPLACE FUNCTION public.veiculo_comprar(p_tipo text, p_nome text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me  uuid := auth.uid();
  jj      jogadores%rowtype;
  preco   bigint;
  novo_id uuid;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;

  CASE p_tipo
    WHEN 'bicicleta'  THEN preco := 3600;
    WHEN 'moto'       THEN preco := 11000;
    WHEN 'carro'      THEN preco := 36000;
    WHEN 'pickup'     THEN preco := 50000;
    WHEN 'suv'        THEN preco := 86000;
    WHEN 'barco'      THEN preco := 21000;
    ELSE RETURN jsonb_build_object('erro', 'tipo_invalido');
  END CASE;

  IF jj.kumbu < preco THEN RETURN jsonb_build_object('erro', 'sem_kumbu', 'precisa', preco); END IF;

  UPDATE jogadores SET kumbu = kumbu - preco, veiculo = p_tipo WHERE id = uid_me;

  INSERT INTO veiculos (jogador_id, tipo, nome, preco)
  VALUES (uid_me, p_tipo, p_nome, preco)
  RETURNING id INTO novo_id;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;

  RETURN jsonb_build_object(
    'ok',      true,
    'id',      novo_id,
    'tipo',    p_tipo,
    'preco',   preco,
    'jogador', to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.veiculo_vender(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  vv     veiculos%rowtype;
  ganho  bigint;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  SELECT * INTO vv FROM veiculos WHERE id = p_id AND jogador_id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'veiculo_nao_encontrado'); END IF;

  ganho := ROUND(vv.preco * 0.6);
  UPDATE jogadores SET kumbu = kumbu + ganho, veiculo = NULL WHERE id = uid_me;
  DELETE FROM veiculos WHERE id = p_id;

  SELECT * INTO jj FROM jogadores WHERE id = uid_me;

  RETURN jsonb_build_object(
    'ok',      true,
    'ganho',   ganho,
    'jogador', to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.veiculos_do_lar()
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
AS $function$
  select '[]'::jsonb;
$function$
;

CREATE OR REPLACE FUNCTION public.veiculos_ver()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  result jsonb;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id',          v.id,
      'tipo',        v.tipo,
      'nome',        v.nome,
      'extras',      v.extras,
      'preco',       v.preco,
      'comprado_em', v.comprado_em
    ) ORDER BY v.comprado_em
  ) INTO result
  FROM veiculos v
  WHERE v.jogador_id = uid_me;

  RETURN jsonb_build_object('veiculos', COALESCE(result, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.vender_animal(p_animal_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  an     animais%rowtype;
  ganho  bigint;
  preco_base bigint;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  SELECT * INTO an FROM animais WHERE id = p_animal_id AND jogador_id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'animal_nao_encontrado'); END IF;
  preco_base := CASE an.tipo
    WHEN 'peixe'    THEN 360
    WHEN 'papagaio' THEN 1100
    WHEN 'gato'     THEN 1800
    WHEN 'cao'      THEN 3600
    ELSE 360
  END;
  ganho := ROUND(preco_base * 0.5);
  UPDATE jogadores SET kumbu = kumbu + ganho WHERE id = uid_me;
  DELETE FROM animais WHERE id = p_animal_id;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '🐾 Vendeste ' || an.nome || ' por ' || ganho || ' MT!',
    'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.vender_colheita()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me      uuid := auth.uid();
  jj          jogadores%rowtype;
  preco       bigint := 1300;
  n_colheitas integer;
  total       bigint;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  n_colheitas := COALESCE(jj.colheitas, 0);
  IF n_colheitas = 0 THEN
    RETURN jsonb_build_object('erro', 'sem_colheitas', 'msg', 'Não tens colheitas para vender!');
  END IF;
  total := n_colheitas * preco;
  UPDATE jogadores
  SET kumbu = kumbu + total,
      colheitas = 0
  WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object(
    'ok', true,
    'msg', '💰 Vendeste ' || n_colheitas || ' colheitas por ' || total || ' MT!',
    'tipo', 'bom',
    'jogador', to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.vender_imovel(p_prop bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); pr propriedades%rowtype; c casas%rowtype; v_valor bigint;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sem sessão.'; END IF;
  SELECT * INTO pr FROM propriedades WHERE id = p_prop AND dono = v_uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Esse imóvel não é teu.'; END IF;
  SELECT * INTO c FROM casas WHERE id = pr.casa;
  IF c.preco_ouro IS NOT NULL THEN RAISE EXCEPTION 'As casas VIP não se vendem.'; END IF;
  v_valor := floor(c.renda * 60 * 0.85)::bigint;
  PERFORM public._despejar(pr.id, '🏚️ O dono vendeu ' || c.nome || ' à imobiliária e tiveste de sair.');
  UPDATE jogadores SET casa = NULL, propriedade = NULL, renda_paga_ate = NULL WHERE id = v_uid AND propriedade = pr.id;
  UPDATE jogadores SET kumbu = kumbu + v_valor WHERE id = v_uid;
  DELETE FROM propriedades WHERE id = pr.id;
  RETURN jsonb_build_object('ok', true, 'tipo', 'bom', 'msg', '🏢 Vendeste ' || c.nome || ' à imobiliária por ' || v_valor || ' MT.', 'jogador', public.jogador_json(v_uid));
END $function$
;

CREATE OR REPLACE FUNCTION public.vender_item(p_item text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype; it itens%rowtype; ganho bigint;
begin
  select * into j from jogadores where id = auth.uid() for update;
  if not found then raise exception 'Ainda não tens personagem'; end if;
  select * into it from itens where id = p_item;
  if not found then raise exception 'Esse item não existe.'; end if;
  if not (p_item = any(coalesce(j.itens, '{}'))) then raise exception 'Não tens isto.'; end if;
  ganho := round(it.preco / 2.0);
  update jogadores set kumbu = kumbu + ganho, itens = array_remove(coalesce(itens, '{}'), p_item) where id = j.id;
  return public._ret(j.id, '💰 ' || it.nome || ' vendido por ' || ganho || ' MT.');
end $function$
;

CREATE OR REPLACE FUNCTION public.vender_movel(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare j jogadores%rowtype; v bigint;
begin
  select coalesce(mv.preco, 0) / 2 into v from mobilia mb left join moveis mv on mv.id = mb.movel where mb.id = p_id and mb.dono = auth.uid();
  if not found then raise exception 'Esse móvel não é teu'; end if;
  delete from mobilia where id = p_id and dono = auth.uid();
  update jogadores set kumbu = kumbu + v where id = auth.uid();
  select * into j from jogadores where id = auth.uid();
  return jsonb_build_object('ok', true, 'msg', '💰 Vendeste o móvel por ' || v || ' MT.', 'tipo', 'bom', 'jogador', to_jsonb(j));
end $function$
;

CREATE OR REPLACE FUNCTION public.vender_veiculo(p_veiculo_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  vei    veiculos%rowtype;
  ganho  bigint;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  SELECT * INTO vei FROM veiculos WHERE id = p_veiculo_id AND jogador_id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'veiculo_nao_encontrado'); END IF;
  -- Vender por 60% do preço
  ganho := ROUND(vei.preco * 0.6);
  UPDATE jogadores SET kumbu = kumbu + ganho WHERE id = uid_me;
  DELETE FROM veiculos WHERE id = p_veiculo_id;
  -- Se era o veículo principal, limpar
  IF jj.veiculo = vei.tipo THEN
    UPDATE jogadores SET veiculo = NULL WHERE id = uid_me;
  END IF;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '🚗 Vendeste o ' || vei.nome || ' por ' || ganho || ' MT!',
    'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ver_animais()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  lista  jsonb;
BEGIN
  SELECT jsonb_agg(to_jsonb(a) ORDER BY a.criado_em ASC) INTO lista
  FROM animais a
  WHERE a.jogador_id = uid_me;
  RETURN jsonb_build_object('ok', true, 'animais', COALESCE(lista, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ver_bilhetes()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  result jsonb;
  hoje   date := current_date;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id',         b.id,
      'numero',     b.numero,
      'valor',      b.valor,
      'premio',     b.premio,
      'ganhou',     b.ganhou,
      'criado_em',  b.criado_em
    ) ORDER BY b.criado_em DESC
  ) INTO result
  FROM bilhetes b
  WHERE b.jogador_id = uid_me
    AND b.tipo = 'lotaria'
    AND b.criado_em >= hoje;

  RETURN jsonb_build_object(
    'bilhetes', COALESCE(result, '[]'::jsonb),
    'data',     hoje,
    'sorteio',  '20:00'
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ver_comentarios(p_pub_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  result jsonb;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id',        c.id,
      'autor_id',  c.autor_id,
      'nome',      j.nome,
      'texto',     c.texto,
      'criado_em', c.criado_em
    ) ORDER BY c.criado_em ASC
  ) INTO result
  FROM comentarios c
  JOIN jogadores j ON j.id = c.autor_id
  WHERE c.publicacao_id = p_pub_id;

  RETURN jsonb_build_object(
    'comentarios', COALESCE(result, '[]'::jsonb)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ver_dms(p_outro uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me   uuid := auth.uid();
  mensagens jsonb;
  conversas jsonb;
BEGIN
  IF p_outro IS NOT NULL THEN
    -- Ver conversa específica
    SELECT jsonb_agg(
      jsonb_build_object(
        'id',        d.id,
        'de',        d.de,
        'para',      d.para,
        'texto',     d.texto,
        'lida',      d.lida,
        'criado_em', d.criado_em,
        'sou_eu',    (d.de = uid_me)
      ) ORDER BY d.criado_em ASC
    ) INTO mensagens
    FROM dms d
    WHERE (d.de = uid_me AND d.para = p_outro)
       OR (d.de = p_outro AND d.para = uid_me);

    -- Marcar como lidas
    UPDATE dms SET lida = true WHERE para = uid_me AND de = p_outro AND NOT lida;

    RETURN jsonb_build_object(
      'mensagens', COALESCE(mensagens, '[]'::jsonb),
      'com',       p_outro
    );
  ELSE
    -- Listar conversas (última mensagem de cada)
    SELECT jsonb_agg(
      jsonb_build_object(
        'jogador_id', outro,
        'nome',       j.nome,
        'ultima',     ultima_msg,
        'nao_lidas',  nao_lidas,
        'quando',     quando
      ) ORDER BY quando DESC
    ) INTO conversas
    FROM (
      SELECT
        CASE WHEN de = uid_me THEN para ELSE de END AS outro,
        MAX(texto) AS ultima_msg,
        MAX(criado_em) AS quando,
        COUNT(*) FILTER (WHERE para = uid_me AND NOT lida) AS nao_lidas
      FROM dms
      WHERE de = uid_me OR para = uid_me
      GROUP BY outro
    ) conv
    JOIN jogadores j ON j.id = conv.outro;

    RETURN jsonb_build_object(
      'conversas', COALESCE(conversas, '[]'::jsonb)
    );
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ver_feed(p_limite integer DEFAULT 20, p_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  result jsonb;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('posts', '[]'::jsonb); END IF;

  SELECT jsonb_agg(
    jsonb_build_object(
      'id',         p.id,
      'autor_id',   p.autor_id,
      'nome',       j.nome,
      'texto',      p.texto,
      'tipo',       p.tipo,
      'bairro',     p.bairro,
      'criado_em',  p.criado_em,
      'n_gostos',   (SELECT COUNT(*) FROM gostos g WHERE g.post_id = p.id),
      'n_comentarios', (SELECT COUNT(*) FROM comentarios c WHERE c.publicacao_id = p.id),
      'dei_gosto',  EXISTS (SELECT 1 FROM gostos g WHERE g.post_id = p.id AND g.jogador_id = uid_me)
    ) ORDER BY p.criado_em DESC
  ) INTO result
  FROM publicacoes p
  JOIN jogadores j ON j.id = p.autor_id
  WHERE (
    -- Do meu bairro
    p.bairro = jj.bairro
    OR
    -- De quem sigo
    p.autor_id IN (SELECT seguido FROM seguir WHERE seguidor = uid_me)
    OR
    -- Meus próprios posts
    p.autor_id = uid_me
  )
  AND NOT EXISTS (
    SELECT 1 FROM bloqueios b 
    WHERE (b.de = uid_me AND b.para = p.autor_id) 
       OR (b.de = p.autor_id AND b.para = uid_me)
  )
  ORDER BY p.criado_em DESC
  LIMIT LEAST(p_limite, 50) OFFSET p_offset;

  RETURN jsonb_build_object(
    'posts',  COALESCE(result, '[]'::jsonb),
    'bairro', jj.bairro
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ver_mensagens(p_outro uuid, p_limite integer DEFAULT 50)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  msgs   jsonb;
BEGIN
  UPDATE mensagens SET lida = true WHERE para_id = uid_me AND de_id = p_outro AND NOT lida;
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', m.id, 'de_id', m.de_id, 'para_id', m.para_id,
      'texto', m.texto, 'lida', m.lida, 'criado_em', m.criado_em
    ) ORDER BY m.criado_em ASC
  ) INTO msgs
  FROM mensagens m
  WHERE (m.de_id = uid_me AND m.para_id = p_outro)
     OR (m.de_id = p_outro AND m.para_id = uid_me)
  LIMIT LEAST(p_limite, 100);
  RETURN jsonb_build_object('ok', true, 'mensagens', COALESCE(msgs, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ver_notificacoes(p_limite integer DEFAULT 20)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  notifs jsonb;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', n.id, 'tipo', n.tipo, 'texto', n.texto,
      'origem_id', n.origem_id, 'referencia', n.referencia,
      'lida', n.lida, 'criado_em', n.criado_em
    ) ORDER BY n.criado_em DESC
  ) INTO notifs
  FROM notificacoes n
  WHERE n.jogador_id = uid_me
  LIMIT LEAST(p_limite, 50);
  UPDATE notificacoes SET lida = true WHERE jogador_id = uid_me AND NOT lida;
  RETURN jsonb_build_object('ok', true, 'notificacoes', COALESCE(notifs, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ver_seguidores(p_outro uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
AS $function$
DECLARE
  uid_me  uuid := auth.uid();
  alvo_id uuid;
  seguidores jsonb;
  seguindo   jsonb;
BEGIN
  alvo_id := COALESCE(p_outro, uid_me);

  SELECT jsonb_agg(jsonb_build_object('id', j.id, 'nome', j.nome) ORDER BY s.criado_em DESC)
  INTO seguidores
  FROM seguir s JOIN jogadores j ON j.id = s.quem WHERE s.alvo = alvo_id;

  SELECT jsonb_agg(jsonb_build_object('id', j.id, 'nome', j.nome) ORDER BY s.criado_em DESC)
  INTO seguindo
  FROM seguir s JOIN jogadores j ON j.id = s.alvo WHERE s.quem = alvo_id;

  RETURN jsonb_build_object(
    'seguidores', COALESCE(seguidores, '[]'::jsonb),
    'seguindo',   COALESCE(seguindo, '[]'::jsonb)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.ver_veiculos()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  lista  jsonb;
BEGIN
  SELECT jsonb_agg(to_jsonb(v) ORDER BY v.comprado_em ASC) INTO lista
  FROM veiculos v
  WHERE v.jogador_id = uid_me;
  RETURN jsonb_build_object('ok', true, 'veiculos', COALESCE(lista, '[]'::jsonb));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.veterinario(p_animal_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  an     animais%rowtype;
  custo  bigint := 710;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  SELECT * INTO an FROM animais WHERE id = p_animal_id AND jogador_id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'animal_nao_encontrado'); END IF;
  IF COALESCE(jj.kumbu, 0) < custo THEN RETURN jsonb_build_object('erro', 'sem_dinheiro'); END IF;
  UPDATE jogadores SET kumbu = kumbu - custo WHERE id = uid_me;
  UPDATE animais SET saude = 100, fome = LEAST(100, fome + 20), felicidade = LEAST(100, felicidade + 10)
  WHERE id = p_animal_id;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  RETURN jsonb_build_object('ok', true, 'msg', '🩺 ' || an.nome || ' foi ao veterinário! -' || custo || ' MT.',
    'tipo', 'bom', 'jogador', to_jsonb(jj));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.viajar(p_destino text, p_meio text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  v_uid uuid := auth.uid(); j public.jogadores%rowtype; a public.bairros%rowtype; b public.bairros%rowtype;
  v_d double precision; v_p bigint; v_en int; v_mesma boolean; v_barato bigint; v_itens text[]; v_gas bigint; v_voo bigint;
begin
  if v_uid is null then raise exception 'Sessão inválida. Entra de novo.'; end if;
  select * into j from public.jogadores where id = v_uid for update;
  if not found then raise exception 'Ainda não tens personagem.'; end if;
  if j.bairro = 'cadeia' or (j.preso_ate is not null and j.preso_ate > now()) then raise exception 'Estás preso/a. Daqui não sai nenhum transporte.'; end if;
  select * into a from public.bairros where id = j.bairro;
  select * into b from public.bairros where id = p_destino;
  if a.id is null or b.id is null or b.x is null or a.x is null then raise exception 'Destino inválido.'; end if;
  if b.id = 'cadeia' then raise exception 'Destino inválido.'; end if;
  if b.id = a.id then raise exception 'Já estás aí.'; end if;
  v_d := sqrt((a.x - b.x) ^ 2 + (a.y - b.y) ^ 2);
  v_mesma := coalesce(a.provincia, 'maputo') = coalesce(b.provincia, 'maputo');
  v_itens := coalesce(j.itens, '{}') || coalesce((select itens from jogadores where id = j.casado_com), '{}');

  if p_meio = 'privado' then
    select least(max(0), 0) into v_voo from itens limit 1;
    select max(greatest(71, floor(it.preco * 0.0014 / 70 + 0.5) * 70)) into v_voo from (select it2.preco from itens it2 where it2.categoria = 'aviao' and it2.id = any(v_itens) order by it2.preco limit 1) it;
    if v_voo is null then raise exception 'Não tens avião próprio.'; end if;
    v_p := v_voo; v_en := 2;
  elsif p_meio = 'mota' then
    if not (v_itens && array['scooter','mota','superbike']) then raise exception 'Não tens mota.'; end if;
    if not v_mesma then raise exception 'Esse transporte não serve para essa viagem.'; end if;
    v_p := 7 + floor(v_d * 40 / 50 + 0.5) * 3; v_en := 4 + floor(v_d + 0.5);
  elsif p_meio = 'carro' then
    if not (v_itens && array['carro','carrinha','citadino','sedan','pickup','jipe','suv_luxo','desportivo','superdesportivo','hipercarro','turbilhao']) then raise exception 'Não tens carro.'; end if;
    select coalesce(max(floor(it.preco * 0.0007 / 35 + 0.5) * 35), 0) into v_gas from itens it where it.categoria = 'veiculo' and it.id = any(v_itens) and it.id not in ('mota','scooter','superbike','candongueiro_ouro','bicicleta');
    if v_d > 30 then v_p := floor(v_d * 30 / 100 + 0.5) * 7; v_en := 35;
    else v_p := greatest(21 + floor(v_d * 100 / 50 + 0.5) * 4, v_gas); v_en := 2; end if;
  elsif p_meio = 'barco' then
    raise exception 'Esse transporte ainda não está disponível aqui.';
  elsif v_mesma then
    if p_meio not in ('candongueiro', 'kupapata', 'taxi', 'boleia') then raise exception 'Esse transporte não serve para essa viagem.'; end if;
  else
    if p_meio not in ('autocarro', 'boleia') then raise exception 'Esse transporte não serve para essa viagem.'; end if;
  end if;

  if p_meio = 'candongueiro' then v_p := 7 + floor(v_d * 60 / 50 + 0.5) * 3; v_en := 8 + floor(v_d * 2 + 0.5);
  elsif p_meio = 'kupapata' then v_p := 14 + floor(v_d * 180 / 50 + 0.5) * 4; v_en := 5 + floor(v_d + 0.5);
  elsif p_meio = 'taxi' then v_p := 71 + floor(v_d * 6 + 0.5) * 7; v_en := 3;
  elsif p_meio = 'autocarro' then v_p := 140 + floor(v_d * 30 / 100 + 0.5) * 7; v_en := 40;
  elsif p_meio = 'boleia' then
    v_barato := case when v_mesma then 7 + floor(v_d * 60 / 50 + 0.5) * 3 else 140 + floor(v_d * 30 / 100 + 0.5) * 7 end;
    if j.kumbu >= v_barato then raise exception 'Ainda tens dinheiro: paga um transporte.'; end if;
    v_p := 0; v_en := case when v_d > 30 then 45 else 12 + floor(v_d * 2 + 0.5) end;
  end if;

  if j.kumbu < v_p then raise exception 'Faltam % MT para esta viagem.', (v_p - j.kumbu); end if;
  update public.jogadores set kumbu = kumbu - v_p, energia = greatest(0, energia - v_en), bairro = b.id where id = v_uid;
  return jsonb_build_object('jogador', public.jogador_json(v_uid), 'msg', 'Chegaste a ' || b.nome || '. −' || v_p || ' MT, −' || v_en || ' energia.', 'tipo', 'info');
end $function$
;

CREATE OR REPLACE FUNCTION public.viajar(p_bairro text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  uid_me uuid := auth.uid();
  jj     jogadores%rowtype;
  destino bairros%rowtype;
  custo  bigint := 140;
BEGIN
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'sem_jogador'); END IF;
  IF jj.bairro = p_bairro THEN RETURN jsonb_build_object('erro', 'ja_aqui'); END IF;
  IF COALESCE(jj.preso_ate > now(), false) THEN RETURN jsonb_build_object('erro', 'preso'); END IF;

  SELECT * INTO destino FROM bairros WHERE id = p_bairro;
  IF NOT FOUND THEN RETURN jsonb_build_object('erro', 'bairro_invalido'); END IF;

  IF COALESCE(jj.kumbu, 0) < custo THEN RETURN jsonb_build_object('erro', 'sem_dinheiro', 'precisa', custo); END IF;

  UPDATE jogadores SET kumbu = kumbu - custo, bairro = p_bairro WHERE id = uid_me;
  SELECT * INTO jj FROM jogadores WHERE id = uid_me;

  RETURN jsonb_build_object(
    'ok',    true,
    'msg',   '🚌 Viajaste de chapa para ' || destino.nome || '! -' || custo || ' MT.',
    'tipo',  'bom',
    'jogador', to_jsonb(jj)
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.vida_boa_evento()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN jsonb_build_object('evento', NULL);
END; $function$
;

CREATE OR REPLACE FUNCTION public.vida_boa_visto()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  RETURN jsonb_build_object('ok', true);
END; $function$
;

CREATE OR REPLACE FUNCTION public.votar(p_candidato uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare e eleicoes%rowtype; mid text := _mun(auth.uid());
begin
  select * into e from eleicoes where municipio = mid and not resolvida order by id desc limit 1;
  if not found then raise exception 'Não há eleição aberta.'; end if;
  if exists (select 1 from votos where eleicao_id = e.id and eleitor = auth.uid()) then raise exception 'Já votaste nesta eleição.'; end if;
  if not exists (select 1 from candidatos where eleicao_id = e.id and jogador_id = p_candidato) then raise exception 'Esse candidato não existe.'; end if;
  insert into votos values (e.id, auth.uid(), p_candidato);
  update candidatos set votos = votos + 1 where eleicao_id = e.id and jogador_id = p_candidato;
  return _ret(auth.uid(), '🗳️ Voto registado.', 'bom');
end $function$
;

CREATE OR REPLACE FUNCTION public.word_similarity(text, text)
 RETURNS real
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$word_similarity$function$
;

CREATE OR REPLACE FUNCTION public.word_similarity_commutator_op(text, text)
 RETURNS boolean
 LANGUAGE c
 STABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$word_similarity_commutator_op$function$
;

CREATE OR REPLACE FUNCTION public.word_similarity_dist_commutator_op(text, text)
 RETURNS real
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$word_similarity_dist_commutator_op$function$
;

CREATE OR REPLACE FUNCTION public.word_similarity_dist_op(text, text)
 RETURNS real
 LANGUAGE c
 IMMUTABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$word_similarity_dist_op$function$
;

CREATE OR REPLACE FUNCTION public.word_similarity_op(text, text)
 RETURNS boolean
 LANGUAGE c
 STABLE PARALLEL SAFE STRICT
AS '$libdir/pg_trgm', $function$word_similarity_op$function$
;
