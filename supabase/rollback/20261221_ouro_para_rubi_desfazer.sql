-- Desfaz 20261221_ouro_para_rubi.sql (só enquanto public._bak_funcoes_ouro existir).
alter table public.jogadores     rename column rubi       to ouro;
alter table public.itens         rename column preco_rubi to preco_ouro;
alter table public.casas         rename column preco_rubi to preco_ouro;
alter table public.diario_estado rename column marcos_rubi to marcos_ouro;
alter table public.pacotes_rubi  rename constraint pacotes_rubi_pkey to pacotes_ouro_pkey;
alter table public.pacotes_rubi  rename to pacotes_ouro;
do $$
declare r record;
begin
  for r in select p.oid, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in
    ('_bau_rubi','_tel_preco_rubi','comprar_casa_rubi','comprar_com_rubi','criar_empresa_rubi','filial_licenca_rubi','rubi_recarga','pagar_com_rubi','tycoon_rubi') loop
    execute format('alter function %s rename to %I', r.oid::regprocedure, replace(r.proname, 'rubi', 'ouro'));
  end loop;
  for r in select def from public._bak_funcoes_ouro loop execute r.def; end loop;
end $$;
