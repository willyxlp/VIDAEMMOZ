/* ============================================================
   Vida em Moz — MODELO DA LOJA (pedido do dono, 30 nov)
   «cria modelos de roupa e um modelo de utilizador para isso»
   A personagem desenhada em vetor, em grande, só para experimentar roupa na loja e no guarda-roupa.
   Cada peça da coleção tem um desenho próprio (ap.estilo = nome da peça); sem estilo, usa-se o tipo de roupa base (ap.roupa).
   ============================================================ */
const MOD_KIND = {
  tshirt: 'tee', camisa: 'camisa', camisa_linho: 'camisa', linho: 'camisa', camisola: 'camisola', bata: 'bata', desporto: 'desporto',
  saia: 'saia', saia_pano: 'saiapano', midi: 'saiamidi', saia_lapis: 'lapis', plissada: 'plissada',
  vestido_chita: 'chita', vestido_midi: 'midi', festa: 'festa', gala: 'gala', vestido_noite: 'gala', cetim: 'cetim', kaftan: 'kaftan',
  pano: 'pano', samakaka: 'pano', pano_festa: 'pano',
  fato: 'fato', fato_verao: 'verao', fato_seda: 'seda', fato_veludo: 'veludo', alfaiate: 'alfaiate', blazer: 'blazer', blazer_seda: 'blazer', smoking: 'smoking'
};
const MOD_BASE = ['tee', 'saia', 'fato', 'festa', 'pano', 'alfaiate', 'gala'];   // ap.roupa 0..6 quando não há peça da coleção
const MOD_SUITS = new Set(['fato', 'verao', 'seda', 'veludo', 'alfaiate', 'blazer', 'smoking']);

function _mPl(ctx, pts, fill, stroke) {
  ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.4; ctx.lineJoin = 'round'; ctx.stroke(); }
}
const _mMir = pts => pts.map(([x, y]) => [-x, y]).reverse();
function _mLn(ctx, x1, y1, x2, y2, w, c) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
function _mC(ctx, x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
function _mClip(ctx, pts, fn) { ctx.save(); ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.clip(); fn(); ctx.restore(); }
// braço: ombro (±43,-258) → mão (±58,-150); f = até onde vai a manga (0..1)
const _mSh = l => [43 * l, -258], _mHd = l => [58 * l, -150];
function _mBraco(ctx, l, f, w, c) { const [sx, sy] = _mSh(l), [hx, hy] = _mHd(l); _mLn(ctx, sx, sy, sx + (hx - sx) * f, sy + (hy - sy) * f, w, c); }

function _mCalcas(ctx, c, hemY = -14, fl = 0, listra = null) {
  const e = [[-37, -192], [0, -192], [0, -146], [-4, hemY], [-26 - fl, hemY], [-36, -146]];
  _mPl(ctx, e, c); _mPl(ctx, _mMir(e), c);
  _mLn(ctx, -16, -170, -15 - fl / 2, hemY, 1.2, shade(c, -0.25)); _mLn(ctx, 16, -170, 15 + fl / 2, hemY, 1.2, shade(c, -0.25));
  if (listra) { _mLn(ctx, -35, -186, -26 - fl, hemY, 5, listra); _mLn(ctx, 35, -186, 26 + fl, hemY, 5, listra); }
}
function _mCinto(ctx, c = '#2b1d14') { ctx.fillStyle = c; ctx.fillRect(-37, -196, 74, 8); ctx.fillStyle = '#d9b04a'; ctx.fillRect(-5, -197, 10, 10); ctx.fillStyle = c; ctx.fillRect(-3, -195, 6, 6); }
const _mTorso = (ctx, c, baixo = -186) => _mPl(ctx, [[-40, -264], [-22, -269], [22, -269], [40, -264], [45, -250], [35, baixo], [-35, baixo], [-45, -250]], c);
function _mBotoes(ctx, y0, y1, n, c = '#f4efe3') { for (let i = 0; i < n; i++) _mC(ctx, 0, y0 + (y1 - y0) * i / Math.max(1, n - 1), 2.2, c); }
function _mBrilho(ctx, pts, a = 0.22) { _mClip(ctx, pts, () => { ctx.globalAlpha = a; for (let x = -90; x < 90; x += 22) _mLn(ctx, x, -270, x + 50, -20, 8, '#fff'); ctx.globalAlpha = 1; }); }

function desenhaModelo(ctx, W, H, ap, t = 0) {
  ap = ap || {};
  const pele = (typeof PELES !== 'undefined' && PELES[ap.pele ?? 3]) || '#b9835a', cab = (typeof CORES_CABELO !== 'undefined' && CORES_CABELO[ap.corCabelo ?? 0]) || '#1b120c';
  const A = ap.camisa || '#e0313f', B = ap.calca || '#2a3b55', est = ap.cabelo ?? 1;
  const acess = Array.isArray(ap.acess) ? ap.acess : [];
  const kind = MOD_KIND[ap.estilo] || MOD_BASE[ap.roupa || 0] || 'tee';
  const sombra = shade(pele, -0.18);
  ctx.save(); ctx.translate(W / 2, H - 10); ctx.scale(H / 362, H / 362);
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(0, 2, 74, 11, 0, 0, 7); ctx.fill();
  ctx.translate(0, Math.sin(t * 1.6) * 0.9);

  // cabelo por trás
  if (est === 2) _mC(ctx, 0, -312, 40, cab);
  if (est === 3) _mPl(ctx, [[-31, -318], [31, -318], [36, -246], [-36, -246]], cab);
  // pernas, pés
  const pernaPele = [[-35, -150], [-2, -150], [-6, -14], [-24, -14]];
  _mPl(ctx, pernaPele, pele); _mPl(ctx, _mMir(pernaPele), pele);
  const sapato = kind === 'gala' || kind === 'cetim' || kind === 'festa' || kind === 'midi' ? '#7a1f2c' : (MOD_SUITS.has(kind) ? '#17171b' : '#2a2320');
  for (const l of [-1, 1]) { ctx.fillStyle = sapato; ctx.beginPath(); ctx.ellipse(l * 15, -6, 17, 8.5, l * 0.12, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.ellipse(l * 15 + l * 3, -9, 8, 2.4, 0, 0, 7); ctx.fill(); }
  // tronco e pescoço (pele)
  ctx.fillStyle = pele; ctx.fillRect(-9, -286, 18, 22);
  ctx.fillStyle = sombra; ctx.fillRect(-9, -272, 18, 6);
  _mTorso(ctx, pele);
  _mBraco(ctx, -1, 1, 18, pele); _mBraco(ctx, 1, 1, 18, pele);

  let maosDepois = true;
  const mangas = (f, w, c) => { _mBraco(ctx, -1, f, w, c); _mBraco(ctx, 1, f, w, c); };
  const punhos = (f0, f1, c) => { for (const l of [-1, 1]) { const [sx, sy] = _mSh(l), [hx, hy] = _mHd(l); _mLn(ctx, sx + (hx - sx) * f0, sy + (hy - sy) * f0, sx + (hx - sx) * f1, sy + (hy - sy) * f1, 21, c); } };

  switch (kind) {
    case 'tee': {
      _mCalcas(ctx, B); _mCinto(ctx); _mTorso(ctx, A, -184); mangas(0.3, 25, A);
      ctx.strokeStyle = shade(A, -0.3); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -269, 13, 0.1, Math.PI - 0.1); ctx.stroke(); break;
    }
    case 'camisa': {
      _mCalcas(ctx, B); _mCinto(ctx); _mTorso(ctx, A, -184); mangas(0.92, 21, A); punhos(0.86, 0.94, shade(A, 0.25));
      _mPl(ctx, [[-14, -270], [0, -256], [-16, -254]], '#f6f3ea', 'rgba(0,0,0,.2)'); _mPl(ctx, [[14, -270], [0, -256], [16, -254]], '#f6f3ea', 'rgba(0,0,0,.2)');
      _mLn(ctx, 0, -256, 0, -186, 1.4, shade(A, -0.3)); _mBotoes(ctx, -248, -196, 5, shade(A, 0.5));
      ctx.strokeStyle = shade(A, -0.25); ctx.lineWidth = 1.2; ctx.strokeRect(14, -246, 16, 15); break;
    }
    case 'camisola': {
      _mCalcas(ctx, shade(B, -0.1)); _mLn(ctx, -36, -150, -28, -16, 1.2, 'rgba(255,200,90,.5)'); _mLn(ctx, 36, -150, 28, -16, 1.2, 'rgba(255,200,90,.5)');
      _mTorso(ctx, A, -176); ctx.fillStyle = shade(A, -0.22); ctx.fillRect(-36, -184, 72, 9); mangas(0.93, 23, A); punhos(0.87, 0.95, shade(A, -0.22));
      ctx.strokeStyle = shade(A, -0.22); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, -269, 12, 0.15, Math.PI - 0.15); ctx.stroke(); break;
    }
    case 'bata': {
      _mCalcas(ctx, B, -14, 3); _mPl(ctx, [[-42, -264], [-22, -269], [22, -269], [42, -264], [49, -108], [-49, -108]], A);
      ctx.fillStyle = shade(B, 0); ctx.fillRect(-49, -118, 98, 10); _mPl(ctx, [[-13, -269], [13, -269], [0, -230]], B); mangas(0.72, 25, A);
      for (let k = -2; k <= 2; k++) _mC(ctx, k * 18, -150, 3, shade(B, 0.3)); break;
    }
    case 'desporto': {
      _mCalcas(ctx, B, -14, 0, shade(B, 0.55)); _mTorso(ctx, A, -176); ctx.fillStyle = shade(A, -0.2); ctx.fillRect(-36, -182, 72, 8);
      mangas(0.93, 22, A); for (const l of [-1, 1]) { const [sx, sy] = _mSh(l), [hx, hy] = _mHd(l); _mLn(ctx, sx + l * 9, sy + 6, hx + l * 9, hy - 6, 4, shade(B, 0.55)); }
      punhos(0.87, 0.95, shade(A, -0.25)); _mLn(ctx, 0, -266, 0, -178, 2.4, '#e8e8e8'); _mPl(ctx, [[-13, -272], [-3, -262], [-3, -252], [-16, -258]], shade(A, -0.15)); _mPl(ctx, [[13, -272], [3, -262], [3, -252], [16, -258]], shade(A, -0.15)); break;
    }
    case 'saia': case 'saiamidi': case 'lapis': case 'plissada': case 'saiapano': {
      const hem = kind === 'saia' ? -96 : kind === 'lapis' ? -84 : -60;
      const pts = kind === 'lapis' ? [[-35, -192], [35, -192], [30, hem], [-30, hem]] : [[-34, -192], [34, -192], [kind === 'saia' ? 48 : 54, hem], [kind === 'saia' ? -48 : -54, hem]];
      _mPl(ctx, pts, B);
      if (kind === 'plissada') _mClip(ctx, pts, () => { for (let x = -60; x <= 60; x += 7) _mLn(ctx, x * 0.6, -192, x, hem, 1.6, x % 14 === 0 ? 'rgba(255,255,255,.28)' : 'rgba(0,0,0,.22)'); });
      if (kind === 'lapis') _mLn(ctx, 10, hem, 18, hem - 40, 1.6, 'rgba(0,0,0,.3)');
      if (kind === 'saiapano') { _mClip(ctx, pts, () => { for (let k = 0; k < 6; k++) _mLn(ctx, -50, -180 + k * 22, 50, -150 + k * 22, 5, A); }); _mC(ctx, 26, -176, 7, shade(B, -0.3)); _mPl(ctx, [[26, -172], [38, -140], [30, -138]], shade(B, -0.3)); }
      ctx.fillStyle = shade(B, -0.3); ctx.fillRect(-35, -196, 70, 8);
      _mTorso(ctx, A, -188); mangas(0.22, 22, A); _mPl(ctx, [[-14, -269], [14, -269], [0, -242]], pele); break;
    }
    case 'chita': case 'midi': {
      const hem = kind === 'chita' ? -84 : -52, pts = [[-40, -264], [-22, -269], [22, -269], [40, -264], [44, -250], [33, -190], [kind === 'chita' ? 46 : 62, hem], [kind === 'chita' ? -46 : -62, hem], [-33, -190], [-44, -250]];
      _mPl(ctx, pts, A); mangas(0.22, 23, A);
      if (kind === 'chita') _mClip(ctx, pts, () => { for (let y = -250; y < -80; y += 20) for (let x = -50 + ((y / 20) & 1) * 10; x < 55; x += 20) { _mC(ctx, x, y, 4.2, B); _mC(ctx, x + 1.4, y - 1.4, 1.5, shade(B, 0.5)); } });
      else { ctx.fillStyle = B; ctx.fillRect(-35, -200, 70, 11); _mClip(ctx, pts, () => { for (let k = -3; k <= 3; k++) _mLn(ctx, k * 10, -189, k * 20, hem, 1.4, 'rgba(0,0,0,.18)'); }); }
      ctx.strokeStyle = shade(A, -0.25); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -269, 14, 0.1, Math.PI - 0.1); ctx.stroke(); break;
    }
    case 'festa': {
      const pts = [[-38, -252], [-20, -258], [0, -250], [20, -258], [38, -252], [33, -192], [70, -66], [-70, -66], [-33, -192]];
      _mPl(ctx, pts, A); _mClip(ctx, pts, () => { for (let k = 0; k < 14; k++) { const x = -60 + (k * 37) % 120, y = -240 + (k * 53) % 170; _mC(ctx, x, y, 1.8, 'rgba(255,255,255,.7)'); } for (let k = -4; k <= 4; k++) _mLn(ctx, k * 8, -190, k * 17, -66, 1.5, 'rgba(0,0,0,.16)'); });
      ctx.fillStyle = B; ctx.fillRect(-35, -202, 70, 12); _mPl(ctx, [[0, -196], [18, -208], [18, -184]], B); _mPl(ctx, [[0, -196], [-18, -208], [-18, -184]], B); _mC(ctx, 0, -196, 4, shade(B, 0.3)); break;
    }
    case 'gala': case 'cetim': {
      const cetim = kind === 'cetim', hem = cetim ? -24 : -8;
      const pts = [[-34, -252], [-22, -262], [0, cetim ? -240 : -252], [22, -262], [34, -252], [31, -192], [cetim ? 54 : 66, hem], [cetim ? -54 : -66, hem], [-31, -192]];
      _mPl(ctx, pts, A);
      _mLn(ctx, -24, -268, -28, -250, 8, A); _mLn(ctx, 24, -268, 28, -250, 8, A);
      _mClip(ctx, pts, () => { for (let k = -4; k <= 4; k++) _mLn(ctx, k * 7, -190, k * 15, hem, 1.6, 'rgba(0,0,0,.2)'); });
      if (cetim) _mBrilho(ctx, pts, 0.26);
      if (!cetim) { _mPl(ctx, [[24, -150], [66, hem], [34, hem]], pele); _mPl(ctx, [[24, -150], [28, -150], [38, hem]], shade(A, -0.2)); _mLn(ctx, -66, hem, 66, hem, 3, '#d9b04a'); ctx.fillStyle = B; ctx.fillRect(-33, -202, 66, 10); _mC(ctx, 0, -197, 5, '#d9b04a'); }
      else { ctx.fillStyle = B; ctx.fillRect(-32, -200, 64, 5); _mPl(ctx, [[-14, -250], [14, -250], [0, -226]], pele); }
      break;
    }
    case 'kaftan': {
      maosDepois = false;
      for (const l of [-1, 1]) _mC(ctx, 58 * l, -150, 8, pele);
      _mPl(ctx, [[-40, -264], [-22, -269], [22, -269], [40, -264], [70, -26], [-70, -26]], A);
      for (const l of [-1, 1]) _mPl(ctx, [[40 * l, -264], [48 * l, -250], [92 * l, -150], [74 * l, -128], [36 * l, -200]], shade(A, -0.06), 'rgba(0,0,0,.18)');
      _mPl(ctx, [[-13, -269], [13, -269], [0, -224]], pele); _mLn(ctx, 0, -230, 0, -26, 10, B);
      for (let y = -210; y < -40; y += 22) _mC(ctx, 0, y, 2.6, '#f2c84b');
      _mLn(ctx, -13, -269, 0, -224, 3, '#f2c84b'); _mLn(ctx, 13, -269, 0, -224, 3, '#f2c84b'); _mLn(ctx, -70, -26, 70, -26, 4, '#f2c84b');
      _mClip(ctx, [[-40, -264], [40, -264], [70, -26], [-70, -26]], () => { _mLn(ctx, -70, -150, 70, -150, 2, 'rgba(242,200,75,.6)'); }); break;
    }
    case 'pano': {
      const pts = [[-38, -248], [38, -248], [34, -190], [45, -40], [-45, -40], [-34, -190]];
      _mPl(ctx, pts, A);
      _mClip(ctx, pts, () => { for (let k = 0; k < 9; k++) _mLn(ctx, -60, -250 + k * 26, 60, -226 + k * 26, 8, B); for (let y = -236; y < -40; y += 24) for (let x = -44 + ((y / 24) & 1) * 14; x < 50; x += 28) { _mC(ctx, x, y, 6, '#f2c84b'); _mC(ctx, x, y, 2.6, A); } });
      ctx.fillStyle = shade(A, -0.3); ctx.fillRect(-38, -250, 76, 5);
      _mC(ctx, -22, -236, 8, B); _mPl(ctx, [[-26, -230], [-34, -196], [-24, -194]], B); _mPl(ctx, [[-20, -230], [-10, -200], [-4, -206]], B); break;
    }
    default: {   // fatos e blazers
      const calcasSuit = (kind === 'blazer') ? B : A;
      _mCalcas(ctx, calcasSuit); _mCinto(ctx, '#17171b');
      const jaq = [[-45, -264], [-22, -269], [22, -269], [45, -264], [48, -250], [42, -150], [-42, -150], [-48, -250]];
      _mPl(ctx, jaq, A);
      if (kind === 'veludo') _mClip(ctx, jaq, () => { for (let x = -50; x < 50; x += 4) _mLn(ctx, x, -270, x, -150, 1, 'rgba(0,0,0,.14)'); });
      if (kind === 'seda') _mBrilho(ctx, jaq, 0.2);
      mangas(0.95, 22, A); punhos(0.9, 0.96, '#f6f3ea');
      const aberto = kind === 'verao';
      _mPl(ctx, [[-14, -269], [14, -269], [0, aberto ? -226 : -190]], '#f6f3ea');
      const lapela = kind === 'smoking' ? shade(A, 0.28) : shade(A, -0.2);
      _mPl(ctx, [[-15, -269], [-34, -258], [-12, -204], [-3, -232]], lapela, 'rgba(0,0,0,.25)'); _mPl(ctx, [[15, -269], [34, -258], [12, -204], [3, -232]], lapela, 'rgba(0,0,0,.25)');
      if (kind === 'smoking') { _mPl(ctx, [[0, -262], [-17, -272], [-17, -252]], '#101014'); _mPl(ctx, [[0, -262], [17, -272], [17, -252]], '#101014'); _mC(ctx, 0, -262, 3.4, '#1d1d22'); }
      else if (!aberto) { _mPl(ctx, [[-4, -266], [4, -266], [3, -258], [-3, -258]], B); _mPl(ctx, [[-5, -258], [5, -258], [9, -204], [0, -194], [-9, -204]], B); _mLn(ctx, 0, -256, 0, -198, 1.2, 'rgba(255,255,255,.3)'); }
      if (kind === 'alfaiate') { _mBotoes(ctx, -214, -166, 3, '#d9b04a'); for (let i = 0; i < 3; i++) _mC(ctx, 16, -214 + i * 24, 2.4, '#d9b04a'); _mLn(ctx, 12, -234, 12, -150, 1.2, 'rgba(0,0,0,.25)'); }
      else _mBotoes(ctx, -200, -170, 2, shade(A, -0.4));
      _mPl(ctx, [[-33, -238], [-21, -238], [-22, -231], [-31, -231]], kind === 'smoking' ? '#f6f3ea' : B);
      _mLn(ctx, 0, -190, 0, -150, 1.2, 'rgba(0,0,0,.3)');
    }
  }
  if (maosDepois) for (const l of [-1, 1]) { const [hx, hy] = _mHd(l); _mC(ctx, hx, hy + 2, 8.5, pele); }

  // cabeça
  ctx.fillStyle = pele; ctx.beginPath(); ctx.ellipse(0, -300, 25, 29, 0, 0, 7); ctx.fill();
  _mC(ctx, -25, -298, 5.5, pele); _mC(ctx, 25, -298, 5.5, pele); _mC(ctx, -25, -298, 2.4, sombra); _mC(ctx, 25, -298, 2.4, sombra);
  // cabelo à frente
  ctx.fillStyle = cab;
  if (est === 0) { ctx.beginPath(); ctx.ellipse(0, -314, 26, 17, 0, Math.PI * 1.03, Math.PI * 1.97); ctx.fill(); }
  if (est === 1 || est === 3 || est === 4 || est === 5) { ctx.beginPath(); ctx.ellipse(0, -312, 27, 21, 0, Math.PI * 1.0, Math.PI * 2); ctx.fill(); ctx.fillRect(-27, -306, 7, 14); ctx.fillRect(20, -306, 7, 14); }
  if (est === 2) { ctx.beginPath(); ctx.ellipse(0, -314, 27, 15, 0, Math.PI * 1.02, Math.PI * 1.98); ctx.fill(); }
  if (est === 4) _mC(ctx, 0, -337, 12, cab);
  if (est === 5) { ctx.beginPath(); ctx.ellipse(7, -337, 22, 13, -0.2, 0, 7); ctx.fill(); }
  // rosto
  const pisca = (t % 4.2) < 0.12 ? 0.15 : 1;
  for (const l of [-1, 1]) {
    ctx.fillStyle = '#fbfbf8'; ctx.beginPath(); ctx.ellipse(l * 10.5, -301, 5.8, 3.9 * pisca, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#2a1a10'; ctx.beginPath(); ctx.ellipse(l * 10.5, -301, 2.9, 3 * pisca, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; _mC(ctx, l * 10.5 - 1, -302.3, 0.9, '#fff');
    _mLn(ctx, l * 16, -310, l * 5.5, -310.6 + (l > 0 ? -0.6 : 0), 2.2, shade(cab, -0.1));
  }
  ctx.strokeStyle = sombra; ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-2, -300); ctx.quadraticCurveTo(-5, -291, 0, -289); ctx.quadraticCurveTo(4, -289, 3, -292); ctx.stroke();
  ctx.strokeStyle = '#9b3a35'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-8, -281); ctx.quadraticCurveTo(0, -275, 8, -281); ctx.stroke();
  ctx.fillStyle = 'rgba(214,90,80,.14)'; ctx.beginPath(); ctx.ellipse(-16, -288, 6, 4, 0, 0, 7); ctx.ellipse(16, -288, 6, 4, 0, 0, 7); ctx.fill();

  // acessórios
  if (acess.includes('colar')) { ctx.strokeStyle = '#f2c84b'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-14, -272); ctx.quadraticCurveTo(0, -246, 14, -272); ctx.stroke(); _mC(ctx, 0, -252, 3.4, '#f2c84b'); }
  if (acess.includes('corrente_ouro')) { ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-16, -272); ctx.quadraticCurveTo(0, -236, 16, -272); ctx.stroke(); _mC(ctx, 0, -240, 8, '#ffe48a'); _mC(ctx, 0, -240, 3.4, '#fff6c9'); }
  if (acess.includes('colar_diamante')) { ctx.strokeStyle = '#e9eef4'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-15, -272); ctx.quadraticCurveTo(0, -240, 15, -272); ctx.stroke(); _mPl(ctx, [[0, -250], [6, -243], [0, -233], [-6, -243]], '#cff2ff', '#fff'); }
  if (acess.includes('relogio')) { const [hx, hy] = _mHd(1); ctx.save(); ctx.translate(hx - 3, hy - 14); ctx.rotate(-0.12); ctx.fillStyle = '#f2c84b'; ctx.fillRect(-9, -3, 18, 7); ctx.fillStyle = '#fff6d6'; _mC(ctx, 0, 0.5, 3.4, '#fff6d6'); ctx.restore(); }
  if (acess.includes('relogio_diamante')) { const [hx, hy] = _mHd(1); ctx.save(); ctx.translate(hx - 3, hy - 14); ctx.rotate(-0.12); ctx.fillStyle = '#dfe6ee'; ctx.fillRect(-9, -3.5, 18, 8); _mC(ctx, 0, 0.5, 4.4, '#cff2ff'); _mC(ctx, -6, -1, 1.2, '#fff'); _mC(ctx, 6, 2, 1.2, '#fff'); ctx.restore(); }
  if (acess.includes('anel_diamante')) { const [hx, hy] = _mHd(-1); ctx.fillStyle = '#e9eef4'; ctx.fillRect(hx - 4, hy + 6, 8, 3); _mPl(ctx, [[hx, hy + 1], [hx + 3.6, hy + 5], [hx, hy + 8], [hx - 3.6, hy + 5]], '#cff2ff', '#fff'); }
  if (acess.includes('brincos')) { _mC(ctx, -25, -285, 3.6, '#f2c84b'); _mC(ctx, 25, -285, 3.6, '#f2c84b'); }
  if (acess.includes('brincos_ouro')) { ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 2.4; for (const l of [-1, 1]) { ctx.beginPath(); ctx.arc(l * 25, -280, 7.5, 0, 7); ctx.stroke(); } }
  if (acess.includes('oculos')) { ctx.fillStyle = '#111'; for (const l of [-1, 1]) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(l * 11 - 9, -307, 18, 12, 4) : ctx.rect(l * 11 - 9, -307, 18, 12); ctx.fill(); } _mLn(ctx, -3, -302, 3, -302, 2.2, '#111'); _mLn(ctx, -20, -303, -25, -300, 2, '#111'); _mLn(ctx, 20, -303, 25, -300, 2, '#111'); ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(-18, -305, 6, 2.4); ctx.fillRect(4, -305, 6, 2.4); }
  if (acess.includes('oculos_ouro')) { for (const l of [-1, 1]) { ctx.fillStyle = 'rgba(30,24,16,.88)'; ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.ellipse(l * 11, -301, 9.5, 7.5, 0, 0, 7); ctx.fill(); ctx.stroke(); } _mLn(ctx, -2, -303, 2, -303, 2.4, '#ffd34d'); _mLn(ctx, -20, -303, -26, -300, 2.2, '#ffd34d'); _mLn(ctx, 20, -303, 26, -300, 2.2, '#ffd34d'); }
  if (acess.includes('auscultadores')) { ctx.strokeStyle = '#1d1d1d'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, -302, 31, Math.PI * 1.04, Math.PI * 1.96); ctx.stroke(); ctx.fillStyle = '#e0313f'; for (const l of [-1, 1]) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(l * 29 - 6, -312, 12, 22, 5) : ctx.rect(l * 29 - 6, -312, 12, 22); ctx.fill(); } }
  if (acess.includes('chapeu')) { ctx.fillStyle = '#d9b26a'; ctx.beginPath(); ctx.ellipse(0, -322, 46, 10, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#e7c886'; ctx.beginPath(); ctx.ellipse(0, -328, 26, 18, 0, Math.PI, 0); ctx.rect(-26, -330, 52, 8); ctx.fill(); ctx.fillStyle = '#7a4b2a'; ctx.fillRect(-26, -332, 52, 6); ctx.fillStyle = '#d9b26a'; ctx.beginPath(); ctx.ellipse(0, -322, 46, 10, 0, 0, Math.PI); ctx.fill(); }
  if (acess.includes('coroa')) { const cy = -330 - (est === 4 ? 10 : 0); _mPl(ctx, [[-22, cy + 12], [-24, cy - 10], [-12, cy + 2], [0, cy - 16], [12, cy + 2], [24, cy - 10], [22, cy + 12]], '#ffd34d', '#b8860b'); _mC(ctx, 0, cy + 3, 3.6, '#e0313f'); _mC(ctx, -14, cy + 6, 2.4, '#3aa0ff'); _mC(ctx, 14, cy + 6, 2.4, '#3aa0ff'); }
  ctx.restore();
}

// animação leve (respirar, piscar) enquanto o ecrã da loja existir
function modeloAnimar(c, ap) {
  c._ap = ap;
  if (c._anim) return; c._anim = true;
  const f = () => {
    if (!c.isConnected) { c._anim = false; return; }
    const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
    try { desenhaModelo(g, c.width, c.height, c._ap, performance.now() / 1000); } catch (e) { console.warn('modelo', e); return; }
    requestAnimationFrame(f);
  };
  f();
}
