-- Preços de comida que ainda estavam na escala antiga (Kz) passam para a escala em MT.
update public.comidas c set preco = v.novo from (values
 ('mucapata',12),('pirao',14),('prego_pao',12),('galinha_caril',18),
 ('sopa_peixe',18),('vinho_verde',30),('caranguejo',32),('lagostim',45)
) as v(id,novo) where c.id = v.id;
