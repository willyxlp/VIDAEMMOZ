-- 2026-12-15 — Reequilíbrio da comida (item 6 do playtest): petiscos custavam mais do que refeições completas
-- (ex.: Sumo de Manga 29 MT dava barriga +5; o Sumo de Caju custava 2 MT para o mesmo). Agora o preço sobe com o benefício,
-- e os pratos caros (restaurante) enchem a barriga como uma refeição a sério, além de darem mais humor.
-- Desfazer: supabase/rollback/20261215_comidas_reequilibrio_desfazer.sql
update public.comidas c set preco = v.preco, fome = v.fome
from (values
  ('sumo_manga', 3, 5), ('amendoim_torr', 4, 6), ('batata_doce', 7, 10), ('caju_assado', 8, 8),
  ('mucapata', 110, 32), ('sopa_peixe', 140, 32), ('pirao', 180, 34), ('prego_pao', 250, 32),
  ('galinha_caril', 320, 35), ('caranguejo', 570, 35), ('lagostim', 1100, 38)
) as v(id, preco, fome)
where c.id = v.id;
