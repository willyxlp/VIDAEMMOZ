-- 21 dez 2026 — cozinhar em casa (fogão): o cliente chamava cozinhar2, que não existia («Em breve»).
-- Custo = 55% do preço do restaurante (mín. 1 MT); estrelas do mini-jogo: 0=-20%, 1=-10%, 2=normal, 3=+20%, null (saltou)=normal.
-- p_comida null = prato rápido (xima com peixe): 7 MT, barriga +30, felicidade +3, energia +5.
create or replace function public.cozinhar2(p_movel uuid, p_comida text default null, p_estrelas int default null)
returns jsonb language plpgsql security definer set search_path to 'public','extensions','pg_temp' as $$
declare u uuid := auth.uid(); j jogadores%rowtype; c comidas%rowtype; custo bigint; m numeric := 1;
        v_fome int; v_fel int; v_en int; nm text;
begin
  select * into j from jogadores where id = u for update;
  if not found then raise exception 'Ainda não tens personagem.'; end if;
  if not exists (select 1 from mobilia where id = p_movel and tipo = 'fogao' and x is not null and (dono = u or lar_de = u)) then
    raise exception 'Precisas de um fogão teu, colocado em casa.'; end if;
  if coalesce(j.fome,0) >= 100 then raise exception 'Não tens fome.'; end if;
  if p_estrelas is not null then m := case when p_estrelas <= 0 then 0.8 when p_estrelas = 1 then 0.9 when p_estrelas = 2 then 1.0 else 1.2 end; end if;
  if p_comida is null then
    custo := 7; v_fome := 30; v_fel := 3; v_en := 5; nm := 'prato rápido (xima com peixe)';
  else
    select * into c from comidas where id = p_comida and caseira;
    if not found then raise exception 'Esse prato não se faz em casa.'; end if;
    custo := greatest(1, round(c.preco * 0.55)); v_fome := c.fome; v_fel := coalesce(c.felicidade,0) + 2; v_en := coalesce(c.energia,0); nm := c.nome;
  end if;
  if coalesce(j.mola,0) < custo then raise exception 'Não tens dinheiro para os ingredientes: precisas de % MT.', custo; end if;
  update jogadores set
    mola = mola - custo,
    fome = least(100, coalesce(fome,0) + round(v_fome * m)::int),
    felicidade = least(100, coalesce(felicidade,50) + round(v_fel * m)::int),
    humor = least(100, coalesce(humor,50) + round(v_fel * m)::int),
    stress = greatest(0, coalesce(stress,0) - greatest(0, round(v_fel * m)::int / 2)),
    energia = least(coalesce(energia_max,100), coalesce(energia,0) + round(v_en * m)::int),
    guia = case when coalesce(guia,'{}'::jsonb) ? 'comeu' then guia else coalesce(guia,'{}'::jsonb) || '{"comeu":true}'::jsonb end
  where id = u;
  return public._ret(u, '🍳 Cozinhaste ' || nm || case when p_estrelas is null then '' when p_estrelas >= 3 then ' — ficou divinal!' when p_estrelas <= 0 then ' — queimou um bocadinho.' else '.' end || ' −' || custo || ' MT', 'bom');
end $$;
revoke all on function public.cozinhar2(uuid, text, int) from public, anon;
grant execute on function public.cozinhar2(uuid, text, int) to authenticated, service_role;
