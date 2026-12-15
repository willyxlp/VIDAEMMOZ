-- Volta aos valores anteriores de comidas.
update public.comidas c set preco = v.preco, fome = v.fome
from (values
  ('sumo_manga', 29, 5), ('amendoim_torr', 36, 5), ('batata_doce', 43, 8), ('caju_assado', 57, 6),
  ('mucapata', 110, 14), ('sopa_peixe', 140, 12), ('pirao', 180, 16), ('prego_pao', 250, 15),
  ('galinha_caril', 320, 22), ('caranguejo', 570, 18), ('lagostim', 1100, 22)
) as v(id, preco, fome)
where c.id = v.id;
