update public.comidas c set preco = v.antigo from (values
 ('mucapata',110),('pirao',180),('prego_pao',250),('galinha_caril',320),
 ('sopa_peixe',140),('vinho_verde',360),('caranguejo',570),('lagostim',1100)
) as v(id,antigo) where c.id = v.id;
