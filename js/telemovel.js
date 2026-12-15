/* ============================================================
   Vida em Moz — O TELEMÓVEL
   Um telemóvel a sério: ecrã inicial com apps, widgets,
   notificações, dock; cada app abre em ecrã inteiro.
   ============================================================ */
let telAberto = false;
const APPS = [
  { id: 'objetivos', ic: 'objetivos', tom: 'g', n: 'Objetivos', e: '⭐', c: ['#6fe3c1', '#14907a'] },
  { id: 'muxima', ic: 'muxima', tom: 'r', n: 'Mbilu', e: '💛', c: ['#ff9ad5', '#a03fd0'] },
  { id: 'jornal', ic: 'jornal', tom: 'k', n: 'Jornal', e: '📰', c: ['#efe6cf', '#7a6a48'] },
  { id: 'eu', ic: 'eu', tom: 'k', n: 'Perfil', e: '👤', c: ['#6f8cff', '#3b4fb0'] },
  { id: 'social', ic: 'social', tom: 'r', n: 'Social', e: '💞', c: ['#ff7aa8', '#c7306b'] },
  { id: 'familia', ic: 'familia', tom: 'k', n: 'Família', e: '👶', c: ['#ffc07a', '#e0712d'] },
  { id: 'saude', ic: 'saude', tom: 'r', n: 'Saúde', e: '🏥', c: ['#8fe6d0', '#1f9a85'] },
  { id: 'mensagens', ic: 'mensagens', tom: 'k', n: 'Mensagens', e: '💬', c: ['#7be08a', '#25a244'] },
  { id: 'justica', ic: 'justica', tom: 'k', n: 'Justiça', e: '⚖️', c: ['#8fa7c9', '#2b3f63'] },
  { id: 'governo', ic: 'governo', tom: 'k', n: 'Governo', e: '🏛️', c: ['#7fd09f', '#1f6b46'] },
  { id: 'grupos', ic: 'grupos', tom: 'k', n: 'Grupos', e: '🤝', c: ['#7ed39a', '#2f8f5b'] },
  { id: 'empregados', ic: 'casa', tom: 'k', n: 'Empregados', e: '🧹', c: ['#b5e3c4', '#2f8f5b'] },
  { id: 'dinheiro', ic: 'mola', tom: 'g', n: 'Ganhar dinheiro', e: '💰', c: ['#8fe5b0', '#1d8a57'] },   // 0gj (10 nov): como ganhar dinheiro
  { id: 'universidade', ic: 'capelo', tom: 'k', n: 'Universidade', e: '🎓', c: ['#8fb3ff', '#2b4fa8'] },
  { id: 'vagas', ic: 'vagas', tom: 'r', n: 'Vagas', e: '💼', c: ['#9aa0b5', '#4d5266'] },
  { id: 'empresas', ic: 'empresas', tom: 'k', n: 'Empresas', e: '🏢', c: ['#7387a3', '#2a3b55'] },
  { id: 'banco', ic: 'banco', tom: 'k', n: 'Banco', e: '🏦', c: ['#4fd0e0', '#16768a'] },
  { id: 'dolares', ic: 'dolares', tom: 'k', n: 'Câmbio', e: '💵', c: ['#8fe07b', '#2f8f3a'] },
  { id: 'mola', ic: 'mola', tom: 'g', n: 'Transferir', e: '💸', c: ['#6fdccf', '#13867c'] },
  { id: 'imoveis', ic: 'imoveis', tom: 'k', n: 'Imóveis', e: '🏘️', c: ['#d9ab7b', '#8a5a2b'] },
  { id: 'loja', ic: 'loja', tom: 'g', n: 'Loja', e: '🛒', c: ['#ffb07a', '#d9682b'] },
  { id: 'ouro', ic: 'ouro', tom: 'g', n: 'Rubi', e: '💎', c: ['#ffe27a', '#c9962a'] },
  { id: 'radio', ic: 'radio', tom: 'k', n: 'Rádio', e: '📻', c: ['#c08cff', '#3b1f4a'] },
  { id: 'lavras', ic: 'lavras', tom: 'k', n: 'Machambas', e: '🌱', c: ['#b0dc6b', '#4f8a2a'] },
  { id: 'sorte', ic: 'sorte', tom: 'k', n: 'Sorte', e: '🎲', c: ['#c08cff', '#6a2fc0'] },
  { id: 'ranking', ic: 'ranking', tom: 'g', n: 'Ricos', e: '🏆', c: ['#ffc58a', '#d9772b'] },
  { id: 'tempo', ic: 'tempo', tom: 'k', n: 'Tempo', e: '⛅', c: ['#9fdcff', '#3a8fd0'] },
  { id: 'noticias', ic: 'noticias', tom: 'r', n: 'Notificações', e: '🔔', c: ['#7fc4ff', '#2f6bd0'] },
  { id: 'canal', ic: 'megafone', tom: 'r', n: 'Canal', e: '📢', c: ['#ffb98a', '#d9622b'] },   // 0cl (3 nov): publicações da equipa
  { id: 'ajuda', ic: 'ajuda', tom: 'k', n: 'Ajuda', e: '❓', c: ['#b5b5b5', '#5a5a5a'] },
  { id: 'admin', ic: 'admin', tom: 'k', n: 'Admin', e: '🛡️', c: ['#7a8599', '#2e3647'], admin: true },
];
/* ---- Telemóvel v2 (brief 30 nov): apps agrupadas em abas ----
   Cada grupo abre a 1.ª aba; cada aba é uma «sub» que já existe em abrirTelemovel(). Dock: Mensagens · Mbilu · Carteira · Social. */
const GRUPOS = {
  mensagens: { n: 'Mensagens', ic: 'mensagens', tom: 'k', e: '💬', c: ['#7be08a', '#25a244'], tabs: [['mensagens', 'Conversas'], ['grupos', 'Grupos'], ['canal', 'Canais']] },
  carteira: { n: 'Carteira', ic: 'carteira', tom: 'g', e: '🏦', c: ['#4fd0e0', '#16768a'], tabs: [['banco', 'Saldo'], ['mola', 'Enviar'], ['dolares', 'Câmbio'], ['ouro', 'Rubi']] },
  eu: { n: 'Perfil', ic: 'eu', tom: 'k', e: '👤', c: ['#6f8cff', '#3b4fb0'], tabs: [['eu', 'Perfil'], ['familia', 'Família'], ['ranking', 'Ricos']] },
  jornal: { n: 'Jornal', ic: 'jornal', tom: 'k', e: '📰', c: ['#efe6cf', '#7a6a48'], tabs: [['jornal', 'Hoje']] },
  trabalho: { n: 'Trabalho', ic: 'vagas', tom: 'r', e: '💼', c: ['#9aa0b5', '#4d5266'], tabs: [['vagas', 'Vagas'], ['dinheiro', 'Guia'], ['universidade', 'Estudos']] },
  negocios: { n: 'Negócios', ic: 'empresas', tom: 'k', e: '🏢', c: ['#7387a3', '#2a3b55'], tabs: [['empresas', 'Empresas'], ['lavras', 'Machambas']] },
  casa: { n: 'Casa', ic: 'imoveis', tom: 'k', e: '🏘️', c: ['#d9ab7b', '#8a5a2b'], tabs: [['imoveis', 'Imóveis'], ['empregados', 'Empregados']] },
  saude: { n: 'Saúde', ic: 'saude', tom: 'r', e: '🏥', c: ['#8fe6d0', '#1f9a85'], tabs: [['saude', 'Estado']] },
  governo: { n: 'Governo', ic: 'governo', tom: 'k', e: '🏛️', c: ['#7fd09f', '#1f6b46'], tabs: [['governo', 'Local'], ['justica', 'Justiça'], ['eleicoes', 'Eleições']] },
  lazer: { n: 'Lazer', ic: 'sorte', tom: 'k', e: '🎲', c: ['#c08cff', '#6a2fc0'], tabs: [['radio', 'Rádio'], ['sorte', 'Sorte'], ['apostas', 'Apostas']] },
  loja: { n: 'Loja', ic: 'loja', tom: 'g', e: '🛒', c: ['#ffb07a', '#d9682b'], tabs: [['loja', 'Loja'], ['telemoveis', 'Telemóveis']] },
  definicoes: { n: 'Definições', ic: 'definicoes', tom: 'k', e: '⚙️', c: ['#b5b5b5', '#5a5a5a'], tabs: [['conta', 'Conta'], ['aparencia', 'Aparência'], ['sons', 'Sons'], ['ajuda', 'Ajuda']] },
};
const SUB_GRUPO = {}; for (const [g, d] of Object.entries(GRUPOS)) for (const [sub] of d.tabs) SUB_GRUPO[sub] = g;
// ícones do ecrã inicial: grupos + apps soltas (mesmos objetos de APPS para as apps soltas)
const HOME_IDS = ['eu', 'objetivos', 'noticias', 'jornal', 'trabalho', 'negocios', 'casa', 'loja', 'saude', 'governo', 'lazer', 'definicoes', 'admin'];
const DOCK = ['mensagens', 'muxima', 'carteira', 'social'];
const appHome = id => GRUPOS[id] ? { id, ...GRUPOS[id] } : APPS.find(a => a.id === id);

const horaTexto = () => new Date(Date.now() + 7200e3).toISOString().slice(11, 16);   // Maputo = UTC+2
const dataTexto = () => { try { const t = new Date().toLocaleDateString(typeof lingua !== 'undefined' && lingua !== 'pt' ? lingua : 'pt-MZ', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Maputo' }); return t.charAt(0).toUpperCase() + t.slice(1); } catch { return ''; } };
function naoLidas() { const l = ls.get('vel_lido_' + uid) || ''; return (eventos || []).filter(e => e.criado_em > l).length; }
function marcarLidas() { ls.set('vel_lido_' + uid, new Date().toISOString()); atualizarPontoTel(); }
function atualizarPontoTel() {
  const d = $('#telDot'); if (!d) return;
  const v = x => typeof x === 'number' ? x : x ? 1 : 0;
  const n = (pedidosPendentes.length || 0) + v(typeof dmNaoLidas !== 'undefined' ? dmNaoLidas : 0) + v(naoLidas()) + v(typeof canalNaoLidos === 'function' ? canalNaoLidos() : 0) + v(typeof smsNovas !== 'undefined' ? smsNovas : 0) + (window.tiaPonto | 0) + (J?.detencao ? 1 : 0) + v(typeof premiosPorRecolher === 'function' ? premiosPorRecolher() : 0);
  d.textContent = n > 9 ? '9+' : n ? String(n) : ''; d.classList.toggle('hide', !n);
}

// Q11 (15 dez): tocar na bolinha do «Telemóvel» mostra o que está pendente e leva direto a cada app
function listaPendentes() {
  const l = [], add = (n, txt, app, e) => { if (n > 0) l.push({ n, txt, app, e }); };
  add(pedidosPendentes.length, 'pedidos de amizade', 'social', '💞');
  add((typeof dmNaoLidas === 'number' ? dmNaoLidas : 0) + (smsNovas || 0), 'mensagens novas', 'mensagens', '💬');
  add(window.tiaPonto | 0, 'novidade da Tia Dina', 'mensagens', '👵');
  add(typeof canalNaoLidos === 'function' ? canalNaoLidos() : 0, 'no canal do bairro', 'canal', '📢');
  add(naoLidas(), 'notificações', 'noticias', '🔔');
  add(typeof premiosPorRecolher === 'function' ? premiosPorRecolher() : 0, 'prémios por recolher', 'objetivos', '⭐');
  if (J?.detencao) l.push({ n: 1, txt: 'detenção a tratar', app: 'justica', e: '🚔' });
  return l;
}
function pendentesTelemovel() {
  const l = listaPendentes();
  const el = sheet(`<h3>${esc(tr('O que está pendente'))}</h3>` + (l.length
    ? `<div class="list">${l.map(x => `<button class="row" data-pend="${x.app}" style="text-align:left;width:100%"><span class="e">${x.e}</span><div class="t"><b>${x.n} ${esc(tr(x.txt))}</b></div><span class="dest-preco">›</span></button>`).join('')}</div>`
    : `<p class="m">${esc(tr('Está tudo em dia, vizinho.'))}</p>`));
  el.querySelectorAll('[data-pend]').forEach(b => b.onclick = () => { fecharSheets(); abrirTelemovel(b.dataset.pend); });
}
function garantirTelefone() {
  let v = document.getElementById('telVeil');
  if (!v) {
    v = document.createElement('div'); v.id = 'telVeil';
    v.innerHTML = `<div id="telefone"><div class="ilha"></div><div class="tela">
      <div class="ecra"></div>
      <div class="barra"><span id="telHora"></span><span class="dir">▂▄▆ 4G&nbsp; <span id="telBat"></span></span></div>
      <button class="homebar" aria-label="Ecrã inicial"><span class="hbTxt"></span></button></div></div>`;
    v.addEventListener('click', e => { if (e.target === v) fecharTelemovel(); });
    v.querySelector('.homebar').onclick = () => (telSub ? abrirTelemovel() : fecharTelemovel());
    document.body.appendChild(v); telAberto = true; document.body.classList.add('com-tel');
    if (typeof empurrarHist === 'function' && history.state?.vel !== 'tel') empurrarHist('tel');
  }
  v.querySelector('#telefone').dataset.modelo = typeof melhorTelemovel === 'function' ? melhorTelemovel() : '';
  atualizarBarraTel();
  if (typeof aplicarCascaTel === 'function') aplicarCascaTel();
  return v;
}
function fecharTelemovel(viaHistorico) {
  window._prever = 0;   // sair do pré-ver
  const estava = !!document.getElementById('telVeil');
  document.getElementById('telVeil')?.remove(); telAberto = false; telSub = null; document.body.classList.remove('com-tel');
  if (estava && !viaHistorico && typeof recuarHist === 'function') recuarHist('tel');
}
function atualizarBarraTel() {
  const h = document.getElementById('telHora'); if (!h || !J) return;
  h.textContent = horaTexto();
  const b = Math.round(Math.max(0, Math.min(100, J.energia)));
  if (typeof aplicarCascaTel === 'function') aplicarCascaTel();
  document.getElementById('telBat').innerHTML = `<span class="bat"><i style="width:${b}%;background:${b <= 20 ? '#ff3b30' : '#fff'}"></i></span>${b}%`;
}
setInterval(() => { if (telAberto) { atualizarBarraTel(); const w = document.querySelector('.widget .hora'); if (w) w.textContent = horaTexto(); } }, 15000);

function iconeApp(a) {
  const n = a.id === 'social' ? pedidosPendentes.length : a.id === 'noticias' ? naoLidas() : a.id === 'canal' ? (typeof canalNaoLidos === 'function' ? canalNaoLidos() : 0) : a.id === 'mensagens' ? (smsNovas || 0) + (typeof dmNaoLidas !== 'undefined' ? dmNaoLidas : 0) + (window.tiaPonto | 0) : (a.id === 'justica' || a.id === 'governo') ? (J.detencao ? 1 : 0) : a.id === 'objetivos' ? premiosPorRecolher() : 0;
  return `<button class="icapp" data-app="${a.id}"><span class="ic tom-${a.tom || 'k'}"${estiloMosaico(a)}>${emojiMosaico(a)}${icone(a.ic || 'ajuda', 28)}${n ? `<i class="badge">${n > 9 ? '9+' : n}</i>` : ''}</span><span class="nm">${a.n}</span></button>`;
}
// telemóvel C11: mosaico colorido com emoji (as cores vêm de a.c; o CSS esconde o emoji se o C11 estiver desligado)
const estiloMosaico = a => a && a.c ? ` style="--c1:${a.c[0]};--c2:${a.c[1]}"` : '';
const emojiMosaico = a => (a && typeof svgApp === 'function' ? svgApp(a.id) : '');   // símbolo desenhado à medida (js/icones_app.js)
// LL43 · quantas pessoas jogaram hoje (o servidor só dá o número; atualiza a cada 5 min)
let jogamHoje = null, jogamHojeEm = 0;
function textoJogamHoje() { return jogamHoje == null ? '' : `${jogamHoje.toLocaleString(lingua === 'pt' ? 'pt-PT' : lingua)} ${tr(jogamHoje === 1 ? 'pessoa a jogar agora' : 'pessoas a jogar agora')}`; }
async function carregarJogamHoje() {
  if (Date.now() - jogamHojeEm < 60e3 && jogamHoje != null) return jogamHoje;
  const ph = typeof pre === 'function' ? pre('jogam_hoje') : null;   // 9 nov: vem no arranque()
  const pb = ph?.v != null ? null : await publico();   // 9 nov: /api/publico (guardado na Vercel)
  const { data, error } = ph?.v != null ? { data: ph.v, error: null } : pb?.hoje != null ? { data: pb.hoje, error: null } : await sb.rpc('jogadores_hoje'); if (error) return null;
  jogamHoje = data; jogamHojeEm = Date.now();
  const el = document.getElementById('wJogamHoje'); if (el) el.textContent = textoJogamHoje();
  return jogamHoje;
}
// 3 dez: cartão «Agora» no ecrã inicial — o que fazer a seguir + energia, humor e stress
function agoraInfo() {
  const sms = typeof smsNovas !== 'undefined' ? smsNovas : 0, dm = typeof dmNaoLidas !== 'undefined' ? dmNaoLidas : 0;
  if (sms > 0) return { e: '✉️', t: sms === 1 ? '1 aviso novo' : `${sms} avisos novos`, s: 'Pode ser uma burla: lê antes de pagar.', ir: () => { msgAba = 'sms'; abrirTelemovel('mensagens'); } };
  if (dm > 0) return { e: '💬', t: dm === 1 ? '1 mensagem por ler' : `${dm} mensagens por ler`, s: 'Alguém escreveu-te.', ir: () => { msgAba = 'conversas'; abrirTelemovel('mensagens'); } };
  const a = typeof ui2AjudaAgora === 'function' ? ui2AjudaAgora()[0] : null;
  if (a) return { e: a[0], t: a[1], s: a[2], ir: () => typeof abrirResultado === 'function' && abrirResultado(a[3]) };
  return null;
}
function agoraHTML() {
  const a = agoraInfo(), cl = v => Math.round(Math.max(0, Math.min(100, Number(v ?? 0))));
  const b = (n, v, cor) => `<div class="ag-b"><span>${n}</span><i><u style="width:${cl(v)}%;background:${cor}"></u></i></div>`;
  return `<button type="button" class="agora" id="telAgora">
    ${a ? `<div class="ag-linha"><span class="ag-e">${a.e}</span><div class="t"><span class="ag-lab">Agora</span><b>${esc(a.t)}</b><small>${esc(a.s)}</small></div><i class="ag-seta" aria-hidden="true">›</i></div>` : '<span class="ag-lab">Agora</span>'}
    <div class="ag-barras">${b('Energia', J.energia, '#34c77b')}${b('Humor', J.felicidade ?? 50, '#f5b942')}${b('Stress', J.stress, '#ef6a5b')}</div></button>`;
}
function telHome() {
  carregarJogamHoje();
  const v = garantirTelefone(), ecra = v.querySelector('.ecra');
  ecra.className = 'ecra home';
  const hb = v.querySelector('.hbTxt'); if (hb) { hb.textContent = 'Fechar o telemóvel'; v.querySelector('.homebar').setAttribute('aria-label', 'Fechar o telemóvel'); }
  const lista = HOME_IDS.map(appHome).filter(a => a && (!a.admin || J?.admin) && (!a.teste || window.VEL_TESTE) && !DOCK.includes(a.id));
  const t = tempoAqui();
  const novo = !!document.documentElement.dataset.fone2;   // telemóvel C11: relógio + etiquetas (sem dinheiro nem lista de tarefas no ecrã inicial)
  const local = `${t ? TEMPO[t][0] + ' ' : ''}${esc(bairro(J.bairro)?.nome || '')}${protecaoDias() ? ' · 🛡️' : ''}`;
  const relogio = novo
    ? `<div class="widget">
      <div class="data">${esc(dataTexto())}</div><div class="hora">${horaTexto()}</div>
      <div class="chips"><span class="chip">${icone('pin', 13)}<span>${local}</span></span><span class="chip"><span id="wJogamHoje" class="online">${textoJogamHoje()}</span></span>${widgetHoje()}</div>
    </div>`
    : `<div class="widget">
      <div class="hora">${horaTexto()}</div><div class="data">${esc(dataTexto())}</div>
      <div class="wl"><span>${local}</span><span class="wkz">${saldoMt()}</span></div>
      <div class="wl" style="margin-top:6px"><span id="wJogamHoje" class="online">${textoJogamHoje()}</span></div>
    </div>`;
  ecra.innerHTML = `${relogio}
    <label class="busca"><span aria-hidden="true">${icone('procurar', 18)}</span><input id="telBusca" type="search" autocomplete="off" enterkeyhint="search" placeholder="Procurar (ex.: convidar para casa)"></label>
    <div id="telRes"></div>
    ${(() => { const n = listaPendentes().reduce((a, x) => a + x.n, 0); return n ? `<button class="row" id="telPend" style="width:100%;text-align:left;margin:6px 0"><span class="e">🔔</span><div class="t"><b>${n} ${esc(tr(n === 1 ? 'coisa pendente' : 'coisas pendentes'))}</b><small>${esc(tr('Toca para ver o que é'))}</small></div><span class="dest-preco">›</span></button>` : ''; })()}
    ${novo ? '' : widgetHoje()}
    <div class="grade">${lista.map(iconeApp).join('')}</div>
    ${''}
    <div class="dock">${DOCK.map(id => iconeApp(appHome(id))).join('')}</div>`;
  ecra.querySelectorAll('[data-app]').forEach(b => b.onclick = () => abrirTelemovel(b.dataset.app));
  { const ag = ecra.querySelector('#telAgora'); if (ag) ag.onclick = () => agoraInfo()?.ir?.(); }
  ecra.querySelector('#telPend')?.addEventListener('click', pendentesTelemovel);   // Q11: «N coisas pendentes» no ecrã inicial
  if (typeof ligarProcuraTel === 'function') ligarProcuraTel(ecra);
  if (typeof ligarRelogioTel === 'function') ligarRelogioTel(ecra);
}
function telApp(id) {
  const v = garantirTelefone(), ecra = v.querySelector('.ecra');
  const gid = SUB_GRUPO[id], g = gid ? GRUPOS[gid] : null;
  const a = g ? { ...g, id } : APPS.find(x => x.id === id) || { n: id, ic: 'telefone', tom: 'k' };
  ecra.className = 'ecra app' + (typeof ui2 === 'function' && ui2() ? ' ui2 ui2-' + (id === 'eu' ? 'perfil' : id) : '');   // 8 nov: redesenho (9 nov 21:00: para todos)
  { const hb = v.querySelector('.hbTxt'); if (hb) { hb.textContent = 'Ecrã inicial'; v.querySelector('.homebar').setAttribute('aria-label', 'Ecrã inicial'); } }
  ecra.innerHTML = `<div class="topo tom-${a.tom || 'k'}"><button class="voltar" aria-label="Voltar">${icone('voltar', 24)}</button><span class="t">${icone(a.ic || 'telefone', 20)} ${a.n}</span><span></span></div>${g && g.tabs.length > 1 ? `<div class="tel-tabs">${g.tabs.map(([sub, n]) => `<button type="button" data-tab="${sub}" class="${sub === id ? 'on' : ''}">${esc(tr(n))}</button>`).join('')}</div>` : ''}<div class="app-body" id="telBody"></div>`;
  ecra.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => abrirTelemovel(b.dataset.tab));
  ecra.querySelector('.voltar').onclick = () => abrirTelemovel();
  return ecra.querySelector('.app-body');
}
// janelas por cima, dentro do telemóvel
function sheetTel(html, onclose) {
  const tela = document.querySelector('#telefone .tela');
  tela.querySelectorAll('.tel-modal').forEach(x => x.remove());
  const m = document.createElement('div'); m.className = 'tel-modal';
  m.innerHTML = `<div class="painel"><div class="puxa"></div>${html}</div>`;
  m.addEventListener('click', e => { if (e.target === m) { m.remove(); onclose && onclose(); } });
  tela.appendChild(m); return m.querySelector('.painel');
}

/* ---------- ⛅ Tempo ---------- */
async function renderTempo(body) {
  if (!climaHoje) await carregarClima();
  if (typeof ui2 === 'function' && ui2()) return ui2Tempo(body);   // 8 nov: redesenho (teste)
  const r = climaHoje?.regioes || {};
  const nomes = { maputo: 'Maputo', sofala: 'Sofala', nampula: 'Nampula', zambezia: 'Zambézia', cabo_delgado: 'Cabo Delgado', niassa: 'Niassa', inhambane: 'Inhambane' };
  const aqui = tempoAqui();
  // 0g-C: à noite o sol não aparece (a hora é a mesma em todo o país)
  const noite = escuridao() > 0.24, ver = t => t === 'sol' && noite ? ['🌙', 'Céu limpo'] : t === 'nublado' && noite ? ['☁️', 'Nublado'] : TEMPO[t];
  body.innerHTML = `<div class="rel" style="margin-top:0;text-align:center;padding:18px">
      <div style="font-size:56px;line-height:1">${aqui ? ver(aqui)[0] : '…'}</div>
      <div style="font-weight:800;font-size:20px;margin-top:6px">${aqui ? ver(aqui)[1] : ''}</div>${(() => { const j = J && janelaChuva(regiaoDe(J.bairro)); return j ? `<div class="m">${esc((climaHoje.regioes[regiaoDe(J.bairro)] === 'tempestade' ? tr('Tempestade das {0}h às {1}h') : tr('Chuva das {0}h às {1}h')).replace('{0}', j[0]).replace('{1}', j[1]))}</div>` : ''; })()}
      <div class="m" style="color:var(--muted)">${esc(bairro(J.bairro)?.nome || '')} · ${String(Math.floor(horaMaputo())).padStart(2, '0')}:${String(Math.floor(horaMaputo() % 1 * 60)).padStart(2, '0')} · ${noite ? 'noite' : 'dia'}</div></div>
    <p class="m" style="margin-top:12px">${climaHoje?.epoca === 'chuvas' ? '🌧️ Época das chuvas (outubro a abril): cuidado com as tempestades, as estradas e as inundações. Boa altura para as lavras.' : '🌫️ Cacimbo (maio a setembro): céu cinzento, noites frescas, quase sem chuva. Rega as lavras!'}</p>
    <div class="list">${Object.entries(nomes).filter(([k]) => r[k]).map(([k, n]) => { const t = tempoEm(k), j = janelaChuva(k);
      const quando = j ? (r[k] === 'tempestade' ? tr('Tempestade das {0}h às {1}h') : tr('Chuva das {0}h às {1}h')).replace('{0}', j[0]).replace('{1}', j[1]) : '';
      return `<div class="row"><span class="e">${ver(t)[0]}</span><div class="t"><b>${n}</b><small>${tr(ver(t)[1])}${quando ? ' · ' + esc(quando) : ''}</small></div></div>`; }).join('')}</div>`;
}
