-- DESFAZER o renomear kumbu → mola (2026-12-14).
-- 1) repõe os corpos das funções a partir de supabase/backup/funcoes_antes_auditoria_2026-12-14.sql
--    (executar esse ficheiro; as funções ranking e enviar_kumbu precisam de DROP das novas antes).
-- 2) depois:
alter table public.jogadores rename column mola to kumbu;
update public.obj_estado set snap = replace(snap::text, '"mola"', '"kumbu"')::jsonb where snap::text like '%"mola"%';
-- Nota: o cliente (JS) tem de voltar ao commit anterior ao «fase 3» (git revert).
