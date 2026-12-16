-- As 3 casas de escalão 1 eram caixas de 3x3, 4x3 e 5x4 quadrados, sem divisões nem porta. Passam a ter planta (ver PLANOS em js/cidade.js).
-- Os móveis já colocados ficam onde estavam (as medidas só crescem; o quarto do Alto Maé mantém 5 de largura útil no quarto).
-- Reverter: supabase/rollback/20261216_casas_pequenas_maiores.sql
UPDATE casas SET largura = 9,  fundo = 6 WHERE id = 'quarto_polana_canico';
UPDATE casas SET largura = 10, fundo = 6 WHERE id = 'barraca_maxaquene';
UPDATE casas SET largura = 14, fundo = 6 WHERE id = 'quarto_alto_mae';
