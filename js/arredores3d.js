/* ============================================================
   Vida em Moz — ARREDORES 3D
   Continua a cidade para lá da borda do mapa (ruas, passeios, quarteirões, prédios, palmeiras),
   para não haver zona azul vazia à volta do bairro. Tudo é gerado por código, a partir do id do bairro
   (cada bairro fica com a sua cara) e junta-se em muito poucas malhas (barato em telemóveis).
   ============================================================ */

const R_ANEL = 64;            // quantos quadrados a cidade se estende para cada lado
const PASSO = 11;             // as ruas do jogo repetem-se de 11 em 11 (quarteirão 9 + rua 2)
const LARG_RUA = 2;

function semente(s) { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = s => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

const PAREDES = ['#e8dcc4', '#d9c0a0', '#c98f6f', '#b9a58a', '#d7d2c8', '#c47c5e', '#a9b4b8', '#e2c7a5', '#bfa88a', '#9fb1bd'];
const TELHADOS = ['#cfc6b4', '#b8ad9a', '#a89d8c', '#c9b79c', '#8f8a82'];

const PAREDES_H = ['#d9cbb0', '#e6d5a8', '#c7d3c0', '#d8b7a6', '#b9c7d6', '#f0e0c0', '#c9b79c', '#e8c9a0'];
const ZINCOS = ['#8f979c', '#a9b0b4', '#7a6a60', '#9a5a44', '#6f7a80'];
function normal(a, b, c) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; return n.map(x => x / l); }
function texturaJanelas(T, cor) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = cor; g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(0, 60, 64, 4);                     // friso de andar
  g.fillStyle = '#2d4150'; g.fillRect(17, 13, 30, 32);                            // vidro
  g.fillStyle = '#4b6a80'; g.fillRect(17, 13, 30, 9);                             // reflexo do céu
  g.fillStyle = '#efe9dd'; g.fillRect(15, 45, 34, 4); g.fillRect(31, 13, 2, 32);  // peitoril e caixilho
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
  return t;
}

// acumulador de caixas numa só geometria
function acumulador() { return { pos: [], nor: [], uv: [], col: [], idx: [] }; }
function face(a, v, n, uv, cor) {
  const b = a.pos.length / 3;
  for (let i = 0; i < 4; i++) { a.pos.push(...v[i]); a.nor.push(...n); a.uv.push(...uv[i]); if (cor) a.col.push(...cor); }
  a.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
}
function caixaParedes(a, x0, y0, z0, w, d, h, pisos) {
  const x1 = x0 + w, y1 = y0 + d, z1 = z0 + h, uw = Math.max(1, Math.round(w / 1.3)), ud = Math.max(1, Math.round(d / 1.3));
  face(a, [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [1, 0, 0], [[0, 0], [ud, 0], [ud, pisos], [0, pisos]]);
  face(a, [[x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]], [-1, 0, 0], [[0, 0], [ud, 0], [ud, pisos], [0, pisos]]);
  face(a, [[x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]], [0, 1, 0], [[0, 0], [uw, 0], [uw, pisos], [0, pisos]]);
  face(a, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], [[0, 0], [uw, 0], [uw, pisos], [0, pisos]]);
}
function caixaCompleta(a, x0, y0, z0, w, d, h, cor) {   // roof slab / cubos de cobertura (cor por vértice, sem textura)
  const x1 = x0 + w, y1 = y0 + d, z1 = z0 + h, u = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const lado = [cor[0] * 0.85, cor[1] * 0.85, cor[2] * 0.85];
  face(a, [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [1, 0, 0], u, lado);
  face(a, [[x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]], [-1, 0, 0], u, lado);
  face(a, [[x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]], [0, 1, 0], u, lado);
  face(a, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], u, lado);
  face(a, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], u, cor);
}
// telhado de zinco de uma água (como as casinhas dos bairros): sobe do lado y0 para y1 (ou x0 para x1 se eixo = 'x')
function zinco(a, x0, y0, z0, w, d, subida, cor, eixo) {
  const o = 0.18, X0 = x0 - o, X1 = x0 + w + o, Y0 = y0 - o, Y1 = y0 + d + o, u = [[0, 0], [1, 0], [1, 1], [0, 1]], esc = [cor[0] * 0.8, cor[1] * 0.8, cor[2] * 0.8];
  const zb = z0, za = z0 + subida;
  let sup;
  if (eixo === 'y') { sup = [[X0, Y0, zb], [X1, Y0, zb], [X1, Y1, za], [X0, Y1, za]];
    face(a, sup, normal(sup[0], sup[1], sup[2]), u, cor);
    face(a, [[X1, Y1, za], [X0, Y1, za], [X0, Y1, zb - 0.1], [X1, Y1, zb - 0.1]], [0, 1, 0], u, esc);
    face(a, [[X1, Y0, zb], [X1, Y1, za], [X1, Y1, zb - 0.1], [X1, Y0, zb - 0.1]], [1, 0, 0], u, esc);
    face(a, [[X0, Y1, za], [X0, Y0, zb], [X0, Y0, zb - 0.1], [X0, Y1, zb - 0.1]], [-1, 0, 0], u, esc);
  } else { sup = [[X0, Y0, zb], [X1, Y0, za], [X1, Y1, za], [X0, Y1, zb]];
    face(a, sup, normal(sup[0], sup[1], sup[2]), u, cor);
    face(a, [[X1, Y0, za], [X1, Y1, za], [X1, Y1, zb - 0.1], [X1, Y0, zb - 0.1]], [1, 0, 0], u, esc);
    face(a, [[X0, Y0, zb], [X1, Y0, za], [X1, Y0, zb - 0.1], [X0, Y0, zb - 0.1]], [0, -1, 0], u, esc);
    face(a, [[X1, Y1, za], [X0, Y1, zb], [X0, Y1, zb - 0.1], [X1, Y1, zb - 0.1]], [0, 1, 0], u, esc);
  }
}
function malha(T, a, mat, sombra) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(a.pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(a.nor, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(a.uv, 2));
  if (a.col.length) g.setAttribute('color', new T.Float32BufferAttribute(a.col, 3));
  g.setIndex(a.idx);
  const m = new T.Mesh(g, mat); m.castShadow = sombra; m.receiveShadow = true; m.frustumCulled = false;
  return m;
}

/**
 * cena: { id, W, H, chao, estradas }.  CH: constantes do chão (mar = 3).
 * devolve { grupo, palmas:[{tipo,x,y}], mar }
 */
export function arredores(T, cena) {
  const { W, H } = cena, rnd = semente(hash(cena.id) + 17), hid = hash(cena.id);
  const R = R_ANEL, x0 = -R, y0 = -R, LX = W + 2 * R, LY = H + 2 * R;
  const mar = !!(cena.chao && cena.chao[0] === 3);
  let marL = 0; if (mar) while (marL < W && cena.chao[marL] === 3) marL++;   // quadrados de mar na borda oeste do mapa                    // bairro de ilha/praia: o lado oeste continua mar
  let nTerra = 0, nTot = 0; if (cena.chao) for (let i = 0; i < cena.chao.length; i += 3) { const t = cena.chao[i]; if (t === 4 || t === 5 || t === 7) continue; nTot++; if (t === 1) nTerra++; }
  const nCasinhas = (cena.objetos || []).filter(o => o.kind === 'casinha').length;
  const humilde = (nTot > 0 && nTerra / nTot > 0.5) || nCasinhas >= 10;          // bairros humildes: casas baixas de zinco, ruas de terra
  const terra = nTot > 0 && nTerra / nTot > 0.5;
  const COR_BASE = terra ? '#b4683f' : '#d9c9a8', COR_PASSEIO = terra ? '#a8643c' : '#cdbfa3', COR_RUA = terra ? '#8d5a38' : '#4a4b51';
  const alto = hid % 3 === 0 ? 1.35 : hid % 3 === 1 ? 1 : 0.8;        // cada bairro com a sua altura de prédios
  const area = Math.max(1, hid % 5);
  const ruasP = (cena.estradas || []).filter(e => e.eixo === 'h').map(e => e.p);
  const e0 = ruasP.length ? Math.min(...ruasP) : 9;
  const comeco = e0 - PASSO * Math.ceil((e0 - x0) / PASSO);
  const ruas = []; for (let e = comeco; e < W + R; e += PASSO) ruas.push(e);

  // ── chão: areia, passeios, asfalto, relvados e mar, numa só textura ──
  const S = 8, cv = document.createElement('canvas'); cv.width = LX * S; cv.height = LY * S;
  const g = cv.getContext('2d');
  g.fillStyle = COR_BASE; g.fillRect(0, 0, cv.width, cv.height);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${150 + rnd() * 40},${120 + rnd() * 40},${70 + rnd() * 30},.06)`; g.fillRect(rnd() * cv.width, rnd() * cv.height, 2 + rnd() * 8, 2 + rnd() * 5); }
  const px = (x, y, w, h, cor) => { g.fillStyle = cor; g.fillRect((x - x0) * S, (y - y0) * S, w * S, h * S); };
  // passeios e asfalto
  for (const e of ruas) { px(e - 1, y0, LARG_RUA + 2, LY, COR_PASSEIO); px(x0, e - 1, LX, LARG_RUA + 2, COR_PASSEIO); }
  for (const e of ruas) { px(e, y0, LARG_RUA, LY, COR_RUA); px(x0, e, LX, LARG_RUA, COR_RUA); }          // asfalto por cima de todos os passeios: cruzamentos limpos
  if (!terra) {                                                       // passadeiras nos 4 braços de cada cruzamento
    g.fillStyle = 'rgba(245,245,238,.88)';
    for (const ex of ruas) for (const ey of ruas) for (const o of [-0.9, LARG_RUA + 0.1]) for (let k = 0; k < 5; k++) {
      g.fillRect((ex + 0.15 + k * 0.4 - x0) * S, (ey + o - y0) * S, 0.22 * S, 0.8 * S);     // braço vertical
      g.fillRect((ex + o - x0) * S, (ey + 0.15 + k * 0.4 - y0) * S, 0.8 * S, 0.22 * S);     // braço horizontal
    }
  }
  g.fillStyle = terra ? 'rgba(0,0,0,0)' : 'rgba(255,255,255,.55)';
  const emRua = t => ruas.some(e => t > e - 1.5 && t < e + LARG_RUA + 0.5);
  for (const e of ruas) for (let t = y0; t < y0 + LY; t += 2) { if (emRua(t)) continue; g.fillRect((e + 0.95 - x0) * S, (t - y0) * S, 0.1 * S, 1 * S); g.fillRect((t - x0) * S, (e + 0.95 - y0) * S, 1 * S, 0.1 * S); }
  if (mar) {
    // costa que continua para norte e sul: areia até à 1.ª rua, espuma e mar mais claro junto à praia
    px(marL, y0, e0 - marL, LY, '#e9d39c');
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${170 + rnd() * 40},${140 + rnd() * 40},${80 + rnd() * 30},.10)`; g.fillRect((marL - x0 + rnd() * (e0 - marL)) * S, rnd() * cv.height, 2 + rnd() * 6, 2 + rnd() * 4); }
    const gr = g.createLinearGradient((x0 - x0) * S, 0, (marL - x0) * S, 0);
    gr.addColorStop(0, '#1d6a90'); gr.addColorStop(0.7, '#2b84ad'); gr.addColorStop(1, '#3a9bc0');
    g.fillStyle = gr; g.fillRect(0, 0, (marL - x0) * S, cv.height);
    for (let i = 0; i < 700; i++) { g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(rnd() * (marL - x0) * S, rnd() * cv.height, 6 + rnd() * 16, 2); }
    g.fillStyle = 'rgba(255,255,255,.55)';                                           // espuma
    for (let t = 0; t < LY; t += 1) g.fillRect((marL - x0 - 0.35 - rnd() * 0.25) * S, t * S, (0.3 + rnd() * 0.3) * S, 0.7 * S);
  }
  // ── quarteirões ──
  const palmas = [], parede = new Map(), A = { teto: acumulador() }, tex = [];
  const matPar = cor => { if (!parede.has(cor)) { const t = texturaJanelas(T, cor); tex.push(t); parede.set(cor, { a: acumulador(), mat: new T.MeshStandardMaterial({ map: t, roughness: 0.92 }) }); } return parede.get(cor); };
  const cor3 = hex => { const c = new T.Color(hex); return [c.r, c.g, c.b]; };
  const dentroMapa = (x, y, w, d) => x + w > 0 && x < W && y + d > 0 && y < H;
  const lonjas = [];
  for (let i = 0; i + 1 < ruas.length; i++) for (let j = 0; j + 1 < ruas.length; j++) {
    const bx = ruas[i] + LARG_RUA + 1, by = ruas[j] + LARG_RUA + 1, bw = PASSO - LARG_RUA - 2, bd = bw;   // 7×7 dentro dos passeios
    if (dentroMapa(bx, by, bw, bd)) continue;
    if (mar && bx < e0) continue;                        // a faixa da praia fica livre
    const dist = Math.max(0, bx < 0 ? -bx : bx - W, by < 0 ? -by : by - H);
    const t = rnd();
    if (t < (humilde ? 0.05 : 0.13)) {                    // parque / campo: relva + palmeiras
      px(bx, by, bw, bd, '#6f9b4a'); for (let k = 0; k < 60; k++) { g.fillStyle = 'rgba(40,90,30,.25)'; g.fillRect((bx - x0 + rnd() * bw) * S, (by - y0 + rnd() * bd) * S, 2, 4); }
      for (let k = 0; k < 4; k++) palmas.push({ tipo: rnd() < 0.7 ? 'palmeira' : 'acacia', x: bx + 1 + rnd() * (bw - 2), y: by + 1 + rnd() * (bd - 2) });
      continue;
    }
    if (humilde) {                                       // casas baixas, todas da mesma tipologia, com quintais
      const n = 3 + Math.floor(rnd() * 2), cel = [[0, 0], [1, 0], [0, 1], [1, 1]].sort(() => rnd() - 0.5), cw = bw / 2;
      for (let k = 0; k < n; k++) {
        const [cx, cy] = cel[k], w = 2.2 + rnd() * 1.0, d = 2.2 + rnd() * 0.9;
        lonjas.push({ x: bx + cx * cw + 0.1 + rnd() * (cw - w - 0.2), y: by + cy * cw + 0.1 + rnd() * (cw - d - 0.2), w, d, dist, casa: true });
      }
      if (n < 4 && rnd() < 0.7) palmas.push({ tipo: rnd() < 0.6 ? 'palmeira' : 'acacia', x: bx + (cel[3][0] + 0.5) * cw, y: by + (cel[3][1] + 0.5) * cw });
      continue;
    }
    if (t < 0.55) {                                      // um prédio grande
      const w = 4.5 + Math.floor(rnd() * 3), d = 4.5 + Math.floor(rnd() * 3);
      lonjas.push({ x: bx + (bw - w) / 2, y: by + (bd - d) / 2, w, d, dist, grande: true });
    } else {                                             // vários mais pequenos
      const n = 2 + Math.floor(rnd() * 3), cw = bw / 2;
      const cel = [[0, 0], [1, 0], [0, 1], [1, 1]].sort(() => rnd() - 0.5).slice(0, n);
      for (const [cx, cy] of cel) lonjas.push({ x: bx + cx * cw + 0.25, y: by + cy * cw + 0.25, w: cw - 0.5 - rnd() * 0.6, d: cw - 0.5 - rnd() * 0.6, dist, grande: false });
    }
    // palmeiras nos passeios (a ocupar só alguns sítios)
    for (let k = 0; k < 3; k++) if (rnd() < 0.5) {
      const l = rnd() < 0.5;
      palmas.push({ tipo: 'palmeira', x: l ? bx - 0.5 + rnd() * (bw + 1) : (rnd() < 0.5 ? bx - 0.6 : bx + bw + 0.6), y: l ? (rnd() < 0.5 ? by - 0.6 : by + bd + 0.6) : by + rnd() * bd });
    }
  }
  if (mar) {
    for (let t = y0; t < y0 + LY; t += 2) {
      if (t > -1 && t < H + 1) continue;               // dentro do mapa já há praia desenhada
      if (rnd() < 0.55) palmas.push({ tipo: 'palmeira', x: marL + 1.2 + rnd() * (e0 - marL - 2.4), y: t + rnd() * 2 });
      if (rnd() < 0.22) {                              // chapéu de sol e toalha
        const bx2 = marL + 0.8 + rnd() * (e0 - marL - 2), by2 = t + rnd() * 1.5, c = [[.85, .15, .2], [.95, .75, .1], [.15, .5, .8], [.2, .65, .35]][Math.floor(rnd() * 4)];
        caixaCompleta(A.teto, bx2 + 0.4, by2 + 0.4, 0, 0.06, 0.06, 1.0, [.9, .9, .85]);
        caixaCompleta(A.teto, bx2, by2, 1.0, 0.9, 0.9, 0.07, c);
        caixaCompleta(A.teto, bx2 + 0.1, by2 + 1.0, 0, 0.5, 0.9, 0.03, [.95, .95, .9]);
      }
    }
  }
  for (const L of lonjas) {
    if (L.casa) {
      const h = 0.85 + rnd() * 0.3 + (rnd() < 0.08 ? 0.7 : 0), cor = PAREDES_H[Math.floor(rnd() * PAREDES_H.length)], P = matPar(cor);
      caixaParedes(P.a, L.x, L.y, 0, L.w, L.d, h, 1);
      zinco(A.teto, L.x, L.y, h, L.w, L.d, 0.35, cor3(ZINCOS[Math.floor(rnd() * ZINCOS.length)]), L.w > L.d ? 'y' : 'x');
      continue;
    }
    const base = L.grande ? 3 + Math.floor(rnd() * 3 * alto) + Math.floor(L.dist / 16) : 1 + Math.floor(rnd() * 2) + Math.floor(L.dist / 28);
    const pisos = Math.max(1, Math.min(13, Math.round(base * (L.grande ? alto : 1) + area * 0.1)));
    const h = pisos * 0.62, cor = PAREDES[Math.floor(rnd() * PAREDES.length)], P = matPar(cor);
    caixaParedes(P.a, L.x, L.y, 0, L.w, L.d, h, pisos);
    const tc = cor3(TELHADOS[Math.floor(rnd() * TELHADOS.length)]);
    caixaCompleta(A.teto, L.x - 0.06, L.y - 0.06, h, L.w + 0.12, L.d + 0.12, 0.14, tc);
    if (rnd() < 0.7) {                                    // casota da escada / depósito de água
      const cw = Math.min(1.4, L.w * 0.3), cd = Math.min(1.2, L.d * 0.3);
      caixaCompleta(A.teto, L.x + 0.4 + rnd() * (L.w - cw - 0.8), L.y + 0.4 + rnd() * (L.d - cd - 0.8), h + 0.14, cw, cd, 0.5, [tc[0] * 0.8, tc[1] * 0.8, tc[2] * 0.8]);
    }
  }
  const grupo = new T.Group();
  const chaoTex = new T.CanvasTexture(cv); chaoTex.flipY = false; chaoTex.colorSpace = T.SRGBColorSpace; chaoTex.anisotropy = 4;
  const chao = new T.Mesh(new T.PlaneGeometry(LX, LY), new T.MeshStandardMaterial({ map: chaoTex, roughness: 1 }));
  chao.position.set(x0 + LX / 2, y0 + LY / 2, -0.03); chao.receiveShadow = true; grupo.add(chao);
  for (const { a, mat } of parede.values()) grupo.add(malha(T, a, mat, true));
  grupo.add(malha(T, A.teto, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), true));
  return { grupo, palmas, mar, fundo: mar ? 0x8fb3c4 : terra ? 0xc99b73 : 0xd9c9a8 };
}
