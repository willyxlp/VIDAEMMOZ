/* ============================================================
   Telemóvel C11 — casca por tier (ligado para todos; ?fone2=0 desliga nesta sessão). Não mexe em nenhuma app nem chamada ao servidor.
   • html[data-fone2] liga o css/telemovel.css (carregado só aqui).
   • #telefone[data-fone] = 1 Budget · 2 Okay · 3 Good · 4 Flagship (o mais alto entre a classe de nascimento e o telemóvel comprado).
     Na consola: document.getElementById('telefone').dataset.fone = '3' (o jogo só repõe o valor automático quando o tier muda).
   • Acrescenta: barra de estado completa, 3 botões (tier 1), gestos (2-4), recentes, animação de abrir e ondulação.
   ============================================================ */
(function () {
  try { if (localStorage.getItem('vel_anim') === 'off') document.documentElement.dataset.semAnim = '1'; } catch { }   // interruptor Definições › Aparência
  let ativo = false;
  try { if (/[?&]fone2=0\b/.test(location.search)) sessionStorage.setItem('fone2off', '1'); if (/[?&]fone2=1\b/.test(location.search)) sessionStorage.removeItem('fone2off'); localStorage.removeItem('vel_visual'); ativo = sessionStorage.getItem('fone2off') !== '1'; } catch { ativo = true; }
  if (!ativo) return;
  document.documentElement.dataset.fone2 = '1';
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'css/telemovel.css?v=9c21e4f'; document.head.appendChild(css);
  const css2 = document.createElement('link'); css2.rel = 'stylesheet'; css2.href = 'css/apps_fone.css?v=9d5561f'; document.head.appendChild(css2);

  const REDE = { 1: '4G', 2: '4G', 3: '4G+', 4: '5G', 5: '5G+' };
  const CLASSE = { musseque: 1, media: 2, rica: 3 };
  const RANK = { budget: 1, okay: 2, good: 3, flagship: 4, imperial: 5 };
  const PAPEIS_CLAROS = new Set(['baobab', 'savana', 'ilha']);   // fundos claros → barra de estado escura
  const reduzir = () => matchMedia('(prefers-reduced-motion: reduce)').matches || !!document.documentElement.dataset.semAnim;
  const NAV = { voltar: '<svg viewBox="0 0 24 24"><path d="M15 5 7 12l8 7z"/></svg>', casa: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/></svg>', rec: '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="1.5"/></svg>' };
  const recentes = [];

  const tierAuto = () => {
    const c = (typeof J !== 'undefined' && J && CLASSE[J.classe]) || 2;
    const t = (typeof TEL !== 'undefined' && TEL && RANK[TEL.tier]) || 0;
    return t || c;   // o telemóvel em uso manda (pode ser mais fraco que o da classe, se vendeste/trocaste)
  };
  // define data-fone (sem pisar uma mudança feita à mão na consola)
  window.foneTier = function (t) {
    const auto = String(tierAuto());
    if (window._prever) { t.dataset.fone = String(window._prever); t.dataset.papel = 'padrao'; }   // pré-ver (Loja › Telemóveis): só o aspeto
    else if (!t.dataset.fone || t.dataset.fone === t.dataset.foneAuto) t.dataset.fone = auto;
    t.dataset.foneAuto = auto;
    const net = t.querySelector('.barra .net'); if (net) net.textContent = REDE[t.dataset.fone] || '4G';
    foneEstilo(t);
  };
  // barra de estado clara/escura conforme o fundo
  function lum(hex) { const m = /#?([0-9a-f]{6})/i.exec(hex || ''); if (!m) return 0; const n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; }
  function foneEstilo(t) {
    const ecra = t.querySelector('.ecra'); let escuro;
    if (t.dataset.fone === '5') { t.dataset.sb = 'light'; return; }
    if (ecra && ecra.classList.contains('home')) escuro = PAPEIS_CLAROS.has(t.dataset.papel) || ((!t.dataset.papel || t.dataset.papel === 'padrao') && document.documentElement.dataset.tema === 'b');
    else escuro = lum(getComputedStyle(document.documentElement).getPropertyValue('--bg')) > 0.62;
    t.dataset.sb = escuro ? 'dark' : 'light';
  }

  function nomeApp(sub) { const g = (typeof SUB_GRUPO !== 'undefined' && SUB_GRUPO[sub]) || sub; return (typeof appHome === 'function' && appHome(g)) || { id: g, n: sub, ic: 'telefone', tom: 'k' }; }
  function marcar(sub) { const a = nomeApp(sub), i = recentes.findIndex(r => r.id === a.id); if (i >= 0) recentes.splice(i, 1); recentes.unshift({ id: a.id, sub, n: a.n, ic: a.ic, tom: a.tom, e: a.e, c: a.c }); recentes.length = Math.min(recentes.length, 8); }

  function ondulacao(e) {
    const t = document.getElementById('telefone'); if (!t || (t.dataset.fone === '4' || t.dataset.fone === '5')) return;
    const el = e.target.closest?.('.fone-nav button, .tel-tabs button, .btn'); if (!el || el.disabled) return;
    const r = el.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2, s = document.createElement('span');
    s.className = 'ripple'; s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    el.appendChild(s); setTimeout(() => s.remove(), 480);
  }
  document.addEventListener('pointerdown', e => {
    ondulacao(e);
    const ic = e.target.closest?.('.icapp'), tela = document.querySelector('#telefone .tela');
    if (ic && tela) { const a = ic.getBoundingClientRect(), b = tela.getBoundingClientRect(); tela.style.setProperty('--ox', Math.round(a.left + a.width / 2 - b.left) + 'px'); tela.style.setProperty('--oy', Math.round(a.top + a.height / 2 - b.top) + 'px'); }
  }, true);

  function recentesUI(t, abrir) {
    const tela = t.querySelector('.tela'); let r = tela.querySelector('.fone-rec');
    if (!r) { r = document.createElement('div'); r.className = 'fone-rec'; tela.appendChild(r); }
    if (abrir === false) { r.classList.remove('on'); return; }
    r.innerHTML = `<div class="fr-lista">${recentes.length ? recentes.map((a, i) => `<button type="button" class="fr-card" style="--i:${i}" data-sub="${a.sub}"><span class="ic tom-${a.tom || 'k'}"${typeof estiloMosaico === 'function' ? estiloMosaico(a) : ''}>${typeof emojiMosaico === 'function' ? emojiMosaico(a) : ''}${typeof icone === 'function' ? icone(a.ic || 'ajuda', 22) : ''}</span><span>${a.n}</span></button>`).join('') : '<div class="fr-vazio">Nenhuma app recente</div>'}</div>${recentes.length ? '<button type="button" class="fr-limpar">Limpar tudo</button>' : ''}`;
    r.classList.add('on');
    r.querySelectorAll('.fr-card').forEach(b => b.onclick = () => { r.classList.remove('on'); abrirTelemovel(b.dataset.sub); });
    r.querySelector('.fr-limpar')?.addEventListener('click', () => { recentes.length = 0; recentesUI(t, true); });
    r.onclick = e => { if (e.target === r) r.classList.remove('on'); };
  }
  const recentesAbertos = t => t.querySelector('.fone-rec.on');
  function voltar(t) {
    if (recentesAbertos(t)) return recentesUI(t, false);
    const v = t.querySelector('.ecra.app .voltar'); if (v) v.click(); else if (typeof fecharTelemovel === 'function') fecharTelemovel();
  }
  function casa(t) { recentesUI(t, false); if (typeof abrirTelemovel === 'function') abrirTelemovel(); }

  function gestos(t) {
    const tela = t.querySelector('.tela');
    const gz = Object.assign(document.createElement('div'), { className: 'fone-gz' });
    const ee = Object.assign(document.createElement('div'), { className: 'fone-ez e' }), ed = Object.assign(document.createElement('div'), { className: 'fone-ez d' });
    tela.append(gz, ee, ed);
    let ini = null;
    gz.addEventListener('pointerdown', e => { ini = { y: e.clientY, x: e.clientX, t: performance.now() }; gz.setPointerCapture?.(e.pointerId); });
    gz.addEventListener('pointerup', e => {
      if (!ini) return; const dy = ini.y - e.clientY, dt = performance.now() - ini.t; ini = null;
      if (Math.abs(dy) < 8) { t.querySelector('.homebar')?.click(); return; }   // toque simples = o comportamento de sempre
      if (dy > 40) { if (dt > 260 && dy > 70) recentesUI(t, true); else casa(t); }   // rápido: início · devagar: recentes
    });
    gz.addEventListener('pointercancel', () => { ini = null; });
    const borda = (el) => {
      let p = null;
      el.addEventListener('pointerdown', e => { p = { x: e.clientX }; el.setPointerCapture?.(e.pointerId); });
      el.addEventListener('pointerup', e => { if (p && Math.abs(e.clientX - p.x) > 60) voltar(t); p = null; });
      el.addEventListener('pointercancel', () => { p = null; });
    };
    borda(ee); borda(ed);
  }

  function montar(v) {
    const t = v.querySelector('#telefone'), tela = t?.querySelector('.tela'); if (!tela) return;
    if (!tela.dataset.fm) {
      tela.dataset.fm = '1';
      const dir = tela.querySelector('.barra .dir');
      if (dir) dir.innerHTML = '<span class="op">Rede VEM</span><span class="sig"><i></i><i></i><i></i><i></i></span><span class="net">4G</span><span id="telBat"></span>';
      const nav = document.createElement('div'); nav.className = 'fone-nav';
      nav.innerHTML = `<button type="button" aria-label="Voltar" data-n="v">${NAV.voltar}</button><button type="button" aria-label="Ecrã inicial" data-n="c">${NAV.casa}</button><button type="button" aria-label="Recentes" data-n="r">${NAV.rec}</button>`;
      nav.querySelector('[data-n=v]').onclick = () => voltar(t);
      nav.querySelector('[data-n=c]').onclick = () => casa(t);
      nav.querySelector('[data-n=r]').onclick = () => recentesAbertos(t) ? recentesUI(t, false) : recentesUI(t, true);
      tela.appendChild(nav);
      gestos(t);
      if (typeof atualizarBarraTel === 'function') atualizarBarraTel();
    }
    window.foneTier(t);
  }

  function ligar() {
    if (typeof garantirTelefone === 'function' && !garantirTelefone._fone) {
      const og = garantirTelefone;
      window.garantirTelefone = function () { const v = og.apply(this, arguments); montar(v); return v; };
      window.garantirTelefone._fone = true;
    }
    if (typeof abrirTelemovel === 'function' && !abrirTelemovel._fone) {
      const oa = abrirTelemovel;
      window.abrirTelemovel = function (sub) {
        const t = document.getElementById('telefone'), estavaFechado = !t, ecra = t?.querySelector('.ecra'), eraCasa = !!ecra && ecra.classList.contains('home');
        if (t) recentesUI(t, false);
        const p = oa.apply(this, arguments);
        const e2 = document.querySelector('#telefone .ecra');
        if (sub) marcar(sub);
        if (e2 && !reduzir()) {
          const cls = !sub ? 'fone-casa' : eraCasa ? 'fone-abre' : '';
          e2.classList.remove('fone-abre', 'fone-casa');
          if (cls) { void e2.offsetWidth; e2.classList.add(cls); }
        }
        const t2 = document.getElementById('telefone'); if (t2) foneEstilo(t2);
        if (t2 && estavaFechado && t2.dataset.fone === '5' && !window._prever) fraseImperial(t2);
        return p;
      };
      window.abrirTelemovel._fone = true;
    }
  }
  // Imperial: cerimónia ao ligar (coroa dourada) + som; só quando o telemóvel estava fechado
  function fraseImperial(t) {
    try { window.somImp?.('imp_ligar'); } catch { }
    if (reduzir()) return;
    const tela = t.querySelector('.tela'); if (!tela || tela.querySelector('.imp-boot')) return;
    const b = document.createElement('div'); b.className = 'imp-boot';
    b.innerHTML = '<div class="imp-coroa"><svg viewBox="0 0 24 24" width="64" height="64" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><path d="M3 18h18l-1.5-9-4.5 4-3-7-3 7-4.5-4z"/><path d="M4 21h16"/></svg></div><b>IMPERIAL</b>';
    tela.appendChild(b); setTimeout(() => b.remove(), 2100);
  }
  // Imperial: tique suave ao tocar nos ícones
  document.addEventListener('pointerdown', e => { const a = e.target.closest?.('#telefone[data-fone="5"] .icapp'); if (a) try { window.somImp?.('imp_toque'); } catch { } }, true);
  window.foneMontar = montar;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ligar); else ligar();
  window.addEventListener('load', ligar);
})();
