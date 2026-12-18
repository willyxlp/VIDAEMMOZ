-- Mobília nova no catálogo (modelos 3D do «Furniture Kit» de Kenney, CC0): mais variedade de camas, sofás, mesas, cozinha, escritório e casa de banho.
-- Reutilizam os tipos existentes (cama, sofa, mesa, tv…), por isso as interações (dormir, ver TV, cozinhar…) já funcionam.
-- Rollback: 20261218_moveis_kenney_rollback.sql (as peças já compradas ficam nos jogadores, sem entrada no catálogo).
insert into public.moveis (id, nome, ordem, tipo, w, d, preco, cor, emoji, pisavel, cat) values
  ('cama_beliche','Beliche',101,'cama',1,2,190,'#8a5a32','🛏️',false,'quarto'),
  ('mesa_cabeceira','Mesa de cabeceira',102,'estante',1,1,60,'#8a5a32','🗄️',false,'quarto'),
  ('cadeira_moderna','Cadeira moderna',103,'cadeira',1,1,55,'#3b6fb0','🪑',false,'cozinha'),
  ('banco_bar','Banco de bar',104,'cadeira',1,1,40,'#c0392b','🪑',false,'cozinha'),
  ('mesa_redonda','Mesa redonda',105,'mesa',2,2,130,'#8a5a32','⭕',false,'cozinha'),
  ('frigorifico_grande','Frigorífico grande',106,'frigorifico',1,1,340,'#cfd6dc','🧊',false,'cozinha'),
  ('fogao_eletrico','Fogão elétrico',107,'fogao',1,1,260,'#cfd6dc','🍳',false,'cozinha'),
  ('balcao_pia','Balcão com pia',108,'balcao',2,1,150,'#8a5a32','🚰',false,'cozinha'),
  ('sofa_canto','Sofá de canto',109,'sofa',2,2,260,'#5a6b7d','🛋️',false,'sala'),
  ('sofa_design','Sofá de design',110,'sofa',2,1,230,'#3b6fb0','🛋️',false,'sala'),
  ('poltrona_relax','Poltrona relax',111,'sofa',1,1,140,'#7a1fd0','💺',false,'sala'),
  ('mesa_centro','Mesa de centro',112,'mesa',2,1,70,'#8a5a32','🪵',false,'sala'),
  ('mesa_vidro','Mesa de centro de vidro',113,'mesa',2,1,110,'#a8c4d4','🪟',false,'sala'),
  ('mesa_lateral','Mesa lateral',114,'mesa',1,1,45,'#8a5a32','🪵',false,'sala'),
  ('estante_aberta','Estante aberta',115,'estante',1,1,85,'#8a5a32','📚',false,'sala'),
  ('movel_tv','Móvel de TV com televisão',116,'tv',2,1,300,'#6b4a2f','📺',false,'sala'),
  ('tv_antiga','Televisão antiga',117,'tv',1,1,120,'#6b4a2f','📺',false,'sala'),
  ('radio','Rádio',118,'som',1,1,55,'#8a5a32','📻',false,'sala'),
  ('candeeiro_mesa','Candeeiro de mesa',119,'candeeiro',1,1,30,'#f2c230','💡',false,'sala'),
  ('candeeiro_quadrado','Candeeiro de pé moderno',120,'candeeiro',1,1,40,'#f2c230','💡',false,'sala'),
  ('planta_pequena','Planta pequena',121,'planta',1,1,15,'#2f8f5b','🪴',false,'sala'),
  ('tapete_redondo','Tapete redondo',122,'tapete',2,2,55,'#c0392b','⭕',true,'sala'),
  ('secretaria_canto','Secretária de canto',123,'mesa',2,2,190,'#8a5a32','🖥️',false,'escritorio'),
  ('cadeira_secretaria','Cadeira de secretária',124,'cadeira',1,1,70,'#2a3b55','💺',false,'escritorio'),
  ('sanita_quadrada','Sanita moderna',125,'sanita',1,1,110,'#f4f4f2','🚽',false,'casa_banho'),
  ('lavatorio_quadrado','Lavatório moderno',126,'lavatorio',1,1,80,'#f4f4f2','🚰',false,'casa_banho'),
  ('chuveiro_redondo','Cabine de duche redonda',127,'chuveiro',1,1,150,'#a8d8ea','🚿',false,'casa_banho')
on conflict (id) do nothing;
