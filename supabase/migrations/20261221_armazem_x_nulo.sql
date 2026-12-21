-- Móveis comprados ficavam com x=y=0 (valor por omissão da coluna) e o cliente só trata como "no armazém" o que tem x nulo.
alter table mobilia alter column x drop default, alter column y drop default;
update mobilia set x = null, y = null where x = 0 and y = 0 and lugar is null;
create or replace function public.comprar_movel(p_movel text, p_online boolean default false) returns jsonb
language plpgsql security definer set search_path to 'public','extensions','pg_temp' as $f$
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
  if coalesce(j.mola, 0) < custo then raise exception 'O/a % custa % MT e só tens % MT de mola.', m.nome, custo, coalesce(j.mola, 0); end if;
  update jogadores set mola = mola - custo where id = j.id;
  insert into mobilia (dono, tipo, nome, movel, x, y) values (j.id, m.tipo, m.nome, m.id, null, null);
  return public._ret(j.id, '🛋️ ' || m.nome || ' comprado! Está no armazém: carrega em 🔨 Decorar para o pôr em casa.');
end $f$;
