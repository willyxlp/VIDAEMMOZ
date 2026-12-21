# Créditos dos modelos 3D

- **Furniture Kit** por Kenney (https://kenney.nl/assets/furniture-kit), licença **CC0** (domínio público).
  Usado em: chuveiro, banheira, lavatório, candeeiro, planta e nos móveis novos do catálogo (beliche, sofá de canto, mesa redonda, …).
  Conversão: `tools/modelos/kenney_moveis.py` (escala à pegada do jogo, orientação, material «cor» pintável).
- Restante mobília e fachadas: feitas à mão no Blender (`tools/blender/moveis.py`).
- **Cute Furniture Free** e **Animals Free** por ithappy studios (https://ithappystudios.com), «Free Asset Usage Policy» (https://ithappystudios.com/free-asset-usage-policy/):
  uso comercial permitido em «Final Products», sem distribuir os ficheiros originais tal como estão (por isso só aqui entram versões convertidas: reescaladas à pegada do jogo,
  geometria fundida, atlas de textura partilhado em `modelos/atlas/`, animais com cavalo branco recolorido no atlas). Não é exigido crédito; fica aqui por cortesia.
  Usado em: 24 móveis (frigorífico, sanita, lavatório, banheira, camas, sofás, poltronas, armário, mesas, plantas, quadro…) e nos animais de estimação (cão, gato, galinha, cavalo).
  Conversão: `tools/modelos/ithappy_moveis.py` e `tools/modelos/ithappy_animais.mjs`. Os ZIP originais NÃO estão no repositório.

## Personagens dos NPCs (ithappy – Chess Pack Free)
`modelos/personagens/npc_a.glb` e `npc_b.glb` derivam dos modelos `Chess_Player_01/02` do pack gratuito da ithappy (Free Asset Usage Policy). Foram convertidos (malha simplificada, cores do atlas cozidas em vértices, só as animações Idle/Walk/Run). Os ficheiros originais não são distribuídos aqui.

## Adereços da cidade (ithappy – Cartoon City Free)
`modelos/cidade/*.glb` (palmeira, 4 carros, carrinha, candeeiro, 2 arbustos, sebe, 3 caixotes do lixo, abrigo de paragem) derivam do pack gratuito «Cartoon City Free» da ithappy studios (Free Asset Usage Policy, como acima).
Foram convertidos (reescalados à pegada do jogo, materiais fundidos num só, atlas partilhado `modelos/atlas/ithappy_cidade.webp`; vidros e luzes ficam opacos). Conversão: `tools/modelos/ithappy_cidade.py`. O ZIP e os GLB originais NÃO estão no repositório.
Usado em: palmeiras, candeeiros com caixote, arbustos dos bairros ricos, paragens, carros parados e trânsito. Semáforos, outdoors e fonte do pack ficam por usar.
