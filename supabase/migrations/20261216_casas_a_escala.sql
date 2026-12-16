-- Casas à escala do jogador (CEO 2026-12-16): 1 quadrado = 1 m, jogador = 1 quadrado, quarto 4x4 como no The Sims.
-- Renda proporcional à área interior × taxa do bairro (MT por quadrado por dia). Casas VIP (preco_ouro) mantêm a renda.
-- Móveis já colocados fora da nova planta voltam ao inventário (x, y, lugar a null). Reverter: 20261216_casas_a_escala_rollback.sql
update casas c set largura = v.l, fundo = v.f, renda = case when c.preco_ouro is null then v.r else c.renda end
from (values
 ('quarto_polana_canico',7,4,11), ('barraca_maxaquene',8,4,15), ('quarto_alto_mae',10,4,36),
 ('quintal_polana',8,13,27), ('casa_magoanine',13,15,33), ('casa_bloco_maxaquene',11,13,44),
 ('casa_mussequene',13,16,56), ('casa_catembe',14,15,66), ('apart_alto_mae',13,11,110), ('apartamento_baixa',14,10,180),
 ('casa_praia_costa_do_sol',16,19,250), ('vivenda_central',19,16,600),
 ('vivenda_sommerschield',22,19,1000), ('flat_sommerschield',19,13,440),
 ('vivenda_vip_costa_do_sol',24,20,0), ('penthouse_marginal',17,12,1800)
) as v(id,l,f,r) where c.id = v.id;
update mobilia set x = null, y = null, lugar = null where lugar like '%:vivenda_sommerschield';
