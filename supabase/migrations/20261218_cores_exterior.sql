-- 2026-12-18: cores da fachada e do telhado da casa (vista de fora), guardadas na conta do dono para todos as verem.
-- Antes só ficavam no aparelho (localStorage). Rollback: 20261218_cores_exterior_rollback.sql
alter table public.jogadores add column if not exists fachada_cor text, add column if not exists telhado_cor text;
alter table public.jogadores drop constraint if exists jogadores_fachada_cor_chk, drop constraint if exists jogadores_telhado_cor_chk;
alter table public.jogadores add constraint jogadores_fachada_cor_chk check (fachada_cor is null or fachada_cor ~ '^#[0-9a-fA-F]{6}$'),
                             add constraint jogadores_telhado_cor_chk check (telhado_cor is null or telhado_cor ~ '^#[0-9a-fA-F]{6}$');

-- grátis (é só ver a casa por fora); string vazia = voltar à cor por defeito; null = não mexe
create or replace function public.pintar_exterior(p_fachada text default null, p_telhado text default null)
returns jsonb language plpgsql security definer set search_path to 'public','extensions','pg_temp' as $$
declare j jogadores%rowtype; alvo uuid;
begin
  select * into j from jogadores where id = auth.uid();
  if not found then raise exception 'Ainda não tens personagem'; end if;
  if j.casa is null then raise exception 'Ainda não tens casa'; end if;
  if p_fachada is not null and p_fachada <> '' and p_fachada !~ '^#[0-9a-fA-F]{6}$' then raise exception 'Cor da fachada inválida'; end if;
  if p_telhado is not null and p_telhado <> '' and p_telhado !~ '^#[0-9a-fA-F]{6}$' then raise exception 'Cor do telhado inválida'; end if;
  alvo := coalesce(nullif(j.lar, '')::uuid, j.id);   -- quem vive na casa de outro pinta a casa do dono (como em decorar)
  update jogadores set
    fachada_cor = case when p_fachada is null then fachada_cor else nullif(p_fachada, '') end,
    telhado_cor = case when p_telhado is null then telhado_cor else nullif(p_telhado, '') end
  where id = alvo;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.pintar_exterior(text, text) from public, anon;
grant execute on function public.pintar_exterior(text, text) to authenticated;
