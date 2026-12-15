-- Reverte 20261215_lavras_mensagens.sql: lavra_plantar/lavra_colher voltam a devolver {erro:...} sem mensagem.
-- (A app Machambas já depende das mensagens; reverter só se for mesmo preciso.) Usa o texto de lavra_plantar/lavra_colher do histórico do Supabase.
-- Sem alteração de dados a desfazer: preços, tempos e ganhos não mudaram.
SELECT 1;
