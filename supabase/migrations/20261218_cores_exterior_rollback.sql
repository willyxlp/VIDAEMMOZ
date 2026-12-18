-- desfaz 20261218_cores_exterior.sql
drop function if exists public.pintar_exterior(text, text);
alter table public.jogadores drop constraint if exists jogadores_fachada_cor_chk, drop constraint if exists jogadores_telhado_cor_chk;
alter table public.jogadores drop column if exists fachada_cor, drop column if exists telhado_cor;
