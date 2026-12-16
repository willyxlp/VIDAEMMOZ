-- reverte 20261216_casas_a_escala.sql (tamanhos e rendas antigos)
update casas c set largura = v.l, fundo = v.f, renda = v.r
from (values
 ('quarto_polana_canico',9,6,11), ('barraca_maxaquene',10,6,21), ('quarto_alto_mae',14,6,36),
 ('quintal_polana',12,20,23), ('casa_magoanine',15,20,25), ('casa_bloco_maxaquene',17,20,37),
 ('casa_mussequene',19,22,57), ('casa_catembe',20,21,64), ('apart_alto_mae',16,14,110), ('apartamento_baixa',18,15,180),
 ('casa_praia_costa_do_sol',21,25,250), ('vivenda_central',25,24,570),
 ('vivenda_sommerschield',30,26,570), ('flat_sommerschield',26,15,1800),
 ('vivenda_vip_costa_do_sol',32,28,0), ('penthouse_marginal',25,15,1800)
) as v(id,l,f,r) where c.id = v.id;
-- os móveis recolhidos ao inventário (cama_casal em 11,12 e fogao em 18,10 de vivenda_sommerschield) voltam à mão do dono: reposicionar de novo no jogo
update mobilia set x = 11, y = 12, lugar = 'r:48912372-11e0-4653-b46e-b2ddabb3242a:vivenda_sommerschield' where id = 'f071cb1c-6054-442c-a2f6-380e6ed05502';
update mobilia set x = 18, y = 10, lugar = 'r:48912372-11e0-4653-b46e-b2ddabb3242a:vivenda_sommerschield' where id = '1e8d51b2-38e6-43b7-85e5-6a758b783b86';
