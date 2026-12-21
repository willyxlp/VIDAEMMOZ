-- Feira dos Animais (Magoanine): itens de animal à venda e regra «só se compram na feira».
-- Reverter: supabase/rollback/20261221_feira_dos_animais_rollback.sql
insert into public.itens (id, nome, nivel, preco, preco_ouro, categoria, descricao, emoji, ordem, onde) values
  ('galinhas',      'Galinhas',      0,   450, null, 'animal', 'Põem ovos: 140–290 MT por dia.',            '🐔', 1, 'feira'),
  ('gato',          'Gato',          0,   600, null, 'animal', 'Faz companhia e dá mimos.',                 '🐈', 2, 'feira'),
  ('cao',           'Cão',           0,   900, null, 'animal', 'Afasta ladrões e vem contigo para todo o lado.', '🐕', 3, 'feira'),
  ('papagaio',      'Papagaio',      0,  1500, null, 'animal', 'Pousa-te no ombro e fala.',                 '🦜', 4, 'feira'),
  ('cavalo_branco', 'Cavalo branco', 0, 18000, null, 'animal', 'O animal mais elegante da feira.',          '🐎', 5, 'feira')
on conflict (id) do update set nome = excluded.nome, preco = excluded.preco, preco_ouro = null,
  categoria = 'animal', descricao = excluded.descricao, emoji = excluded.emoji, ordem = excluded.ordem, onde = 'feira';

create or replace function public.comprar(p_item text)
 returns jsonb language plpgsql security definer
 set search_path to 'public', 'extensions', 'pg_temp'
as $function$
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
  if it.categoria = 'animal' and j.bairro <> 'magoanine' then raise exception 'Os animais compram-se na Feira dos Animais, em Magoanine.'; end if;
  if coalesce(j.mola, 0) < it.preco then raise exception 'O/a % custa % MT e só tens % MT de mola.', it.nome, it.preco, coalesce(j.mola, 0); end if;
  update jogadores set mola = mola - it.preco, itens = array_append(coalesce(itens, '{}'), p_item) where id = j.id;
  return public._ret(j.id, '✅ ' || it.nome || ' comprado!' || case when it.categoria = 'veiculo' then ' Está na tua garagem (se tiveres).' else '' end);
end $function$;
