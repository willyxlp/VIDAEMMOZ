-- Reverte 20261215_historico_mola.sql (apaga o histórico guardado)
DROP TRIGGER IF EXISTS jogadores_mola_historico ON jogadores;
DROP FUNCTION IF EXISTS public._mola_registar();
DROP TABLE IF EXISTS mola_historico;
