/* ============================================================
   Vida em Moz — edificios3d.js
   Ambientação EXTERIOR dos edifícios do bairro (lojas, ginásios, universidades, igrejas, clínicas, bancos, bares…).

   As casas têm o seu próprio estilo (quintal, vedação, vizinhos — ver _estiloExterior em mundo3d.js).
   Os edifícios públicos e comerciais têm um estilo DIFERENTE, feito de coisas que uma casa não tem:
     • letreiro com o nome (pintado à mão nos bairros pobres, luminoso e elegante nos ricos);
     • largo/passeio à frente da porta (terra batida → cimento → lajes → pedra polida);
     • alpendre/toldo (chapa de zinco → toldo às riscas → toldo de lona → pala de vidro → colunas de pedra);
     • adereços do tipo de edifício (banquinhas, cruz da igreja, bandeiras, faixas do ginásio, esplanada…);
     • desgaste ou polimento (ferrugem e grafítis nos pobres; sebes aparadas e luzes no chão nos ricos).

   Tudo é construído numa «moldura» virada para a porta:  u = ao longo da fachada, v = para fora da parede, z = altura.
   Os materiais são partilhados (cache por cor), por isso o mundo3d funde tudo em muito poucas malhas.
   ============================================================ */

/* nível da zona (1 = bairro mais pobre … 5 = mais rico) e se é junto ao mar. O mesmo critério das casas (AMBIENTE em cidade.js). */
export const ZONAS = {
  polana_canico: { n: 1 }, maxaquene: { n: 1 }, mussequene: { n: 1 }, magoanine: { n: 1 },
  catembe: { n: 2, praia: true }, alto_mae: { n: 3 }, baixa: { n: 3 },
  bairro_central: { n: 4 }, costa_do_sol: { n: 4, praia: true }, sommerschield: { n: 5 }
};

/* que tipo de edifício é (pelo nome e pelas ações do lote) */
export function categoriaDe(spec) {
  const nome = (spec?.nome || '').toLowerCase(), t = (spec?.acao || []).map(a => a.t);
  if (/igreja/.test(nome)) return 'igreja';
  if (/gin[aá]sio|spa |desportos/.test(nome) || t.includes('treino') || t.includes('zen')) return 'ginasio';
  if (/iscam|isctem|escola|universidade/.test(nome) || t.includes('univ')) return 'escola';
  if (/hospital|cl[ií]nica|centro de sa|posto de sa|farm[aá]cia/.test(nome) || t.includes('saude')) return 'saude';
  if (/banco|minist|tribunal|embaixada|governo|escrit|advocacia|pr[eé]dios do governo/.test(nome) || t.includes('governo') || t.includes('banco')) return 'governo';
  if (/hotel/.test(nome)) return 'hotel';
  if (/mercado|supermercado|shoprite|boutique|stand|peixaria|loja/.test(nome)) return 'loja';
  if (/restaurante|bar |bar$|cantina|pastelaria|barraca/.test(nome) || (t.includes('comida') && !t.includes('lazer'))) return 'comida';
  if (/obra/.test(nome) || t.includes('biscato')) return 'obra';
  if (/esquina|beco/.test(nome) || t.includes('crime')) return 'noite';
  if (/terminal|paragem|esta[cç][aã]o|ferry/.test(nome) || t.includes('estacao')) return 'terminal';
  if (/campo|jardim|pra[cç]a|machamba/.test(nome)) return 'espaco';
  if (t.includes('casa')) return 'casas';
  return 'outro';
}

/* ---------- materiais e texturas (tudo em cache) ---------- */
const _mats = new Map(), _tex = new Map();
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hash(s) { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }

export function ambienteEdificios(T, cena, grupo) {
  const zona = ZONAS[cena.id];
  if (!zona) return;                        // cadeia e afins: sem ambientação
  const n = zona.n, praia = !!zona.praia;
  const PX_Z = 64 / Math.SQRT2 * Math.cos(Math.asin(0.5));

  const mat = (cor, rug = 0.85, extra = {}) => {
    const k = cor + '|' + rug + '|' + JSON.stringify(extra);
    if (!_mats.has(k)) _mats.set(k, new T.MeshStandardMaterial({ color: cor, roughness: rug, ...extra }));
    return _mats.get(k);
  };
  const luz = cor => { const k = 'luz|' + cor; if (!_mats.has(k)) { const m = new T.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: 0.9 }); _mats.set(k, m); } return _mats.get(k); };
  const matTex = (chave, tam, desenhar, rep, rug = 0.9) => {
    const k = 'tex|' + chave;
    if (!_mats.has(k)) {
      const c = document.createElement('canvas'); c.width = c.height = tam; desenhar(c.getContext('2d'), tam);
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
      if (rep) t.repeat.set(rep, rep);
      _mats.set(k, new T.MeshStandardMaterial({ map: t, roughness: rug }));
    }
    return _mats.get(k);
  };

  /* chão do largo à frente da porta, por nível */
  const chaoLargo = () => {
    if (praia && n <= 3) return matTex('largo-deck', 128, (g, s) => { g.fillStyle = '#b89968'; g.fillRect(0, 0, s, s); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#a98a5a' : '#c4a676'; g.fillRect(0, i * 16 + 1, s, 14); } }, 1);
    if (n <= 1) return matTex('largo-terra', 128, (g, s) => { g.fillStyle = '#b08560'; g.fillRect(0, 0, s, s); const r = rng(3); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() < .5 ? '90,60,40' : '210,170,130'},.25)`; g.fillRect(r() * s, r() * s, 2 + r() * 7, 2 + r() * 4); } g.fillStyle = 'rgba(70,90,110,.35)'; g.beginPath(); g.ellipse(40, 90, 22, 9, 0, 0, 7); g.fill(); }, 1);
    if (n === 2) return matTex('largo-cimento', 128, (g, s) => { g.fillStyle = '#a9a69e'; g.fillRect(0, 0, s, s); const r = rng(5); for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${r() < .5 ? '60,60,55' : '230,228,220'},.12)`; g.fillRect(r() * s, r() * s, 3 + r() * 9, 2 + r() * 3); } g.strokeStyle = 'rgba(40,40,40,.4)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 64); g.lineTo(60, 70); g.lineTo(128, 60); g.stroke(); }, 1);
    if (n === 3) return matTex('largo-lajes', 128, (g, s) => { g.fillStyle = '#b9b3a6'; g.fillRect(0, 0, s, s); g.strokeStyle = '#8f8a7e'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, s); g.moveTo(0, i * 32); g.lineTo(s, i * 32); g.stroke(); } }, 1);
    if (n === 4) return matTex('largo-pedra', 128, (g, s) => { g.fillStyle = '#d9d3c5'; g.fillRect(0, 0, s, s); g.strokeStyle = '#bdb6a6'; g.lineWidth = 1.5; for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, s); g.moveTo(0, i * 64); g.lineTo(s, i * 64); g.stroke(); } }, 1, 0.55);
    return matTex('largo-marmore', 128, (g, s) => { g.fillStyle = '#ebe6dc'; g.fillRect(0, 0, s, s); const r = rng(9); g.strokeStyle = 'rgba(120,115,105,.35)'; g.lineWidth = 1; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(r() * s, 0); g.bezierCurveTo(r() * s, 40, r() * s, 90, r() * s, s); g.stroke(); } g.strokeStyle = '#3b3b3b'; g.lineWidth = 6; g.strokeRect(0, 0, s, s); }, 1, 0.35);
  };

  /* texto do letreiro (cacheado por nome+nível) */
  const matLetreiro = (nome, corBase) => {
    const k = 'let|' + n + '|' + nome + '|' + corBase;
    if (_mats.has(k)) return _mats.get(k);
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
    const txt = nome.length > 26 ? nome.slice(0, 25) + '.' : nome;
    let fonte, fundo, tinta, borda = null;
    if (n <= 1) { fundo = corBase; tinta = '#fff8e0'; fonte = 'bold {s}px "Comic Sans MS", "Marker Felt", cursive'; borda = '#5b3a1e'; }
    else if (n === 2) { fundo = corBase; tinta = '#ffffff'; fonte = 'bold {s}px Arial, sans-serif'; borda = '#22313f'; }
    else if (n === 3) { fundo = '#f3efe4'; tinta = '#22313f'; fonte = 'bold {s}px Arial, sans-serif'; borda = corBase; }
    else if (n === 4) { fundo = '#16212b'; tinta = '#e8f1f6'; fonte = '600 {s}px "Segoe UI", Arial, sans-serif'; borda = '#4fb3c8'; }
    else { fundo = '#14110d'; tinta = '#d9b45a'; fonte = '600 {s}px Georgia, "Times New Roman", serif'; borda = '#d9b45a'; }
    // o mundo 3D do jogo troca os eixos x/y da raiz (espelho): desenha-se o letreiro invertido para que se leia bem no ecrã
    g.translate(512, 0); g.scale(-1, 1);
    g.fillStyle = fundo; g.fillRect(0, 0, 512, 128);
    if (n <= 2) { const r = rng(hash(nome)); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.05})`; g.fillRect(r() * 512, r() * 128, 6 + r() * 30, 2 + r() * 3); } }
    if (borda) { g.strokeStyle = borda; g.lineWidth = n <= 2 ? 10 : 6; g.strokeRect(5, 5, 502, 118); }
    let s = 62; g.font = fonte.replace('{s}', s);
    while (g.measureText(txt).width > 440 && s > 24) { s -= 3; g.font = fonte.replace('{s}', s); }
    g.fillStyle = tinta; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (n <= 1) { g.save(); g.translate(256, 66); g.rotate(-0.025); g.fillText(txt, 0, 0); g.restore(); } else g.fillText(txt, 256, 66);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    const m = new T.MeshStandardMaterial({ map: t, roughness: n >= 4 ? 0.35 : 0.9, emissive: n >= 4 ? 0xffffff : 0x000000, emissiveMap: n >= 4 ? t : null, emissiveIntensity: n >= 4 ? 0.55 : 0 });
    _mats.set(k, m); return m;
  };
  const matListras = (c1, c2, n2 = 8) => matTex('lis|' + c1 + c2 + n2, 128, (g, s) => { for (let i = 0; i < n2; i++) { g.fillStyle = i % 2 ? c2 : c1; g.fillRect(i * s / n2, 0, s / n2 + 1, s); } }, 1);
  const matZinco = () => matTex('zinco', 128, (g, s) => { g.fillStyle = '#a3a9ad'; g.fillRect(0, 0, s, s); for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.25)' : 'rgba(0,0,0,.18)'; g.fillRect(i * 8, 0, 4, s); } const r = rng(21); for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(140,80,40,.4)'; g.fillRect(r() * s, r() * s, 14 + r() * 24, 6 + r() * 12); } }, 1, 0.5);

  for (const o of cena.objetos || []) {
    if (o.kind !== 'edificio' || !o.spec || !o.b) continue;
    try { construirUm(o); } catch (e) { console.warn('[edificios3d] falhou:', o.spec?.nome, e); }
  }

  function construirUm(o) {
    const W = o.w, D = o.d, H = Math.max(0.15, o.h / PX_Z), cat = categoriaDe(o.spec), spec = o.spec, cor = spec.cor || '#cccccc';
    const baixo = o.h <= 8;                                    // campos, jardins, praças: nada de fachada
    const face = o.b.porta === 'x' ? 'x' : 'y';
    const L = face === 'x' ? D : W;                           // comprimento da fachada com a porta
    const fr = new T.Group();                                 // moldura virada para a porta
    if (face === 'y') { fr.position.set(o.x + W / 2, o.y + D, 0); } else { fr.position.set(o.x + W, o.y + D / 2, 0); fr.rotation.z = -Math.PI / 2; }
    grupo.add(fr);

    const caixa = (w, v, h, m, u, vv, z) => { const x = new T.Mesh(new T.BoxGeometry(w, v, h), m); x.position.set(u, vv + v / 2, z + h / 2); fr.add(x); return x; };
    const poste = (u, vv, h, m, e = 0.07) => caixa(e, e, h, m, u, vv - e / 2, 0);
    const semente = hash(cena.id + '|' + spec.nome);
    const r = rng(semente);
    const hPorta = Math.min(0.55, H - 0.05);

    /* 1) largo à frente da porta: a largura da fachada, 1.1 de fundo (acaba onde o passeio começa) */
    if (!baixo) {
      const lw = Math.min(L, 3.6), prof = 1.0;
      const base = caixa(lw, prof, 0.035, chaoLargo(), 0, 0.02, 0);
      if (n >= 5) { caixa(lw + 0.1, 0.06, 0.05, mat('#2a2622', 0.5), 0, prof + 0.02, 0); }        // fiada de pedra escura a fechar o largo
      if (n >= 4) for (const s of [-1, 1]) caixa(0.1, 0.1, 0.1, luz('#ffe2a0'), s * (lw / 2 - 0.1), 0.2, 0.035);   // luzes embutidas no chão
      void base;
    }

    /* 2) alpendre / toldo por nível (só em edifícios com altura de fachada) */
    if (!baixo && H > 0.35 && !['obra', 'casas'].includes(cat)) {
      const aw = Math.min(L - 0.2, 2.6), zt = Math.max(0.3, Math.min(hPorta + 0.28, H - 0.1));
      if (n <= 1) {                       // chapas de zinco apoiadas em paus de eucalipto
        const t = caixa(aw, 1.0, 0.04, matZinco(), 0, 0.02, zt); t.rotation.x = -0.18;
        for (const s of [-1, 1]) poste(s * (aw / 2 - 0.05), 0.98, zt - 0.02, mat('#6b4f30', 1), 0.07);
      } else if (n === 2) {               // toldo às riscas na cor do negócio
        const t = caixa(aw, 0.95, 0.03, matListras(cor, '#f6f1e6', 8), 0, 0.02, zt); t.rotation.x = -0.22;
        for (const s of [-1, 1]) poste(s * (aw / 2 - 0.04), 0.9, zt - 0.05, mat('#5b4630', 0.9), 0.06);
      } else if (n === 3) {               // toldo de lona lisa com franja
        const t = caixa(aw, 0.9, 0.025, mat(cor, 0.8), 0, 0.02, zt); t.rotation.x = -0.2;
        caixa(aw, 0.05, 0.1, matListras(cor, '#ffffff', 14), 0, 0.88, zt - 0.1).rotation.x = 0;
      } else if (n === 4) {               // pala de vidro com estrutura de aço
        caixa(aw + 0.2, 1.05, 0.03, mat('#9fd0e0', 0.1, { transparent: true, opacity: 0.55, metalness: 0.2 }), 0, 0.02, zt);
        for (const s of [-1, 1]) { poste(s * (aw / 2 + 0.05), 1.0, zt, mat('#6e7a82', 0.35, { metalness: 0.7 }), 0.05); caixa(0.04, 1.0, 0.04, mat('#6e7a82', 0.35, { metalness: 0.7 }), s * (aw / 2 + 0.05), 0.02, zt - 0.03); }
      } else {                            // laje sobre colunas de pedra clara
        caixa(aw + 0.5, 1.15, 0.12, mat('#e8e2d4', 0.5), 0, 0.02, zt);
        for (const s of [-1, 1]) { caixa(0.16, 0.16, zt, mat('#efe9db', 0.45), s * (aw / 2 + 0.2), 0.95, 0); caixa(0.22, 0.22, 0.06, mat('#cfc8b6', 0.5), s * (aw / 2 + 0.2), 0.92, 0); caixa(0.22, 0.22, 0.06, mat('#cfc8b6', 0.5), s * (aw / 2 + 0.2), 0.92, zt - 0.06); }
      }
    }

    /* 3) letreiro com o nome: na parede por cima da porta nos edifícios altos; em cima do telhado, num painel sobre dois postes, nos baixos (mercados, barracas) */
    if (!baixo) {
      const alto = H >= 1.15, sw = Math.min(L - 0.3, n <= 2 ? 2.0 : 2.4), sh = n <= 1 ? 0.36 : 0.32;
      const zs = alto ? Math.min(H - sh - 0.04, Math.max(hPorta + 0.34, 0.86)) : H + 0.22;
      const m = matLetreiro(spec.nome || '', cor);
      const placa = new T.Mesh(new T.PlaneGeometry(sw, sh), m);
      placa.rotation.order = 'ZXY'; placa.rotation.set(Math.PI / 2, 0, Math.PI);           // vertical, a olhar para fora (v+), texto na vertical certa
      placa.position.set(0, alto ? 0.046 : 0.066, zs + sh / 2); fr.add(placa);
      const moldura = n <= 2 ? mat('#4a3a2a', 0.95) : n === 3 ? mat('#6c6a63', 0.7) : n === 4 ? mat('#2e3a42', 0.4, { metalness: 0.6 }) : mat('#b08d3c', 0.35, { metalness: 0.75 });
      caixa(sw + 0.08, 0.04, sh + 0.08, moldura, 0, alto ? 0.0 : 0.02, zs - 0.04);
      if (!alto) for (const sgn of [-1, 1]) poste(sgn * (sw / 2 - 0.1), 0.0, zs + 0.02 - H, moldura, 0.05).position.z = H + (zs - H) / 2;   // postes do painel, assentes no telhado
    }

    /* 4) adereços do tipo de edifício */
    const lateral = Math.min(L / 2 - 0.15, 1.9);               // até onde se pode ir ao longo da fachada
    const banca = (u, vv, cr) => {                             // banquinha de madeira com caixotes de produto
      caixa(0.75, 0.4, 0.05, mat('#7a5a3a', 1), u, vv, 0.34);
      for (const s of [-1, 1]) for (const t of [0.04, 0.32]) poste(u + s * 0.33, vv + t, 0.34, mat('#6b4f30', 1), 0.05);
      for (let i = 0; i < 3; i++) caixa(0.2, 0.3, 0.12, mat(cr[(i + Math.floor(r() * 3)) % cr.length], 0.9), u - 0.25 + i * 0.25, vv + 0.04, 0.39);
    };
    const chapeu = (u, vv, c1) => {                            // chapéu-de-sol (esplanada / mercado)
      poste(u, vv, 1.05, mat('#5b4a3a', 0.8), 0.05);
      const top = new T.Mesh(new T.ConeGeometry(0.55, 0.22, 10), mat(c1, 0.85)); top.rotation.x = Math.PI / 2; top.position.set(u, vv, 1.17); fr.add(top);
    };
    const mesa = (u, vv) => { caixa(0.5, 0.5, 0.04, mat('#d9d4c8', 0.7), u, vv - 0.25, 0.42); poste(u, vv, 0.42, mat('#555', 0.6), 0.06); for (const s of [-1, 1]) caixa(0.22, 0.22, 0.2, mat('#8a6a46', 0.9), u + s * 0.4, vv - 0.1, 0.22); };
    const vaso = (u, vv, folha = '#4f8f3a') => { caixa(0.22, 0.22, 0.2, mat(n >= 4 ? '#2d2a26' : '#9b6b45', 0.9), u - 0.11, vv - 0.11, 0); const b = new T.Mesh(new T.SphereGeometry(0.2, 8, 6), mat(folha, 0.9)); b.position.set(u, vv, 0.38); fr.add(b); };
    const bandeira = (u, vv, alt = 2.2) => {                   // mastro com a bandeira de Moçambique (verde, preto, amarelo, triângulo vermelho)
      poste(u, vv, alt, mat('#d8d8d8', 0.4, { metalness: 0.5 }), 0.04);
      // listras de cima para baixo: verde, branco, preto, branco, amarelo (cada uma com 0.07 de altura)
      ['#0a7f3f', '#ffffff', '#111111', '#ffffff', '#f3c91c'].forEach((c, i) => caixa(0.012, 0.5, 0.07, mat(c, 0.9), u, vv + 0.04, alt - 0.1 - (i + 1) * 0.07));
      caixa(0.016, 0.16, 0.35, mat('#d6212c', 0.9), u, vv + 0.04, alt - 0.45);
    };
    const faixa = (u, vv, c1) => { poste(u, vv, 1.6, mat('#4a4a4a', 0.5), 0.04); caixa(0.03, 0.34, 0.9, mat(c1, 0.8), u - 0.02, vv + 0.04, 0.6); };
    const sebe = (u0, u1, vv) => caixa(u1 - u0, 0.28, 0.32, mat('#2f6a30', 1), (u0 + u1) / 2, vv, 0);
    const banco = (u, vv) => { caixa(0.8, 0.22, 0.05, mat('#7a5a3a', 0.9), u, vv, 0.26); for (const s of [-1, 1]) caixa(0.05, 0.2, 0.26, mat('#444', 0.6), u + s * 0.32, vv + 0.01, 0); };
    const cruz = (u, z, tam, c) => { caixa(0.08, 0.08, tam, mat(c, 0.5), u, -0.04, z); caixa(tam * 0.55, 0.08, 0.08, mat(c, 0.5), u, -0.04, z + tam * 0.62); };

    if (baixo) return;   // campos, jardins e praças: sem fachada, ficam como estão

    if (cat === 'igreja') {
      cruz(0, H + (o.b.t === 'telha' ? 0.55 : 0.02), n <= 1 ? 0.5 : 0.75, n >= 4 ? '#d9b45a' : '#f4efe4');
      const torre = caixa(0.5, 0.5, 0.7 + (n >= 3 ? 0.4 : 0), mat(n <= 1 ? '#e2dccd' : '#f4efe4', 0.9), L / 2 - 0.45, -0.1, H);   // campanário no canto da fachada
      void torre;
      for (let i = 0; i < 3; i++) caixa(Math.min(L - 0.5, 2.2) - i * 0.3, 0.14, 0.09 * (3 - i), mat('#d6d0c2', 0.8), 0, i * 0.14, 0);   // degraus (cada um mais fundo para fora)
      for (const s of [-1, 1]) vaso(s * (lateral - 0.1), 0.5, n <= 2 ? '#7d9a4e' : '#4f8f3a');
      if (n <= 2) banca(-lateral + 0.1, 0.55, ['#e9dfc8', '#f7f1e1']);   // vela / lembranças à porta
    } else if (cat === 'ginasio') {
      for (const s of [-1, 1]) faixa(s * lateral, 0.25, n >= 5 ? '#14110d' : '#2dd4bf');
      caixa(Math.min(L - 0.4, 2.2), 0.04, 0.05, luz(n >= 4 ? '#2dd4bf' : '#f3c91c'), 0, 0.03, Math.min(H - 0.12, hPorta + 0.12));   // néon por cima da porta
      for (let i = 0; i < 3; i++) caixa(0.3, 0.1, 0.1, mat('#2b2b2b', 0.5, { metalness: 0.5 }), -lateral + 0.4 + i * 0.35, 0.7, 0);   // halteres encostados
    } else if (cat === 'escola') {
      for (const s of [-1, 1]) bandeira(s * (lateral - 0.1), 0.9);
      for (let i = 0; i < 3; i++) caixa(Math.min(L - 0.4, 2.4) - i * 0.25, 0.14, 0.08 * (3 - i), mat(n >= 4 ? '#e8e2d4' : '#cfc9bb', 0.7), 0, i * 0.14, 0);
      banco(-lateral + 0.4, 0.75); if (n >= 3) banco(lateral - 0.4, 0.75);
    } else if (cat === 'saude') {
      const cz = new T.Group(); fr.add(cz);
      const verde = mat(n <= 2 ? '#2f8f5b' : '#19a974', 0.6, { emissive: 0x0b3d28, emissiveIntensity: 0.4 });
      const zc = Math.min(H + 0.35, H + 0.2); const c1 = caixa(0.16, 0.05, 0.5, verde, L / 2 - 0.4, -0.03, zc), c2 = caixa(0.5, 0.05, 0.16, verde, L / 2 - 0.4, -0.03, zc + 0.17); void c1; void c2;
      banco(-lateral + 0.4, 0.8); vaso(lateral - 0.2, 0.55, '#5aa04a');
    } else if (cat === 'governo' || cat === 'hotel') {
      for (const s of [-1, 1]) bandeira(s * (lateral - 0.1), 0.9, n >= 4 ? 2.6 : 2.2);
      if (n >= 3) caixa(0.5, 0.5, 0.55, mat('#6b7078', 0.6), lateral - 0.7, 0.4, 0);                 // guarita
      if (cat === 'hotel' || n >= 4) { vaso(-lateral + 0.25, 0.6, '#3f8a45'); vaso(lateral - 0.25, 0.6, '#3f8a45'); }
      if (n >= 4) caixa(Math.min(L - 0.4, 2.2), 0.04, 0.25, mat('#8b2a2a', 0.9), 0, 0.2, 0.036);       // tapete vermelho
    } else if (cat === 'loja') {
      const prods = n <= 2 ? ['#e07a1f', '#c0392b', '#e8c547', '#2f8f5b'] : n === 3 ? ['#e0313f', '#f5b81c', '#2c6fb0'] : ['#d9d3c6', '#b8a46a'];
      if (n <= 3) { banca(-lateral, 0.6, prods); banca(lateral - 0.7, 0.6, prods); if (n <= 2) { chapeu(-lateral + 0.35, 0.5, '#e0313f'); chapeu(lateral - 0.35, 0.5, '#2c6fb0'); } }
      else { vaso(-lateral + 0.1, 0.6, '#3f8a45'); vaso(lateral - 0.1, 0.6, '#3f8a45'); if (n >= 5) { sebe(-lateral - 0.3, -lateral + 0.4, 0.95); sebe(lateral - 0.4, lateral + 0.3, 0.95); } }
      if (n <= 2) for (let i = 0; i < 3; i++) caixa(0.22, 0.22, 0.16, mat(prods[i % prods.length], 0.9), -0.4 + i * 0.4, 0.9, 0);   // caixotes no chão
    } else if (cat === 'comida') {
      const cs = n <= 2 ? ['#e0313f', '#f5b81c'] : n === 3 ? ['#2c6fb0', '#e0313f'] : ['#e8e2d4', '#c9b98a'];
      mesa(-lateral + 0.3, 0.9); mesa(lateral - 0.3, 0.9); chapeu(-lateral + 0.3, 0.7, cs[0]); chapeu(lateral - 0.3, 0.7, cs[1]);
      if (n >= 4) for (let i = 0; i < 5; i++) caixa(0.04, 0.04, 0.04, luz('#ffd9a0'), -1.1 + i * 0.55, 0.98, 0.95 + (i % 2) * 0.05);   // fio de lâmpadas
    } else if (cat === 'obra') {
      for (let i = 0; i < 6; i++) caixa(0.45, 0.04, 0.55, mat(i % 2 ? '#e8782a' : '#d6641a', 0.9), -lateral + i * 0.5, 1.05, 0);   // rede laranja de obra
      caixa(0.7, 0.5, 0.35, mat('#c9b78b', 1), -lateral + 0.1, 0.45, 0); caixa(0.4, 0.4, 0.5, mat('#8a8a8a', 0.6), lateral - 0.4, 0.45, 0);
    } else if (cat === 'noite') {
      caixa(0.04, 0.5, 0.35, luz('#e0313f'), L / 2 - 0.35, 0.02, Math.min(H - 0.3, 0.75));              // néon vermelho
      for (let i = 0; i < 3; i++) caixa(0.25 + i * 0.1, 0.03, 0.2, mat(['#6c3fa0', '#c0392b', '#2d8f8f'][i], 0.9), -lateral + i * 0.55, 0.0, 0.2 + i * 0.1);   // grafítis
    } else if (cat === 'terminal') {
      banco(-lateral + 0.3, 0.8); banco(lateral - 0.3, 0.8); poste(0, 1.0, 1.3, mat('#2b6cb0', 0.6), 0.06); caixa(0.45, 0.04, 0.3, mat('#2b6cb0', 0.6), 0, 0.97, 1.3);
      if (n <= 2) for (let i = 0; i < 3; i++) caixa(0.5, 0.04, 0.08, mat('#f3c91c', 0.7), -0.5 + i * 0.5, 1.4, 0);   // risco amarelo da fila
    } else if (cat === 'casas') {
      vaso(-lateral + 0.2, 0.6, n <= 2 ? '#8a9a4a' : '#4f8f3a'); vaso(lateral - 0.2, 0.6, n <= 2 ? '#8a9a4a' : '#4f8f3a');
    } else { banco(-lateral + 0.4, 0.8); vaso(lateral - 0.2, 0.6); }

    /* 5) desgaste (bairros pobres) ou polimento (bairros ricos) */
    if (n <= 2) {
      // manchas de ferrugem a escorrer pela parede e remendos de tinta
      for (let i = 0; i < 3; i++) { const rx = (r() - 0.5) * (L - 0.4); caixa(0.06 + r() * 0.1, 0.012, 0.3 + r() * 0.4, mat(n <= 1 ? '#8a5a3a' : '#b0aa9e', 1), rx, 0.0, Math.max(0.1, H * 0.35 - r() * 0.2)); }
      for (let i = 0; i < 2; i++) caixa(0.3 + r() * 0.3, 0.012, 0.25 + r() * 0.2, mat(['#c9b89a', '#9a7a5a', '#b8c4b0'][Math.floor(r() * 3)], 1), (r() - 0.5) * (L - 0.6), 0.0, 0.12 + r() * 0.3);
    } else if (n >= 4) {
      // sebes aparadas junto às esquinas e candeeiro de jardim — o que as casas do bairro não têm
      if (cat !== 'governo' && cat !== 'hotel') { sebe(-L / 2 + 0.05, -lateral - 0.5, 0.6); sebe(lateral + 0.5, L / 2 - 0.05, 0.6); }
      if (n >= 5) for (const s of [-1, 1]) { caixa(0.06, 0.06, 0.55, mat('#2a2622', 0.5), s * (L / 2 - 0.1), 1.0, 0); caixa(0.12, 0.12, 0.12, luz('#ffe2a0'), s * (L / 2 - 0.13), 0.97, 0.55); }
    }
  }
}
