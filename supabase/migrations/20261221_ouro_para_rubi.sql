-- 21 dez 2026 — «Ouro» passa a chamar-se «Rubi» em TUDO (pedido do dono).
-- Colunas, tabela, funções (nomes e corpos), chaves JSON e mensagens.
-- Fica de fora o que é ouro a sério: ids de itens (oculos_ouro, trono_ouro…), cor 'ouro' do telemóvel e a palavra «estourou» do blackjack.
-- Cópia das funções antigas em public._bak_funcoes_ouro (para reverter: ver supabase/rollback/20261221_ouro_para_rubi_desfazer.sql).

create table if not exists public._bak_funcoes_ouro as
  select p.oid::regprocedure::text as ident, pg_get_functiondef(p.oid) as def
  from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind in ('f','p') and pg_get_functiondef(p.oid) ilike '%ouro%';
alter table public._bak_funcoes_ouro enable row level security;
revoke all on public._bak_funcoes_ouro from anon, authenticated;

alter table public.jogadores     rename column ouro       to rubi;
alter table public.itens         rename column preco_ouro to preco_rubi;
alter table public.casas         rename column preco_ouro to preco_rubi;
alter table public.diario_estado rename column marcos_ouro to marcos_rubi;
alter table public.pacotes_ouro  rename to pacotes_rubi;
alter table public.pacotes_rubi  rename constraint pacotes_ouro_pkey to pacotes_rubi_pkey;

do $$
declare r record; d text;
begin
  -- 1) nomes das funções (mantém as permissões)
  for r in select p.oid, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname ilike '%ouro%' loop
    execute format('alter function %s rename to %I', r.oid::regprocedure, replace(r.proname, 'ouro', 'rubi'));
  end loop;
  -- 2) corpos das funções
  for r in select p.oid, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind in ('f','p') and pg_get_functiondef(p.oid) ilike '%ouro%' loop
    d := replace(pg_get_functiondef(r.oid), 'estourou', '@@EST@@');
    if r.proname = 'tel_personalizar' then d := replace(d, '''ouro''', '@@COR@@'); end if;   -- cor/forma dourada do telemóvel
    if d not ilike '%ouro%' then continue; end if;
    d := replace(replace(d, 'ouro', 'rubi'), 'Ouro', 'Rubi');
    d := replace(replace(d, '@@EST@@', 'estourou'), '@@COR@@', '''ouro''');
    execute d;
  end loop;
end $$;
