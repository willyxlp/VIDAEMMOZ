-- 2026-12-18: os visitantes não conseguiam LER as cores/pisos da casa de outro jogador (a tabela jogadores só deixa ler colunas permitidas),
-- por isso viam sempre a casa por defeito. Passam a poder ler só estas colunas cosméticas. Rollback: 20261218_cores_casa_visiveis_rollback.sql
grant select (parede_ext, chao_ext, cor_div, chaos_salas, fachada_cor, telhado_cor) on public.jogadores to authenticated;
