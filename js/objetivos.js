/* ============================================================
   Vida na Banda — OBJETIVOS
   Tarefas do dia, ambição de vida e conquistas (app ⭐ Objetivos
   e o cartão "Hoje" no ecrã inicial do telemóvel).
   ============================================================ */
let obj = null, objAba = 'diario', dia = null;

/* ---------- 🔥 LL1 · voltar todos os dias: sequência, baú diário, roda grátis, gelos (tudo no servidor) ---------- */
async function carregarDiario() {
  const pd = typeof pre === 'function' ? pre('diario') : null;   // 9 nov: vem no arranque()
  const { data, error } = pd?.v != null ? { data: pd.v, error: null } : await sb.rpc('diario');
  if (error) return null;
  dia = data; atualizarPillDiario(); atualizarPontoTel();
  return dia;
}
// o lembrete no ecrã (à esquerda, por baixo da barra): aparece enquanto houver baú ou roda por usar hoje
function atualizarPillDiario() {
  let b = document.getElementById('bDiario');
  const n = dia ? (dia.bau ? 1 : 0) + (dia.roda ? 1 : 0) : 0;
  const casa = document.querySelector('#hud .avwrap');
  if (!dia || !J || !casa || !(dia.dias || n)) { b?.remove(); return; }
  if (!b) { b = document.createElement('button'); b.id = 'bDiario'; b.className = 'pill-diario'; b.onclick = e => { e.stopPropagation(); objAba = 'diario'; window._objDireto = true; abrirTelemovel('objetivos'); }; casa.appendChild(b); }
  else if (b.parentElement !== casa) casa.appendChild(b);
  b.classList.toggle('on', n > 0);   // só brilha quando há prémio por recolher
  b.innerHTML = `${icone('fogo', 12)}<span>${dia.dias || 0}</span>`; b.dataset.falta = n ? (dia.bau ? 'bau' : 'roda') : '';
  b.setAttribute('aria-label', tr(n ? 'Prémio do dia' : 'Dias seguidos'));
  if (!atualizarPillDiario._v && dia.dias) { atualizarPillDiario._v = 1; toast(`${tr('Dia')} ${dia.dias} ${tr('seguido')}${n ? ' · ' + tr('prémio à espera') : ''}`, 'info', 4000); }
}
// quanto falta para a meia-noite de Maputo (o baú e a roda voltam)
function faltaAmanha() { const t = Date.now() + 3600e3, m = 864e5 - (t % 864e5); const h = Math.floor(m / 36e5), mi = Math.floor(m % 36e5 / 6e4); return `${h}h ${String(mi).padStart(2, '0')}m`; }
// rótulo curto de cada fatia (o ícone já diz se é dinheiro, energia, humor, barriga ou Ouro)
const curto = p => p.kz ? (p.kz >= 1000 ? (p.kz / 1000) + 'k' : String(p.kz)) : p.ouro ? '+' + p.ouro : '+' + (p.energia || p.humor || p.fome || 0);
function rodaSVG(premios) {
  const cores = ['#FFCB00', '#cc092f', '#ffe28a', '#141012', '#FFCB00', '#cc092f', '#ffe28a', '#2c6fb0'], tinta = ['#141012', '#fff', '#141012', '#FFCB00', '#141012', '#fff', '#141012', '#fff'];
  const R = 100, n = premios.length, seg = 360 / n;
  const pt = a => [R + R * Math.sin(a * Math.PI / 180), R - R * Math.cos(a * Math.PI / 180)];
  return `<svg viewBox="-6 -6 212 212" class="roda-svg"><g id="rodaG" style="transform-origin:100px 100px">${premios.map((p, i) => {
    const [x1, y1] = pt(i * seg), [x2, y2] = pt((i + 1) * seg), mid = (i + 0.5) * seg;
    return `<path d="M${R},${R} L${x1},${y1} A${R},${R} 0 0,1 ${x2},${y2} Z" fill="${cores[i % 8]}" stroke="#141012" stroke-width="2"/>
      <g transform="rotate(${mid} ${R} ${R})"><text x="${R}" y="34" text-anchor="middle" font-size="19">${p.e}</text><text x="${R}" y="56" text-anchor="middle" font-size="13" font-weight="900" fill="${tinta[i % 8]}">${curto(p)}</text></g>`;
  }).join('')}</g><circle cx="100" cy="100" r="16" fill="#141012" stroke="#FFCB00" stroke-width="4"/><path d="M100,-4 L90,14 L110,14 Z" fill="#fff" stroke="#141012" stroke-width="2"/></svg>`;
}
// 3 dez: a roda deu lugar a um rolo horizontal (como a abertura de caixas): o prémio pára debaixo da marca
const ROLO_L = 84, ROLO_G = 8, ROLO_REP = 9;
function roloHTML(premios) {
  const cores = ['#f5c542', '#e0313f', '#ffe28a', '#8b8794', '#f5c542', '#e0313f', '#ffe28a', '#3b82f6'];
  const itens = [];
  for (let r = 0; r < ROLO_REP; r++) premios.forEach((p, i) => itens.push(`<div class="rolo-i" style="--c:${cores[i % 8]}"><span>${icone(p.kz ? 'dinheiro' : p.ouro ? 'ouro' : p.energia ? 'energia' : p.humor ? 'humor' : 'fome', 28)}</span><b>${curto(p)}</b></div>`));
  const n = premios.length;
  return `<div class="rolo"><div class="rolo-faixa" id="roloF" data-n="${n}" style="transform:translateX(${-(n * 2 * (ROLO_L + ROLO_G))}px)">${itens.join('')}</div><i class="rolo-marca"></i><i class="rolo-fade e"></i><i class="rolo-fade d"></i></div>`;
}
function diarioHTML() {
  if (!dia) return '<div class="empty">A carregar…</div>';
  const marcos = [[7, '1 Ouro + 1 gelo'], [30, '3 Ouro + 1 gelo'], [100, '10 Ouro'], [365, '30 Ouro']];
  const prox = dia.proximo || 365, ant = [0, 7, 30, 100, 365].filter(m => m < prox).pop() || 0, pct = Math.max(4, Math.min(100, (dia.dias - ant) / (prox - ant) * 100));
  return `<div class="rel diario-cartao">
      <div class="chama">${icone('fogo', 46)}</div><div class="dias"><b>${dia.dias}</b><small>${dia.dias === 1 ? 'dia seguido' : 'dias seguidos'}</small></div>
      <div class="meter" style="margin-top:10px"><u style="left:0;width:${pct}%;background:var(--gold)"></u></div>
      <small class="m">${tr('Faltam')} ${Math.max(0, prox - dia.dias)} ${tr('dias para o próximo marco')} (${prox}) · ${tr('Melhor')}: ${dia.melhor}</small>
    </div>
    <div class="list" style="margin-top:10px">
      <div class="row ${dia.bau ? 'ob-ativo' : 'mine'}"><span class="lj-ic">${icone('presente', 22)}</span><div class="t"><b>Baú do dia</b><small>${dia.bau ? `${tr('Hoje')}: +${fmtMt(dia.premio.kz)}${dia.premio.ouro ? ` · 🏆 +${dia.premio.ouro} Ouro` : ''}` : `${tr('Aberto. Volta daqui a')} ${faltaAmanha()}`}</small></div>${dia.bau ? '<button class="btn sm" id="bBau">Abrir</button>' : `<span class="price ob-feito">${icone('ok', 18)}</span>`}</div>
    </div>
    <div class="roda-caixa">${roloHTML(dia.premios_roda)}
      <button class="btn ${dia.roda ? '' : 'ghost'}" id="bRoda" ${dia.roda ? '' : 'disabled'}>${dia.roda ? icone('sorte', 18) + ' Rodar (grátis)' : `${tr('Volta daqui a')} ${faltaAmanha()}`}</button></div>
    <div class="list" style="margin-top:12px">
      <div class="row"><span class="lj-ic">${icone('gelo', 22)}</span><div class="t"><b>Gelos</b><small>Se falhares um dia, um gelo salva a tua sequência. Tens ${dia.gelos} de 2.</small></div>${dia.gelos < 2 ? `<button class="btn sm ghost" id="bGelo">1 Ouro</button>` : ''}</div>
      ${marcos.map(([m, p]) => `<div class="row ${dia.melhor >= m ? 'mine' : m === prox ? 'ob-ativo' : 'lock'}"><span class="lj-ic ${dia.melhor >= m ? 'ob-feito' : ''}">${icone(dia.melhor >= m ? 'ok' : 'cadeado', 20)}</span><div class="t"><b>${m} ${tr('dias seguidos')}</b><small>${p}${dia.melhor >= m ? '' : ' · ' + tr('faltam') + ' ' + Math.max(0, m - dia.dias) + ' ' + tr('dias')}</small></div></div>`).join('')}
    </div>`;
}
function ligarDiario(body) {
  body.querySelector('#bBau')?.addEventListener('click', async e => {
    e.target.disabled = true;
    const r = await acao('diario_bau');
    if (r) { festejar(e.target); await carregarDiario(); desenharObjetivos(body); } else e.target.disabled = false;
  });
  body.querySelector('#bGelo')?.addEventListener('click', async e => {
    if (!await perguntar('Comprar um gelo por 1 Ouro?')) return;
    if (await acao('diario_gelo')) { await carregarDiario(); desenharObjetivos(body); }
  });
  body.querySelector('#bRoda')?.addEventListener('click', async e => {
    const btn = e.target; if (btn.disabled) return; btn.disabled = true;
    const r = await acao('diario_roda', {}, { silencio: true });
    if (!r) { btn.disabled = false; return; }
    const f = body.querySelector('#roloF'), n = dia.premios_roda.length, passo = ROLO_L + ROLO_G, cw = f.parentElement.clientWidth;
    const alvo = (n * 6 + r.i) * passo + ROLO_L / 2 - cw / 2 + (Math.random() - .5) * ROLO_L * .6;
    f.getBoundingClientRect(); f.style.transition = 'transform 5.2s cubic-bezier(.08,.62,.1,1)'; f.style.transform = `translateX(${-alvo}px)`;
    f.children[n * 6 + r.i]?.classList.add('rolo-alvo');
    setTimeout(async () => { toast(r.msg, 'bom', 4500); festejar(btn); await carregarDiario(); if (telSub === 'objetivos' && body.isConnected) desenharObjetivos(body); }, window.__rodaRapida ? 50 : 5400);
  });
}

let _objTudo = true;   // 9 nov (10 mil jogadores): diário + objetivos num só pedido (objetivos_tudo); base antiga → os dois de antes
async function carregarObjetivos() {
  const po = typeof pre === 'function' ? pre('objetivos') : null;   // 9 nov: vem no arranque()
  let data = null, error = null;
  if (po?.v != null) { data = po.v; carregarDiario(); }
  else if (_objTudo) {
    const r = await sb.rpc('objetivos_tudo');
    if (r.error && /objetivos_tudo|PGRST202|Could not find/i.test((r.error.code || '') + ' ' + (r.error.message || ''))) { _objTudo = false; return carregarObjetivos(); }
    error = r.error; data = r.data?.objetivos ?? null;
    if (r.data?.diario != null) { dia = r.data.diario; atualizarPillDiario(); atualizarPontoTel(); }
  } else { carregarDiario(); ({ data, error } = await sb.rpc('objetivos')); }
  if (error) return null;
  obj = data; atualizarPontoTel();
  const w = document.getElementById('wHoje'); if (w) w.outerHTML = widgetHoje();
  ligarWidgetHoje();
  return obj;
}
// 9 nov (custos): já não pede de 5 em 5 min sem razão — atualiza depois de jogares (no máximo de 3 em 3 min), ao abrir os Objetivos,
// quando um objetivo é cumprido (evento) e quando muda o dia (o baú diário)
let _objEm = Date.now(), _objDia = new Date().toDateString();
document.addEventListener('vb:acao', () => { if (J && Date.now() - _objEm > 5 * 60 * 1000) {   // 9 nov: 5 min (era 3)
   _objEm = Date.now(); carregarObjetivos(); } });
setInterval(() => { const d = new Date().toDateString(); if (J && !document.hidden && d !== _objDia) { _objDia = d; _objEm = Date.now(); carregarObjetivos(); } }, 60 * 1000);   // só compara a data (sem pedidos)

// quantos prémios estão à espera de ser recolhidos
function premiosPorRecolher() {
  if (!obj) return 0;
  const h = obj.hoje, rec = h.recolhidas || [];
  let n = h.lista.filter((t, i) => t.feito >= t.n && !rec.includes(i)).length;
  if (!h.bonus && rec.length === h.lista.length) n++;
  n += (obj.marcos || []).filter(m => m.feito && !m.recolhido).length;
  n += (obj.conquistas || []).filter(c => c.tem && !c.recolhida).length;
  if (dia) n += (dia.bau ? 1 : 0) + (dia.roda ? 1 : 0);
  return n;
}

function widgetHoje() {
  if (!obj) return document.documentElement.dataset.fone2 ? '<span id="wHoje"></span>' : '<div id="wHoje"></div>';
  const h = obj.hoje, feitas = h.lista.filter(t => t.feito >= t.n).length, n = premiosPorRecolher();
  if (document.documentElement.dataset.fone2) {   // telemóvel C11: só uma etiqueta; a lista completa está em Objetivos › Hoje
    const tot = h.lista.length;
    return `<button id="wHoje" type="button" class="chip chip-hoje ${feitas >= tot ? 'ok' : ''}" data-app="objetivos">${icone('objetivos', 13)}<span>${feitas >= tot ? 'Hoje completo' : `Hoje ${feitas}/${tot}`}${n ? ` · ${n} por recolher` : ''}</span></button>`;
  }
  return `<button id="wHoje" class="widget hoje" data-app="objetivos">
    <div class="wl" style="margin:0"><span>⭐ Hoje · ${feitas}/${h.lista.length}</span><span>${n ? `🎁 ${n} por recolher` : h.bonus ? '🌟 Dia completo!' : ''}</span></div>
    ${h.lista.map(t => `<div class="tarefa ${t.feito >= t.n ? 'ok' : ''}"><span>${t.feito >= t.n ? '✅' : t.e}</span><span>${esc(t.t)}</span>${t.n > 1 ? `<small>${Math.min(t.feito, t.n)}/${t.n}</small>` : ''}</div>`).join('')}
    ${obj.ambicao ? '' : '<div class="tarefa"><span>✨</span><span><b>Escolhe a tua ambição de vida</b></span></div>'}
  </button>`;
}
function ligarWidgetHoje() { const w = document.getElementById('wHoje'); if (w && w.dataset.app) w.onclick = () => abrirTelemovel('objetivos'); }

/* ---------- ⭐ app Objetivos ---------- */
async function renderObjetivos(body) {
  if (typeof ui2 === 'function' && ui2()) { objCasa = !window._objDireto; window._objDireto = false; }   // 8 nov: redesenho (teste)
  if (!obj) await carregarObjetivos(); else carregarObjetivos().then(() => { if (telSub === 'objetivos' && body.isConnected) desenharObjetivos(body); });
  if (!obj) { body.innerHTML = '<div class="empty">Esta parte ainda está a ser instalada no servidor. Tenta mais tarde!</div>'; return; }
  desenharObjetivos(body);
}
function desenharObjetivos(body) {
  const contar = a => a === 'diario' ? (dia ? (dia.bau ? 1 : 0) + (dia.roda ? 1 : 0) : 0) : a === 'hoje' ? obj.hoje.lista.filter((t, i) => t.feito >= t.n && !obj.hoje.recolhidas.includes(i)).length + (!obj.hoje.bonus && obj.hoje.recolhidas.length === obj.hoje.lista.length ? 1 : 0)
    : a === 'ambicao' ? (obj.marcos || []).filter(m => m.feito && !m.recolhido).length : (obj.conquistas || []).filter(c => c.tem && !c.recolhida).length;
  if (typeof ui2 === 'function' && ui2() && objCasa) return ui2Objetivos(body, contar);   // 8 nov: redesenho (teste)
  const abas = [['diario', '🔥 Diário'], ['hoje', '⭐ Hoje'], ['ambicao', '✨ Ambição'], ['conquistas', '🏆 Conquistas']];
  let h = `<div class="abas">${abas.map(([k, n]) => `<button class="${objAba === k ? 'on' : ''}" data-aba="${k}">${n}${contar(k) ? ` <i class="badge" style="position:static;display:inline-block">${contar(k)}</i>` : ''}</button>`).join('')}</div>`;

  if (objAba === 'diario') h += diarioHTML();

  if (objAba === 'hoje') {
    const t = obj.hoje, rec = t.recolhidas || [], todas = rec.length === t.lista.length;
    h += `<p class="m">Três tarefas novas todos os dias. Cada uma dá kumbu e bom humor; as três juntas dão um bónus.</p><div class="list">
      ${t.lista.map((x, i) => ({ x, i })).sort((p, q) => ((q.x.feito >= q.x.n && !rec.includes(q.i)) - (p.x.feito >= p.x.n && !rec.includes(p.i))) || ((rec.includes(p.i)) - (rec.includes(q.i)))).map(({ x, i }) => { const ok = x.feito >= x.n, r = rec.includes(i); return `<div class="row ${r ? 'mine' : ok ? 'ob-ativo' : ''}">${ok ? `<span class="lj-ic ob-feito">${icone('ok', 20)}</span>` : `<span class="e">${x.e}</span>`}<div class="t"><b>${esc(x.t)}</b><small>${r ? 'Prémio recolhido' : ok ? 'Feito! Recolhe o prémio' : x.n > 1 ? `${x.feito}/${x.n}` : 'Por fazer'}</small></div>${ok && !r ? `<button class="btn sm" data-rec="tarefa" data-i="${i}">${icone('presente', 16)} Recolher</button>` : ''}</div>`; }).join('')}
      <div class="row ${t.bonus ? 'mine' : todas ? '' : 'lock'}"><span class="lj-ic">${icone('estrela', 20)}</span><div class="t"><b>Bónus do dia</b><small>${t.bonus ? 'Recolhido. Volta amanhã!' : `${t.lista.filter(z => z.feito >= z.n).length} de ${t.lista.length} feitas · 360 MT e +1 reputação`}</small></div>${todas && !t.bonus ? `<button class="btn sm" data-rec="bonus">${icone('presente', 16)} Recolher</button>` : ''}</div>
    </div>`;
  }

  if (objAba === 'ambicao') {
    const a = (obj.ambicoes || []).find(x => x.id === obj.ambicao);
    if (!a || objAba === 'escolher') {
      h += escolherAmbicaoHTML();
    } else {
      const marcos = obj.marcos || [], feitos = marcos.filter(m => m.feito).length;
      h += `<div class="rel" style="margin-top:0;text-align:center"><div class="amb-topo">${ambIc(a, 38)}</div><h3 style="margin:2px 0">${esc(a.nome)}</h3><p class="m" style="margin:0">${esc(a.descricao)}</p>
          <div class="meter" style="margin-top:12px"><u style="left:0;width:${feitos / 4 * 100}%;background:var(--gold)"></u></div><small class="m">${feitos} de 4 marcos</small></div>
        <div class="list" style="margin-top:10px">${marcos.map(m => `<div class="row ${m.recolhido ? 'mine' : m.feito ? 'ob-ativo' : 'lock'}"><span class="lj-ic ${m.recolhido ? 'ob-feito' : ''}">${icone(m.recolhido ? 'ok' : m.feito ? 'presente' : 'cadeado', 20)}</span><div class="t"><b>${esc(marcoTxt(m.texto))}</b><small>${m.recolhido ? 'Recolhido' : (m.feito ? 'Por recolher' : 'Por conseguir') + ' · Prémio: ' + fmtMt(m.premio)}</small></div>${m.feito && !m.recolhido ? `<button class="btn sm" data-rec="marco" data-i="${m.i}">Recolher</button>` : ''}</div>`).join('')}</div>
        <button class="ob-mudar" id="bMudarAmb">Mudar de ambição</button>`;
    }
  }

  if (objAba === 'escolher') h += escolherAmbicaoHTML();

  if (objAba === 'conquistas') {
    const cs = obj.conquistas || [], tem = cs.filter(c => c.tem).length;
    const cartao = c => `<div class="cq ${c.tem ? 'tem' : 'falta'}">
        <span class="cq-ic">${c.e}</span>${c.tem ? `<i class="cq-ok">${icone('ok', 14)}</i>` : `<i class="cq-lock">${icone('cadeado', 13)}</i>`}
        <b>${esc(c.nome)}</b><small>${esc(c.descricao)}</small>
        ${!c.tem && c.alvo > 1 ? `<div class="cq-bar"><u style="width:${Math.max(3, Math.min(100, Math.round(c.atual / c.alvo * 100)))}%"></u></div><small class="cq-n" data-sem-traducao>${c.alvo >= 1000 ? fmtMt(c.atual).replace(' MT', '') : c.atual} / ${c.alvo >= 1000 ? fmtMt(c.alvo).replace(' MT', '') : c.alvo}</small>` : ''}
        ${c.tem && !c.recolhida ? `<button class="btn sm" data-rec="conquista" data-id="${c.id}">${icone('presente', 16)} ${fmtMt(c.premio)}</button>` : c.tem ? `<span class="cq-tag">${icone('ok', 12)} Conseguido</span>` : c.premio ? `<small class="cq-p">${icone('presente', 12)} ${fmtMt(c.premio)}</small>` : ''}</div>`;
    const feitas = cs.filter(c => c.tem), faltam = cs.filter(c => !c.tem);
    h += `<div class="cq-topo"><div><b>${tem} de ${cs.length}</b><small>${esc(tr('conquistas conseguidas'))}</small></div><i><u style="width:${cs.length ? Math.round(tem / cs.length * 100) : 0}%"></u></i></div>`
      + (feitas.length ? `<div class="ui2-rot">${esc(tr('Conseguidas'))}</div><div class="conq">${feitas.map(cartao).join('')}</div>` : '')
      + (faltam.length ? `<div class="ui2-rot">${esc(tr('Por conseguir'))}</div><div class="conq">${faltam.map(cartao).join('')}</div>` : '');
  }

  body.innerHTML = h;
  if (typeof ui2ObjVoltar === 'function') ui2ObjVoltar(body);   // 8 nov: redesenho (teste)
  if (objAba === 'diario') ligarDiario(body);
  body.querySelectorAll('.row, .cq').forEach(r => { if (!r.querySelector('button, a, input')) r.classList.add('ob-estatico'); });
  body.querySelectorAll('[data-aba]').forEach(b => b.onclick = () => { objAba = b.dataset.aba; desenharObjetivos(body); });
  body.querySelector('#bMudarAmb')?.addEventListener('click', () => { objAba = 'escolher'; desenharObjetivos(body); });
  body.querySelectorAll('[data-amb]').forEach(b => b.onclick = async () => {
    if (obj.ambicao && !await perguntar('Mudar de ambição? Os prémios já recolhidos ficam contigo.')) return;
    b.disabled = true;
    if (await acao('escolher_ambicao', { p_id: b.dataset.amb })) { objAba = 'ambicao'; await carregarObjetivos(); desenharObjetivos(body); }
    else b.disabled = false;
  });
  body.querySelectorAll('[data-rec]').forEach(b => b.onclick = async () => {
    b.disabled = true;
    const r = await acao('recolher', { p_tipo: b.dataset.rec, p_i: b.dataset.i != null ? +b.dataset.i : null, p_id: b.dataset.id || null });
    if (r) { festejar(b); await carregarObjetivos(); desenharObjetivos(body); } else b.disabled = false;
  });
}
const AMB_IC = [[/magnat/i, 'dinheiro', '#f5c542'], [/agricult/i, 'lavras', '#4cc38a'], [/festa/i, 'festa', '#ff8fb1'], [/empres/i, 'empresas', '#a78bfa'], [/fam[ií]lia/i, 'familia', '#2dd4bf']];
const ambCor = a => (AMB_IC.find(([re]) => re.test(a.id + ' ' + a.nome)) || [])[2] || '';
const ambIc = (a, tam = 22) => { const m = AMB_IC.find(([re]) => re.test(a.id + ' ' + a.nome)); return m ? `<span class="amb-ic" style="--c:${m[2]}">${icone(m[1], tam)}</span>` : a.e; };
const marcoTxt = t => String(t).replace(/(\d{1,3}(?:,\d{3})+)/g, n => n.replace(/,/g, '.')).replace(/\s*\(MT\)\s*([\d.]+)/, ' $1 MT');
function escolherAmbicaoHTML() {
  return `<p class="m">Qual é o teu sonho? Cada ambição tem 4 marcos com prémios cada vez maiores. Podes mudar quando quiseres e os prémios já recolhidos ficam contigo.</p>
    <div class="list">${(obj.ambicoes || []).map(a => `<div class="row ${a.id === obj.ambicao ? 'mine' : ''}"><span class="lj-ic amb-lj" style="--ac:${ambCor(a) || '#8b5cf6'}">${ambIc(a, 24)}</span><div class="t"><b>${esc(a.nome)}</b><small>${esc(a.descricao)}</small></div>${a.id === obj.ambicao ? '<span class="ou-tag jn-teu">Atual</span>' : `<button class="btn sm" data-amb="${a.id}">Escolher</button>`}</div>`).join('')}</div>`;
}
// pequena chuva de estrelas ao recolher um prémio
function festejar(el) {
  const r = el.getBoundingClientRect();
  for (let i = 0; i < 14; i++) {
    const s = document.createElement('span'); s.className = 'estrela'; s.textContent = ['⭐', '✨', '💰', '🎉'][i % 4];
    s.style.left = (r.left + r.width / 2) + 'px'; s.style.top = (r.top + r.height / 2) + 'px';
    s.style.setProperty('--dx', (Math.random() * 160 - 80) + 'px'); s.style.setProperty('--dy', (-60 - Math.random() * 120) + 'px');
    document.body.appendChild(s); setTimeout(() => s.remove(), 900);
  }
}
