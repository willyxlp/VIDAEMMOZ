/* ============================================================
   Vida em Moz — mundo3d.js
   Motor de renderização 3D em tempo real com Three.js.
   Baseado no motor original de Vida em Moz (25–26 out).
   Coordenadas do jogo: x/y no chão, z para cima (Z=up).
   A raiz troca x/y para Three.js (o jogo usa "mão esquerda").
   Expõe window.M3D com a interface que jogo.js espera:
     M3D.quadro(params)         — desenha uma frame
     M3D.ecra(x, y, zpx)       — tile → coordenadas de ecrã (px)
     M3D.escolher(sx, sy, npcs) — raycasting: o que foi tocado
     M3D.arrastar(dx, dy, zoom) — pan da câmara no modo 3D
     M3D.rodar(angulo, snap)   — rodar câmara
     M3D.esconder()            — remove o canvas WebGL
     M3D.leve()                — modo leve (sem sombras, pixel ratio baixo)
     M3D.normal()              — modo normal
     M3D.info                  — { fps, calls, tris, geo, tex, mb }
     M3D.PORTA                 — sentinel para "tocou na porta"
   ============================================================ */

import * as T from './vendor/three/three.min.js';
import './fachada3d.js';
import { movelGLB } from './glb.js?v=579000e';
import { animalReal, temAnimalReal } from './animais3d.js?v=3fd7481';
import { npcReal } from './personagens3d.js?v=fa621e0';
import { MODELOS, predio, pessoaRig, QUALIDADE, animal3d } from './modelos3d.js';
import { criarTransito } from './transito3d.js?v=06cf765';
import { arredores } from './arredores3d.js?v=88df5ac';
import { ambienteEdificios, ZONAS } from './edificios3d.js?v=d7ca666';
import { precarregarCidade, instalarCidade, cidadeProp, temCidadeProp } from './cidade3d.js';

// adereços reais da cidade (palmeira, carros, candeeiro, arbustos, caixotes, abrigo): carregados antes de montar a primeira cena (no máximo 4 s; se falhar fica o desenho procedural)
await Promise.race([precarregarCidade(T), new Promise(r => setTimeout(r, 4000))]);
instalarCidade(T, MODELOS);

QUALIDADE.folhas = 0.1; QUALIDADE.seg = 0.35;   // leve para telemóveis

/* ── constantes de jogo (iguais a motor.js) ──────────────────── */
const K = 64 / Math.SQRT2;                      // px do ecrã por quadrado (zoom 1)
const E = Math.asin(0.5);                        // elevação isométrica (≈30°)
const PX_Z = K * Math.cos(E);                   // px por unidade de altura (≈39.2)

/* ── conversão de coordenadas: jogo → Three.js ───────────────── */
// O jogo usa (x, y, z) com Z=cima. Three.js usa Y=cima por defeito,
// mas a raiz tem matrixAutoUpdate=false com x/y trocados, logo z=cima na cena.
const g2w = (x, y, z = 0) => new T.Vector3(y, x, z);

/* ── estado interno ─────────────────────────────────────────── */
let renderer = null, cena3 = null, camara = null, raiz = null, sol = null, hemi = null, canvas = null;
let vistaAlta = null;
let construida = null, assinatura = '';
let transito = null, _tT = 0;
const estaticos = [];
let ladosCasa = { S: [], W: [], N: [], E: [] };   // paredes exteriores por lado: escondem-se do lado da câmara
const pickaveis = [];
const lampadas = [], vidros = [];
const luzesSala = [];   // luzes quentes dentro das casas (acendem à noite)
const pessoas = new Map();
const cam3 = { az: Math.PI / 4, azAlvo: Math.PI / 4, alvo: new T.Vector3(), iniciada: false, foco: null };
// ── câmara das casas (especificação "Isometric Camera System", 2026-12-17) ──
// modo das paredes: 'cima' (todas), 'corte' (só as que tapam a vista saem — o normal) ou 'baixo' (todas baixas)
// Dois andares no mesmo espaço (CEO 2026-12-17): o piso 0 fica em z=0 e o piso 1 num grupo (gSup) à altura ZA; sobe-se e desce-se pela escada sem mudar de ecrã.
const ZA = 2.7;                              // altura do 1.º andar (a escada tem 8 degraus que somam isto)
let gSup = null, pisos = [], andarAtivo = 0, forcaSup = false, semSup = false, vista = null;   // vista: piso que se está a VER sem lá estar (null = o da personagem)
const zVista = () => (vista != null ? vista : (construida && construida.andar) || 0) * ZA;
const zPiso = () => (construida && construida.tipo === 'casa' && construida.andar) ? ZA : 0;   // altura do piso onde a personagem está
let modoParedes = 'cima', fillPiso0 = [], telhados = [], divGrupos = [], salaAtual = -1;   // divGrupos: divisórias agrupadas pelas divisões que tocam {salas:Set, mesh, f}
// Alturas das divisórias de dentro (CEO 2026-12-17: inteiras eram "altas e esmagadoras" — agora tudo à meia-altura). A malha é construída a 1.35 m;
// estes números são a escala em z: ALT_NORMAL = 0.8 m (divisões onde não estás), ALT_CIMA = 1.35 m (modo "paredes todas"), ALT_BAIXA = ~14 cm (a divisão onde estás / modo baixas).
const ALT_NORMAL = 0.8 / 1.35, ALT_CIMA = 1, ALT_BAIXA = 0.1;
const olhos = new T.PerspectiveCamera(68, 1, 0.04, 320);
olhos.up.set(0, 0, 1);
let primeira = false;
let rumo = 0, inclinacao = -0.12;
const mira = new T.Vector3();
const ray = new T.Raycaster();
const chaoPlano = new T.Plane(new T.Vector3(0, 0, 1), 0);  // Z=0 é o chão
let _leve = false;

/* métricas */
const info = { fps: 0, calls: 0, tris: 0, geo: 0, tex: 0, mb: null, _n: 0, _t: 0 };

/* sentinela "porta" */
const PORTA = Symbol('PORTA');

/* animações de objetos: portas que abrem quando alguém se aproxima e móveis com peças articuladas (frigorífico, armário, forno…) */
const portasAnim = [];              // { folha, fechada, aberta, x, y, t }  t = 0 fechada … 1 aberta
const movelAnim = new Map();        // obj do jogo → { g, pecas: [{ no, eixo, rad, t, alvo }], ate }
const pecasAtivas = new Set();      // peças que ainda estão a mexer

/* ── inicializar renderer ────────────────────────────────────── */
function iniciar() {
  if (renderer) return;
  canvas = document.createElement('canvas');
  canvas.id = 'tela3d';
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block;pointer-events:none';
  const t2 = document.getElementById('tela');
  if (t2) t2.parentNode.insertBefore(canvas, t2);
  else document.body.prepend(canvas);

  renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;   // (no three r186 o PCFSoft foi removido: PCF já dá bordos suaves com shadow.radius)

  cena3 = new T.Scene();

  // A raiz troca x e y: o jogo usa coordenadas "mão esquerda" (x→direita, y→cima),
  // Three.js usa "mão direita". A matrix fixa isto sem matrixAutoUpdate.
  raiz = new T.Group();
  raiz.matrixAutoUpdate = false;
  raiz.matrix.set(0, 1, 0, 0,
                  1, 0, 0, 0,
                  0, 0, 1, 0,
                  0, 0, 0, 1);
  cena3.add(raiz);

  hemi = new T.HemisphereLight(0xdfe8ff, 0x5a4a36, 1.1);
  cena3.add(hemi);

  sol = new T.DirectionalLight(0xfff1dc, 2.4);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  sol.shadow.bias = -0.0005;
  sol.shadow.normalBias = 0.03;
  sol.shadow.radius = 3;
  cena3.add(sol, sol.target);

  // Vista isométrica: câmara ortogonal, cima = eixo Z
  camara = new T.OrthographicCamera(-1, 1, 1, -1, 1, 400);
  camara.up.set(0, 0, 1);
  vistaAlta = camara;

  cena3.fog = new T.Fog(0x9db8c4, 60, 160);
}

/* ── utilitários ──────────────────────────────────────────────── */
function deitarFora(obj) {
  obj.traverse(m => {
    if (m.isMesh || m.isInstancedMesh) {
      if (!m.geometry?.userData.compartilhado) m.geometry?.dispose();   // animais reais: geometria e atlas são partilhados entre clones
      [].concat(m.material).forEach(x => { if (x?.map && !x.map.userData.compartilhada) x.map.dispose(); x?.dispose?.(); });
    }
  });
}

// Junta peças dum modelo parado numa malha por material (menos draw calls)
function fundir(obj) {
  obj.updateMatrixWorld(true);
  const inv = new T.Matrix4().copy(obj.matrixWorld).invert();
  const grupos = new Map(), out = new T.Group(), soltos = [];
  obj.traverse(m => {
    if (m.isInstancedMesh) { soltos.push(m); return; }
    if (!m.isMesh) return;
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    for (const n of Object.keys(g.attributes))
      if (!['position', 'normal', 'uv', 'color'].includes(n)) g.deleteAttribute(n);
    if (!g.attributes.normal) g.computeVertexNormals();
    const chave = m.material.uuid + '|' + Object.keys(g.attributes).sort().join(',');
    if (!grupos.has(chave)) grupos.set(chave, { mat: m.material, gs: [] });
    grupos.get(chave).gs.push(g);
  });
  for (const { mat, gs } of grupos.values()) {
    const g = gs.length === 1 ? gs[0] : T.mergeGeometries(gs, false);
    gs.forEach(x => x !== g && x.dispose());
    if (!g) continue;
    const m = new T.Mesh(g, mat);
    m.castShadow = true; m.receiveShadow = true;
    out.add(m);
  }
  for (const s of soltos) {
    const base = s.geometry.index ? s.geometry.toNonIndexed() : s.geometry;
    const gs = [], mi = new T.Matrix4(), c = new T.Color();
    const rel = new T.Matrix4().multiplyMatrices(inv, s.matrixWorld);
    for (let i = 0; i < s.count; i++) {
      s.getMatrixAt(i, mi);
      const g = base.clone();
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(rel, mi));
      if (s.instanceColor) s.getColorAt(i, c); else c.set(0xffffff);
      const n = g.attributes.position.count, cor = new Float32Array(n * 3);
      for (let k = 0; k < n; k++) { cor[k * 3] = c.r; cor[k * 3 + 1] = c.g; cor[k * 3 + 2] = c.b; }
      g.setAttribute('color', new T.BufferAttribute(cor, 3));
      gs.push(g);
    }
    if (!gs.length) continue;
    const mat = s.material.clone(); mat.vertexColors = true;
    const m = new T.Mesh(T.mergeGeometries(gs, false), mat);
    m.castShadow = true; out.add(m);
  }
  return out;
}

// Protótipos fundidos (cada espécie de árvore, carro… feito uma vez)
const protos = new Map();
function proto(nome, criar) {
  if (!protos.has(nome)) protos.set(nome, fundir(criar()));
  const p = protos.get(nome), c = new T.Group();
  for (const m of p.children) {
    const k = m.isInstancedMesh ? m.clone() : new T.Mesh(m.geometry, m.material);
    if (m.isInstancedMesh) { k.matrixAutoUpdate = false; k.matrix.copy(m.matrix); }
    k.castShadow = true; k.receiveShadow = !m.isInstancedMesh;
    c.add(k);
  }
  return c;
}
const modelo = id => proto(id, () => MODELOS[id].criar(T));

// Repetidos (árvores, candeeiros): instâncias para uma chamada de desenho
let repetidos = new Map();
function repetir(id, criar, x, y, rot, arvore = false) {
  if (!repetidos.has(id)) repetidos.set(id, { criar, arvore, pos: [] });
  repetidos.get(id).pos.push([x, y, rot]);
}
function instanciarRepetidos() {
  const o = new T.Object3D();
  for (const [id, { criar, pos, arvore }] of repetidos) {
    if (!protos.has(id)) protos.set(id, fundir(criar()));
    for (const m of protos.get(id).children) {
      const im = new T.InstancedMesh(m.geometry, m.material, pos.length);
      pos.forEach(([x, y, r], i) => {
        o.position.set(x, y, 0); o.rotation.set(0, 0, r); o.updateMatrix();
        im.setMatrixAt(i, o.matrix);
      });
      im.castShadow = true; im.receiveShadow = true;
      im.userData.proto = true; im.computeBoundingSphere();
      raiz.add(im); estaticos.push(im);
      if (m.material.userData?.lampada) lampadas.push(m.material);
    }
  }
  repetidos = new Map();
}

const TEX_EXTRA = {
  relva: ['#5b9a45', '#548f3f', 'relva'], pedra: ['#c9c2b4', '#bbb4a6', 'pedra'], areia: ['#e6d3a3', '#dcc896', 'granulado'], terra: ['#a8764a', '#9c6c42', 'granulado'],
  marmore: ['#f1eeea', '#dcd8d2', 'xadrez'], madeira_escura: ['#5a3a22', '#4e311d', 'tabuas'], ardosia: ['#58606a', '#4d555e', 'laje'], azulejo_azul: ['#cfe3f2', '#2c6fb0', 'xadrez'],
  bambu: ['#d6bf85', '#c9b076', 'tabuas'], borracha: ['#6a7078', '#5f656d', 'granulado'],
};
/* ── chão interior com textura canvas (tipo string) ──────────────── */
// desgaste do piso das casas humildes: manchas de sujidade, fendas e cantos escurecidos (0 = novo, 1 = muito gasto)
let desgasteAtual = 0;
function desgastarChao(g, c, W, H, d, r = Math.random) {
  for (let i = 0; i < W * H * 7 * d; i++) { g.fillStyle = `rgba(70,50,30,${0.04 + r() * 0.07 * d})`; g.beginPath(); g.ellipse(r() * c.width, r() * c.height, 3 + r() * 14, 2 + r() * 9, r() * 3, 0, 7); g.fill(); }   // sujidade
  for (let i = 0; i < W * H * 1.2 * d; i++) { g.fillStyle = `rgba(255,255,255,${0.03 + r() * 0.05})`; g.beginPath(); g.ellipse(r() * c.width, r() * c.height, 4 + r() * 12, 3 + r() * 7, r() * 3, 0, 7); g.fill(); }   // zonas desbotadas
  if (d > 0.5) for (let i = 0; i < W * H * 0.35 * d; i++) {   // fendas
    let x = r() * c.width, y = r() * c.height; g.strokeStyle = `rgba(30,22,14,${0.35 + r() * 0.3})`; g.lineWidth = 0.8 + r() * 0.8; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 14; y += (r() - 0.5) * 14; g.lineTo(x, y); } g.stroke();
  }
}
// gerador pseudo-aleatório com semente (o mesmo piso desenha-se sempre igual: sem «saltos» de fendas e sujidade quando a casa se reconstrói)
function aleatorioDe(chave) { let h = 2166136261; for (const ch of String(chave)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); let s = (h >>> 0) || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }
function texturaChaoInterior(W, H, tipo, chave = null) {
  const S = 32;
  const c = document.createElement('canvas');
  c.width = W * S; c.height = H * S;
  const g = c.getContext('2d');
  const r = chave != null ? aleatorioDe(chave) : () => Math.random();

  if (tipo === 'tijoleira') {
    // terracotta tile com juntas brancas
    g.fillStyle = '#c9704a';
    g.fillRect(0, 0, c.width, c.height);
    const tW = S * 0.92, tH = S * 0.92;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const offset = (y % 2 === 0) ? 0 : S / 2;
      const lum = 0.85 + r() * 0.3;
      const r_ = Math.min(255, Math.round(201 * lum)), g_ = Math.min(255, Math.round(112 * lum)), b = Math.min(255, Math.round(74 * lum));
      g.fillStyle = `rgb(${r_},${g_},${b})`;
      g.fillRect((x * S + offset) % (W * S), y * S, tW, tH);
    }
  } else if (tipo === 'madeira') {
    // tábuas de madeira horizontais
    for (let y = 0; y < H * 2; y++) {
      const lum = 0.8 + r() * 0.4;
      g.fillStyle = `hsl(28,${Math.round(55 + r() * 20)}%,${Math.round(38 * lum)}%)`;
      g.fillRect(0, y * S / 2, c.width, S / 2 - 1);
      // veio da madeira
      for (let v = 0; v < 3; v++) {
        g.strokeStyle = `rgba(0,0,0,${0.04 + r() * 0.06})`;
        g.lineWidth = 0.8;
        g.beginPath(); g.moveTo(r() * c.width, y * S / 2); g.lineTo(r() * c.width, (y + 1) * S / 2); g.stroke();
      }
    }
  } else if (tipo === 'mosaico') {
    // mosaico cerâmico branco com juntas
    g.fillStyle = '#d8d4cd';
    g.fillRect(0, 0, c.width, c.height);
    const tS = S * 0.46;
    for (let y = 0; y < H * 2; y++) for (let x = 0; x < W * 2; x++) {
      const lum = 0.92 + r() * 0.1;
      g.fillStyle = `hsl(40,10%,${Math.round(88 * lum)}%)`;
      g.fillRect(x * tS + 1, y * tS + 1, tS - 2, tS - 2);
    }
  } else if (tipo === 'alcatifa') {
    // carpete — textura granulada
    g.fillStyle = '#8b6a4a';
    g.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < W * H * 60; i++) {
      const lum = 0.6 + r() * 0.6;
      g.fillStyle = `rgba(${Math.round(139 * lum)},${Math.round(106 * lum)},${Math.round(74 * lum)},0.4)`;
      g.fillRect(r() * c.width, r() * c.height, 1.5, 1.5);
    }
  } else if (tipo === 'xadrez') {
    // xadrez preto e branco (discoteca / bar)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      g.fillStyle = (x + y) % 2 === 0 ? '#1a1a1a' : '#e8e8e8';
      g.fillRect(x * S, y * S, S, S);
    }
  } else if (tipo === 'cimento') {
    // cimento cinzento (ginásio)
    g.fillStyle = '#b0b8b8';
    g.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < W * H * 20; i++) {
      g.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.05})`;
      g.fillRect(r() * c.width, r() * c.height, 2 + r() * 4, 1 + r() * 2);
    }
    // juntas de dilatação
    for (let y = 1; y < H; y++) { g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, y * S); g.lineTo(c.width, y * S); g.stroke(); }
    for (let x = 1; x < W; x++) { g.beginPath(); g.moveTo(x * S, 0); g.lineTo(x * S, c.height); g.stroke(); }
  } else if (TEX_EXTRA[tipo]) {
    const [c1, c2, modo] = TEX_EXTRA[tipo];
    g.fillStyle = c1; g.fillRect(0, 0, c.width, c.height);
    if (modo === 'relva') {
      for (let i = 0; i < W * H * 160; i++) { const l = 0.75 + r() * 0.5; g.fillStyle = `rgba(${Math.round(60 * l)},${Math.round(130 * l)},${Math.round(50 * l)},0.55)`; g.fillRect(r() * c.width, r() * c.height, 1.5, 3 + r() * 3); }
    } else if (modo === 'pedra') {
      for (let y = 0; y < H * 2; y++) for (let x = 0; x < W * 2; x++) { const l = 0.9 + r() * 0.18; g.fillStyle = `rgb(${Math.round(201 * l)},${Math.round(194 * l)},${Math.round(180 * l)})`; g.fillRect(x * S / 2 + 1, y * S / 2 + 1, S / 2 - 2, S / 2 - 2); }
    } else if (modo === 'granulado') {
      for (let i = 0; i < W * H * 120; i++) { g.fillStyle = `rgba(0,0,0,${0.04 + r() * 0.07})`; g.fillRect(r() * c.width, r() * c.height, 1.5, 1.5); }
    } else if (modo === 'tabuas') {
      for (let y = 0; y < H * 2; y++) { g.fillStyle = r() < 0.5 ? c1 : c2; g.fillRect(0, y * S / 2, c.width, S / 2 - 1); }
    } else if (modo === 'xadrez') {
      for (let y = 0; y < H * 2; y++) for (let x = 0; x < W * 2; x++) { g.fillStyle = (x + y) % 2 ? c1 : c2; g.fillRect(x * S / 2, y * S / 2, S / 2 - 1, S / 2 - 1); }
    } else if (modo === 'laje') {
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const l = 0.9 + r() * 0.2; g.fillStyle = (x + y) % 2 ? c1 : c2; g.globalAlpha = l > 1 ? 1 : l; g.fillRect(x * S + 1, y * S + 1, S - 2, S - 2); g.globalAlpha = 1; }
    }
  } else {
    // fallback neutro
    g.fillStyle = '#c8bfb0';
    g.fillRect(0, 0, c.width, c.height);
  }

  if (desgasteAtual > 0.05 && !['relva', 'areia', 'pedra', 'terra'].includes(tipo)) desgastarChao(g, c, W, H, desgasteAtual, r);
  const tex = new T.CanvasTexture(c);
  tex.flipY = false; tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

/* ── chão com textura canvas (exterior/bairro — array numérico) ─── */
function texturaChao(cena) {
  const { W, H, chao } = cena;
  // interior usa tipo string
  if (cena.tipo === 'interior' || cena.tipo === 'casa') {
    if (typeof chao === 'string') return texturaChaoInterior(W, H, chao);
    if (!chao || typeof chao !== 'object' || !chao.length) return texturaChaoInterior(W, H, 'mosaico');
  }
  if (!chao || !chao.length) return null;
  const S = 24;
  const c = document.createElement('canvas');
  c.width = W * S; c.height = H * S;
  const g = c.getContext('2d');
  const r = typeof rng === 'function' ? rng(99) : () => Math.random();
  const COR = typeof COR_CHAO !== 'undefined' ? COR_CHAO
    : ['#6f9b4a', '#b4683f', '#e9d39c', '#2b84ad', '#4b4c52', '#bdb5a8', '#d3c7b2', '#9c5a36'];
  const CH_ = typeof CH !== 'undefined' ? CH
    : { relva: 0, terra: 1, areia: 2, mar: 3, asfalto: 4, passeio: 5, praca: 6, terraEstrada: 7 };
  const shadeFn = typeof shade === 'function' ? shade : (h, f) => {
    const n = parseInt(h.replace('#', ''), 16);
    const clamp = x => Math.min(255, Math.max(0, x));
    const rv = clamp((n >> 16) + Math.round(255 * f));
    const gv = clamp(((n >> 8) & 0xff) + Math.round(255 * f));
    const bv = clamp((n & 0xff) + Math.round(255 * f));
    return '#' + [rv, gv, bv].map(x => x.toString(16).padStart(2, '0')).join('');
  };

  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = chao[y * W + x];
    g.fillStyle = shadeFn(COR[t] || '#b4683f', (r() - 0.5) * 0.06);
    g.fillRect(x * S, y * S, S, S);
    if (t === CH_.passeio || t === CH_.praca) {
      g.strokeStyle = 'rgba(0,0,0,.07)'; g.strokeRect(x * S + 0.5, y * S + 0.5, S - 1, S - 1);
    }
    if (t === CH_.relva) for (let k = 0; k < 6; k++) {
      g.fillStyle = shadeFn(COR[t], -0.16 + r() * 0.1);
      g.fillRect(x * S + r() * S, y * S + r() * S, 1.5, 3);
    }
    if (t === CH_.terra || t === CH_.terraEstrada) for (let k = 0; k < 4; k++) {
      g.fillStyle = shadeFn(COR[t], -0.2);
      g.beginPath(); g.ellipse(x * S + r() * S, y * S + r() * S, 2, 1.4, 0, 0, 7); g.fill();
    }
    // faixas de passadeira no asfalto
    if (t === CH_.asfalto && cena.estradas) {
      g.fillStyle = 'rgba(255,255,255,.78)';
      for (const e of cena.estradas) {
        if (e.tipo !== CH_.asfalto) continue;
        if (e.eixo === 'h' && y === e.p && chao[y * W + x] === CH_.asfalto)
          g.fillRect((x + 0.2) * S, (y + 1) * S - 1.5, S * 0.5, 3);
        else if (e.eixo !== 'h' && x === e.p && chao[y * W + x] === CH_.asfalto)
          g.fillRect((x + 1) * S - 1.5, (y + 0.2) * S, 3, S * 0.5);
      }
    }
  }
  // passadeiras (zebra) nos 4 braços de cada cruzamento asfaltado
  if (cena.estradas && chao) {
    const es = cena.estradas.filter(e => e.eixo === 'h' && e.tipo === CH_.asfalto).map(e => e.p);
    const asf = (x, y) => x >= 0 && y >= 0 && x < W && y < H && chao[y * W + x] === CH_.asfalto;
    g.fillStyle = 'rgba(245,245,238,.88)';
    for (const ex of es) for (const ey of es) for (const o of [-1, 2]) {
      if (asf(ex, ey + o) && asf(ex + 1, ey + o)) for (let k = 0; k < 5; k++) g.fillRect((ex + 0.15 + k * 0.4) * S, (ey + o + 0.1) * S, 0.22 * S, 0.8 * S);
      if (asf(ex + o, ey) && asf(ex + o, ey + 1)) for (let k = 0; k < 5; k++) g.fillRect((ex + o + 0.1) * S, (ey + 0.15 + k * 0.4) * S, 0.8 * S, 0.22 * S);
    }
  }
  const tex = new T.CanvasTexture(c);
  tex.flipY = false; tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

/* ── construir a cena ─────────────────────────────────────────── */
function por(o, x, y, rot = 0, obj = null) {
  o.position.set(x, y, 0); o.rotation.z = rot;
  raiz.add(o); estaticos.push(o);
  if (obj) o.traverse(m => { if (m.isMesh && !m.isInstancedMesh) { m.userData.obj = obj; pickaveis.push(m); } });
  return o;
}

// Pré-visualização de um móvel a decorar: o MESMO modelo que ficará na casa, preso ao quadrado escolhido (o jogo.js chama-a a cada quadro).
// s = null (esconde) ou { mv, x, y, w, d, rot, cor } com w/d já rodados. Só se refaz o modelo quando muda o móvel, a rotação, a cor ou o tamanho.
let fantasmaG = null, fantasmaK = '';
function fantasma(s) {
  if (!s) { if (fantasmaG) { raiz?.remove(fantasmaG); fantasmaG = null; fantasmaK = ''; } return; }
  if (!raiz) return;
  const k = [s.mv.id, s.rot, s.cor, s.w, s.d].join('|');
  if (!fantasmaG || k !== fantasmaK) {
    if (fantasmaG) raiz.remove(fantasmaG);
    fantasmaK = k; fantasmaG = _makeMovel({ kind: 'movel', w: s.w, d: s.d, mv: s.mv, mb: { movel: s.mv.id, cor: s.cor || null, rot: s.rot || 0 }, pisavel: s.mv.pisavel });
    if (fantasmaG) raiz.add(fantasmaG);   // (não entra em `pickaveis`: não se pode tocar na sombra)
  }
  if (fantasmaG) fantasmaG.position.set(s.x + s.w / 2, s.y + s.d / 2, zPiso());
}

function limpar() {
  fantasmaG = null; fantasmaK = '';   // o grupo antigo vai com a raiz
  if (transito) { raiz.remove(transito.grupo); transito.grupo.children.forEach(im => im.dispose?.()); transito = null; }
  if (gSup) { raiz.remove(gSup); gSup = null; }
  for (const o of estaticos) { o.parent?.remove(o); if (!o.userData.proto) deitarFora(o); }
  pisos = []; andarAtivo = 0; vista = null;
  ladosCasa = { S: [], W: [], N: [], E: [] }; divGrupos = []; fillPiso0 = []; telhados = []; salaAtual = -1; cam3.foco = null;
  estaticos.length = 0; pickaveis.length = 0; outdoors3d.length = 0;
  lampadas.length = 0; vidros.length = 0;
  portasAnim.length = 0; movelAnim.clear(); pecasAtivas.clear(); luzesSala.length = 0;
  for (const [p, e] of pessoas) { raiz.remove(e.g); deitarFora(e.g); pessoas.delete(p); }
}

function assinaturaDe(cena) {
  return cena.id + '|' + (cena.tipo || '') + '|' + (cena.andar || 0);
}

/** Monta a cena. Casa de dois andares: constrói os dois (o de baixo em z=0, o de cima num grupo a ZA) e deixa só o do jogador "ativo"
 *  (tocável, com luzes e portas animadas). Subir/descer depois é só trocar o ativo (ver ativarPiso) — não se reconstrói nada. */
function construir(cena) {
  desgasteAtual = cena.tipo === 'casa' ? (cena.ambiente?.desgaste || 0) : 0;   // casas humildes: piso sujo e com fendas (ver AMBIENTE em cidade.js)
  const mesmaCasa = construida && construida.id === cena.id;
  iniciar();
  limpar();
  construida = cena;
  assinatura = assinaturaDe(cena);
  const dois = cena.tipo === 'casa' && !!cena.outroAndar;
  const lista = dois ? (cena.andar ? [cena.outroAndar, cena] : [cena, cena.outroAndar]) : [cena];
  const raizReal = raiz;
  lista.forEach((c, i) => {
    const sup = dois && i === 1;
    const n0 = { S: ladosCasa.S.length, W: ladosCasa.W.length, N: ladosCasa.N.length, E: ladosCasa.E.length }, p0 = pickaveis.length, d0 = portasAnim.length, l0 = luzesSala.length, g0 = divGrupos.length;
    if (sup) { gSup = new T.Group(); gSup.position.z = ZA; raizReal.add(gSup); raiz = gSup; }
    try { corpo(c, { sup }); } finally { raiz = raizReal; }
    pisos[i] = { pick: pickaveis.splice(p0), portas: portasAnim.splice(d0), luzes: luzesSala.splice(l0) };
    for (let k = g0; k < divGrupos.length; k++) divGrupos[k].piso = i;
    for (const l of ['S', 'W', 'N', 'E']) for (let k = n0[l]; k < ladosCasa[l].length; k++) ladosCasa[l][k].userData.piso = i;   // de que piso é cada parede de fora
  });
  ativarPiso(dois ? (cena.andar || 0) : 0, dois);
  if (!mesmaCasa) cam3.iniciada = false;
}
/** passa o piso "ativo" (onde está a personagem): só nele se toca nos móveis, há luzes à noite e as portas abrem sozinhas */
function ativarPiso(n, dois = pisos.length > 1) {
  andarAtivo = dois ? n : 0;
  pickaveis.length = 0; portasAnim.length = 0; luzesSala.length = 0;
  pisos.forEach((a, i) => {
    if (!a) return;
    if (i === andarAtivo || !dois) { pickaveis.push(...a.pick); portasAnim.push(...a.portas); luzesSala.push(...a.luzes); }
    else for (const l of a.luzes) { l.visible = false; l.intensity = 0; }
  });
  salaAtual = -1;
}

function corpo(cena, opc = {}) {
  const sup = !!opc.sup;   // true = é o 1.º andar de uma casa de dois andares (vive em gSup, sem arredores nem chão de rua)
  const { W, H } = cena;

  // chão
  const buraco = sup ? cena.casa?.planta?.escada : null;   // no 1.º andar a escada deixa um buraco no chão (por onde se vê o piso de baixo)
  const tex = sup ? null : texturaChao(cena);
  if (sup) {
    // laje (com espessura, vê-se entre os dois andares) + chão do piso, ambos com o buraco da escada
    const lajeCor = cena.fachada || cena.parede || '#e9dcc4';   // laje da cor da casa (já não é uma faixa escura a parecer um vão)
    for (const r of _rectsSemBuraco(0, 0, W, H, buraco)) {
      const lj = new T.Mesh(new T.BoxGeometry(r[2] - r[0], r[3] - r[1], 0.16), _matDe(lajeCor, 0.8));
      lj.position.set((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, -0.10); lj.castShadow = true; lj.receiveShadow = true; raiz.add(lj); estaticos.push(lj);
    }
    const texS = texturaChao(cena);
    for (const r of _rectsSemBuraco(0, 0, W, H, buraco)) {
      const pl = _planoRect(r, 0, 0, W, H, texS ? new T.MeshStandardMaterial({ map: texS, roughness: 1 }) : _matDe('#c8c0b0', 1), 0);
      pl.receiveShadow = true; raiz.add(pl); estaticos.push(pl);
    }
  } else if (tex) {
    const geo = new T.PlaneGeometry(W, H);
    const mat = new T.MeshStandardMaterial({ map: tex, roughness: 1 });
    const chaoMesh = new T.Mesh(geo, mat);
    chaoMesh.position.set(W / 2, H / 2, 0);
    chaoMesh.receiveShadow = true;
    raiz.add(chaoMesh); estaticos.push(chaoMesh);
  } else {
    // fallback simples se não houver array chao[]
    const corChao = cena.tipo === 'casa' || cena.tipo === 'interior' ? '#c8c0b0' : '#b4683f';
    const geo = new T.PlaneGeometry(W, H);
    const mat = new T.MeshStandardMaterial({ color: corChao, roughness: 1 });
    const chaoMesh = new T.Mesh(geo, mat);
    chaoMesh.position.set(W / 2, H / 2, 0);
    chaoMesh.receiveShadow = true;
    raiz.add(chaoMesh); estaticos.push(chaoMesh);
  }

  // chão por divisão (cozinha, casa de banho, garagem, quintal…): cada uma pode ter o seu piso
  if (cena.tipo === 'casa' && cena.zonas) {
    // CEO 2026-12-17: o chão de cada divisão tem de ir até à parede (as linhas onde há paredes ficavam sem chão próprio e via-se o chão de base,
    // como faixas de outro padrão a "invadir" as divisões). Cada divisão interior alarga-se meio-quadrado de parede para a direita e para baixo,
    // só sobre quadrados que nenhuma outra divisão ocupa — por isso os chãos nunca se sobrepõem.
    const ocup = new Set(); for (const z of cena.zonas) for (let x = z.x0; x <= z.x1; x++) for (let y = z.y0; y <= z.y1; y++) ocup.add(x + ',' + y);
    const livreCol = (x, y0, y1) => { if (x < 0 || x >= W) return false; for (let y = y0; y <= y1; y++) if (ocup.has(x + ',' + y)) return false; return true; };
    const livreLin = (y, x0, x1) => { if (y < 0 || y >= H) return false; for (let x = x0; x <= x1; x++) if (ocup.has(x + ',' + y)) return false; return true; };
    // meio-quadrado para cada lado (as paredes estão centradas no quadrado): duas divisões vizinhas encontram-se a meio da parede
    const zonasChao = cena.zonas.map(z => ({ ...z, e: [livreCol(z.x0 - 1, z.y0, z.y1) ? 0.5 : 0, livreLin(z.y0 - 1, z.x0, z.x1) ? 0.5 : 0, livreCol(z.x1 + 1, z.y0, z.y1) ? 0.5 : 0, livreLin(z.y1 + 1, z.x0, z.x1) ? 0.5 : 0] }));
    for (const z of zonasChao) {
      const tipo = (cena.chaos_salas && cena.chaos_salas[z.k]) || (z.ext && !z.fixo ? (cena.chao_ext || z.chao) : z.chao);
      if (!tipo) continue;
      const zw = z.x1 - z.x0 + 1, zh = z.y1 - z.y0 + 1, zz = z.fixo ? 0.016 : z.ext ? 0.012 : 0.01, matZ = new T.MeshStandardMaterial({ map: texturaChaoInterior(zw, zh, tipo, cena.id + '|' + z.k + '|' + tipo), roughness: 1 });
      for (const r of _rectsSemBuraco(z.x0 - z.e[0], z.y0 - z.e[1], z.x1 + 1 + z.e[2], z.y1 + 1 + z.e[3], buraco)) { const mz = _planoRect(r, z.x0, z.y0, zw, zh, matZ, zz); mz.receiveShadow = true; raiz.add(mz); estaticos.push(mz); }
    }
  }
  // paredes de interior com dado (wainscot) + janelas + identidade moçambicana
  if (cena.tipo === 'interior' || cena.tipo === 'casa') {
    const pCor = (cena.tipo === 'casa' && cena.fachada) || cena.parede || '#f3d36b';   // fachada personalizada (vista de fora) ou a cor da casa
    const dadoCor = _shade(pCor, -0.18 - desgasteAtual * 0.16);   // casas humildes: o rodapé tem humidade e fica mais escuro   // zona inferior mais escura
    const trim = _shade(pCor, 0.12);        // friso de topo mais claro
    const altParede = 2.6;
    const altDado = 0.72;   // wainscot vai até 0.72 m
    const espessura = 0.07;

    // textura de tinta para a parede superior (canvas 2×2)
    function _texParede(cor, larg, alt) {
      const sc = 48;
      const cv = document.createElement('canvas'); cv.width = Math.round(larg * sc); cv.height = Math.round(alt * sc);
      const gx = cv.getContext('2d');
      gx.fillStyle = cor; gx.fillRect(0, 0, cv.width, cv.height);
      // variação subtil de tinta (pinceladas)
      for (let i = 0; i < 120; i++) {
        const alpha = 0.015 + Math.random() * 0.025;
        gx.fillStyle = `rgba(255,255,255,${alpha})`;
        gx.fillRect(Math.random() * cv.width, Math.random() * cv.height, 2 + Math.random() * 60, 1 + Math.random() * 3);
      }
      const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; return t;
    }

    // capulana moçambicana no friso inferior — padrão geométrico azul/vermelho/verde
    function _texCapulana(larg) {
      const sc = 32, rep = Math.max(1, Math.round(larg));
      const cv = document.createElement('canvas'); cv.width = rep * sc; cv.height = sc;
      const gx = cv.getContext('2d');
      // bandas de fundo (cores da bandeira moçambicana: verde, preto, amarelo, vermelho)
      const mzCores = ['#009a44', '#000000', '#ffd100', '#d21034'];
      for (let i = 0; i < rep; i++) {
        const faixaW = sc / 4;
        mzCores.forEach((c, ci) => { gx.fillStyle = c; gx.fillRect(i * sc + ci * faixaW, 0, faixaW, sc); });
        // triângulo da bandeira (estrela/faixa branca)
        gx.fillStyle = 'rgba(255,255,255,0.7)';
        gx.beginPath(); gx.moveTo(i * sc, 0); gx.lineTo(i * sc + sc * 0.28, sc / 2); gx.lineTo(i * sc, sc); gx.closePath(); gx.fill();
        // losangos geométricos capulana
        gx.strokeStyle = 'rgba(255,255,255,0.5)'; gx.lineWidth = 1.2;
        for (let d = 0; d < 3; d++) {
          const dx = i * sc + sc * 0.35 + d * sc * 0.22, dy = sc / 2, ds = sc * 0.09;
          gx.beginPath(); gx.moveTo(dx, dy - ds); gx.lineTo(dx + ds, dy); gx.lineTo(dx, dy + ds); gx.lineTo(dx - ds, dy); gx.closePath(); gx.stroke();
        }
      }
      const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; return t;
    }

    // Materiais — sem DoubleSide: BoxGeometry tem faces para todos os lados
    const matSup   = c   => new T.MeshStandardMaterial({ color: c, roughness: 0.9 });
    const matDado  = tex => new T.MeshStandardMaterial({ map: tex, roughness: 0.75 });
    const matFriso = c   => new T.MeshStandardMaterial({ color: c, roughness: 0.6 });
    const matVidro = new T.MeshStandardMaterial({ color: '#aad8f0', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.55 });
    const matCaixilho = new T.MeshStandardMaterial({ color: '#f5f2ee', roughness: 0.6 });

    const hSup = altParede - altDado;

    // NOTA: raiz tem matrix x↔y (Three.js X = game Y, Three.js Y = game X).
    // BoxGeometry não precisa de rotation — position em coordenadas de jogo é suficiente.
    // Câmara vê o interior de baixo-esquerda → as paredes visíveis (de fundo) são Sul (y=0) e Oeste (x=0).
    // Norte (y=H) e Este (x=W) são as paredes frontais — omitidas para abrir a vista isométrica.

    const nS0 = estaticos.length;
    // --- Parede SUL (game y=0, parede de fundo visível) ---
    { const m = new T.Mesh(new T.BoxGeometry(W, espessura, hSup), matSup(pCor));
      m.receiveShadow = true; m.position.set(W/2, 0, altDado + hSup/2); raiz.add(m); estaticos.push(m); }
    { const m = new T.Mesh(new T.BoxGeometry(W, espessura, altDado), matSup(pCor));
      m.receiveShadow = true; m.position.set(W/2, 0, altDado/2); raiz.add(m); estaticos.push(m); }
    { const m = new T.Mesh(new T.BoxGeometry(W, espessura, 0.08), matFriso(_shade(pCor, 0.08)));
      m.position.set(W/2, 0, altParede - 0.04); m.castShadow = true; raiz.add(m); estaticos.push(m); }

    const nS1 = estaticos.length;
    // --- Parede OESTE (game x=0, parede lateral esquerda visível) ---
    const Hb = cena.ext && cena.ext.y0 < H && cena.ext.y0 > 0 ? cena.ext.y0 : H;   // com quintal, a parede alta só cobre o edifício
    { const m = new T.Mesh(new T.BoxGeometry(espessura, Hb, hSup), matSup(pCor));
      m.receiveShadow = true; m.position.set(0, Hb/2, altDado + hSup/2); raiz.add(m); estaticos.push(m); }
    { const m = new T.Mesh(new T.BoxGeometry(espessura, Hb, altDado), matSup(pCor));
      m.receiveShadow = true; m.position.set(0, Hb/2, altDado/2); raiz.add(m); estaticos.push(m); }
    { const m = new T.Mesh(new T.BoxGeometry(espessura, Hb, 0.08), matFriso(_shade(pCor, 0.08)));
      m.position.set(0, Hb/2, altParede - 0.04); m.castShadow = true; raiz.add(m); estaticos.push(m); }
    const nW1 = estaticos.length;
    // sombra de contacto no chão ao pé das paredes de fundo
    { const t1 = _tira(raiz, W / 2, espessura / 2, W, 0, 0.6); estaticos.push(t1); const t2 = _tira(raiz, espessura / 2, Hb / 2, Hb, -Math.PI / 2, 0.6); estaticos.push(t2); }
    if (Hb < H) {   // muro do quintal (lado oeste) com remate
      const cm = cena.parede_ext || '#e9dcc4', lm = H - Hb;
      { const mm = new T.Mesh(new T.BoxGeometry(0.2, lm, 1.7), matSup(cm)); mm.position.set(0, Hb + lm/2, 0.85); mm.castShadow = true; mm.receiveShadow = true; raiz.add(mm); estaticos.push(mm); }
      { const mm = new T.Mesh(new T.BoxGeometry(0.32, lm, 0.1), matFriso(_shade(cm, -0.25))); mm.position.set(0, Hb + lm/2, 1.75); raiz.add(mm); estaticos.push(mm); }
    }
    // garagem: portão basculante no muro da frente
    if (cena.ext && cena.ext.garagem) {
      const gg = cena.ext.garagem, gw = gg.x1 - gg.x0 + 1 - 0.6;
      const mp = new T.Mesh(new T.BoxGeometry(gw, espessura + 0.05, 2.1), new T.MeshStandardMaterial({ color: '#8c949c', roughness: 0.6, metalness: 0.3 }));
      mp.position.set(0.3 + gw / 2, 0, 1.05); mp.castShadow = true; raiz.add(mp); estaticos.push(mp);
      for (let k = 1; k < 7; k++) { const nv = new T.Mesh(new T.BoxGeometry(gw, espessura + 0.08, 0.03), new T.MeshStandardMaterial({ color: '#6b727a' })); nv.position.set(0.3 + gw / 2, 0, k * 0.3); raiz.add(nv); estaticos.push(nv); }
    }

    // Norte (y=H) e Este (x=W) omitidas — são as paredes frontais que bloqueariam a câmara isométrica

    // --- Porta da rua (CEO 2026-12-17: todos os edifícios têm uma porta visível para voltar à cidade) ---
    // Fica na parede Sul, no quadrado cena.saida (W-2, 0). Tocar nela sai do edifício (M3D.PORTA, ver jogo.js). No 1.º andar (saida=null) não há.
    const sx0 = cena.saida ? cena.saida[0] : null;
    if (sx0 != null) {
      const cx = sx0 + 0.5, py = espessura / 2 + 0.03, mad = '#7a4a28', mad2 = '#5a3418', parteD = [];
      const peca = (x, z, bw, bh, cor, rug = 0.6, dy = 0, bd = 0.1) => { const m = new T.Mesh(new T.BoxGeometry(bw, bd, bh), _matDe(cor, rug)); m.position.set(x, py + dy, z); m.castShadow = true; m.receiveShadow = true; m.userData.obj = PORTA; raiz.add(m); estaticos.push(m); pickaveis.push(m); parteD.push(m); return m; };
      peca(cx - 0.47, 1.05, 0.1, 2.1, mad2);                     // batente esquerdo
      peca(cx + 0.47, 1.05, 0.1, 2.1, mad2);                     // batente direito
      peca(cx, 2.12, 1.04, 0.1, mad2);                           // padieira
      // folha da porta num grupo com dobradiça no batente esquerdo: abre sozinha quando alguém se aproxima (o mesmo mecanismo das portas interiores, ver _animarPortas)
      { const fl = new T.Group(), hx = cx - 0.42; fl.position.set(hx, py, 0);
        const pf = (x, z, bw, bh, cor, rug = 0.6, dy = 0, bd = 0.1) => { const m = new T.Mesh(new T.BoxGeometry(bw, bd, bh), _matDe(cor, rug)); m.position.set(x - hx, dy, z); m.castShadow = true; m.receiveShadow = true; m.userData.obj = PORTA; fl.add(m); pickaveis.push(m); return m; };
        pf(cx, 1.0, 0.84, 2.0, mad, 0.55, 0.01, 0.06);             // folha
        pf(cx, 1.5, 0.6, 0.6, mad2, 0.6, 0.045, 0.02);             // almofada de cima
        pf(cx, 0.65, 0.6, 0.6, mad2, 0.6, 0.045, 0.02);            // almofada de baixo
        { const mc = new T.Mesh(new T.SphereGeometry(0.045, 10, 8), new T.MeshStandardMaterial({ color: '#d9b45a', roughness: 0.25, metalness: 0.8 })); mc.position.set(cx + 0.3 - hx, 0.06, 1.0); mc.userData.obj = PORTA; fl.add(mc); pickaveis.push(mc); }
        raiz.add(fl); estaticos.push(fl); parteD.push(fl);
        portasAnim.push({ folha: fl, fechada: 0, aberta: Math.PI / 2 - 0.2, x: cx, y: 0.6, t: 0 }); }
      peca(cx, 0.015, 1.0, 0.03, '#a89270', 0.7, 0.1, 0.3);      // soleira
      // placa verde "SAÍDA" por cima da porta (texto pintado num canvas)
      { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 40; const g2 = cv.getContext('2d');
        g2.fillStyle = '#0f7a43'; g2.fillRect(0, 0, 128, 40); g2.strokeStyle = '#fff'; g2.lineWidth = 3; g2.strokeRect(2, 2, 124, 36);
        g2.fillStyle = '#fff'; g2.font = '800 22px sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText('SAÍDA', 64, 21);
        const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace;
        const pl = new T.Mesh(new T.PlaneGeometry(0.64, 0.2), new T.MeshBasicMaterial({ map: tx, side: T.DoubleSide }));
        pl.rotation.x = -Math.PI / 2; pl.position.set(cx, py + 0.06, 2.36); pl.userData.obj = PORTA; raiz.add(pl); estaticos.push(pl); pickaveis.push(pl); parteD.push(pl); }
      cena._portaPecas = parteD;
    }

    // --- Janelas na parede Sul (y=0, a de fundo visível) ---
    // vidro como BoxGeometry fino — sem rotation, compatível com raiz x↔y
    const nJ0 = estaticos.length;
    if (W >= 4) {
      const nJan = Math.min(3, Math.floor(W / 3));
      const janW = 0.88, janH = 0.72, janZ = altDado + 0.32;
      const passo = W / (nJan + 1);
      for (let j = 0; j < nJan; j++) {
        const jx = passo * (j + 1);
        if (cena.ext && cena.ext.garagem && jx < cena.ext.garagem.x1 + 1.2) continue;
        if (sx0 != null && Math.abs(jx - (sx0 + 0.5)) < 1.3) continue;   // não pôr janela em cima da porta
        { const mv = new T.Mesh(new T.BoxGeometry(janW, espessura, janH), matVidro);
          mv.position.set(jx, 0, janZ + janH/2); raiz.add(mv); estaticos.push(mv); }
        { const mc = new T.Mesh(new T.BoxGeometry(janW + 0.08, espessura, 0.05), matCaixilho);
          mc.position.set(jx, 0, janZ + janH + 0.025); raiz.add(mc); estaticos.push(mc); }
        { const mc = new T.Mesh(new T.BoxGeometry(janW + 0.08, espessura, 0.05), matCaixilho);
          mc.position.set(jx, 0, janZ - 0.025); raiz.add(mc); estaticos.push(mc); }
        { const mc = new T.Mesh(new T.BoxGeometry(0.05, espessura, janH + 0.08), matCaixilho);
          mc.position.set(jx - janW/2 - 0.025, 0, janZ + janH/2); raiz.add(mc); estaticos.push(mc); }
        { const mc = new T.Mesh(new T.BoxGeometry(0.05, espessura, janH + 0.08), matCaixilho);
          mc.position.set(jx + janW/2 + 0.025, 0, janZ + janH/2); raiz.add(mc); estaticos.push(mc); }
      }
    }

    for (let i = nJ0; i < estaticos.length; i++) { estaticos[i].userData.lado = 'S'; ladosCasa.S.push(estaticos[i]); }   // as janelas obedecem à parede-mãe (não ficam a flutuar quando ela baixa)
    // paredes exteriores por lado; Norte e Este são cópias (só visíveis quando a câmara está do lado oposto)
    for (let i = nS0; i < nS1; i++) { estaticos[i].userData.lado = 'S'; ladosCasa.S.push(estaticos[i]); }
    for (let i = nS1; i < nW1; i++) { estaticos[i].userData.lado = 'W'; ladosCasa.W.push(estaticos[i]); }
    if (Hb === H) for (let i = nS0; i < nS1; i++) { const c = estaticos[i].clone(); c.position.y = H; c.userData = { lado: 'N' }; raiz.add(c); estaticos.push(c); ladosCasa.N.push(c); }
    for (let i = nS1; i < nW1; i++) { const c = estaticos[i].clone(); c.position.x = cena.W; c.userData = { lado: 'E' }; raiz.add(c); estaticos.push(c); ladosCasa.E.push(c); }
    // tecto omitido — câmara isométrica vê de cima, tecto taparia toda a vista
    // luzes quentes por divisão: acendem à noite (sem sombras, para não pesar nos telemóveis); no máximo 4
    { const centros = (cena.zonas || []).filter(z => !z.ext).map(z => [(z.x0 + z.x1 + 1) / 2, (z.y0 + z.y1 + 1) / 2]);
      if (!centros.length) centros.push([W / 2, H / 2]);
      for (const [lx, ly] of centros.slice(0, 4)) {
        const l = new T.PointLight(0xffd7a0, 0, 11, 2); l.position.set(lx, ly, 2.2); l.userData.max = 22; l.visible = false; raiz.add(l); estaticos.push(l); luzesSala.push(l);
      } }
  }

  // paredes, portas (moldura) e cercas juntam-se aqui e fundem-se no fim em poucas malhas (de centenas de chamadas de desenho para meia dúzia)
  const fixosG = new T.Group();
  // divisórias das casas: agrupadas pelas divisões que tocam (uma malha fundida por grupo) para baixarem só as da divisão onde a personagem está
  const zonasInt = (cena.zonas || []).map((z, i) => ({ z, i })).filter(a => !a.z.ext), divMapa = new Map();
  const chaveDiv = o => zonasInt.filter(({ z }) => o.x >= z.x0 - 1 && o.x <= z.x1 + 1 && o.y >= z.y0 - 1 && o.y <= z.y1 + 1).map(a => a.i);
  // objetos (edifícios, móveis, árvores…)
  const dentroAgora = cena.tipo === 'casa' || cena.tipo === 'interior';
  for (const o of (cena.objetos || [])) {
    try {
      let g = null;
      if (o.kind === 'edificio' || o.kind === 'casinha') {
        if (typeof predio === 'function') {
          // casinha: adicionar k:'casinha' para que predio() use estilo de casa baixa
          const b0 = o.b, spec = { k: o.kind === 'casinha' ? 'casinha' : (b0.k || ''), w: b0.w, d: b0.d, h: b0.h, cor: b0.cor, t: b0.t || b0.telhado || '', p: b0.p || b0.porta || 'y', to: b0.to || b0.toldo || '', an: !!(b0.an || b0.antena), ta: !!(b0.ta || b0.tanque), v: b0.v || '' };
          g = proto('predio|' + JSON.stringify(spec), () => predio(T, spec));
          if (g) {
            g.userData.obj = o;
            // incluir meshes diretos do grupo e dos filhos (fundir pode criar ambos)
          }
        }
      } else if (o.kind === 'decoracao') {
        const tipo = o.tipo || '';
        if (tipo === 'palmeira' || tipo === 'acacia' || tipo === 'baobab') {
          repetir(tipo, () => MODELOS[tipo]?.criar(T) || _makeArvore(tipo), o.x + 0.5, o.y + 0.5, 0, true);
        } else if (tipo === 'candeeiro') {
          repetir('candeeiro', () => _makeCandeeiro(), o.x + 0.5, o.y + 0.5, 0);
        }
      } else if (o.kind === 'paragem' || o.kind === 'barraca') {
        const corAbrigo = o.cor || '#3a7a9f';
        g = _makeAbrigo(o, corAbrigo);
        if (g) { g.userData.obj = o; }
      } else if (o.kind === 'palmeira') {
        // palmeiras standalone (não via decoracao)
        const tipo = o.tipo || 'palmeira';
        repetir(tipo, () => MODELOS[tipo]?.criar(T) || _makeArvore(tipo), o.x + 0.5, o.y + 0.5, 0, true);
      } else if (o.kind === 'arvore' || o.kind === 'baobab') {
        // 28 nov: árvores de verdade (mangueira, acácia, imbondeiro…) em vez de nada/bolas
        const ids = o.kind === 'baobab' ? ['imbondeiro'] : ['mangueira', 'acacia', 'arvore_verde'];
        const id = ids[Math.abs(o.x * 7 + o.y * 13) % ids.length];
        repetir(id, () => MODELOS[id]?.criar(T) || _makeArvore(id), o.x + 0.5, o.y + 0.5, ((Math.abs(o.x * 31 + o.y * 17) % 628) / 100), true);
      } else if (o.kind === 'candeeiro') {
        repetir('candeeiro', () => _makeCandeeiro(), o.x + 0.5, o.y + 0.5, 0);
      } else if (o.kind === 'carro') {
        g = _carroModelo(o) || _makeCarro(o);
        if (g && o.garagem) { por(g.clone ? g.clone() : g, o.x + o.w / 2, o.y + o.d / 2, Math.PI / 2, o.item ? o : null); g = null; }
        else if (g) { g.userData.obj = o; }
      } else if (o.kind === 'outdoor') {
        g = _makeOutdoor(o);
        if (g) { g.userData.obj = o; }
      } else if (o.kind === 'parede') {
        g = _makeParede(o, o.fach ? ((cena.tipo === 'casa' && cena.fachada) || cena.parede) : (cena.cor_div || cena.parede));
        if (g) { g.position.set(o.x + 0.5, o.y + 0.5, 0); { const ch = chaveDiv(o), k = ch.join(',') + (o.fach ? '|fachada' : ''); if (!divMapa.has(k)) divMapa.set(k, { salas: new Set(ch), g: new T.Group(), fach: !!o.fach }); divMapa.get(k).g.add(g); } g = null; }
      } else if (o.kind === 'porta') {
        g = _makePorta(o, cena.cor_div || cena.parede);
        if (g) {
          const gf = g.userData.gf; g.position.set(o.x + 0.5, o.y + 0.5, 0); gf.position.set(o.x + 0.5, o.y + 0.5, 0);
          fixosG.add(g); raiz.add(gf); estaticos.push(gf); g = null;
        }
      } else if (o.kind === 'piscina') {
        g = _makePiscina(o); if (g) { por(g, o.x + o.w / 2, o.y + o.d / 2, 0, o); g = null; }
      } else if (o.kind === 'cerca') {
        g = _makeCerca(o, cena.parede_ext || _estiloExterior(cena).corVedacao || '#f5f1e8', _estiloExterior(cena).vedacao); if (g) { g.position.set(o.x + 0.5, o.y + 0.5, 0); fixosG.add(g); g = null; }
      } else if (o.kind === 'escada') {
        g = sup ? _makeGuarda(o) : _makeEscada(o, cena.parede); if (g) { g.userData.obj = o; por(g, o.x + o.w / 2, o.y + o.d / 2, 0, o); g = null; }
      } else if (o.kind === 'movel') {
        g = _makeMovel(o);
        if (g) {
          g.userData.obj = o;
          // rot: 0=norte,1=este,2=sul,3=oeste — a rotação do modelo faz-se dentro de _makeMovel (por() repõe a rotação do grupo a 0)
          por(g, o.x + (o.w || 1) / 2, o.y + (o.d || 1) / 2, 0, o);
          g = null; // já colocado, não repor em por() abaixo
        }
      }
      if (g) por(g, o.x, o.y, 0, (o.spec || o.kind === 'escada') ? o : null);   // só o que é interativo no 2D se toca
    } catch (e) {
      console.warn('[mundo3d] objeto falhou:', o.kind, e);
    }
  }

  // --- casas: telhado (só na vista de fora) e, nas de 2 andares, um miolo escuro que fecha o rés-do-chão por baixo da laje (nenhum vão se vê) ---
  if (cena.tipo === 'casa') {
    const dois = (cena.andares || 1) > 1, Hb = sup ? H : (cena.ext && cena.ext.y0 < H && cena.ext.y0 > 0 ? cena.ext.y0 : H);
    const rt = new T.Group(), corT = cena.telhado || '#8b4a32';
    { const m = new T.Mesh(new T.BoxGeometry(W + 0.5, Hb + 0.5, 0.28), _matDe(corT, 0.75)); m.position.set(W / 2, Hb / 2, 2.6 + 0.14); m.castShadow = true; m.receiveShadow = true; rt.add(m); }
    { const m = new T.Mesh(new T.BoxGeometry(W + 0.9, Hb + 0.9, 0.1), _matDe(_shade(corT, -0.3), 0.8)); m.position.set(W / 2, Hb / 2, 2.6 + 0.02); rt.add(m); }   // beiral
    rt.visible = false; rt.userData.topo = sup || !dois; raiz.add(rt); estaticos.push(rt); telhados.push(rt);
    if (!sup && dois) {
      const bur = cena.casa?.planta?.escada, D = cena.casa?.planta?.hSup || H;
      const dFim = (cena.ext && cena.ext.y0 < H) ? D - 0.75 : D - 0.2;   // com quintal o enchimento pára antes da parede de trás (senão sai à frente dela)
      for (const r of _rectsSemBuraco(0.2, 0.2, W - 0.2, dFim, bur)) {
        const m = new T.Mesh(new T.BoxGeometry(r[2] - r[0], r[3] - r[1], ZA - 0.14), _matDe('#5e574c', 1));
        m.position.set((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, (ZA - 0.14) / 2); m.visible = false; raiz.add(m); estaticos.push(m); fillPiso0.push(m);
      }
    }
  }

  // casas com quintal: relva à volta, passeio, rua com palmeiras e as casas dos vizinhos (em vez de preto)
  if (!sup) cena3.background = null;
  if (!sup && cena.tipo === 'casa' && cena.ext && cena.ext.y0 < H) {
    try { _arredoresCasa(cena, W, H); cena3.background = new T.Color(_estiloExterior(cena).ceu); } catch (e) { console.warn('[mundo3d] arredores da casa falharam:', e); }
  }
  // dentro de lojas, ginásios, restaurantes, universidades…: a rua do bairro à volta da sala (em vez de fundo azul vazio), com o estilo da zona
  if (!sup && cena.tipo === 'interior') {
    try {
      const zona = ZONAS[String(cena.id).split(':')[1]];
      if (zona) {
        const pc = { id: cena.id, ambiente: { nivel: zona.n, praia: !!zona.praia }, nomeLugar: cena.lugar?.spec?.nome || '' };
        _arredoresCasa(pc, W, H, true); cena3.background = new T.Color(_estiloExterior(pc).ceu);
      }
    } catch (e) { console.warn('[mundo3d] arredores do edifício falharam:', e); }
  }
  // arredores: a cidade continua para lá do mapa (sem zona azul vazia)
  let corFundo = 0x9db8c4;
  if (!dentroAgora && cena.chao && cena.estradas) {
    try {
      const ar = arredores(T, cena);
      raiz.add(ar.grupo); estaticos.push(ar.grupo);
      for (const p of ar.palmas) repetir(p.tipo, () => MODELOS[p.tipo]?.criar(T) || _makeArvore(p.tipo), p.x, p.y, 0, true);
      corFundo = ar.fundo;
    } catch (e) { console.warn('[mundo3d] arredores falharam:', e); }
  }

  // trânsito: carros a circular, com semáforos e passadeiras
  if (!dentroAgora && cena.estradas && cena.chao) {
    try {
      transito = criarTransito(T, cena, id => proto('carro|' + id + '|', () => MODELOS[id].criar(T)), { densidade: _leve ? 0.5 : 1 });
      if (transito) raiz.add(transito.grupo);
    } catch (e) { console.warn('[mundo3d] trânsito falhou:', e); transito = null; }
  }

  // lojas, ginásios, igrejas, universidades…: letreiros, largo, alpendre e adereços por zona (distintos do estilo das casas)
  if (cena.tipo === 'bairro') { try { ambienteEdificios(T, cena, fixosG); } catch (e) { console.warn('[mundo3d] ambiente dos edifícios falhou:', e); } }
  if (fixosG.children.length) { const fz = fundir(fixosG); fz.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); raiz.add(fz); estaticos.push(fz); }
  for (const [, d] of divMapa) { const dz = fundir(d.g); dz.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); raiz.add(dz); estaticos.push(dz); divGrupos.push({ salas: d.salas, mesh: dz, f: 1, fach: d.fach }); }
  instanciarRepetidos();

  // nevoeiro adaptado ao contexto
  if (dentroAgora) {
    // interior: sem nevoeiro — salas são pequenas e o nevoeiro azulado distorce as cores
    cena3.fog = null;
  } else {
    cena3.fog = new T.Fog(corFundo, 90, 210);
  }

}

/* ── modelos de fallback para quando MODELOS[tipo] não existe ──── */
function _makeArvore(tipo) {
  const g = new T.Group();
  const tronco = new T.Mesh(new T.CylinderGeometry(0.1, 0.14, 1.2, 6), new T.MeshStandardMaterial({ color: tipo === 'palmeira' ? 0x8b6914 : 0x6b4f28, roughness: 1 }));
  tronco.position.z = 0.6; tronco.rotation.x = Math.PI / 2; g.add(tronco);
  const copa = new T.Mesh(new T.SphereGeometry(tipo === 'baobab' ? 0.9 : 0.6, 6, 5), new T.MeshStandardMaterial({ color: tipo === 'palmeira' ? 0x3d8c40 : 0x2d7030, roughness: 1 }));
  copa.position.z = tipo === 'palmeira' ? 1.5 : 1.3; g.add(copa);
  return g;
}
function _makeCandeeiro() {
  const real = cidadeProp(T, 'cc_candeeiro');
  if (real) {   // poste real + um painel que acende à noite (o modelo do pack não tem luz própria)
    const g = new T.Group(); g.add(real);
    const caixa = new T.Box3().setFromObject(real);
    const luz = new T.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffc864, emissiveIntensity: 0 }); luz.userData.lampada = true;
    const b = new T.Mesh(new T.BoxGeometry(0.2, 0.12, 0.03), luz); b.position.set(caixa.max.x - 0.2, (caixa.min.y + caixa.max.y) / 2, caixa.max.z - 0.1); g.add(b);
    return g;
  }
  const g = new T.Group();
  const ferro = new T.MeshStandardMaterial({ color: 0x2b2e33, metalness: 0.6, roughness: 0.4 });
  const poste = new T.Mesh(new T.CylinderGeometry(0.035, 0.05, 1.9, 8), ferro);
  poste.rotation.x = Math.PI / 2; poste.position.z = 0.95; g.add(poste);
  const base = new T.Mesh(new T.CylinderGeometry(0.09, 0.11, 0.14, 8), ferro); base.rotation.x = Math.PI / 2; base.position.z = 0.07; g.add(base);
  const braco = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.42, 6), ferro); braco.rotation.z = Math.PI / 2; braco.position.set(0.2, 0, 1.88); g.add(braco);
  const luz = new T.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffc864, emissiveIntensity: 0 });
  luz.userData.lampada = true;
  const capa = new T.Mesh(new T.BoxGeometry(0.26, 0.14, 0.05), ferro); capa.position.set(0.4, 0, 1.9); g.add(capa);
  const b = new T.Mesh(new T.BoxGeometry(0.2, 0.1, 0.04), luz);
  b.position.set(0.4, 0, 1.865); g.add(b);
  return g;
}
// caixote do lixo real (dois modelos alternados) ao lado de um candeeiro; se o pack não carregou, não põe nada
function _caixote(x, y, n) { const id = Math.abs(Math.round(n)) % 2 ? 'cc_caixote_06' : 'cc_caixote_08'; if (temCidadeProp(id)) repetir(id, () => cidadeProp(T, id), x, y, 0); }
function _makeAbrigo(o, cor) {
  const g = new T.Group();
  const w = o.w || 2, d = o.d || 1;
  if (o.kind === 'paragem') { const real = cidadeProp(T, 'cc_abrigo'); if (real) { real.scale.setScalar(Math.max(1, w / 2)); real.position.set(w / 2, d / 2, 0); g.add(real); return g; } }
  const mat = new T.MeshStandardMaterial({ color: cor, roughness: 0.74 });
  // postes de suporte
  const matPoste = new T.MeshStandardMaterial({ color: '#888888', metalness: 0.4, roughness: 0.5 });
  const posteGeo = new T.CylinderGeometry(0.04, 0.05, 1.6, 6);
  const postes = [[0.1, 0.1], [w - 0.1, 0.1], [0.1, d - 0.1], [w - 0.1, d - 0.1]];
  for (const [px, py] of postes) {
    const p = new T.Mesh(posteGeo, matPoste);
    p.rotation.x = Math.PI / 2; p.position.set(px, py, 0.8); g.add(p);
  }
  const telhado = new T.Mesh(new T.BoxGeometry(w, d, 0.08), mat);
  telhado.position.set(w / 2, d / 2, 1.62); g.add(telhado);
  return g;
}

// carro parado com os modelos detalhados (citadino, sedan, pickup, jipe, carrinha…), na cor do objeto
const CARROS_PARADOS = ['citadino', 'sedan', 'carro', 'pickup', 'jipe', 'carrinha', 'suv_luxo', 'cc_carro_06', 'cc_carro_13', 'cc_carro_16', 'cc_carro_19'];
function _carroModelo(o) {
  const id = o.modelo && MODELOS[o.modelo] ? o.modelo : o.tipo === 'candongueiro' ? 'carrinha' : CARROS_PARADOS[Math.abs(o.x * 5 + o.y * 11) % CARROS_PARADOS.length];
  if (!MODELOS[id]) return null;
  const cor = o.tipo === 'candongueiro' || id === 'carrinha' ? '' : (o.cor || '');
  return proto('carro|' + id + '|' + cor, () => { const m = MODELOS[id].criar(T); const u = m.userData.carro; if (cor && u?.pintura?.color) u.pintura.color.set(cor); return m; });
}
function _makeCarro(o) {
  const g = new T.Group();
  const cor = o.cor || '#c0392b';
  const matCarro = new T.MeshStandardMaterial({ color: cor, roughness: 0.35, metalness: 0.3 });
  const matVidro = new T.MeshStandardMaterial({ color: '#aaccee', roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.7 });
  const matRoda = new T.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.9 });
  const matAro = new T.MeshStandardMaterial({ color: '#cccccc', metalness: 0.6, roughness: 0.3 });
  // chassi
  const chassi = new T.Mesh(new T.BoxGeometry(1.8, 0.95, 0.42), matCarro);
  chassi.position.set(0.9, 0.475, 0.32); chassi.castShadow = true; g.add(chassi);
  // habitáculo
  const hab = new T.Mesh(new T.BoxGeometry(1.1, 0.85, 0.36), matCarro);
  hab.position.set(0.8, 0.475, 0.74); hab.castShadow = true; g.add(hab);
  // vidros laterais
  const vidLat = new T.Mesh(new T.BoxGeometry(1.0, 0.02, 0.28), matVidro);
  vidLat.position.set(0.8, 0.07, 0.74); g.add(vidLat);
  const vidLat2 = vidLat.clone(); vidLat2.position.y = 0.88; g.add(vidLat2);
  // para-brisas
  const paraBrisas = new T.Mesh(new T.BoxGeometry(0.02, 0.8, 0.28), matVidro);
  paraBrisas.position.set(0.25, 0.475, 0.74); g.add(paraBrisas);
  const paraTras = paraBrisas.clone(); paraTras.position.x = 1.35; g.add(paraTras);
  // rodas (4 rodas)
  const rodaGeo = new T.CylinderGeometry(0.17, 0.17, 0.12, 10);
  const aroGeo = new T.CylinderGeometry(0.09, 0.09, 0.14, 8);
  const posRodas = [[0.32, 0.08], [0.32, 0.87], [1.48, 0.08], [1.48, 0.87]];
  for (const [rx, ry] of posRodas) {
    const roda = new T.Mesh(rodaGeo, matRoda);
    roda.rotation.x = Math.PI / 2; roda.position.set(rx, ry, 0.17); roda.castShadow = true; g.add(roda);
    const aro = new T.Mesh(aroGeo, matAro);
    aro.rotation.x = Math.PI / 2; aro.position.set(rx, ry, 0.17); g.add(aro);
  }
  return g;
}

/* ── outdoors: painel de duas faces com o anúncio do jogo (imagem ou marca) ─ 28 nov ── */
const outdoors3d = [];
const PW = 1024, PH = 398;                                        // mesma proporção do painel 2D (360×140)
function _hashTxt(t) { let h = 7; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
function _pintarAnuncio(c, ad) {
  const g = c.getContext('2d'); g.clearRect(0, 0, PW, PH);
  const cabe = (txt, peso, tam, y, cor, max = PW - 120) => { do { g.font = `${peso} ${tam}px Figtree, Inter, sans-serif`; tam -= 3; } while (g.measureText(txt).width > max && tam > 14); g.fillStyle = cor; g.fillText(txt, PW / 2, y); };
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const img = ad?.img;
  if (img && img.complete && img.naturalWidth) {                  // imagem do anunciante: cobre o painel todo
    const k = Math.max(PW / img.naturalWidth, PH / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k;
    try { g.drawImage(img, (PW - w) / 2, (PH - h) / 2, w, h); } catch { }
  } else if (ad) {                                                // só a marca: cartaz com cores da marca
    const h = _hashTxt(ad.marca) % 360, gr = g.createLinearGradient(0, 0, PW, PH);
    gr.addColorStop(0, `hsl(${h},78%,46%)`); gr.addColorStop(1, `hsl(${(h + 38) % 360},82%,30%)`);
    g.fillStyle = gr; g.fillRect(0, 0, PW, PH);
    g.fillStyle = 'rgba(255,255,255,.10)'; for (let i = -2; i < 9; i++) { g.beginPath(); g.moveTo(i * 150, PH); g.lineTo(i * 150 + 90, PH); g.lineTo(i * 150 + 330, 0); g.lineTo(i * 150 + 240, 0); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(60, 292, PW - 120, 4);
    cabe(ad.marca, 900, ad.texto ? 150 : 190, ad.texto ? 175 : 235, '#ffffff');
    if (ad.texto) cabe(ad.texto, 600, 62, 275, 'rgba(255,255,255,.95)');
  } else {                                                        // livre: convite a anunciar
    g.fillStyle = '#8f7414'; g.fillRect(0, 0, PW, PH);
    g.fillStyle = '#1c1405'; for (let i = 0; i < 14; i++) { g.beginPath(); g.moveTo(i * 78, 0); g.lineTo(i * 78 + 38, 0); g.lineTo(i * 78 - 20, 34); g.lineTo(i * 78 - 58, 34); g.fill(); g.beginPath(); g.moveTo(i * 78 + 38, PH); g.lineTo(i * 78 + 76, PH); g.lineTo(i * 78 + 18, PH - 34); g.lineTo(i * 78 - 20, PH - 34); g.fill(); }
    cabe('ANUNCIA AQUI', 900, 150, 188, '#1c1405');
    cabe('A tua marca vista por toda a cidade', 700, 52, 262, '#3a2a05');
    cabe('vidaemmoz · /anunciar', 600, 34, 332, 'rgba(28,20,5,.75)');
  }
  g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(PW - 188, PH - 40, 188, 40); g.fillStyle = 'rgba(255,255,255,.85)'; g.font = '600 22px Figtree, Inter, sans-serif'; g.textAlign = 'center'; g.fillText('PUBLICIDADE', PW - 94, PH - 13);
}
function _makeOutdoor(o) {
  const g = new T.Group(), w = o.w || 2, d = o.d || 1, cx = w / 2, cy = d / 2;
  const aco = new T.MeshStandardMaterial({ color: 0x8b9096, metalness: 0.7, roughness: 0.38 });
  const escuro = new T.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.5, metalness: 0.3 });
  const betao = new T.MeshStandardMaterial({ color: 0xb7b2a8, roughness: 0.95 });
  const caixa = (bw, bd, bh, mat, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(bw, bd, bh), mat); m.position.set(x, y, z + bh / 2); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  caixa(1.5, 0.62, 0.16, betao, cx, cy, 0);                                            // base de betão
  for (const dx of [-0.5, 0.5]) { const p = new T.Mesh(new T.CylinderGeometry(0.065, 0.085, 2.2, 10), aco); p.rotation.x = Math.PI / 2; p.position.set(cx + dx, cy, 1.26); p.castShadow = true; g.add(p); }
  const PY = 2.52, wP = 1.92, hP = wP * PH / PW;
  caixa(wP + 0.14, 0.16, hP + 0.14, escuro, cx, cy, PY - hP / 2 - 0.07);                // caixa/moldura do painel
  caixa(wP + 0.2, 0.34, 0.05, aco, cx, cy, PY - hP / 2 - 0.12);                          // passadiço de manutenção
  caixa(wP + 0.14, 0.2, 0.07, escuro, cx, cy, PY + hP / 2 + 0.05);                       // cornija
  const c = document.createElement('canvas'); c.width = PW; c.height = PH;
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
  tex.wrapS = T.RepeatWrapping; tex.repeat.x = -1; tex.offset.x = 1;      // o mundo está espelhado (x↔y): desespelha o texto
  const mat = new T.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.18, roughness: 0.6 });
  const geo = new T.PlaneGeometry(wP, hP);
  const frente = new T.Mesh(geo, mat); frente.rotation.x = Math.PI / 2; frente.position.set(cx, cy - 0.081, PY); g.add(frente);          // face para -y
  const costas = new T.Mesh(geo, mat); costas.rotation.x = Math.PI / 2; costas.position.set(0, -0.081, 0);   // face para +y (grupo virado 180°)
  const gc = new T.Group(); gc.position.set(cx, cy, PY); gc.rotation.z = Math.PI; gc.add(costas); g.add(gc);
  const luz = new T.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffc864, emissiveIntensity: 0 }); luz.userData.lampada = true;
  for (const lado of [-1, 1]) for (const dx of [-0.6, 0, 0.6]) {                         // 3 projetores por face
    const braco = new T.Mesh(new T.CylinderGeometry(0.015, 0.015, 0.3, 6), aco); braco.rotation.x = Math.PI / 2; braco.position.set(cx + dx, cy + lado * 0.2, PY + hP / 2 + 0.17); g.add(braco);
    const foco = new T.Mesh(new T.BoxGeometry(0.16, 0.08, 0.06), luz); foco.position.set(cx + dx, cy + lado * 0.36, PY + hP / 2 + 0.2); g.add(foco);
  }
  outdoors3d.push({ o, c, mat, tex, chave: null });
  return g;
}
function _atualizarOutdoors(noite) {
  for (const e of outdoors3d) {
    e.mat.emissiveIntensity = 0.18 + 0.5 * (noite || 0);
    if (_fr % 20) continue;
    const ad = window.adOutdoor?.(e.o.slot) || null, chave = ad ? `${ad.id}|${ad.img && ad.img.complete && ad.img.naturalWidth ? 1 : 0}` : 'livre';
    if (chave !== e.chave) { e.chave = chave; _pintarAnuncio(e.c, ad); e.tex.needsUpdate = true; }
  }
}
let _fr = 0;

// ── texturas do exterior (desenhadas uma vez): relva com manchas, calçada de blocos, asfalto, pista de aviões, heliporto ──
const _texExt = {};
function _texCanvas(nome, tam, desenhar, rep) {
  if (_texExt[nome]) return _texExt[nome];
  const c = document.createElement('canvas'); c.width = c.height = tam; desenhar(c.getContext('2d'), tam);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
  if (rep) t.repeat.set(rep, rep);
  return (_texExt[nome] = t);
}
function _ruido(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const _texRelva = () => _texCanvas('relva', 256, (g, n) => {
  g.fillStyle = '#7ba653'; g.fillRect(0, 0, n, n); const r = _ruido(11);
  for (let i = 0; i < 900; i++) { const v = r(); g.fillStyle = v < 0.5 ? 'rgba(96,140,64,.5)' : v < 0.8 ? 'rgba(150,186,96,.45)' : 'rgba(70,112,52,.4)'; g.fillRect(r() * n, r() * n, 2 + r() * 5, 2 + r() * 3); }
  for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(210,190,90,.35)'; g.fillRect(r() * n, r() * n, 3, 2); }   // tufos secos
}, 14);
// terra batida (vermelha-acastanhada, com seixos) e relva seca: exteriores dos bairros pobres
const _texTerraQuintal = () => _texCanvas('terraQ', 256, (g, n) => {
  g.fillStyle = '#a2704a'; g.fillRect(0, 0, n, n); const r = _ruido(21);
  for (let i = 0; i < 700; i++) { const v = r(); g.fillStyle = v < 0.4 ? 'rgba(130,86,54,.45)' : v < 0.75 ? 'rgba(190,140,96,.4)' : 'rgba(96,64,40,.35)'; g.fillRect(r() * n, r() * n, 2 + r() * 6, 2 + r() * 4); }
  for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(214,196,160,.55)'; g.fillRect(r() * n, r() * n, 2 + r() * 2, 2); }   // seixos
  for (let i = 0; i < 18; i++) { g.fillStyle = 'rgba(112,140,64,.5)'; g.fillRect(r() * n, r() * n, 2, 4); }            // ervas teimosas
}, 14);
const _texRelvaSeca = () => _texCanvas('relvaSeca', 256, (g, n) => {
  g.fillStyle = '#a3a85c'; g.fillRect(0, 0, n, n); const r = _ruido(31);
  for (let i = 0; i < 800; i++) { const v = r(); g.fillStyle = v < 0.4 ? 'rgba(150,150,76,.5)' : v < 0.7 ? 'rgba(196,184,104,.45)' : 'rgba(112,130,66,.4)'; g.fillRect(r() * n, r() * n, 2 + r() * 5, 2 + r() * 3); }
  for (let i = 0; i < 50; i++) { g.fillStyle = 'rgba(170,120,80,.45)'; g.fillRect(r() * n, r() * n, 5, 3); }   // pelados de terra
}, 14);
const _texEstradaTerra = () => _texCanvas('estradaTerra', 128, (g, n) => {
  g.fillStyle = '#b0825a'; g.fillRect(0, 0, n, n); const r = _ruido(41);
  for (let i = 0; i < 400; i++) { g.fillStyle = r() < 0.5 ? 'rgba(140,96,62,.4)' : 'rgba(206,164,120,.35)'; g.fillRect(r() * n, r() * n, 2 + r() * 5, 1 + r() * 3); }
  g.fillStyle = 'rgba(96,64,40,.28)'; g.fillRect(0, n * 0.3, n, 5); g.fillRect(0, n * 0.62, n, 5);   // rodados dos carros
}, 1);
// areia clara da praia (exteriores das casas junto ao mar)
const _texAreiaExt = () => _texCanvas('areiaExt', 256, (g, n) => {
  g.fillStyle = '#e8d6a6'; g.fillRect(0, 0, n, n); const r = _ruido(51);
  for (let i = 0; i < 800; i++) { const v = r(); g.fillStyle = v < 0.4 ? 'rgba(214,190,136,.5)' : v < 0.75 ? 'rgba(246,232,190,.5)' : 'rgba(190,164,112,.35)'; g.fillRect(r() * n, r() * n, 1 + r() * 3, 1 + r() * 2); }
  for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(120,150,70,.5)'; g.fillRect(r() * n, r() * n, 2, 5); }   // tufos de erva das dunas
}, 14);
/** estilo do exterior de cada casa, pelo «nível» do bairro (AMBIENTE em cidade.js): 1 humilde … 5 luxo.
 *  solo: textura do chão · rua: terra ou asfalto · vedacao: chapa de zinco / muro de blocos / muro com grade · arvores, arbustos, vizinhos, candeeiros */
function _estiloExterior(cena) {
  const n = Math.max(1, Math.min(5, cena.ambiente?.nivel || 3));
  if (cena.ambiente?.praia) return {   // casas de praia: areia, palmeiras, vedação de madeira clara, mar atrás da casa
    n, praia: true, solo: _texAreiaExt, rua: n >= 4 ? 'asfalto' : 'terra', passeio: n >= 4 ? 'calcada' : null, vedacao: 'madeira',
    arvores: n >= 4 ? 40 : 24, arbustos: 22, arbustoCores: ['#8fa656', '#a3b268', '#7d9a4e'], tipos: ['palmeira', 'palmeira', 'palmeira', 'acacia'],
    candeeiros: n >= 4, palmasPasseio: true, vizinhos: n >= 4 ? 'praia' : 'zinco', corVedacao: '#d9c7a0', ceu: '#8fd0ea'
  };
  return {
    n,
    solo: n <= 2 ? _texTerraQuintal : n === 3 ? _texRelvaSeca : _texRelva,
    rua: n <= 2 ? 'terra' : 'asfalto',
    passeio: n <= 2 ? null : 'calcada',
    vedacao: n <= 1 ? 'zinco' : n <= 3 ? 'bloco' : 'grade',
    arvores: [8, 14, 30, 50, 60][n - 1], arbustos: [6, 14, 26, 34, 44][n - 1],
    arbustoCores: n <= 2 ? ['#8a8a48', '#7d7d42', '#95874f'] : n === 3 ? ['#6f8f45', '#7a9a4c', '#628040'] : ['#4e8a3c', '#5a9a46', '#3f7a35'],
    tipos: n <= 2 ? ['acacia', 'mangueira'] : ['mangueira', 'acacia', 'arvore_verde', 'palmeira'],
    candeeiros: n >= 3, palmasPasseio: n >= 3,
    vizinhos: n <= 2 ? 'zinco' : n === 3 ? 'misto' : 'vivenda',
    corVedacao: n <= 1 ? '#9aa1a6' : n <= 3 ? '#c9c1b0' : '#f5f1e8',
    ceu: n <= 2 ? '#c9bfa8' : '#9cc7e0'
  };
}
const _texCalcada = () => _texCanvas('calcada', 128, (g, n) => {
  g.fillStyle = '#c9c2b4'; g.fillRect(0, 0, n, n); const r = _ruido(5);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = `hsl(36 8% ${72 + r() * 8}%)`; g.fillRect(x * 32 + 1.5, y * 32 + 1.5, 29, 29); }
}, 1);
const _texAsfalto = () => _texCanvas('asfalto', 128, (g, n) => { g.fillStyle = '#4a4d52'; g.fillRect(0, 0, n, n); const r = _ruido(3); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${r() < .5 ? '255,255,255' : '0,0,0'},.06)`; g.fillRect(r() * n, r() * n, 2, 2); } }, 1);
const _texHelipad = () => _texCanvas('helipad', 256, (g, n) => {
  g.fillStyle = '#8f9190'; g.fillRect(0, 0, n, n);
  g.strokeStyle = '#f2f0e6'; g.lineWidth = 9; g.strokeRect(10, 10, n - 20, n - 20);
  g.strokeStyle = '#f2c230'; g.lineWidth = 12; g.beginPath(); g.arc(n / 2, n / 2, n * 0.36, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#f2f0e6'; g.font = 'bold 130px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', n / 2, n / 2 + 8);
}, 1);
const _texPista = () => _texCanvas('pista', 256, (g, n) => {
  g.fillStyle = '#7d7f82'; g.fillRect(0, 0, n, n);
  g.fillStyle = '#f2f0e6'; g.fillRect(8, 0, 6, n); g.fillRect(n - 14, 0, 6, n);
  g.fillStyle = '#f2c230'; for (let y = 10; y < n; y += 44) g.fillRect(n / 2 - 4, y, 8, 24);
}, 1);

/** aeronaves (feitas em caixas e cilindros, a apontar para +y): avioneta, helicóptero, jatos. cor = a da loja */
function _makeAeronave(id) {
  const g = new T.Group(), cor = { avioneta: '#e0313f', helicoptero: '#1d3c5e', jato_privado: '#f5f5f5', jato_luxo: '#d4af37' }[id] || '#e8e8e8';
  const mat = (c, r = 0.35, m = 0.3) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), vidro = new T.MeshStandardMaterial({ color: '#7fb4d8', roughness: 0.1, metalness: 0.2 });
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const k = new T.Mesh(geo, m); k.position.set(x, y, z); k.rotation.set(rx, ry, rz); k.castShadow = true; g.add(k); return k; };
  const cil = (r1, r2, h) => new T.CylinderGeometry(r1, r2, h, 14);   // eixo Y do cilindro = para onde aponta o avião (+y)
  if (id === 'helicoptero') {
    const corpo = add(new T.SphereGeometry(1, 16, 12), mat(cor), 0, 0.4, 1.5); corpo.scale.set(1.1, 1.9, 1.05);
    const cab = add(new T.SphereGeometry(1, 14, 10), vidro, 0, 1.2, 1.65); cab.scale.set(0.9, 1.1, 0.8);
    add(cil(0.28, 0.14, 5.2), mat(cor), 0, -3.4, 1.75);                               // cauda
    add(new T.BoxGeometry(0.1, 0.9, 1.1), mat(cor), 0, -5.7, 2.2);                    // deriva
    add(new T.CylinderGeometry(0.12, 0.12, 0.5, 8), mat('#333'), 0, 0.2, 2.6);       // mastro
    for (let k = 0; k < 2; k++) { const lam = add(new T.BoxGeometry(8.6, 0.22, 0.05), mat('#222', 0.6, 0), 0, 0.2, 2.85); lam.rotation.z = k * Math.PI / 2 + 0.4; lam.userData.rotor = true; }   // pás (paradas)
    add(new T.BoxGeometry(0.05, 1.6, 0.9), mat('#222'), -0.55, -5.7, 2.2, 0, 0, 0);   // rotor de cauda (disco fino)
    for (const sx of [-1, 1]) { add(new T.BoxGeometry(0.1, 4.2, 0.1), mat('#222', 0.6, 0.4), sx * 1.2, 0.3, 0.12); for (const yy of [-0.9, 1.4]) add(new T.BoxGeometry(0.1, 0.1, 1.0), mat('#222', 0.6, 0.4), sx * 1.2, yy, 0.6); }   // patins
    return g;
  }
  const jato = id !== 'avioneta', L = jato ? 12 : 7.2, R = jato ? 0.95 : 0.62, env = jato ? 11 : 9.4, zc = jato ? 1.9 : 1.5;
  const fus = add(cil(R, R * 0.9, L), mat(cor), 0, 0, zc); fus.scale.set(1, 1, 1);
  add(new T.SphereGeometry(R, 14, 10), mat(cor), 0, L / 2, zc);                                   // nariz
  add(new T.SphereGeometry(R * 0.9, 12, 8), mat(cor), 0, -L / 2, zc).scale.set(1, 1.6, 1);          // cauda arredondada
  add(new T.BoxGeometry(R * 1.5, 1.6, 0.35), vidro, 0, L * 0.3, zc + R * 0.55);                    // cabine
  add(new T.BoxGeometry(env, jato ? 2.4 : 1.6, 0.18), mat(jato ? '#d8d8d8' : cor, 0.4), 0, jato ? -0.3 : 0.9, zc - 0.1, 0, 0, 0);   // asas
  add(new T.BoxGeometry(jato ? 4.6 : 3.4, 1.1, 0.14), mat(cor), 0, -L / 2 + 0.3, zc + 0.1);        // estabilizador
  add(new T.BoxGeometry(0.14, 1.5, jato ? 1.9 : 1.4), mat(cor), 0, -L / 2 + 0.4, zc + (jato ? 1.0 : 0.8));   // deriva
  if (jato) for (const sx of [-1, 1]) add(cil(0.4, 0.34, 2.2), mat('#555', 0.4, 0.6), sx * 1.4, -L / 2 + 1.2, zc + 0.5);   // motores à ré
  else { add(new T.BoxGeometry(0.12, 0.12, 2.2), mat('#222', 0.6, 0), 0, L / 2 + R, zc); add(new T.CylinderGeometry(0.16, 0.16, 0.3, 8), mat('#888'), 0, L / 2 + R * 0.9, zc); }   // hélice
  const rodas = (x, y, r) => add(new T.CylinderGeometry(r, r, 0.22, 10), mat('#1a1a1a', 0.9, 0), x, y, r, 0, 0, Math.PI / 2);
  rodas(0, L / 2 - 1.2, 0.32); rodas(-1.1, 0.2, 0.34); rodas(1.1, 0.2, 0.34);
  return g;
}

/** Arredores das casas com quintal (CEO 2026-12-17: mais natural, a casa de frente para a rua).
 *  A frente (y = 0: porta e portão da garagem) dá para a rua; do lado oeste ficam as pistas e o heliporto de quem tem aeronaves; o resto é jardim e árvores. */
/* o que a rua à frente de um edifício comercial tem e a de uma casa não tem: largo pavimentado, letreiro grande com o nome, carros estacionados, bancos e candeeiros (mais ou menos cuidados conforme a zona) */
function _extrasComerciais(cena, est, W, H, c) {
  const { add, plano, cor, tex, rnd, yP0, yR0, yR1 } = c, n = est.n;
  // largo à frente do edifício (cobre o «jardim da frente» das casas)
  plano(-4, yP0, W + 4, 0.0, est.passeio ? tex(_texCalcada(), W + 8, 5, 0.9, 1) : tex(_texEstradaTerra(), W + 8, 5, 1, 4), -0.026);
  const gx = new T.Group(); add(gx);   // postes, bancos e vasos
  // letreiro grande, em pé no largo, virado para a rua
  const nome = cena.nomeLugar || '';
  if (nome) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const g = cv.getContext('2d');
    g.translate(512, 0); g.scale(-1, 1);   // a raiz do mundo troca x/y (espelho): desenha-se invertido para ler bem
    const fundo = n <= 2 ? '#e8d9b0' : n === 3 ? '#f3efe4' : n === 4 ? '#16212b' : '#14110d', tinta = n <= 3 ? '#2a2118' : n === 4 ? '#e8f1f6' : '#d9b45a';
    g.fillStyle = fundo; g.fillRect(0, 0, 512, 128); g.strokeStyle = tinta; g.lineWidth = 6; g.strokeRect(5, 5, 502, 118);
    let sz = 60; const fonte = n <= 2 ? 'bold {s}px "Comic Sans MS", cursive' : n === 5 ? '600 {s}px Georgia, serif' : 'bold {s}px Arial, sans-serif';
    g.font = fonte.replace('{s}', sz); while (g.measureText(nome).width > 440 && sz > 22) { sz -= 3; g.font = fonte.replace('{s}', sz); }
    g.fillStyle = tinta; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(nome, 256, 66);
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    const painel = new T.Mesh(new T.PlaneGeometry(5, 1.25), new T.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: n >= 4 ? 0xffffff : 0, emissiveMap: n >= 4 ? t : null, emissiveIntensity: n >= 4 ? 0.5 : 0 }));
    painel.rotation.order = 'ZXY'; painel.rotation.set(Math.PI / 2, 0, 0); painel.position.set(W / 2, -3.2, 2.1); add(painel);
    for (const sx of [-2.2, 2.2]) _caixaM(gx, W / 2 + sx, -3.25, 0.8, 0.12, 0.12, 1.6, n >= 4 ? '#2e3a42' : '#6b4f30');
  }
  // bancos e vasos no largo
  for (const sx of [0.18, 0.82]) { _caixaM(gx, W * sx, -1.6, 0.3, 1.6, 0.4, 0.08, '#7a5a3a'); for (const d of [-0.6, 0.6]) _caixaM(gx, W * sx + d, -1.6, 0.13, 0.08, 0.35, 0.26, '#444'); }
  if (n >= 4) for (const sx of [0.04, 0.5, 0.96]) { _caixaM(gx, W * sx, -3.8, 0.25, 0.5, 0.5, 0.5, '#2d2a26'); _caixaM(gx, W * sx, -3.8, 0.75, 0.7, 0.7, 0.6, '#3f8a45'); }
  // carros estacionados na rua (mais e mais novos nas zonas ricas)
  const modelos = n <= 2 ? ['carrinha', 'citadino'] : n === 3 ? ['citadino', 'sedan', 'pickup'] : ['sedan', 'suv_luxo', 'jipe'];
  const cores = ['#c0392b', '#2c6fb0', '#eeeeee', '#222222', '#7f8c8d', '#f5b81c'];
  const nc = n <= 1 ? 2 : n <= 3 ? 3 : 4;
  for (let i = 0; i < nc; i++) {
    const m = modelos[i % modelos.length], k = 'carro|' + m + '|';
    if (!MODELOS[m]) continue;
    const car = proto(k + cores[i % cores.length], () => { const g = MODELOS[m].create ? MODELOS[m].create(T) : MODELOS[m].criar(T); const u = g.userData.carro; if (u?.pintura?.color && m !== 'carrinha') u.pintura.color.set(cores[i % cores.length]); return g; });
    car.position.set(-2 + (W + 4) * (i + 0.5) / nc + (rnd() - 0.5) * 2, yR0 - 1.2 - (i % 2) * 3.3, 0); car.rotation.z = (i % 2 ? Math.PI : 0) + Math.PI / 2; add(car);
  }
  // candeeiros ao longo do passeio
  for (let x = -2; x < W + 3; x += 9) { repetir('candeeiro', () => _makeCandeeiro(), x, yP0 - 0.5, 0); _caixote(x + 1.6, yP0 - 0.4, x); }
}

function _arredoresCasa(cena, W, H, comercial = false) {
  const R = 90, add = (o) => { raiz.add(o); estaticos.push(o); return o; };
  const plano = (x0, y0, x1, y1, mat, z = -0.03) => { const mm = new T.Mesh(new T.PlaneGeometry(x1 - x0, y1 - y0), mat); mm.position.set((x0 + x1) / 2, (y0 + y1) / 2, z); mm.receiveShadow = true; return add(mm); };
  const cor = (c, rug = 1) => new T.MeshStandardMaterial({ color: c, roughness: rug });
  const tex = (t, w, h, rug = 1, tam = 2) => { const c = t.clone(); c.needsUpdate = true; c.repeat.set(w / tam, h / tam); return new T.MeshStandardMaterial({ map: c, roughness: rug }); };
  const seed = [...cena.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 17), rnd = _ruido(seed);
  const est = _estiloExterior(cena), gar = cena.ext?.garagem, pistas = cena.pistas || [];
  const _xFimPistas = -3 - pistas.reduce((a, p) => a + (p.id === 'helicoptero' ? 10 : p.id === 'avioneta' ? 12 : 13.5), 0);
  // relva a perder de vista (sem faixa azul à volta)
  plano(-R, -R, W + R, H + R, tex(est.solo(), 2 * R + W, 2 * R + H, 1, 14));
  // rua da frente (sul, y < 0): relvado de entrada, passeio, estrada com traço, passeio do outro lado
  const yP0 = -5, yP1 = -7, yR0 = -7, yR1 = -14;
  plano(-R, yP0, W + R, 0.0, tex(est.solo(), 2 * R + W, 5, 1, 14), -0.028);                  // jardim da frente
  if (est.passeio) plano(-R, yP1, W + R, yP0, tex(_texCalcada(), 2 * R + W, 2, 0.95, 1), -0.02);   // passeio (só nos bairros com calçada)
  else plano(-R, yP1, W + R, yP0, tex(_texEstradaTerra(), 2 * R + W, 2, 1, 4), -0.02);              // bairro pobre: terra batida até à rua
  if (est.rua === 'asfalto') {
    plano(-R, yR1, W + R, yR0, tex(_texAsfalto(), 2 * R + W, 7, 0.9, 7), -0.02);             // estrada
    for (let x = -R; x < W + R; x += 4) plano(x, -10.6, x + 2, -10.4, cor('#e8e2c8'), -0.015);   // traço central
  } else plano(-R, yR1, W + R, yR0, tex(_texEstradaTerra(), 2 * R + W, 7, 1, 7), -0.02);     // estrada de terra, sem traço
  plano(-R, yR1 - 2, W + R, yR1, est.passeio ? tex(_texCalcada(), 2 * R + W, 2, 0.95, 1) : tex(est.solo(), 2 * R + W, 2, 1, 14), -0.02);   // passeio do outro lado
  // entrada de carros (da garagem à estrada) e caminho da porta da rua (W-2, 0) ao passeio
  const calc = (x0, x1) => plano(x0, yP1 + 0.01, x1, 0.0, est.passeio ? tex(_texCalcada(), x1 - x0, -yP1, 0.95, 1) : tex(_texEstradaTerra(), x1 - x0, -yP1, 1, 4), -0.017);
  if (gar) calc(0.2, gar.x1 + 1);
  if (!comercial) calc(W - 3, W - 1);
  // pistas de aterragem / heliportos a oeste da casa (só de quem tem aeronaves) — cada aeronave na sua pista, como no 2.5D
  let xLivre = -3;   // as pistas encostam-se umas às outras para oeste, cada uma com a largura da sua aeronave (as asas não se tocam)
  pistas.forEach(p => {
    const heli = p.id === 'helicoptero', larg = heli ? 9 : p.id === 'avioneta' ? 11 : 12.5, comp = heli ? 9 : (p.id === 'avioneta' ? 11 : 16);
    const cx = xLivre - larg / 2, y0 = p.y - 0.5; xLivre -= larg + 1;
    const pad = new T.Mesh(new T.PlaneGeometry(larg, comp), new T.MeshStandardMaterial({ map: heli ? _texHelipad() : _texPista(), roughness: 0.85 }));
    pad.position.set(cx, y0 + comp / 2, -0.012); pad.receiveShadow = true; add(pad);
    const av = _makeAeronave(p.id); const objAv = { kind: 'aeronave', id: p.id };
    por(av, cx, heli ? y0 + comp / 2 : y0 + comp / 2 - 0.2, 0, objAv);
  });
  // árvores e arbustos: espalhados com sentido (não em cima da casa, da estrada, dos caminhos nem das pistas)
  const livre = (x, y) => {
    if (x > -1.5 && x < W + 1.5 && y > -1.5 && y < H + 1.5) return false;                 // casa
    if (y < -3.5 && y > yR1 - 2.5) return false;                                         // passeio/estrada
    if (gar && x > -0.5 && x < gar.x1 + 2 && y < 0.5 && y > -5.5) return false;           // entrada de carros
    if (x > W - 4 && x < W && y < 0.5 && y > -5.5) return false;                         // caminho da porta
    if (pistas.length && x < -2 && x > _xFimPistas - 1 && y > -1.5 && y < 18) return false;
    return true;
  };
  const arvs = est.tipos;
  for (let i = 0, n = 0; n < est.arvores && i < 400; i++) {
    const x = -34 + rnd() * (W + 68), y = -4 + rnd() * (H + 40);
    if (!livre(x, y) || y < -3) continue; n++;
    const id = arvs[Math.floor(rnd() * arvs.length)];
    repetir(id, () => MODELOS[id]?.criar(T) || _makeArvore(id === 'palmeira' ? 'palmeira' : id), x, y, rnd() * 6.28, true);
  }
  for (let i = 0, n = 0; n < est.arbustos && i < 300; i++) {   // arbustos baixos
    const x = -22 + rnd() * (W + 44), y = -4.5 + rnd() * (H + 24);
    if (!livre(x, y)) continue; n++;
    if (est.n >= 3 && temCidadeProp('cc_arbusto_06')) { const id = rnd() < 0.5 ? 'cc_arbusto_06' : 'cc_arbusto_07'; repetir(id, () => cidadeProp(T, id), x, y, rnd() * 6.28, true); continue; }
    const b = new T.Mesh(new T.SphereGeometry(0.5 + rnd() * 0.45, 8, 6), cor(est.arbustoCores[n % 3])); b.scale.z = 0.7; b.position.set(x, y, 0.3); b.castShadow = true; add(b);
  }
  // ao longo do passeio: palmeiras e candeeiros do lado da casa
  if (est.palmasPasseio) for (let x = -26; x < W + 26; x += 8) { repetir('palmeira', () => MODELOS.palmeira?.criar(T) || _makeArvore('palmeira'), x + 2, yP0 - 0.4, 0, true); if (x % 16 === 0) { repetir('candeeiro', () => _makeCandeeiro(), x + 6, yP0 - 0.9, 0); _caixote(x + 7.4, yP0 - 0.7, x); } }
  // caixa do correio à entrada
  if (!comercial) { const cx = W - 0.3, m = new T.Group(); _caixaM(m, 0, 0, 0.5, 0.08, 0.08, 1.0, '#555'); _caixaM(m, 0, 0, 1.1, 0.5, 0.3, 0.3, '#2f5aa8'); m.position.set(cx, -4.6, 0); add(m); }
  // praia: o mar fica atrás da casa (norte), com uma faixa de espuma; chapéus de sol e espreguiçadeiras na areia
  if (est.praia) {
    plano(-R, H + 34, W + R, H + R, cor('#2fa4c7', 0.25), -0.026);
    plano(-R, H + 31, W + R, H + 34, cor('#bfe6ef', 0.5), -0.025);
    for (let i = 0; i < 5; i++) {
      const ux = 2 + rnd() * (W - 4) + (i % 2 ? 6 : -6), uy = H + 8 + rnd() * 14, g = new T.Group();
      _caixaM(g, 0, 0, 1.2, 0.06, 0.06, 2.4, '#d8d8d8'); const cn = new T.Mesh(new T.ConeGeometry(1.5, 0.6, 10), _matDe(['#e8453c', '#f2c230', '#2f8fc9', '#f5f1e8', '#e8453c'][i], 0.8)); cn.rotation.x = Math.PI / 2; cn.position.z = 2.5; cn.castShadow = true; g.add(cn);
      _caixaM(g, 1.1, -0.3, 0.2, 0.7, 1.6, 0.2, '#f5f1e8'); g.position.set(ux, uy, 0); add(g);
    }
  }
  if (comercial) _extrasComerciais(cena, est, W, H, { add, plano, cor, tex, rnd, yP0, yR0, yR1 });
  // casas dos vizinhos do outro lado da rua (com a porta virada para a rua) e uma fila atrás
  // os vizinhos seguem o bairro: casinhas de blocos com chapa de zinco (humilde), casas de telha (misto) ou vivendas brancas com muro (luxo)
  const paletas = { praia: ['#f4efe2', '#e9e2cf', '#f1e8d2', '#e6dcc2', '#f6f1e4'], zinco: ['#b9ad9a', '#c8b89c', '#a89c88', '#cdbba0', '#b3a48c'], misto: ['#e8d7b5', '#d9b8a0', '#c9d8c0', '#e6c9c9', '#d8d2bd'], vivenda: ['#f4f1ea', '#ece6d8', '#f1ede4', '#e4ddcc', '#f6f3ec'] };
  const cores = paletas[est.vizinhos];
  const casinha = (x, y, w, d, c, frente) => {
    const g = new T.Group();
    if (est.vizinhos === 'zinco') {   // bloco de cimento à vista, telhado de chapa levemente inclinado, porta de ferro
      _caixaM(g, 0, 0, 1.1, w, d, 2.2, c);
      const tel = _caixaM(g, 0, 0, 2.3, w + 0.5, d + 0.6, 0.1, '#8d9499', 0.5); tel.rotation.x = 0.1 * frente;
      for (let q = -w / 2 + 0.4; q < w / 2; q += 0.7) _caixaM(g, q, 0, 2.38, 0.06, d + 0.6, 0.06, '#7a8186', 0.5);   // ondulado da chapa
      _caixaM(g, -w * 0.15, frente * (d / 2 + 0.02), 0.9, 0.7, 0.05, 1.8, '#3f5f7a'); _caixaM(g, w * 0.25, frente * (d / 2 + 0.02), 1.4, 0.6, 0.05, 0.5, '#6e7f88', 0.3);
    } else if (est.vizinhos === 'praia') {   // casa de praia: paredes claras, varanda e telhado inclinado de colmo/telha
      _caixaM(g, 0, 0, 1.4, w, d, 2.8, c); _caixaM(g, 0, 0, 3.0, w + 0.9, d + 0.9, 0.25, '#b5895a', 0.9); _caixaM(g, 0, 0, 3.4, w * 0.7, d * 0.7, 0.55, '#c49a64', 0.9);
      _caixaM(g, 0, frente * (d / 2 + 0.7), 0.15, w, 1.2, 0.3, '#caa878'); for (const q of [-1, 1]) _caixaM(g, q * (w / 2 - 0.1), frente * (d / 2 + 1.2), 1.4, 0.12, 0.12, 2.6, '#8a6a42');
      _caixaM(g, 0, frente * (d / 2 + 0.02), 1.0, 0.8, 0.05, 2.0, '#2f6f8f'); _caixaM(g, w * 0.3, frente * (d / 2 + 0.02), 1.7, 0.9, 0.05, 0.8, '#9fd8e8', 0.2);
    } else if (est.vizinhos === 'vivenda') {   // vivenda moderna: telhado plano com platibanda, janela larga, portão e muro
      _caixaM(g, 0, 0, 1.6, w + 1, d + 1, 3.2, c); _caixaM(g, 0, 0, 3.3, w + 1.2, d + 1.2, 0.2, '#d9d2c0');
      _caixaM(g, 0, frente * ((d + 1) / 2 + 0.02), 1.0, 0.9, 0.05, 2.0, '#3a2b20'); _caixaM(g, w * 0.3, frente * ((d + 1) / 2 + 0.02), 1.9, 1.8, 0.05, 1.1, '#6fa9cc', 0.15);
      _caixaM(g, 0, frente * (d / 2 + 3), 0.6, w + 4, 0.2, 1.2, '#efe9dc');   // muro da frente
    } else {
      _caixaM(g, 0, 0, 1.4, w, d, 2.8, c);
      _caixaM(g, 0, 0, 2.95, w + 0.5, d + 0.5, 0.3, '#8b4a32'); _caixaM(g, 0, 0, 3.3, w * 0.7, d * 0.7, 0.5, '#9c5538');
      _caixaM(g, 0, frente * (d / 2 + 0.02), 1.0, 0.7, 0.05, 2.0, '#5a3a22'); _caixaM(g, w * 0.28, frente * (d / 2 + 0.02), 1.6, 0.8, 0.05, 0.7, '#9fd0e8', 0.2);
    }
    g.position.set(x, y, 0); add(g);
  };
  const passo = est.vizinhos === 'zinco' ? 8 : 12, tam = est.vizinhos === 'zinco' ? [4.6, 4] : [6, 5];
  let k = 0; for (let x = -R + 6; x < W + R - 8; x += passo, k++) { if (rnd() < (est.vizinhos === 'zinco' ? 0.1 : 0.2)) continue; casinha(x + rnd() * 3, yR1 - 12, tam[0], tam[1], cores[k % cores.length], 1); }
  k = 3; for (let x = -R + 8; x < W + R - 8; x += passo + 1, k++) { if (rnd() < 0.3) continue; casinha(x, H + 22 + rnd() * 3, tam[0], tam[1], cores[k % cores.length], -1); }
}

/* ── divisórias das casas: meia-altura (corte, como numa planta de Sims), com rodapé e remate ── */
const ALT_DIV = 1.35;

/* ── sombras de contacto falsas (dão peso aos objetos: parece que o móvel "assenta" no chão e a parede "encosta" ao piso) ── */
let _tSombra = null, _tTira = null;
function _texSombra() {   // mancha suave, mais escura no meio
  if (_tSombra) return _tSombra;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  for (let k = 0; k < 18; k++) { g.fillStyle = 'rgba(0,0,0,0.034)'; const i = 2 + k * 1.6; g.beginPath(); g.roundRect ? g.roundRect(i, i, 64 - 2 * i, 64 - 2 * i, 12) : g.rect(i, i, 64 - 2 * i, 64 - 2 * i); g.fill(); }
  _tSombra = new T.CanvasTexture(c); _tSombra.colorSpace = T.SRGBColorSpace; return _tSombra;
}
function _texTira() {     // faixa que escurece junto à parede e desaparece para dentro
  if (_tTira) return _tTira;
  const c = document.createElement('canvas'); c.width = 4; c.height = 32;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 32, 0, 0);   // fundo do canvas = junto à parede (flipY)
  gr.addColorStop(0, 'rgba(0,0,0,0.42)'); gr.addColorStop(0.45, 'rgba(0,0,0,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 32);
  _tTira = new T.CanvasTexture(c); _tTira.colorSpace = T.SRGBColorSpace; return _tTira;
}
let _mTira = null, _mMancha = null;
const _matTira = () => _mTira || (_mTira = new T.MeshBasicMaterial({ map: _texTira(), transparent: true, depthWrite: false }));
const _matMancha = () => _mMancha || (_mMancha = new T.MeshBasicMaterial({ map: _texSombra(), transparent: true, depthWrite: false }));
const _geoTira = new Map();
/** faixa de sombra de comprimento `len` encostada a uma parede: (cx,cy) = ponto da parede, `ang` = para onde a sombra se espalha (0 = +y, -π/2 = +x, π = -y, π/2 = -x) */
function _tira(pai, cx, cy, len, ang, larg = 0.5) {
  const k = len + '|' + larg;
  if (!_geoTira.has(k)) { const geo = new T.PlaneGeometry(len, larg); geo.translate(0, larg / 2, 0); _geoTira.set(k, geo); }
  const m = new T.Mesh(_geoTira.get(k), _matTira());
  m.position.set(cx, cy, 0.022); m.rotation.z = ang; m.renderOrder = 1; pai.add(m); return m;
}
function _mancha(pai, w, d, alt = 0.02) {
  const m = new T.Mesh(new T.PlaneGeometry(w, d), _matMancha());
  m.position.set(0, 0, alt); m.renderOrder = 1; m.userData.mancha = true; pai.add(m); return m;
}
let _matMacaneta = null;
const _matCaixa = new Map();   // mesma cor + rugosidade = mesmo material (assim as peças fundem-se numa só malha e poupam chamadas de desenho)
function _matDe(c, rug) { const k = c + '|' + rug; if (!_matCaixa.has(k)) _matCaixa.set(k, new T.MeshStandardMaterial({ color: c, roughness: rug })); return _matCaixa.get(k); }
function _caixaM(g, cx, cy, cz, bw, bd, bh, c, rug = 0.85) { const m = new T.Mesh(new T.BoxGeometry(bw, bd, bh), _matDe(c, rug)); m.position.set(cx, cy, cz); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; }
function _makeParede(o, corParede) {
  const g = new T.Group(), dr = o.dir || 'p', cor = corParede || '#e9dcc4', E = 0.14, AL = ALT_DIV;
  const h = dr.includes('h'), v = dr.includes('v');
  const seg = (lx, ly, ox = 0, oy = 0) => {   // lx × ly: dimensões em planta (a menor é a espessura); ox/oy: deslocação (braços dos cruzamentos)
    _caixaM(g, ox, oy, AL / 2, lx, ly, AL, cor);
    _caixaM(g, ox, oy, 0.07, lx + 0.02, ly + 0.02, 0.14, _shade(cor, -0.35));       // rodapé
    _caixaM(g, ox, oy, AL + 0.035, lx + 0.03, ly + 0.03, 0.07, _shade(cor, -0.5), 0.5);   // remate escuro
  };
  if (h) seg(1.0, E);
  if (v) seg(E, 1.0);
  if (!h && !v) seg(E, E);
  if (h && v) _caixaM(g, 0, 0, AL / 2, E, E, AL, cor);
  // braços: fecham o vão entre esta peça e a parede que lhe fica ao lado (meio quadrado, com um pouco de sobreposição)
  for (const a of o.arms || '') { const L = 0.5 + E / 2; if (a === 'n') seg(E, L, 0, -(0.5 - L / 2)); else if (a === 's') seg(E, L, 0, 0.5 - L / 2); else if (a === 'w') seg(L, E, -(0.5 - L / 2), 0); else if (a === 'e') seg(L, E, 0.5 - L / 2, 0); }
  // sombra de contacto dos dois lados (assenta a parede no chão)
  if (h && !v) { _tira(g, 0, E / 2, 1.0, 0, 0.42); _tira(g, 0, -E / 2, 1.0, Math.PI, 0.42); }
  if (v && !h) { _tira(g, E / 2, 0, 1.0, -Math.PI / 2, 0.42); _tira(g, -E / 2, 0, 1.0, Math.PI / 2, 0.42); }
  return g;
}
// aro da porta: dois batentes e a padieira mais alta que as divisórias, para se ver onde se passa
function _makePorta(o, corParede) {
  const g = new T.Group(), v = o.dir === 'v', cor = _shade(corParede || '#e9dcc4', -0.55), E = 0.2, A = 2.05;
  const poste = (dx, dy) => _caixaM(g, dx, dy, A / 2, E, E, A, cor, 0.6);
  if (v) { poste(0, -0.5 + E / 2); poste(0, 0.5 - E / 2); _caixaM(g, 0, 0, A + 0.04, E, 1, 0.08, cor, 0.6); }
  else { poste(-0.5 + E / 2, 0); poste(0.5 - E / 2, 0); _caixaM(g, 0, 0, A + 0.04, 1, E, 0.08, cor, 0.6); }
  _caixaM(g, 0, 0, 0.015, v ? 0.3 : 0.96, v ? 0.96 : 0.3, 0.03, '#a89270', 0.7);   // soleira
  // folha da porta (peça que mexe): dobradiça num dos batentes, maçaneta e almofadas em relevo. Vive num grupo à parte (g.userData.gf) para a moldura se poder fundir com as paredes.
  const folha = new T.Group(), L = 0.78, madeira = '#8a5a32';
  const fcx = L / 2 + 0.02;
  _caixaM(folha, fcx, 0, 1.0, L, 0.05, 2.0, madeira, 0.6);
  _caixaM(folha, fcx, 0.028, 1.45, L - 0.2, 0.012, 0.6, _shade(madeira, -0.15), 0.6);   // almofada de cima
  _caixaM(folha, fcx, 0.028, 0.65, L - 0.2, 0.012, 0.6, _shade(madeira, -0.15), 0.6);   // almofada de baixo
  { if (!_matMacaneta) _matMacaneta = new T.MeshStandardMaterial({ color: '#d9b45a', roughness: 0.25, metalness: 0.8 }); const mc = new T.Mesh(new T.SphereGeometry(0.035, 10, 8), _matMacaneta); mc.position.set(L - 0.08, 0.05, 1.0); mc.castShadow = true; folha.add(mc); }
  const ff = fundir(folha); folha.clear(); for (const c of [...ff.children]) folha.add(c);   // a folha fica com 3 malhas em vez de 5
  const gf = new T.Group(); gf.add(folha);
  if (v) folha.position.set(0, -0.5 + E, 0); else folha.position.set(-0.5 + E, 0, 0);
  // abre sozinha quando alguém chega perto e fecha quando se afasta (ver _animarPortas)
  portasAnim.push({ folha, fechada: v ? Math.PI / 2 : 0, aberta: v ? 0.25 : Math.PI / 2 - 0.25, x: o.x + 0.5, y: o.y + 0.5, t: 0 });
  folha.rotation.z = v ? Math.PI / 2 : 0;
  g.userData.gf = gf;
  return g;
}
function _makeCerca(o, cor, estilo = 'grade') {
  const g = new T.Group(), h = o.dir === 'h', off = 0.46;
  const px = h ? 0 : off, py = h ? off : 0;
  if (estilo === 'zinco') {   // bairro humilde: chapas de zinco ondulado presas a estacas de madeira
    _caixaM(g, px, py, 0.65, h ? 1 : 0.05, h ? 0.05 : 1, 1.3, cor, 0.5);
    for (let k = 0; k < 5; k++) { const t = -0.4 + k * 0.2; _caixaM(g, h ? t : px, h ? py : t, 0.65, h ? 0.05 : 0.09, h ? 0.09 : 0.05, 1.34, '#858c91', 0.45); }
    _caixaM(g, h ? -0.48 : px, h ? py : -0.48, 0.7, 0.1, 0.1, 1.4, '#6b4a2e', 0.9);
    return g;
  }
  if (estilo === 'madeira') {   // vedação de praia: ripas de madeira clara, baixas
    _caixaM(g, px, py, 0.5, h ? 1 : 0.05, h ? 0.05 : 1, 0.05, cor, 0.8); _caixaM(g, px, py, 0.25, h ? 1 : 0.05, h ? 0.05 : 1, 0.05, cor, 0.8);
    for (let k = 0; k < 5; k++) { const t = -0.4 + k * 0.2; _caixaM(g, h ? t : px, h ? py : t, 0.4, 0.1, 0.1, 0.8, cor, 0.8); }
    return g;
  }
  if (estilo === 'bloco') {   // muro de blocos rebocado, com remate mais escuro
    _caixaM(g, px, py, 0.55, h ? 1 : 0.16, h ? 0.16 : 1, 1.1, cor, 0.9); _caixaM(g, px, py, 1.14, h ? 1 : 0.22, h ? 0.22 : 1, 0.08, '#8f8778', 0.9);
    return g;
  }
  if (estilo === 'grade') {   // luxo: pilares largos com grade de ferro
    _caixaM(g, px, py, 0.28, h ? 1 : 0.2, h ? 0.2 : 1, 0.56, cor, 0.7);   // soco
    _caixaM(g, px, py, 0.95, h ? 1 : 0.04, h ? 0.04 : 1, 0.05, '#222', 0.5); _caixaM(g, px, py, 0.62, h ? 1 : 0.04, h ? 0.04 : 1, 0.05, '#222', 0.5);
    for (let k = 0; k < 6; k++) { const t = -0.42 + k * 0.17; _caixaM(g, h ? t : px, h ? py : t, 0.78, 0.04, 0.04, 0.7, '#222', 0.5); }
    _caixaM(g, h ? -0.46 : px, h ? py : -0.46, 0.55, 0.2, 0.2, 1.1, cor, 0.7);   // pilar
    return g;
  }
  _caixaM(g, px, py, 0.55, h ? 1 : 0.06, h ? 0.06 : 1, 0.06, cor, 0.7);          // travessa de cima
  _caixaM(g, px, py, 0.25, h ? 1 : 0.06, h ? 0.06 : 1, 0.05, cor, 0.7);          // travessa de baixo
  for (let k = 0; k < 4; k++) { const t = -0.4 + k * 0.27; _caixaM(g, h ? t : px, h ? py : t, 0.4, 0.07, 0.07, 0.8, cor, 0.7); }
  return g;
}
function _makePiscina(o) {
  const g = new T.Group(), w = o.w, d = o.d;
  const agua = new T.Mesh(new T.BoxGeometry(w, d, 0.04), new T.MeshStandardMaterial({ color: '#36b5e0', roughness: 0.08, metalness: 0.15, transparent: true, opacity: 0.88, emissive: '#0b6f94', emissiveIntensity: 0.35 }));
  agua.position.set(0, 0, 0.05); agua.receiveShadow = true; g.add(agua);
  _caixaM(g, 0, 0, 0.03, w - 0.6, d - 0.6, 0.02, '#1f8fb8', 0.2);                    // fundo mais fundo (mais escuro)
  const C = 0.22, cor = '#f2efe8';
  _caixaM(g, 0, -d / 2 - C / 2 + 0.01, 0.07, w + C * 2, C, 0.14, cor); _caixaM(g, 0, d / 2 + C / 2 - 0.01, 0.07, w + C * 2, C, 0.14, cor);
  _caixaM(g, -w / 2 - C / 2 + 0.01, 0, 0.07, C, d, 0.14, cor); _caixaM(g, w / 2 + C / 2 - 0.01, 0, 0.07, C, d, 0.14, cor);
  // escada de inox no canto
  for (const s of [-0.18, 0.18]) _caixaM(g, w / 2 - 0.1, d / 2 - 0.6 + s, 0.4, 0.04, 0.04, 0.7, '#c9d1d6', 0.2);
  return g;
}
/** parte o retângulo [x0,y0,x1,y1] em até 4 retângulos que não incluem o buraco [bx,by,bw,bh] (null = sem buraco) */
function _rectsSemBuraco(x0, y0, x1, y1, bur) {
  if (!bur) return [[x0, y0, x1, y1]];
  const bx0 = Math.max(x0, bur[0]), by0 = Math.max(y0, bur[1]), bx1 = Math.min(x1, bur[0] + bur[2]), by1 = Math.min(y1, bur[1] + bur[3]);
  if (bx0 >= bx1 || by0 >= by1) return [[x0, y0, x1, y1]];
  return [[x0, y0, x1, by0], [x0, by1, x1, y1], [x0, by0, bx0, by1], [bx1, by0, x1, by1]].filter(r => r[2] - r[0] > 1e-6 && r[3] - r[1] > 1e-6);
}
/** plano do retângulo r com a textura de uma área maior (ox,oy,ow,oh): o desenho do chão continua igual mesmo cortado aos bocados */
function _planoRect(r, ox, oy, ow, oh, mat, z) {
  const geo = new T.PlaneGeometry(r[2] - r[0], r[3] - r[1]), pos = geo.attributes.position, uv = geo.attributes.uv, cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (cx + pos.getX(i) - ox) / ow, (cy + pos.getY(i) - oy) / oh);
  const m = new T.Mesh(geo, mat); m.position.set(cx, cy, z); return m;
}
// no 1.º andar só se vê a guarda à volta do buraco da escada (a escada em si sobe do piso de baixo)
function _makeGuarda(o) {
  const g = new T.Group(), w = o.w, d = o.d, cor = '#4b3320', H = 0.95;
  const barra = (cx, cy, lx, ly) => { _caixaM(g, cx, cy, H, lx, ly, 0.06, cor, 0.6); _caixaM(g, cx, cy, H / 2 + 0.1, lx * 0.5 + 0.02, ly * 0.5 + 0.02, 0.05, cor, 0.6); };
  barra(w / 2 - 0.03, 0, 0.06, d);          // lado direito (x = ex + w)
  barra(0, -d / 2 + 0.03, w, 0.06);          // lado de baixo (y = ey): o vazio da escada
  for (const [px, py] of [[w / 2 - 0.03, -d / 2 + 0.03], [w / 2 - 0.03, d / 2 - 0.03], [-w / 2 + 0.03, -d / 2 + 0.03], [0, -d / 2 + 0.03], [w / 2 - 0.03, 0]]) _caixaM(g, px, py, H / 2, 0.08, 0.08, H, cor, 0.6);
  return g;
}
// escada: degraus que sobem ao longo do eixo y até à altura do 1.º andar (ZA)
function _makeEscada(o, corParede) {
  // Escada recta de 12 degraus (espelho de ~22 cm): corpo de betão claro, piso de madeira com um pequeno rebordo, duas longarinas laterais,
  // corrimão em cima das longarinas e prumos. A personagem sobe ao longo de +y (ver subirDegraus em jogo.js), por isso o degrau k tem de ter a altura (k+1)·ZA/n.
  const g = new T.Group(), n = 12, w = o.w, d = o.d, madeira = '#8a5a32', betao = '#d9d0bf', passo = d / n, sobe = (o.andar || 0) === 0;
  for (let k = 0; k < n; k++) {
    const alt = (ZA / n) * (sobe ? (k + 1) : (n - k)), cy = -d / 2 + (k + 0.5) * passo;
    _caixaM(g, 0, cy, (alt - 0.05) / 2, w - 0.16, passo, alt - 0.05, k % 2 ? _shade(betao, -0.04) : betao, 0.9);        // corpo (espelho + enchimento)
    _caixaM(g, 0, cy + 0.02, alt - 0.025, w - 0.12, passo + 0.06, 0.05, madeira, 0.6);                                 // piso do degrau, com rebordo
  }
  const ang = Math.atan2(ZA, d) * (sobe ? 1 : -1), L = Math.hypot(d, ZA);
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.05);
    const lon = new T.Mesh(new T.BoxGeometry(0.06, L, 0.26), _matDe('#4b3320', 0.6));   // longarina inclinada ao longo da subida
    lon.position.set(x, 0, ZA / 2 + 0.05); lon.rotation.x = ang; lon.castShadow = true; g.add(lon);
    const rail = new T.Mesh(new T.BoxGeometry(0.05, L, 0.05), _matDe('#3a2615', 0.5));  // corrimão 0,9 m acima dos degraus
    rail.position.set(x, 0, ZA / 2 + 0.95); rail.rotation.x = ang; rail.castShadow = true; g.add(rail);
    for (let k = 0; k <= 4; k++) {                                                      // prumos
      const t = k / 4, yy = -d / 2 + t * d, zz = (sobe ? t : 1 - t) * ZA;
      _caixaM(g, x, yy, zz + 0.47, 0.05, 0.05, 0.94, '#4b3320', 0.6);
    }
  }
  return g;
}

/* ── móveis de interior ──────────────────────────────────────── */
// Móveis do catálogo que têm modelo feito em Blender (modelos/moveis/<id>.glb). Os outros (restaurantes, lojas…) ficam com o desenho em caixas.
const MOVEIS_GLB = new Set(('cama_simples cama_casal mesa cadeira armario sofa fogao frigorifico estante poltrona tv som tapete_azul tapete_vermelho candeeiro planta quadro mesa_jantar '
  + 'secretaria balcao_cozinha sanita lavatorio chuveiro banheira passadeira halteres bicicleta_ergo tapete_yoga espreguicadeira churrasqueira mesa_jardim banco_jardim palmeira_vaso '
  + 'cama_beliche mesa_cabeceira cadeira_moderna banco_bar mesa_redonda frigorifico_grande fogao_eletrico balcao_pia sofa_canto sofa_design poltrona_relax mesa_centro mesa_vidro mesa_lateral estante_aberta movel_tv tv_antiga radio candeeiro_mesa candeeiro_quadrado planta_pequena tapete_redondo secretaria_canto cadeira_secretaria sanita_quadrada lavatorio_quadrado chuveiro_redondo').split(' '));
// Desenha logo o móvel antigo (em caixas) e, quando o .glb chega, troca-o pelo modelo bonito. Se o .glb falhar, fica o antigo.
function _makeMovel(o) {
  const g = _makeMovelCaixas(o), id = o.mv?.id;
  // sombra de contacto debaixo do móvel (os tapetes e quadros não precisam)
  if (g && !['tapete', 'quadro'].includes(o.mv?.tipo)) { const m = _mancha(g, (o.w || 1) + 0.45, (o.d || 1) + 0.45); m.userData.fixo = true; }
  if (g && id && MOVEIS_GLB.has(id)) {
    movelGLB(T, id).then(modelo => {
      const cor = o.mb?.cor || o.mv?.cor;
      // um material (clonado) por material original e por móvel: a cor do jogador não passa para os outros móveis e as peças iguais podem fundir-se
      const clones = new Map();
      modelo.traverse(n => {
        if (!n.isMesh) return;
        let c = clones.get(n.material);
        if (!c) { c = n.material.clone(); if (c.name === 'cor' && cor) c.color.set(cor); clones.set(n.material, c); }
        n.material = c; n.castShadow = true; n.receiveShadow = true;
      });
      // a parte parada do móvel funde-se numa malha por material (menos chamadas de desenho); as peças ANIM_* ficam à parte porque mexem
      const parados = modelo.children.filter(c => !/^ANIM_/i.test(c.name || ''));
      if (parados.length) { const tmp = new T.Group(); parados.forEach(c => tmp.add(c)); const f = fundir(tmp); f.name = 'fixo'; modelo.add(f); }
      const caixa = new T.Group(); caixa.add(modelo); caixa.rotation.x = Math.PI / 2;   // o .glb é Y para cima; a cena é Z para cima
      for (const c of [...g.children]) if (!c.userData.fixo) g.remove(c);
      // gira o modelo em torno do centro do móvel: o.w/o.d já vêm trocados quando rot é 1 ou 3, mas o .glb tem sempre a pose original
      const girar = new T.Group(); girar.rotation.z = (o.mb?.rot || 0) * Math.PI / 2; girar.add(caixa);
      g.add(girar);
      // peças articuladas: nós chamados ANIM_<nome>_<eixo><graus> (ex.: ANIM_porta_y110 = roda 110° em torno do eixo y do nó, que fica na dobradiça)
      const pecas = [];
      modelo.traverse(n => {
        const m = /^ANIM_[a-z0-9]+_([xyz])(-?\d+)$/i.exec(n.name || '');
        if (m) pecas.push({ no: n, eixo: m[1].toLowerCase(), rad: +m[2] * Math.PI / 180, t: 0, alvo: 0 });
      });
      if (pecas.length) movelAnim.set(o, { g, pecas, ate: 0 });
    }).catch(() => { /* fica o desenho em caixas */ });
  }
  return g;
}
/** Abre as peças articuladas do móvel (frigorífico, armário, forno, tampa da sanita…) durante `ms` e fecha-as depois. Devolve false se o móvel não tem peças que mexam. */
function animarMovel(o, ms = 3200) {
  const e = movelAnim.get(o);
  if (!e) return false;
  e.ate = performance.now() + ms;
  for (const p of e.pecas) { p.alvo = 1; pecasAtivas.add(p); p.dono = e; }
  return true;
}
const _suave = t => t * t * (3 - 2 * t);
function _animarPecas(dt) {
  const agora = performance.now();
  for (const p of pecasAtivas) {
    if (agora > p.dono.ate) p.alvo = 0;
    const passo = dt / 0.45;
    p.t += Math.sign(p.alvo - p.t) * Math.min(Math.abs(p.alvo - p.t), passo);
    p.no.rotation[p.eixo] = p.rad * _suave(p.t);
    if (p.t === 0 && p.alvo === 0) pecasAtivas.delete(p);
  }
}
function _animarPortas(dt, lista, eu) {
  if (!portasAnim.length) return;
  const gente = lista && lista.length ? lista : [eu];
  for (const d of portasAnim) {
    let perto = 99;
    for (const p of gente) if (p) perto = Math.min(perto, Math.hypot(p.x - d.x, p.y - d.y));
    const alvo = perto < 1.7 ? 1 : 0, ant = d.t;
    d.t += Math.sign(alvo - d.t) * Math.min(Math.abs(alvo - d.t), dt / 0.4);
    if (d.t !== ant || d.primeira == null) { d.primeira = 1; d.folha.rotation.z = d.fechada + (d.aberta - d.fechada) * _suave(d.t); }
  }
}
function _makeMovelCaixas(o) {
  const mv = o.mv || {};
  const tipo = mv.tipo || 'caixa';
  const cor = o.mb?.cor || mv.cor || '#8a5a32';   // a cor que o jogador escolheu manda
  const w = o.w || 1, d = o.d || 1;
  const g = new T.Group();
  const mat = c => new T.MeshStandardMaterial({ color: c, roughness: 0.75 });
  const matMet = c => new T.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.4 });
  const caixa = (cx, cy, cz, bw, bd, bh, c) => {
    const m = new T.Mesh(new T.BoxGeometry(bw, bd, bh), mat(c)); m.position.set(cx, cy, cz); m.castShadow = true; m.receiveShadow = true; g.add(m); return m;
  };
  // centrado em 0,0 — por() coloca na posição certa
  const X = w / 2, Y = d / 2;
  switch (tipo) {
    case 'mesa': {
      const mvId = mv.id || '';
      if (mvId === 'int_dj') {
        // Cabine de DJ: consola larga em L com monitores e mixer
        const matDj = new T.MeshStandardMaterial({ color: '#1e1e24', roughness: 0.6, metalness: 0.15 });
        const matLed = new T.MeshStandardMaterial({ color: '#00e5ff', emissive: '#00e5ff', emissiveIntensity: 1.2, roughness: 0.1 });
        const matEcra = new T.MeshStandardMaterial({ color: '#050a0f', roughness: 0.1, emissive: '#0a2040', emissiveIntensity: 0.5 });
        // bancada principal
        caixa(0, 0, 0.44, w - 0.08, d - 0.08, 0.88, '#1e1e24');
        caixa(0, 0, 0.9, w + 0.04, d + 0.04, 0.06, '#14141a');
        // mixer central (caixa mais alta)
        { const mx = new T.Mesh(new T.BoxGeometry(0.6, d - 0.2, 0.22), matDj); mx.position.set(0, 0, 1.0); mx.castShadow = true; g.add(mx); }
        // ecrã do mixer
        { const ec = new T.Mesh(new T.BoxGeometry(0.5, 0.06, 0.16), matEcra); ec.position.set(0, -(d/2 - 0.1), 1.1); g.add(ec); }
        // faders — 4 barrinhas LED
        for (let f = 0; f < 4; f++) {
          const fx = -0.22 + f * 0.15;
          caixa(fx, -(d/2 - 0.08), 0.97, 0.04, 0.04, 0.12, '#888');
          const led = new T.Mesh(new T.BoxGeometry(0.06, 0.04, 0.03), matLed); led.position.set(fx, -(d/2 - 0.08), 1.04); g.add(led);
        }
        // 2 pratos de vinil (CDJs)
        for (const sx of [-1, 1]) {
          const disk = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 0.04, 16), new T.MeshStandardMaterial({ color: '#2a2a2a', roughness: 0.4, metalness: 0.2 }));
          disk.rotation.x = Math.PI / 2; disk.position.set(sx * (w / 2 - 0.35), 0, 0.97); disk.castShadow = true; g.add(disk);
          const label = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.045, 12), new T.MeshStandardMaterial({ color: '#d21034' }));
          label.rotation.x = Math.PI / 2; label.position.set(sx * (w / 2 - 0.35), 0, 0.99); g.add(label);
        }
        // 2 monitores de estúdio
        for (const sx of [-1, 1]) {
          caixa(sx * (w / 2 - 0.18), -(d/2 - 0.14), 1.22, 0.28, 0.24, 0.36, '#111');
          const tw = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.04, 10), new T.MeshStandardMaterial({ color: '#888' }));
          tw.rotation.x = Math.PI / 2; tw.position.set(sx * (w / 2 - 0.18), -(d/2 - 0.26), 1.3); g.add(tw);
        }
        // aro LED na frente da bancada
        { const led = new T.Mesh(new T.BoxGeometry(w - 0.12, 0.03, 0.04), matLed); led.position.set(0, d/2 - 0.02, 0.6); g.add(led); }
      } else if (mvId === 'int_secretaria' || mvId === 'int_mesa_rest') {
        // Secretária de escritório com monitor + teclado; mesa de restaurante simples
        const isEsc = mvId === 'int_secretaria';
        caixa(0, 0, 0.72, w - 0.1, d - 0.1, 0.05, cor);
        const pLeg2 = 0.07, hL = 0.72;
        [[-X + 0.14, -Y + 0.14], [X - 0.14, -Y + 0.14], [-X + 0.14, Y - 0.14], [X - 0.14, Y - 0.14]].forEach(([lx, ly]) =>
          caixa(lx, ly, hL / 2 - 0.03, pLeg2, pLeg2, hL, _shade(cor, -0.2)));
        if (isEsc) {
          // monitor (ecrã fino + base)
          caixa(X - 0.3, 0, 1.08, 0.04, 0.42, 0.3, '#111');   // ecrã
          caixa(X - 0.3, 0, 0.78, 0.12, 0.08, 0.06, '#333');   // base
          caixa(X - 0.3, 0, 0.84, 0.03, 0.03, 0.24, '#555');   // pé
          // teclado
          caixa(0, -(Y - 0.2), 0.75, w * 0.55, 0.22, 0.03, '#c8c8c8');
          // rato
          const rato = new T.Mesh(new T.SphereGeometry(0.055, 8, 5), new T.MeshStandardMaterial({ color: '#d8d8d8', roughness: 0.6 }));
          rato.scale.z = 0.6; rato.position.set(-X + 0.5, -(Y - 0.2), 0.75); g.add(rato);
        }
      } else {
        // tampo genérico
        caixa(0, 0, 0.72, w - 0.1, d - 0.1, 0.06, cor);
        const pLeg = 0.08, h = 0.72;
        [[-X + 0.15, -Y + 0.15], [X - 0.15, -Y + 0.15], [-X + 0.15, Y - 0.15], [X - 0.15, Y - 0.15]].forEach(([lx, ly]) =>
          caixa(lx, ly, h / 2 - 0.03, pLeg, pLeg, h, _shade(cor, -0.15)));
      }
      break;
    }
    case 'cadeira': {
      // assento
      caixa(0, 0, 0.44, 0.44, 0.44, 0.06, cor);
      // encosto
      caixa(0, -0.19, 0.72, 0.44, 0.06, 0.52, _shade(cor, -0.1));
      // pernas
      [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]].forEach(([lx, ly]) =>
        caixa(lx, ly, 0.21, 0.07, 0.07, 0.42, _shade(cor, -0.2)));
      break;
    }
    case 'balcao': {
      caixa(0, 0, 0.5, w - 0.05, d - 0.05, 1.0, cor);
      caixa(0, 0, 1.03, w + 0.05, d + 0.05, 0.06, _shade(cor, 0.1));
      break;
    }
    case 'sofa': {
      // assento
      caixa(0, 0, 0.3, w - 0.1, d - 0.3, 0.3, cor);
      // encosto traseiro
      caixa(0, -d / 2 + 0.12, 0.6, w - 0.1, 0.22, 0.56, _shade(cor, -0.08));
      // braços
      caixa(-w / 2 + 0.1, 0, 0.5, 0.18, d - 0.1, 0.4, _shade(cor, -0.12));
      caixa(w / 2 - 0.1, 0, 0.5, 0.18, d - 0.1, 0.4, _shade(cor, -0.12));
      break;
    }
    case 'cama': {
      const isHosp = (mv.id || '').includes('simples') || cor === '#bfe3f2';
      if (isHosp) {
        // cama de hospital: estrutura metálica branca, lençol azul claro, grades laterais
        const matMetal = new T.MeshStandardMaterial({ color: '#d8dde0', roughness: 0.4, metalness: 0.5 });
        // estrutura
        caixa(0, 0, 0.3, w - 0.06, d - 0.06, 0.08, '#d8dde0');
        // pernas metálicas (4)
        [[-w/2+0.1, -d/2+0.1], [w/2-0.1, -d/2+0.1], [-w/2+0.1, d/2-0.1], [w/2-0.1, d/2-0.1]].forEach(([lx, ly]) => {
          const p = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 0.3, 6), matMetal);
          p.rotation.x = Math.PI / 2; p.position.set(lx, ly, 0.15); g.add(p);
        });
        // colchão
        caixa(0, 0, 0.44, w - 0.1, d - 0.1, 0.16, '#f0f7ff');
        // lençol
        caixa(0, d * 0.1, 0.52, w - 0.14, d * 0.72, 0.06, '#bfe3f2');
        // almofada
        caixa(0, -d/2 + 0.2, 0.55, w * 0.7, 0.28, 0.08, '#f8f8ff');
        // grades laterais (barras metálicas)
        for (const sx of [-1, 1]) {
          const gr = new T.Mesh(new T.BoxGeometry(0.015, d - 0.3, 0.22), matMetal);
          gr.position.set(sx * (w/2 - 0.06), 0, 0.52); g.add(gr);
          for (let b = 0; b < 3; b++) {
            const bar = new T.Mesh(new T.BoxGeometry(0.015, 0.015, 0.22), matMetal);
            bar.position.set(sx * (w/2 - 0.06), -d/2 + 0.25 + b * ((d-0.4)/3), 0.52); g.add(bar);
          }
        }
        // cabeceira metálica
        const cab = new T.Mesh(new T.BoxGeometry(w - 0.08, 0.06, 0.52), matMetal);
        cab.position.set(0, -d/2 + 0.04, 0.78); g.add(cab);
      } else {
        // cama normal
        caixa(0, 0, 0.18, w - 0.08, d - 0.08, 0.36, _shade(cor, -0.2));
        caixa(0, 0, 0.42, w - 0.12, d - 0.12, 0.2, '#f0ede6');
        caixa(0, -d / 2 + 0.25, 0.56, w * 0.6, 0.35, 0.1, '#e6e6e6');
        caixa(0, -d / 2 + 0.07, 0.72, w - 0.08, 0.14, 0.72, cor);
      }
      break;
    }
    case 'estante': {
      // estrutura
      caixa(0, 0, 0.9, w - 0.08, 0.3, 1.8, cor);
      // prateleiras
      for (let s = 0; s < 4; s++) caixa(0, 0, 0.3 + s * 0.42, w - 0.1, 0.32, 0.03, _shade(cor, 0.1));
      // livros coloridos
      const cores = ['#c0392b', '#2c6fb0', '#f5b81c', '#2f8f5b', '#9b59b6'];
      for (let s = 0; s < 4; s++) for (let b = 0; b < Math.floor(w * 2); b++) {
        const bk = new T.Mesh(new T.BoxGeometry(0.08 + ((s * 7 + b * 13) % 6) * 0.01, 0.26, 0.28), mat(cores[(s * 3 + b) % cores.length]));
        bk.position.set(-w / 2 + 0.12 + b * 0.14, 0, 0.3 + s * 0.42 + 0.17); bk.castShadow = true; g.add(bk);
      }
      break;
    }
    case 'fogao': {
      caixa(0, 0, 0.44, 0.9, 0.9, 0.88, '#ddd');
      // placa de aquecimento
      caixa(0, 0, 0.9, 0.86, 0.86, 0.02, '#333');
      [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]].forEach(([bx, by]) => {
        const e = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.03, 10), mat('#111'));
        e.rotation.x = Math.PI / 2; e.position.set(bx, by, 0.93); g.add(e);
      });
      break;
    }
    case 'frigorifico': {
      caixa(0, 0, 0.9, 0.85, 0.75, 1.8, '#f0f0f0');
      caixa(0, -0.38, 0.72, 0.83, 0.03, 0.6, '#e0e0e0');  // divisória
      caixa(0.3, -0.42, 0.9, 0.06, 0.04, 0.12, matMet('#bbb').color.getHex ? '#bbb' : '#bbb');  // puxador
      break;
    }
    case 'tapete': {
      const m = new T.Mesh(new T.BoxGeometry(w - 0.2, d - 0.2, 0.03), mat(cor));
      m.position.set(0, 0, 0.015); g.add(m);
      const inner = new T.Mesh(new T.BoxGeometry(w - 0.5, d - 0.5, 0.032), mat(_shade(cor, 0.2)));
      inner.position.set(0, 0, 0.016); g.add(inner);
      break;
    }
    case 'tv': {
      caixa(0, 0, 0.44, 0.3, w - 0.1, 0.5, '#3a2a1a');  // suporte
      const matTela = new T.MeshStandardMaterial({ color: '#050505', roughness: 0.05, metalness: 0.3, emissive: 0x1a2a3a, emissiveIntensity: 0.4 });
      const tela = new T.Mesh(new T.BoxGeometry(0.06, w - 0.15, d + 0.1), matTela);
      tela.position.set(0, 0, 0.72); tela.castShadow = true; g.add(tela);
      break;
    }
    case 'som': {
      caixa(0, 0, 0.44, 0.65, 0.65, 0.88, '#1a1a1a');
      const c2 = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 0.04, 16), mat('#333'));
      c2.rotation.x = Math.PI / 2; c2.position.set(0, -0.33, 0.6); g.add(c2);
      break;
    }
    case 'multibanco': {
      caixa(0, 0, 0.7, 0.62, 0.4, 1.4, '#3b4350');
      caixa(0, 0, 1.45, 0.66, 0.44, 0.12, '#cc092f');  // friso vermelho
      caixa(0, -0.21, 1.05, 0.44, 0.04, 0.34, '#10202c');  // ecrã
      caixa(0, -0.23, 0.72, 0.36, 0.06, 0.1, '#9aa0a8');  // teclado
      caixa(0, -0.21, 0.5, 0.2, 0.03, 0.04, '#111');  // ranhura
      break;
    }
    case 'passadeira': {
      // passadeira de ginásio
      caixa(0, 0, 0.1, w - 0.1, d - 0.1, 0.2, '#333');
      caixa(0, -d / 2 + 0.1, 0.9, w - 0.15, 0.08, 1.4, '#555');  // barras de suporte
      caixa(0, -d / 2 + 0.1, 1.6, 0.4, 0.06, 0.08, '#f5b81c');   // painel
      break;
    }
    case 'halteres': {
      for (let i = 0; i < 3; i++) {
        const h = 0.3 + i * 0.08;
        caixa(-w / 2 + 0.25 + i * 0.3, 0, h + 0.05, 0.08, d - 0.1, 0.1, '#555');
        caixa(-w / 2 + 0.25 + i * 0.3 - 0.14, 0, h + 0.05, 0.12, 0.1, 0.18, '#333');
        caixa(-w / 2 + 0.25 + i * 0.3 + 0.14, 0, h + 0.05, 0.12, 0.1, 0.18, '#333');
      }
      break;
    }
    case 'expositor': {
      caixa(0, 0, 0.44, w - 0.1, d - 0.1, 0.88, _shade(cor, -0.1));
      caixa(0, 0, 0.9, w + 0.05, d + 0.05, 0.04, cor);
      break;
    }
    case 'quadro': {
      caixa(0, -0.05, 0.9, w - 0.1, 0.06, d - 0.1, '#5a3a22');  // moldura
      // arte moçambicana — capulana geométrica ou bandeira
      const _cvQ = document.createElement('canvas'); _cvQ.width = 128; _cvQ.height = 128;
      const _gQ = _cvQ.getContext('2d');
      // fundo bandeira MZ: verde, preto, amarelo, vermelho
      _gQ.fillStyle = '#009a44'; _gQ.fillRect(0, 0, 128, 51);
      _gQ.fillStyle = '#000000'; _gQ.fillRect(0, 51, 128, 26);
      _gQ.fillStyle = '#d21034'; _gQ.fillRect(0, 77, 128, 51);
      _gQ.fillStyle = '#ffd100'; _gQ.strokeStyle = '#ffd100'; _gQ.lineWidth = 3;
      _gQ.beginPath(); _gQ.moveTo(0, 0); _gQ.lineTo(0, 128); _gQ.lineTo(50, 64); _gQ.closePath(); _gQ.fill();
      // estrela AK+livro — simplificado como estrela de 5 pontas
      _gQ.fillStyle = '#000000';
      _gQ.save(); _gQ.translate(18, 64); _gQ.rotate(-Math.PI / 10);
      for (let si = 0; si < 5; si++) {
        _gQ.rotate((Math.PI * 2) / 5);
        _gQ.beginPath(); _gQ.moveTo(0, -11); _gQ.lineTo(2.5, -4); _gQ.lineTo(10, -4); _gQ.lineTo(4, 1); _gQ.lineTo(6.5, 8);
        _gQ.lineTo(0, 4); _gQ.lineTo(-6.5, 8); _gQ.lineTo(-4, 1); _gQ.lineTo(-10, -4); _gQ.lineTo(-2.5, -4); _gQ.closePath(); _gQ.fill();
      }
      _gQ.restore();
      // losangos capulana no lado direito
      _gQ.strokeStyle = 'rgba(255,215,0,0.7)'; _gQ.lineWidth = 2;
      [[80, 40], [100, 64], [80, 88], [60, 64]].forEach(([cx, cy]) => {
        _gQ.beginPath(); _gQ.moveTo(cx, cy - 20); _gQ.lineTo(cx + 20, cy); _gQ.lineTo(cx, cy + 20); _gQ.lineTo(cx - 20, cy); _gQ.closePath(); _gQ.stroke();
      });
      const _texQ = new T.CanvasTexture(_cvQ); _texQ.colorSpace = T.SRGBColorSpace;
      const matQuadro = new T.MeshStandardMaterial({ map: _texQ, roughness: 0.5 });
      const q = new T.Mesh(new T.BoxGeometry(w - 0.18, 0.04, d - 0.18), matQuadro);
      q.position.set(0, -0.06, 0.9); g.add(q);
      break;
    }
    case 'candeeiro': {
      const p = new T.Mesh(new T.CylinderGeometry(0.03, 0.04, 1.4, 8), mat('#444'));
      p.rotation.x = Math.PI / 2; p.position.set(0, 0, 0.7); g.add(p);
      const ab = new T.Mesh(new T.ConeGeometry(0.22, 0.28, 10, 1, true), new T.MeshStandardMaterial({ color: cor, roughness: 0.5, side: T.DoubleSide }));
      ab.rotation.x = Math.PI / 2; ab.position.set(0, 0, 1.3); g.add(ab);
      const bulb = new T.Mesh(new T.SphereGeometry(0.06, 6, 5), new T.MeshStandardMaterial({ color: 0xfffde0, emissive: 0xffee88, emissiveIntensity: 1.5 }));
      bulb.position.set(0, 0, 1.3); g.add(bulb);
      break;
    }
    case 'planta': {
      // vaso de terracotta + folhagem — estilo Moçambique: planta tropical
      const corVaso = cor || '#a0522d';
      // vaso (cone truncado)
      const vaso = new T.Mesh(new T.CylinderGeometry(0.17, 0.12, 0.28, 10), mat(corVaso));
      vaso.rotation.x = Math.PI / 2; vaso.position.set(0, 0, 0.14); vaso.castShadow = true; g.add(vaso);
      // terra no topo do vaso
      const terra = new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 0.04, 10), mat('#4a3220'));
      terra.rotation.x = Math.PI / 2; terra.position.set(0, 0, 0.3); g.add(terra);
      // caule
      const caule = new T.Mesh(new T.CylinderGeometry(0.025, 0.035, 0.45, 6), mat('#2d5a1b'));
      caule.rotation.x = Math.PI / 2; caule.position.set(0, 0, 0.55); caule.castShadow = true; g.add(caule);
      // folhagem principal (esfera achatada)
      const folhaCor = mv.cor2 || '#2f8f5b';
      const folha1 = new T.Mesh(new T.SphereGeometry(0.3, 8, 6), new T.MeshStandardMaterial({ color: folhaCor, roughness: 0.9 }));
      folha1.scale.z = 0.72; folha1.position.set(0, 0, 0.9); folha1.castShadow = true; g.add(folha1);
      // folhas laterais para dar volume tropical
      const folhaLat = new T.Mesh(new T.SphereGeometry(0.18, 6, 5), new T.MeshStandardMaterial({ color: _shade(folhaCor, 0.08), roughness: 0.9 }));
      folhaLat.scale.set(1.2, 0.8, 0.5);
      [[-0.22, 0, 0.78], [0.22, 0, 0.78], [0, -0.2, 0.84], [0, 0.2, 0.84]].forEach(([fx, fy, fz]) => {
        const f = folhaLat.clone(); f.position.set(fx, fy, fz); g.add(f);
      });
      break;
    }
    case 'sanita': {
      caixa(0, 0.12, 0.22, 0.34, 0.3, 0.44, cor); caixa(0, -0.1, 0.35, 0.4, 0.4, 0.2, cor);
      caixa(0, 0.3, 0.52, 0.4, 0.14, 0.5, cor); break;
    }
    case 'lavatorio': {
      caixa(0, 0, 0.42, 0.5, 0.4, 0.84, '#e9eaec'); caixa(0, 0, 0.88, 0.56, 0.46, 0.1, cor); caixa(0, 0.2, 1.02, 0.06, 0.06, 0.22, '#c9d1d6');
      caixa(0, 0.38, 1.25, 0.5, 0.03, 0.55, '#b9d8e8'); break;
    }
    case 'chuveiro': {
      caixa(0, 0, 0.03, 0.9, 0.9, 0.06, '#d6dee2'); caixa(0.4, 0, 1.05, 0.05, 0.05, 2.1, '#c9d1d6');
      caixa(0, 0.4, 1.05, 0.9, 0.03, 2.1, '#cfe9f5').material.transparent = true;
      caixa(0.28, 0, 2.05, 0.3, 0.3, 0.06, '#c9d1d6'); break;
    }
    case 'banheira': {
      caixa(0, 0, 0.3, w - 0.1, d - 0.1, 0.6, cor);
      caixa(0, 0, 0.62, w - 0.3, d - 0.3, 0.04, '#9fd6ee'); caixa(0, -(d / 2) + 0.12, 0.8, 0.06, 0.06, 0.4, '#c9d1d6'); break;
    }
    case 'espreguicadeira': {
      caixa(0, 0.15, 0.22, w - 0.2, d - 0.3, 0.12, cor); caixa(0, -0.55, 0.45, w - 0.2, 0.6, 0.1, cor).rotation.x = -0.6;
      caixa(-0.3, 0.7, 0.1, 0.05, 0.05, 0.2, '#999'); caixa(0.3, 0.7, 0.1, 0.05, 0.05, 0.2, '#999'); break;
    }
    case 'churrasqueira': {
      caixa(0, 0, 0.35, 0.8, 0.6, 0.7, '#3a3a3d'); caixa(0, 0, 0.74, 0.74, 0.54, 0.08, '#1a1a1a');
      caixa(0, 0, 0.8, 0.7, 0.5, 0.02, '#c25a2a'); caixa(0, 0.35, 1.2, 0.8, 0.04, 0.6, '#555'); break;
    }
    case 'bicicleta': {
      caixa(0, 0, 0.5, 0.2, 0.9, 0.08, cor); caixa(0, 0.3, 0.9, 0.06, 0.06, 0.8, '#444'); caixa(0, 0.3, 1.3, 0.5, 0.06, 0.06, '#444');
      caixa(0, -0.3, 0.8, 0.28, 0.2, 0.08, '#222'); caixa(0, -0.15, 0.25, 0.4, 0.5, 0.5, '#555'); break;
    }
    default: {
      // fallback: caixa genérica na cor do móvel
      caixa(0, 0, 0.44, (w || 1) - 0.1, (d || 1) - 0.1, 0.88, cor);
    }
  }
  return g;
}

/* ── pessoas ─────────────────────────────────────────────────── */
const PELES_3D = ['#f3cfae', '#dca77c', '#b97a4c', '#8d5527', '#6a3c1c', '#4a2912'];
const CORS_CABELO_3D = ['#1a1310', '#4a2a17', '#8a5a2b', '#c9a24a', '#a8322d', '#9a9a9a'];

function corDe(cam, ap) {
  const est = ap.cabelo ?? 1, camisa = ap.camisa || '#e0313f';
  if (cam === 'pele') return PELES_3D[ap.pele ?? 3] || PELES_3D[3];
  if (cam === 'cima') return camisa;
  if (cam === 'baixo') return ap.calca || '#2a3b55';
  if (cam === 'cabelo') return est === 5 ? _shade(camisa, 0.15) : (CORS_CABELO_3D[ap.corCabelo ?? 0] || CORS_CABELO_3D[0]);
  return null;
}

function _shade(h, f) {
  if (typeof shade === 'function') return shade(h, f);
  const n = parseInt(h.replace('#', ''), 16);
  const clamp = x => Math.min(255, Math.max(0, x));
  return '#' + [n >> 16, (n >> 8) & 0xff, n & 0xff]
    .map(c => clamp(c + Math.round(255 * f)).toString(16).padStart(2, '0')).join('');
}

function fundirRig(g) {
  const vivos = new Set(g.userData.vivos || []), nos = [];
  g.traverse(n => { if (!n.isMesh) nos.push(n); });
  for (const no of nos) {
    const grupos = new Map();
    for (const m of [...no.children]) {
      if (!m.isMesh || vivos.has(m) || m.children.length || !m.visible) continue;
      const mt = m.material;
      const chave = [mt.color.getHexString(), mt.roughness, mt.metalness, mt.side, mt.userData.camada].join('|');
      if (!grupos.has(chave)) grupos.set(chave, { mat: mt, ms: [] });
      grupos.get(chave).ms.push(m);
    }
    for (const { mat, ms } of grupos.values()) {
      if (ms.length < 2) continue;
      const gs = ms.map(m => {
        m.updateMatrix();
        const x = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        x.applyMatrix4(m.matrix);
        for (const a of Object.keys(x.attributes)) if (!['position', 'normal', 'uv'].includes(a)) x.deleteAttribute(a);
        if (!x.attributes.uv) x.setAttribute('uv', new T.BufferAttribute(new Float32Array(x.attributes.position.count * 2), 2));
        return x;
      });
      const junto = new T.Mesh(T.mergeGeometries(gs, false), mat);
      junto.castShadow = ms[0].castShadow;
      ms.forEach(m => { no.remove(m); m.geometry.dispose(); });
      no.add(junto);
    }
  }
  return g;
}

let _tPet = 0;
function criarPessoa(ap, crianca, npcId) {
  try {
    const g = pessoaRig(T, {
      peca: ap.peca,
      roupa: Math.min(crianca ? 4 : 6, ap.roupa || 0),
      cabelo: ap.cabelo ?? 1,
      perfil: ap.perfil,
      crianca,
      acc: crianca ? [] : (ap.acess || []),
    });
    g.traverse(m => {
      if (!m.isMesh) return;
      const c = corDe(m.material.userData.camada, ap);
      m.castShadow = true;
      if (c) m.material.color.set(c);
      if ((ap.cabelo ?? 1) === 0 && m.material.userData.camada === 'cabelo') m.visible = false;
    });
    if (!crianca && ap.animal) {
      try {
        const a = animal3d(T, ap.animal);
        if (ap.animal === 'papagaio') { a.position.set(0.13, -0.01, 1.05); a.scale.setScalar(1.5); }
        else a.position.set(-0.32, 0.06, 0);
        a.userData.animal = true; g.add(a);
        // modelo real (esqueleto + animações): chega depois; até lá fica o desenho procedural. Falhou → fica o procedural.
        if (temAnimalReal(ap.animal)) animalReal(T, ap.animal).then(r => {
          if (g.userData.morto) return;
          const dono = a.parent || g; dono.remove(a); dono.add(r.obj); g.userData.animalAnim = r;
        }).catch(e => console.warn('[animais3d]', e?.message || e));
      } catch { /* animal opcional */ }
    }
    const fim = fundirRig(g);
    // NPC adulto: personagem real (esqueleto + animações) por cima do boneco procedural, que fica como reserva (poses sentado/deitado) e se o GLB falhar
    if (npcId && !crianca) npcReal(T, npcId, { pele: corDe('pele', ap), cabelo: (ap.cabelo ?? 1) === 0 ? null : corDe('cabelo', ap), camisa: corDe('cima', ap), calca: corDe('baixo', ap) }).then(r => {
      if (fim.userData.morto) return;
      fim.userData.procFilhos = fim.children.filter(c => !c.userData.animal);
      fim.add(r.obj); fim.userData.npcAnim = r; fim.userData.npcObj = r.obj;
    }).catch(e => console.warn('[personagens3d]', e?.message || e));
    return fim;
  } catch (e) {
    console.warn('[mundo3d] pessoaRig falhou:', e);
    // fallback: boneco simples
    const g = new T.Group();
    const corpo = new T.Mesh(new T.BoxGeometry(0.4, 0.25, 1.0), new T.MeshStandardMaterial({ color: ap.camisa || 0xe0313f }));
    corpo.position.z = 0.5; g.add(corpo);
    const cab = new T.Mesh(new T.SphereGeometry(0.22, 6, 5), new T.MeshStandardMaterial({ color: PELES_3D[ap.pele ?? 3] }));
    cab.position.z = 1.2; g.add(cab);
    g.userData.pose = () => {};
    return g;
  }
}

function sincronizarPessoas(lista, eu) {
  const vistos = new Set();
  const agora = performance.now(), dtPet = Math.min(0.1, _tPet ? (agora - _tPet) / 1000 : 0); _tPet = agora;

  for (const p of lista) {
    if (!p) continue;
    const crianca = (p.escala || 1) < 0.8;
    const ap = p.ap || {};
    const chave = JSON.stringify([ap.pele, ap.cabelo, ap.corCabelo, ap.camisa, ap.calca, ap.roupa, ap.peca, ap.acess, crianca, ap.animal || '', ap.perfil]);
    const pose = p.pose?.tipo;
    const tipo = pose === 'correr' ? 'correr' : p.andando ? 'andar' : (pose || 'parado');
    let e = pessoas.get(p);

    if (e && e.chave !== chave) {
      e.g.userData.morto = true; raiz.remove(e.g); deitarFora(e.g); e = null;
    }
    if (!e) {
      const g = criarPessoa(ap, crianca, p.npc ? (p.id || 'npc') : null);
      e = { g, chave, rz: 0, x: p.x, y: p.y, passo: 0 };
      raiz.add(e.g);
      pessoas.set(p, e);
    }

    vistos.add(p);

    const dx = p.x - e.x, dy = p.y - e.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.002) e.rz = Math.atan2(-dx, dy);
    const passada = crianca ? 1.1 : 1.55;
    if (p.andando && dist < 2) e.passo = (e.passo + dist / passada) % 1;
    e.x = p.x; e.y = p.y;

    const alturaPose = pose === 'deitado' ? 0.36 : pose === 'sentado' ? 0.22 : 0;
    if ((pose === 'sentado' || pose === 'deitado') && p.pose?.rot != null)
      e.rz = [0, -Math.PI / 2, Math.PI, Math.PI / 2][p.pose.rot & 3];

    e.g.position.set(p.x, p.y, (p.z ?? zPiso()) + alturaPose);
    e.g.rotation.z = e.rz;
    e.g.visible = !(primeira && p.eu && !eu?.seguirAvatar) && (vista == null || vista === andarAtivo);   // a ver outro piso: as pessoas do teu piso somem

    const f = p.andando ? e.passo : ((p.t || 0) * 0.24) % 1;
    const real = e.g.userData.npcAnim, usaReal = !!real && (tipo === 'parado' || tipo === 'andar' || tipo === 'correr');
    if (real) {   // personagem real nas poses que ela sabe fazer; nas outras (sentado, deitado…) volta o boneco procedural
      e.g.userData.npcObj.visible = usaReal;
      for (const c of e.g.userData.procFilhos) c.visible = !usaReal;
      if (usaReal && e.g.visible) real.atualizar(dtPet, tipo);
    }
    if (e.g.visible && !usaReal && typeof e.g.userData.pose === 'function')
      e.g.userData.pose(tipo, f, 1);
    if (e.g.userData.animalAnim && e.g.visible) e.g.userData.animalAnim.atualizar(dtPet, !!p.andando);   // animal de estimação real: anda quando o dono anda
  }

  for (const [p, e] of pessoas) {
    if (!vistos.has(p)) { e.g.userData.morto = true; raiz.remove(e.g); deitarFora(e.g); pessoas.delete(p); }
  }
}

/* ── câmara ───────────────────────────────────────────────────── */
let _ult = [390, 760, 1];
function tamanho() {
  const w = innerWidth, h = innerHeight;
  if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) ||
      canvas.height !== Math.floor(h * renderer.getPixelRatio()))
    renderer.setSize(w, h, false);
  return [w, h];
}
function atualizarCamara(w, h, z, jogador) {
  _ult = [w, h, z];
  cam3.az += (cam3.azAlvo - cam3.az) * 0.18;
  const dir = new T.Vector3(Math.cos(cam3.az) * Math.cos(E), Math.sin(cam3.az) * Math.cos(E), Math.sin(E));
  const hw = w / 2 / (K * z), hh = h / 2 / (K * z);
  if (primeira) {
    const altura = jogador.pose?.tipo === 'sentado' ? 1.02 : jogador.pose?.tipo === 'deitado' ? 0.62 : 1.24;
    camara.position.set(jogador.y, jogador.x, altura * (jogador.escala || 1));
    mira.set(Math.cos(rumo) * Math.cos(inclinacao), Math.sin(rumo) * Math.cos(inclinacao), Math.sin(inclinacao));
    mira.add(camara.position);
    camara.lookAt(mira);
    if (camara.aspect !== undefined) camara.aspect = w / h;
  } else {
    camara.position.copy(cam3.alvo).addScaledVector(dir, 100);
    camara.lookAt(cam3.alvo);
    camara.left = -hw; camara.right = hw; camara.top = hh; camara.bottom = -hh;
  }
  camara.updateProjectionMatrix();
  camara.updateMatrixWorld();
  // sol segue a câmara
  const centro = primeira ? new T.Vector3(jogador.y, jogador.x, 0) : cam3.alvo;
  sol.position.copy(centro).add(new T.Vector3(-9, 6, 24));
  sol.target.position.copy(centro);
  const R = primeira ? 26 : Math.max(hw, hh) * 1.25 + 4;
  const sc = sol.shadow.camera;
  sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R;
  sc.near = 1; sc.far = 80; sc.updateProjectionMatrix();
}

/** Decide e anima a altura das paredes (única autoridade: nada mais mexe nelas). Descem/sobem suavemente (~250 ms) em vez de "pular".
 *  corte = esconde as paredes do lado da câmara; cima = todas visíveis; baixo = todas baixas. Janelas e porta da rua seguem a parede-mãe. */
function _aplicarParedes(o) {
  if (primeira) return;
  const cx = Math.sin(cam3.az), cy = Math.cos(cam3.az), lim = 0.2, m = modoParedes;
  // PAREDES DE FORA (CEO 2026-12-17): em NENHUM modo descem, a não ser as que ficam do lado da câmara (rebordo baixo, para a vista não ser tapada).
  // A porta da rua não faz parte delas: fica sempre inteira, por isso vê-se mesmo com a parede em baixo.
  const fora = m === 'fora', BAIXA_FORA = 0.1, vistoEm = vista != null ? vista : andarAtivo;   // piso que se está a ver
  const fechado0 = (vistoEm === 1 && !semSup) || fora;   // com o 1.º andar à vista (ou vista de fora) o rés-do-chão fica fechado por baixo da laje
  for (const f of fillPiso0) f.visible = fechado0;
  for (const t of telhados) t.visible = fora && t.userData.topo;   // telhado: só na vista de fora
  const alvo = fora ? { S: 1, N: 1, W: 1, E: 1 } : { S: cy < -lim ? BAIXA_FORA : 1, N: cy > lim ? BAIXA_FORA : 1, W: cx < -lim ? BAIXA_FORA : 1, E: cx > lim ? BAIXA_FORA : 1 };
  for (const lado of ['S', 'N', 'W', 'E']) for (const mesh of ladosCasa[lado]) {
    const ud = mesh.userData, t = (ud.piso === 0 && fechado0) ? 1 : alvo[lado];   // o rés-do-chão fica inteiro tapado por baixo do 1.º andar
    if (ud.bz === undefined) { ud.bz = mesh.position.z; ud.f = 1; }
    if (ud.f === t) continue;
    ud.f += (t - ud.f) * 0.25; if (Math.abs(t - ud.f) < 0.01) ud.f = t;
    mesh.scale.z = Math.max(ud.f, 0.001); mesh.position.z = ud.bz * ud.f; mesh.visible = ud.f > 0.03;
  }
  // DIVISÓRIAS DE DENTRO: meia-altura (0.8 m); 'corte' (automático) baixa ainda mais só as da divisão onde a personagem está (ou a que está em foco);
  // 'cima' sobe todas a 1.35 m; 'baixo' baixa todas. Lojas e bancos (sem divisões marcadas) ficam sempre a 0.8 m.
  if (divGrupos.length) {
    if (o?.cena && o.eu && o.cena.zonas) {   // em que divisão está a personagem (nos vãos fica a última: sem saltos)
      const z = o.cena.zonas, ex = Math.floor(o.eu.x), ey = Math.floor(o.eu.y);
      const i = z.findIndex(q => !q.ext && ex >= q.x0 && ex <= q.x1 && ey >= q.y0 && ey <= q.y1);
      if (i >= 0) salaAtual = i; else if (z.some(q => q.ext && ex >= q.x0 && ex <= q.x1 && ey >= q.y0 && ey <= q.y1)) salaAtual = -1;
    }
    const sala = o?.cam?.salaFoco != null ? o.cam.salaFoco : salaAtual, comZonas = !!(o?.cena?.zonas && o.cena.zonas.length);
    const BAIXA = ALT_BAIXA;
    for (const d of divGrupos) {
      const meu = d.piso == null || d.piso === andarAtivo;   // só as divisórias do piso onde a personagem está reagem; as do outro ficam inteiras
      // 'cima' (paredes todas): todas a 1,35 m, mas as da divisão onde estás descem; 'baixo': todas baixas; 'fora': inteiras (a casa vê-se fechada)
      // escala máxima que ainda cabe por baixo da laje: o remate escuro (0,07) também cresce com a escala e não pode furar o chão de cima
      const ATE_LAJE = (ZA - 0.2) / (ALT_DIV + 0.075), PAREDE_EXT = (2.6 - 0.08) / (ALT_DIV + 0.075);
      const t = (d.piso === 0 && fechado0) ? ATE_LAJE   // por baixo do 1.º andar o rés-do-chão fica fechado até à laje (sem vãos)
        : d.fach && fora ? PAREDE_EXT   // a parede de trás é fachada: na vista de fora sobe como as outras paredes exteriores
        : m === 'baixo' ? BAIXA : fora || !comZonas || !meu ? ALT_CIMA : d.salas.has(sala) ? BAIXA : ALT_CIMA;
      if (d.f === t) continue;
      d.f += (t - d.f) * 0.25; if (Math.abs(t - d.f) < 0.005) d.f = t; d.mesh.scale.z = d.f;
    }
  }
}

/* ── quadro principal ────────────────────────────────────────── */
function quadro(o) {
  // o = { cena, eu, lista, cam (z, seguir), t, noite, tempo, deco }
  if (!renderer) iniciar();
  if (renderer?.getContext().isContextLost()) throw new Error('Contexto WebGL perdido');

  if (construida !== o.cena || assinaturaDe(o.cena) !== assinatura) {
    // subir/descer escadas: o novo piso já está desenhado (é o outroAndar do que está construído) — só passa a ser o ativo, sem reconstruir nada
    if (pisos.length > 1 && construida && construida.outroAndar === o.cena) {
      construida = o.cena; assinatura = assinaturaDe(o.cena); ativarPiso(o.cena.andar || 0, true);
    } else construir(o.cena);
  }
  // piso de cima: só se vê quando estás lá (ou durante a subida/descida da escada)
  if (gSup) gSup.visible = !semSup && modoParedes === 'fora' || (vista != null ? vista === 1 : (andarAtivo === 1 || forcaSup));

  canvas.style.display = '';
  const [w, h] = tamanho();

  // dia e noite
  const n = Math.min(1, (o.noite || 0) / 0.48);
  sol.intensity = 2.4 * (1 - n * 0.8);
  hemi.intensity = 1.1 * (1 - n * 0.35);
  hemi.color.setRGB(0.87 - n * 0.4, 0.91 - n * 0.35, 1);
  renderer.toneMappingExposure = 1.05 - n * 0.12;
  for (const l of lampadas) l.emissiveIntensity = n * 2.2;
  { const nl = Math.min(1, (o.luzCasa || 0) / 0.48); for (const l of luzesSala) { l.intensity = nl * l.userData.max; l.visible = nl > 0.02; } }   // de dia as luzes saem do cálculo (cada luz acesa pesa em todos os materiais)   // dentro de casa continua claro, mas à noite as luzes acendem-se e aquecem a cor
  for (const v of vidros) { v.emissive.setHex(0xffc864); v.emissiveIntensity = n * 0.55; }
  if (!o.noite && o.tempo) {
    const k = { nublado: 0.5, cacimbo: 0.55, chuva: 0.3, tempestade: 0.15 }[o.tempo] ?? 1;
    sol.intensity *= k; hemi.intensity *= 0.75 + 0.25 * k;
  }
  if (cena3.fog) renderer.setClearColor(cena3.fog.color.clone().multiplyScalar(1 - n * 0.6));

  // alvo da câmara
  // dentro de casas e edifícios a câmara fica no CENTRO da planta (o zoom já foi calculado para a planta inteira caber no ecrã);
  // antes seguia a personagem e as casas grandes apareciam cortadas
  const dentro = o.cena && (o.cena.tipo === 'casa' || o.cena.tipo === 'interior') && o.cena.W && o.cena.H;
  const zEu = (o.eu.z ?? zPiso()) + 0.55;   // altura da personagem (sobe com ela na escada)
  const alvoEu = dentro && !o.cam.seguirEu ? g2w(o.cena.W / 2, o.cena.H / 2, zVista() + 0.55) : g2w(o.eu.x, o.eu.y, vista != null ? zVista() + 0.55 : zEu);   // em casa: centro da planta, ou a personagem se o 'seguir' estiver ligado
  if (!cam3.iniciada) { cam3.alvo.copy(alvoEu); cam3.iniciada = true; }
  if (cam3.foco) { cam3.alvo.lerp(cam3.foco, 0.14); if (cam3.focoTemp && cam3.alvo.distanceTo(cam3.foco) < 0.03) { cam3.foco = null; cam3.focoTemp = false; } }   // foco numa divisão (ou regresso da memória da câmara)
  else if (o.cam.seguir) cam3.alvo.lerp(alvoEu, 0.12);

  atualizarCamara(w, h, o.cam.z, o.eu); _aplicarParedes(o);
  sincronizarPessoas(o.lista, o.eu);
  _fr++; _atualizarOutdoors(o.noite);
  { const ag = performance.now(), dt = Math.min(0.1, _tT ? (ag - _tT) / 1000 : 0); _tT = ag; if (transito) transito.atualizar(dt, o.lista); _animarPortas(dt, o.lista, o.eu); _animarPecas(dt); }
  renderer.render(cena3, camara);

  // métricas
  info._n++;
  const agora = performance.now();
  if (agora - info._t > 1000) {
    info.fps = Math.round(info._n * 1000 / (agora - info._t || 1));
    info._n = 0; info._t = agora;
  }
  info.calls = renderer.info.render.calls;
  info.tris = renderer.info.render.triangles;
  info.geo = renderer.info.memory.geometries;
  info.tex = renderer.info.memory.textures;
  info.mb = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null;
}

/* ── ecra: tile → pixel de ecrã ─────────────────────────────── */
const _v = new T.Vector3();
function ecra(x, y, zpx = 0) {
  if (!camara) return [-9999, -9999, 9];
  _v.set(y, x, zpx / PX_Z + (vista != null ? vista : andarAtivo) * ZA).project(camara);   // etiquetas e marcas ficam à altura do piso
  if (primeira && (!Number.isFinite(_v.z) || _v.z < -1 || _v.z > 1)) return [-9999, -9999, 9];
  return [(_v.x + 1) / 2 * innerWidth, (1 - _v.y) / 2 * innerHeight, _v.z];
}

/* ── raycasting ──────────────────────────────────────────────── */
function escolher(sx, sy, lista) {
  if (!camara) return {};
  const ndc = new T.Vector2(sx / innerWidth * 2 - 1, -(sy / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camara);

  // 1) pessoas: critério de ecrã (como no jogo 2.5D)
  for (const p of lista) {
    const [px, py, prof] = ecra(p.x, p.y, 0), [, hy] = ecra(p.x, p.y, 54);
    const lado = Math.max(10, (py - hy) * 0.3);
    if (primeira && (prof < -1 || prof > 1)) continue;
    if (Math.abs(sx - px) < lado && sy < py + 4 && sy > hy - 4) return { pessoa: p };
  }

  // 2) objetos pickaveis
  const hit = ray.intersectObjects(pickaveis, false)[0];
  chaoPlano.constant = -zPiso();   // no 1.º andar o chão está a ZA
  const pt = ray.ray.intersectPlane(chaoPlano, new T.Vector3());
  const r = {};
  // Para OrthographicCamera, hit.distance não compara diretamente com
  // camara.position.distanceTo(pt). Usamos a distância 3D entre os pontos.
  if (hit) {
    const hitAntesDoChaoPt = !pt || hit.point.distanceTo(pt) > 0.05 || hit.point.z > 0.01;
    if (hitAntesDoChaoPt) r.obj = hit.object.userData.obj;
  }
  if (pt) {
    r.wx = pt.y; r.wy = pt.x;
    r.tile = [Math.floor(pt.y), Math.floor(pt.x)];
  }
  return r;
}

/* ── arrastar câmara ──────────────────────────────────────────── */
function arrastar(dx, dy, z) {
  cam3.foco = null;   // arrastar à mão cancela o foco
  const k = 1 / (K * z), a = cam3.az;
  const direita = new T.Vector3(-Math.sin(a), Math.cos(a), 0);
  const frente = new T.Vector3(-Math.cos(a), -Math.sin(a), 0);
  cam3.alvo.addScaledVector(direita, -dx * k).addScaledVector(frente, dy * k / Math.sin(E));
}

/* ── rodar câmara ─────────────────────────────────────────────── */
function rodar(rad, suave = true) {
  if (primeira) { rumo += rad; return; }
  cam3.azAlvo += rad;
  if (!suave) { cam3.az = cam3.azAlvo; if (camara) atualizarCamara(..._ult); }
}

/** põe o azimute no encaixe mais próximo (diagonais: 45° + k·90°), para a vista ficar sempre isométrica certinha */
function encaixar() { cam3.azAlvo = Math.round((cam3.azAlvo - Math.PI / 4) / (Math.PI / 2)) * (Math.PI / 2) + Math.PI / 4; }
/** zoom que faz a divisão (quadrados x0..x1 × y0..y1, pé-direito 2.6 m) caber no ecrã w×h com margem; vê a vista atual (rotação incluída) */
function enquadrar(x0, y0, x1, y1, w, h, margem = 0.18) {
  const a = cam3.azAlvo, dx = -Math.sin(a), dy = Math.cos(a), fx = -Math.cos(a), fy = -Math.sin(a);
  let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
  for (const [gx, gy] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) for (const zz of [0, 2.6]) {
    const tx = gy, ty = gx, sx = tx * dx + ty * dy, sy = (tx * fx + ty * fy) * Math.sin(E) + zz * Math.cos(E);
    a0 = Math.min(a0, sx); a1 = Math.max(a1, sx); b0 = Math.min(b0, sy); b1 = Math.max(b1, sy);
  }
  return Math.min(w / (K * (a1 - a0) * (1 + margem)), h / (K * (b1 - b0) * (1 + margem)));
}
const modoDasParedes = m => { if (['cima', 'baixo', 'fora'].includes(m)) modoParedes = m; return modoParedes; };
/** força a reconstrução da cena (ex.: depois de mudar a cor da fachada) */
const reconstruir = () => { assinatura = ''; };
const focar = (x, y) => { cam3.foco = x == null ? null : g2w(x, y, 0.55); cam3.focoTemp = false; };
const estadoCamara = () => ({ az: cam3.azAlvo, alvo: cam3.alvo.clone() });
const restaurarCamara = st => { cam3.azAlvo = st.az; cam3.foco = st.alvo.clone(); cam3.focoTemp = true; };   // chega e larga o foco

/* ── esconder (voltar ao 2D) ─────────────────────────────────── */
function esconder() { if (canvas) canvas.style.display = 'none'; }

/* ── primeira pessoa ─────────────────────────────────────────── */
function primeiraPessoa(ligar) {
  if (primeira === ligar || !vistaAlta) return;
  primeira = ligar;
  camara = ligar ? olhos : vistaAlta;
  if (ligar) { rumo = cam3.az + Math.PI; inclinacao = -0.12; }
  else { cam3.az = cam3.azAlvo = Math.PI / 4; cam3.iniciada = false; }
}
function olhar(dx, dy) {
  dx = Math.max(-40, Math.min(40, dx)); dy = Math.max(-40, Math.min(40, dy));
  rumo += dx * 0.0042;
  inclinacao = Math.max(-1.1, Math.min(1.1, inclinacao + dy * 0.0032));
}
function direcaoMundo(frente, direita) {
  const m = Math.min(1, Math.hypot(frente, direita)); if (!m) return [0, 0];
  const a = rumo - Math.atan2(direita, frente);
  return [Math.sin(a) * m, Math.cos(a) * m];
}
function virarPara(dx, dy, dt) {
  if (Math.hypot(dx, dy) < 0.05) return;
  const alvo = Math.atan2(dx, dy); let d = alvo - rumo; d = Math.atan2(Math.sin(d), Math.cos(d));
  rumo += d * Math.min(1, dt * 5); inclinacao += (-0.12 - inclinacao) * Math.min(1, dt * 3);
}
function passoRelativo(frente, direita) {
  const a = rumo - Math.atan2(direita, frente);
  const passo = Math.round(a / (Math.PI / 4)) * Math.PI / 4;
  return [Math.round(Math.sin(passo)), Math.round(Math.cos(passo))];
}

/* ── modos ───────────────────────────────────────────────────── */
function leve() {
  _leve = true;
  if (!renderer) return;
  renderer.setPixelRatio(1);
  if (sol) sol.castShadow = false;
}
function normal() {
  _leve = false;
  if (!renderer) return;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  if (sol) sol.castShadow = true;
}

/* ── expor interface ─────────────────────────────────────────── */
window.M3D = {
  quadro,
  ecra,
  escolher,
  arrastar,
  rodar,
  fantasma, reconstruir, vistaAndar: n => { vista = n; }, get vista() { return vista; }, mostrarSup: v => { forcaSup = !!v; }, esconderSup: v => { semSup = !!v; }, ZA, encaixar, enquadrar, focar, estadoCamara, restaurarCamara, modoDasParedes,
  get modoParedes() { return modoParedes; },
  esconder,
  leve,
  normal,
  primeiraPessoa,
  olhar,
  passoRelativo,
  direcaoMundo,
  virarPara,
  get primeira() { return primeira; },
  get info() { return info; },
  PORTA,
  construir: c => construir(c),
  animarMovel,
  /** diagnóstico de desempenho: as malhas que mais triângulos gastam (para saber o que otimizar) */
  diag() {
    const l = []; let total = 0;
    cena3.traverse(m => { if (!(m.isMesh || m.isInstancedMesh)) return; const g = m.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : 1); total += n; l.push([Math.round(n), m.isInstancedMesh ? 'inst×' + m.count : 'malha', m.material.name || m.material.color?.getHexString?.() || '', m.castShadow ? 'sombra' : '']); });
    l.sort((a, b) => b[0] - a[0]); return { total: Math.round(total), malhas: l.length, topo: l.slice(0, 14) };
  },
};

window.dispatchEvent(new Event('m3d-pronto'));
console.log('[mundo3d] carregado — Vida em Moz');

