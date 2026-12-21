// Converte as personagens Chess_Player_01/02 (ithappy, GLB grátis) em NPCs leves para o jogo.
// Uso (a partir de uma pasta com @gltf-transform, meshoptimizer e sharp instalados):
//   node ithappy_personagens.mjs <Chess_Player_01.glb> <saida.glb> [ratio]
// Resultado: um só esqueleto (44 ossos), malhas com materiais «pele», «cabelo», «camisa», «calca» (tingidos no jogo), «roupa» e «rosto» (cores fixas) (cores nos vértices, sem textura),
// só as animações Idle, Adult_Walk e Adult_Run (a de conversa pesa 430 KB). A pele, o cabelo, a camisa e as calças são tingidos no jogo (js/personagens3d.js).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { simplify, prune } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const [, , ENTRADA, SAIDA, RATIO = '0.45'] = process.argv;
const MANTER = ['Idle', 'Adult_Walk', 'Adult_Run'];
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(ENTRADA);
const raiz = doc.getRoot();
await MeshoptSimplifier.ready;

// 1. só as animações que o jogo usa
for (const a of raiz.listAnimations()) if (!MANTER.includes(a.getName())) { a.listChannels().forEach(c => c.dispose()); a.listSamplers().forEach(x => x.dispose()); a.dispose(); }

// 2. atlas → cores nos vértices (linear)
const img = raiz.listTextures()[0];
const { data, info } = await sharp(Buffer.from(img.getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const amostra = (u, v) => {
  const x = Math.min(info.width - 1, Math.max(0, Math.floor((u - Math.floor(u)) * info.width)));
  const y = Math.min(info.height - 1, Math.max(0, Math.floor((v - Math.floor(v)) * info.height)));
  const i = (y * info.width + x) * 4; return [lin(data[i]), lin(data[i + 1]), lin(data[i + 2])];
};

// 3. simplificar (só mexe nos índices: ossos e pesos ficam intactos)
await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: parseFloat(RATIO), error: 0.02 }));

// 4. juntar cada grupo numa só primitiva, com cor por vértice
const grupoDe = nome => /Hair/i.test(nome) ? 'cabelo' : /Face/i.test(nome) ? 'rosto' : /ChessPlayer_0\d$/.test(nome) ? 'pele' : /Top/i.test(nome) ? 'camisa' : /Pants/i.test(nome) ? 'calca' : 'roupa';
const grupos = { pele: [], cabelo: [], camisa: [], calca: [], roupa: [], rosto: [] };
const noMalha = raiz.listNodes().filter(n => n.getMesh());
const skin = noMalha[0].getSkin();
for (const n of noMalha) for (const p of n.getMesh().listPrimitives()) {
  if (p.getMaterial()?.getName() === 'Glass') continue;
  const pos = p.getAttribute('POSITION'), uv = p.getAttribute('TEXCOORD_0'), c0 = p.getAttribute('COLOR_0');
  const n_ = pos.getCount(), cor = new Float32Array(n_ * 3), t = [0, 0];
  for (let i = 0; i < n_; i++) {
    uv.getElement(i, t); const c = amostra(t[0], t[1]);
    let m = [1, 1, 1]; if (c0) { const q = []; c0.getElement(i, q); m = [q[0], q[1], q[2]]; }
    cor[i * 3] = c[0] * m[0]; cor[i * 3 + 1] = c[1] * m[1]; cor[i * 3 + 2] = c[2] * m[2];
  }
  grupos[grupoDe(n.getName())].push({ p, cor });
}
const media = lista => { const s = [0, 0, 0]; let k = 0; for (const { cor } of lista) for (let i = 0; i < cor.length; i += 3) { s[0] += cor[i]; s[1] += cor[i + 1]; s[2] += cor[i + 2]; k++; } return s.map(x => x / k); };
const refPele = media(grupos.pele), refCabelo = media(grupos.cabelo);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / Math.hypot(...b);

// normaliza a pele e o cabelo (o jogo tinge com o tom escolhido); o rosto separa-se em «pele» (tingida) e «rosto» (olhos, boca: sem tinta)
const norm = (cor, ref) => { for (let i = 0; i < cor.length; i += 3) for (let k = 0; k < 3; k++) cor[i + k] = Math.min(1, cor[i + k] / Math.max(1e-4, ref[k])); };
for (const g of grupos.pele) norm(g.cor, refPele);
for (const g of grupos.cabelo) norm(g.cor, refCabelo);
// camisa e calças: só o brilho (o jogo tinge com a cor de cada NPC); o mais claro (mangas brancas) fica a 1, o colete escuro continua escuro
const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
for (const nome of ['camisa', 'calca']) {
  const L = []; for (const { cor } of grupos[nome]) for (let i = 0; i < cor.length; i += 3) L.push(lum([cor[i], cor[i + 1], cor[i + 2]]));
  L.sort((a, b) => a - b); const ref = Math.max(1e-4, L[Math.floor(L.length * (nome === 'calca' ? 0.5 : 0.9))]);
  for (const { cor } of grupos[nome]) for (let i = 0; i < cor.length; i += 3) { const v = Math.min(1, lum([cor[i], cor[i + 1], cor[i + 2]]) / ref); cor[i] = cor[i + 1] = cor[i + 2] = v; }
}
const faceSkin = [], faceOutro = [];
for (const g of grupos.rosto) {
  const idx = g.p.getIndices().getArray(), pele = [], outro = [];
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b = idx[i + 1], c = idx[i + 2], m = [0, 1, 2].map(k => (g.cor[a * 3 + k] + g.cor[b * 3 + k] + g.cor[c * 3 + k]) / 3);
    (dist(m, refPele) < 0.2 ? pele : outro).push(a, b, c);
  }
  const corN = Float32Array.from(g.cor); const corP = Float32Array.from(g.cor); norm(corP, refPele);
  if (pele.length) faceSkin.push({ p: g.p, cor: corP, idx: Uint32Array.from(pele) });
  if (outro.length) faceOutro.push({ p: g.p, cor: corN, idx: Uint32Array.from(outro) });
}
grupos.pele.push(...faceSkin); grupos.rosto = faceOutro;

function juntar(lista, nome) {
  if (!lista.length) return null;
  const sem = ['POSITION', 'NORMAL', 'JOINTS_0', 'WEIGHTS_0'], out = {}; let nv = 0, ni = 0;
  for (const { p, idx } of lista) { nv += p.getAttribute('POSITION').getCount(); ni += (idx || p.getIndices().getArray()).length; }
  for (const s of sem) { const a0 = lista[0].p.getAttribute(s); out[s] = { T: a0.getArray().constructor, tipo: a0.getType(), norm: a0.getNormalized(), arr: new (a0.getArray().constructor)(nv * a0.getElementSize()) }; }
  const cores = new Float32Array(nv * 3), indices = new Uint32Array(ni);
  let ov = 0, oi = 0;
  for (const { p, cor, idx } of lista) {
    const n = p.getAttribute('POSITION').getCount();
    for (const s of sem) { const a = p.getAttribute(s); out[s].arr.set(a.getArray(), ov * a.getElementSize()); }
    cores.set(cor, ov * 3);
    const I = idx || p.getIndices().getArray(); for (let i = 0; i < I.length; i++) indices[oi + i] = I[i] + ov;
    ov += n; oi += I.length;
  }
  const mat = doc.createMaterial(nome).setBaseColorFactor([1, 1, 1, 1]).setRoughnessFactor(0.85).setMetallicFactor(0);
  const prim = doc.createPrimitive().setMaterial(mat);
  for (const s of sem) prim.setAttribute(s, doc.createAccessor().setType(out[s].tipo).setArray(out[s].arr).setNormalized(out[s].norm));
  prim.setAttribute('COLOR_0', doc.createAccessor().setType('VEC3').setArray(cores));
  prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(indices));
  return prim;
}
const novas = Object.entries(grupos).map(([nome, l]) => juntar(l, nome)).filter(Boolean);
const mesh = doc.createMesh('npc'); novas.forEach(p => mesh.addPrimitive(p));
const no = noMalha[0]; no.setMesh(mesh).setSkin(skin).setName('npc');
for (const n of noMalha.slice(1)) n.dispose();
// remove a textura e o que ficou órfão
for (const t of raiz.listTextures()) t.dispose();
await doc.transform(prune({ keepAttributes: true }));   // sem dedup: fundiria os 4 materiais (iguais no papel) num só
// acessores órfãos (das animações removidas) não saem sozinhos
for (const a of raiz.listAccessors()) if (a.listParents().every(p => p.propertyType === 'Root')) a.dispose();
await io.write(SAIDA, doc);
let tris = 0; for (const p of mesh.listPrimitives()) tris += p.getIndices().getCount() / 3;
console.log(SAIDA, 'triângulos:', tris, 'refPele', refPele.map(x => +x.toFixed(3)), 'refCabelo', refCabelo.map(x => +x.toFixed(3)));
