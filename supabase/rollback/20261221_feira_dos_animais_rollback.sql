-- Desfaz 20261221_feira_dos_animais.sql
delete from public.itens where id in ('galinhas','gato','cao','papagaio','cavalo_branco') and categoria = 'animal';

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
  if coalesce(j.mola, 0) < it.preco then raise exception 'O/a % custa % MT e só tens % MT de mola.', it.nome, it.preco, coalesce(j.mola, 0); end if;
  update jogadores set mola = mola - it.preco, itens = array_append(coalesce(itens, '{}'), p_item) where id = j.id;
  return public._ret(j.id, '✅ ' || it.nome || ' comprado!' || case when it.categoria = 'veiculo' then ' Está na tua garagem (se tiveres).' else '' end);
end $function$;
