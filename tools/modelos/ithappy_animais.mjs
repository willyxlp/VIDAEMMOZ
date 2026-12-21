#!/usr/bin/env node
/* Converte os animais do pack «Animals Free» (ithappy studios) para o jogo: tira a textura de dentro de cada .glb (o atlas fica em modelos/atlas/ithappy_animais.webp,
   partilhado) e junta o caminho do atlas em material.extras.atlas. Mantém o esqueleto e as animações (idle/walk/run). Uso:
   node tools/modelos/ithappy_animais.mjs <pasta-Animals_Free_glb> (precisa de: npm i @gltf-transform/core @gltf-transform/functions, e de `cwebp`/Pillow para o atlas)
   Licença: Free Asset Usage Policy da ithappy studios — só se publicam estes ficheiros convertidos; créditos em modelos/CREDITOS.md. */
import { NodeIO } from '@gltf-transform/core';
import { prune, dedup } from '@gltf-transform/functions';
import { join } from 'node:path';
const pasta = process.argv[2];
const MAPA = { cao: 'Dog_001', gato: 'Kitty_001', galinha: 'Chicken_001', cavalo: 'Horse_001' };
const io = new NodeIO();
for (const [id, f] of Object.entries(MAPA)) {
  const doc = await io.read(join(pasta, 'Separate_assets_glb', f + '.glb'));
  for (const m of doc.getRoot().listMaterials()) { m.setBaseColorTexture(null); m.setExtras({ atlas: 'modelos/atlas/ithappy_animais.webp' }); }
  for (const t of doc.getRoot().listTextures()) t.dispose();
  await doc.transform(prune({ keepAttributes: true }), dedup());
  await io.write(`modelos/animais/${id}.glb`, doc);
  console.log(id);
}
