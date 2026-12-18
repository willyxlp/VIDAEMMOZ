-- 2026-12-18 — viajar: combustível do carro/avião pelo consumo e distância, não pelo preço do veículo (hipercarro cobrava 7.980 MT para ir ao bairro ao lado).
-- Desfazer: 20261218_combustivel_justo_rollback.sql (volta à fórmula de 15 dez)
create or replace function public.viajar(p_destino text, p_meio text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public', 'extensions', 'pg_temp'
as $function$
declare
  v_uid uuid := auth.uid(); j public.jogadores%rowtype; a public.bairros%rowtype; b public.bairros%rowtype;
  v_d double precision; v_p bigint; v_en int; v_mesma boolean; v_barato bigint; v_itens text[]; v_gas bigint; v_fc numeric; v_voo bigint; v_comb int; v_est numeric;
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
    select max(greatest(71, floor(it.preco * 0.0001 / 70 + 0.5) * 70)) into v_voo from (select it2.preco from itens it2 where it2.categoria = 'aviao' and it2.id = any(v_itens) order by it2.preco limit 1) it;
    if v_voo is null then raise exception 'Não tens avião próprio.'; end if;
    v_p := v_voo; v_en := 2;
  elsif p_meio = 'mota' then
    if not (v_itens && array['scooter','mota','superbike']) then raise exception 'Não tens mota.'; end if;
    if not v_mesma then raise exception 'Esse transporte não serve para essa viagem.'; end if;
    v_p := 7 + floor(v_d * 40 / 50 + 0.5) * 3; v_en := 4 + floor(v_d + 0.5);
  elsif p_meio = 'carro' then
    if not (v_itens && array['carro','carrinha','citadino','sedan','pickup','jipe','suv_luxo','desportivo','superdesportivo','hipercarro','turbilhao']) then raise exception 'Não tens carro.'; end if;
    -- combustível pelo consumo e pela distância (carro mais económico que tens), não pelo preço do carro
    select coalesce(min(case it.id when 'carro' then 1 when 'citadino' then 1 when 'carrinha' then 1.5 when 'sedan' then 1.2 when 'pickup' then 2 when 'jipe' then 2.2 when 'suv_luxo' then 2.5 when 'desportivo' then 3 when 'superdesportivo' then 3.5 else 4 end), 0) into v_fc from itens it where it.categoria = 'veiculo' and it.id = any(v_itens) and it.id in ('carro','citadino','carrinha','sedan','pickup','jipe','suv_luxo','desportivo','superdesportivo','hipercarro','turbilhao');
    v_gas := case when v_fc = 0 then 0 else greatest(1, floor(v_d * 10 + 0.5)) * floor(90 * v_fc + 0.5) end;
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
    if j.mola >= v_barato then raise exception 'Ainda tens dinheiro: paga um transporte.'; end if;
    v_p := 0; v_en := case when v_d > 30 then 45 else 12 + floor(v_d * 2 + 0.5) end;
  end if;

  -- 2026-12-15: o cliente (js/governo.js ajustarViagem) já mostrava estes ajustes, mas o servidor cobrava o preço base.
  -- 4x4 (pickup/jipe/suv) entre províncias gasta só 15 de energia
  if p_meio = 'carro' and v_itens && array['pickup','jipe','suv_luxo'] and not v_mesma then v_en := 15; end if;
  -- meios a gasolina: preço × (gasolina de hoje / 90); dentro da província, estradas más gastam mais energia
  if p_meio in ('candongueiro','kupapata','taxi','mota','carro','autocarro') then
    select combustivel into v_comb from public.pais_comb order by dia desc limit 1;
    v_p := greatest(1, floor(v_p * round(coalesce(v_comb, 90) / 90.0, 2) + 0.5));
    if v_mesma then
      select estradas into v_est from public.municipios where b.id = any(bairros) limit 1;
      v_en := v_en + floor((100 - coalesce(v_est, 50)) / 25.0 + 0.5)::int;
    end if;
  end if;

  if j.mola < v_p then raise exception 'Faltam % MT para esta viagem.', (v_p - j.mola); end if;
  update public.jogadores set mola = mola - v_p, energia = greatest(0, energia - v_en), bairro = b.id where id = v_uid;
  return jsonb_build_object('jogador', public.jogador_json(v_uid), 'msg', 'Chegaste a ' || b.nome || '. −' || v_p || ' MT, −' || v_en || ' energia.', 'tipo', 'info');
end $function$;
