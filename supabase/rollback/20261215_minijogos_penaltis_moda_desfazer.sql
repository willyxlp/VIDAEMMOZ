-- Desfaz 20261215_minijogos_penaltis_moda.sql (apaga as 2 funções e o contador diário).
drop function if exists public.penaltis(integer);
drop function if exists public.moda_desafio(integer);
drop table if exists public.minijogos_dia;
