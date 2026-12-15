-- Reverte 20261215_irps_escala_mocambique.sql.
-- ATENÇÃO: repõe o trabalhar() antigo (sem IRPS), o meus_impostos() angolano (só mostrava) e o lavra_colher() com o bug do xp.
-- Para repor o texto antigo de trabalhar() usa o ficheiro de migração anterior do repositório (git log -- supabase/) ou o histórico do Supabase.
DROP FUNCTION IF EXISTS public._irps(bigint);
ALTER TABLE jogadores DROP COLUMN IF EXISTS irps_semana, DROP COLUMN IF EXISTS irps_bruto;
-- (depois de apagar as colunas, recria trabalhar() sem as linhas de irps: ver git history de js/ + migração 20261215_tia_dina_capitulo1 para o estilo)
