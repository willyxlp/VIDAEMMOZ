/* ============================================================
   Vida na Banda — OBJETIVOS
   Tarefas do dia, ambição de vida e conquistas (app ⭐ Objetivos
   e o cartão "Hoje" no ecrã inicial do telemóvel).
   ============================================================ */
let obj = null, objAba = 'diario', dia = null;
/* ---------- 🔥 Chama: a cor sobe com os dias seguidos ---------- */
const STREAK_NIVEIS = [
  { min: 0, nome: 'Brasa', cor: '#fdba74' }, { min: 3, nome: 'Faísca', cor: '#fb923c' }, { min: 7, nome: 'Fogueira', cor: '#fde047' },
  { min: 14, nome: 'Labareda', cor: '#f59e0b' }, { min: 30, nome: 'Brasa viva', cor: '#f97316' }, { min: 60, nome: 'Incêndio', cor: '#ef4444' },
  { min: 100, nome: 'Inferno', cor: '#dc2626' }, { min: 200, nome: 'Chama rubi', cor: '#ff4d6d' }, { min: 365, nome: 'Chama lendária', cor: '#7dd3fc' }
];
const streakNivel = d => STREAK_NIVEIS.filter(n => n.min <= (d || 0)).pop();
function streakProg(dd) {
  const ms = (dd?.marcos || []).map(m => m.d), prox = dd?.proximo || 365, ant = [0, ...ms].filter(m => m < prox).pop() || 0;
  return { prox, ant, faltam: Math.max(0, prox - (dd?.dias || 0)), pct: Math.max(4, Math.min(100, ((dd?.dias || 0) - ant) / Math.max(1, prox - ant) * 100)) };
}
let diaVista = 'chama', rankEscopo = 'todos';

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
  b.style.setProperty('--fogo', streakNivel(dia.dias).cor);
  const risco = !!dia.dias && !dia.feito_hoje && horaMaputo() >= 20; b.classList.toggle('risco', risco);
  if (risco && atualizarPillDiario._r !== dia.dias + ':' + new Date().toDateString()) { atualizarPillDiario._r = dia.dias + ':' + new Date().toDateString(); toast(`🔥 ${tr('A tua chama de')} ${dia.dias} ${tr('dias acaba daqui a')} ${Math.max(1, Math.ceil(24 - horaMaputo()))}h. ${tr('Recolhe as 3 tarefas!')}`, 'mau', 6000); }
  b.classList.toggle('on', n > 0);   // só brilha quando há prémio por recolher
  b.innerHTML = `${icone('fogo', 12)}<span>${dia.dias || 0}</span>`; b.dataset.falta = n ? (dia.bau ? 'bau' : 'roda') : '';
  b.setAttribute('aria-label', tr(n ? 'Prémio do dia' : 'Dias seguidos'));
  if (!atualizarPillDiario._v && dia.dias) { atualizarPillDiario._v = 1; toast(`${tr('Dia')} ${dia.dias} ${tr('seguido')}${n ? ' · ' + tr('prémio à espera') : ''}`, 'info', 4000); }
}
// quanto falta para a meia-noite de Maputo (o baú e a roda voltam)
function faltaAmanha() { const t = Date.now() + 3600e3, m = 864e5 - (t % 864e5); const h = Math.floor(m / 36e5), mi = Math.floor(m % 36e5 / 6e4); return `${h}h ${String(mi).padStart(2, '0')}m`; }
// rótulo curto de cada fatia (o ícone já diz se é dinheiro, energia, humor, barriga ou Rubi)
const curto = p => p.kz ? (p.kz >= 1000 ? (p.kz / 1000) + 'k' : String(p.kz)) : p.ouro ? '+' + p.ouro + ' Rubi' : (p.energia || p.humor || p.fome || 0) >= 100 ? 'Cheio' : '+' + (p.energia || p.humor || p.fome || 0);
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
  const cores = ['#4ade80', '#4ade80', '#fbbf24', '#f472b6', '#fb923c', '#4ade80', '#ff5d73', '#4ade80'];   // Mula verde, Rubi vermelho
  const itens = [];
  for (let r = 0; r < ROLO_REP; r++) premios.forEach((p, i) => itens.push(`<div class="rolo-i" style="--c:${cores[i % 8]}"><span>${icone(p.kz ? 'dinheiro' : p.ouro ? 'ouro' : p.energia ? 'energia' : p.humor ? 'humor' : 'fome', 28)}</span><b>${curto(p)}</b></div>`));
  const n = premios.length;
  return `<div class="rolo"><div class="rolo-faixa" id="roloF" data-n="${n}" style="transform:translateX(${-(n * 2 * (ROLO_L + ROLO_G))}px)">${itens.join('')}</div><i class="rolo-marca"></i><i class="rolo-fade e"></i><i class="rolo-fade d"></i></div>`;
}
function diarioHTML() {
  if (!dia) return '<div class="empty">A carregar…</div>';
  const nv = streakNivel(dia.dias), pg = streakProg(dia), vista = diaVista;
  const seg = `<div class="seg-streak"><button class="${vista === 'chama' ? 'on' : ''}" data-dv="chama">${icone('fogo', 16)} ${tr('A minha chama')}</button><button class="${vista === 'ranking' ? 'on' : ''}" data-dv="ranking">${icone('ranking', 16)} ${tr('Ranking')}</button></div>`;
  if (vista === 'ranking') return seg + `<div id="rankCaixa" class="rank-caixa"><div class="empty">A carregar…</div></div>`;
  const f = dia.tarefas_feitas || 0;
  const tarefas = dia.feito_hoje
    ? `<div class="row mine"><span class="lj-ic ob-feito">${icone('ok', 20)}</span><div class="t"><b>${tr('Chama de hoje garantida')}</b><small>${tr('Já recolheste as 3 tarefas. Volta amanhã.')}</small></div></div>`
    : `<div class="row ob-ativo"><span class="lj-ic">${icone('relogio', 20)}</span><div class="t"><b>${tr('Hoje')}: ${f}/3 ${tr('tarefas recolhidas')}</b><small>${tr('Recolhe as 3 tarefas do dia para a chama subir.')}</small></div><button class="btn sm" id="bIrTarefas">${tr('Ver tarefas')}</button></div>`;
  return seg + `<div class="rel diario-cartao" style="--fogo:${nv.cor}">
      <div class="chama" style="color:${nv.cor}">${icone('fogo', 46)}</div><div class="dias"><b style="color:${nv.cor}">${dia.dias}</b><small>${dia.dias === 1 ? 'dia seguido' : 'dias seguidos'} · ${tr(nv.nome)}</small></div>
      <div class="meter" style="margin-top:10px"><u style="left:0;width:${pg.pct}%;background:${nv.cor}"></u></div>
      <small class="m">${tr('Faltam')} ${pg.faltam} ${tr('dias para o próximo marco')} (${pg.prox}) · ${tr('Melhor')}: ${dia.melhor}</small>
    </div>
    <div class="list" style="margin-top:10px">
      ${tarefas}
      <div class="row"><span class="lj-ic" style="color:#38bdf8">${icone('escudo', 22)}</span><div class="t"><b>${tr('Escudos')}: ${dia.gelos}</b><small>${dia.gelos_gratis} ${tr('grátis')} + ${dia.gelos_extra} ${tr('comprados')}. ${tr('Ganhas 1 grátis ao domingo (daqui a')} ${dia.dias_domingo} ${tr('dias')}). ${tr('Os grátis que sobrarem desaparecem no fim do mês (daqui a')} ${dia.dias_fim_mes} ${tr('dias')}). ${tr('Cada escudo salva um dia falhado.')}</small></div>${dia.gelos_extra < 3 ? `<button class="btn sm ghost" id="bGelo">2 Rubi</button>` : ''}</div>
      <div class="row ${dia.bau ? 'ob-ativo' : 'mine'}"><span class="lj-ic">${icone('presente', 22)}</span><div class="t"><b>Baú do dia</b><small>${dia.bau ? `${tr('Hoje')}: +${fmtMt(dia.premio.kz)}${dia.premio.ouro ? ` + ${dia.premio.ouro} Rubi` : ''}` : `${tr('Aberto. Volta daqui a')} ${faltaAmanha()}`}</small></div>${dia.bau ? `<button class="btn sm" id="bBau">Abrir</button>` : ''}</div>
    </div>
    <div class="roda-caixa">${roloHTML(dia.premios_roda)}
      <button class="btn ${dia.roda ? '' : 'ghost'}" id="bRoda" ${dia.roda ? '' : 'disabled'}>${dia.roda ? icone('sorte', 18) + ' Rodar (grátis)' : `${tr('Volta daqui a')} ${faltaAmanha()}`}</button></div>
    <button class="btn full" id="bPartilhar" style="margin-top:12px;background:${nv.cor};color:#1a0d02">${icone('partilhar', 18)} ${tr('Partilhar a minha chama no Mbilu')}</button>
    <div id="calChama" class="cal-chama"></div>
    <p class="ui2-q" style="margin-top:14px">${tr('O caminho da chama')}</p>
    ${trilhaHTML(nv, pg)}`;
}
/* ---------- 🛤️ O caminho: os marcos num trilho que serpenteia; a chama avança por ele ---------- */
function trilhaHTML(nv, pg) {
  const ms = dia.marcos || [], N = ms.length, passo = 112, H = (N + 1) * passo + 30;
  const pts = [{ d: 0, x: 50, y: 42, kz: 0, ouro: 0 }, ...ms.map((m, i) => ({ ...m, x: i % 2 === 0 ? 22 : 78, y: 42 + (i + 1) * passo }))];
  const seg = (A, B) => { const ym = (A.y + B.y) / 2; return `C${A.x} ${ym} ${B.x} ${ym} ${B.x} ${B.y}`; };
  let dpath = `M${pts[0].x} ${pts[0].y}`; for (let i = 0; i < N; i++) dpath += ' ' + seg(pts[i], pts[i + 1]);
  let si = 0; while (si < N && dia.dias >= pts[si + 1].d) si++;
  const frac = si >= N ? 0 : Math.max(0, (dia.dias - pts[si].d) / (pts[si + 1].d - pts[si].d));
  const prog = si >= N ? 1 : (si + frac) / N;
  const A = pts[Math.min(si, N - 1)], B = pts[Math.min(si + 1, N)], t = si >= N ? 1 : frac, ym = (A.y + B.y) / 2, u = 1 - t;
  const ex = u ** 3 * A.x + 3 * u * u * t * A.x + 3 * u * t * t * B.x + t ** 3 * B.x, ey = u ** 3 * A.y + 3 * u * u * t * ym + 3 * u * t * t * ym + t ** 3 * B.y;
  const nos = pts.map((p, i) => {
    const n = streakNivel(p.d), feito = i === 0 || dia.dias >= p.d, antes = !feito && dia.melhor >= p.d, prox = !feito && p.d === pg.prox;
    const cls = i === 0 ? 'ini' : feito ? 'feito' : antes ? 'antes' : prox ? 'prox' : 'lock';
    const lado = p.x < 50 ? 'e' : p.x > 50 ? 'd' : 'c';
    const titulo = i === 0 ? (dia.dias === 0 ? tr('Começa aqui') : tr('Início')) : `${p.d} ${tr('dias')} · ${tr(n.nome)}`;
    const premio = i === 0 ? (dia.dias === 0 ? tr('Recolhe as 3 tarefas de hoje para acender a chama') : '') : `${fmtMt(p.kz)}${p.ouro ? ` + ${p.ouro} Rubi` : ''}`;
    const falta = i === 0 || feito ? '' : ` · ${tr('faltam')} ${Math.max(0, p.d - dia.dias)}`;
    return `<div class="tr-no ${cls}" style="left:${p.x}%;top:${p.y}px;--c:${n.cor}"><span class="tr-bola">${icone(feito && i ? 'ok' : 'fogo', 22)}</span></div>
      <div class="tr-txt ${lado} ${cls}" style="top:${p.y}px;--c:${n.cor};${lado === 'e' ? `left:calc(${p.x}% + 36px);right:3%` : lado === 'd' ? `right:calc(${100 - p.x}% + 36px);left:3%` : `left:calc(50% + 36px);right:3%`}"><b>${titulo}</b><small>${premio}${falta}</small></div>`;
  }).join('');
  const zero = dia.dias === 0;
  return `<div class="trilha${zero ? ' zero' : ''}" style="height:${H}px;--c:${nv.cor}" data-h="${H}" data-si="${si}" data-frac="${frac}" data-pts="${pts.map(q => q.x + ',' + q.y).join(';')}"><svg class="tr-svg" aria-hidden="true">
      <path class="tr-base" d="${dpath}"/><path class="tr-feito" d="${dpath}"/></svg>${nos}
    ${zero ? '' : `<div class="tr-eu" style="left:${ex}%;top:${ey}px;--c:${nv.cor}"><span>${icone('fogo', 20)}</span><b>${dia.dias}</b></div>`}</div>`
    + (requestAnimationFrame(() => requestAnimationFrame(ajustarTrilhas)), '');
}
// o caminho é desenhado em pixéis reais (sem esticar): traço nítido, pontos redondos e progresso exato
function ajustarTrilhas() {
  document.querySelectorAll('.trilha[data-pts]').forEach(el => {
    const W = el.clientWidth; if (!W) return;
    const H = +el.dataset.h, si = +el.dataset.si, frac = +el.dataset.frac, pts = el.dataset.pts.split(';').map(t => t.split(',').map(Number));
    const P = pts.map(([x, y]) => [x * W / 100, y]), N = P.length - 1;
    const seg = i => { const A = P[i], B = P[i + 1], ym = (A[1] + B[1]) / 2; return ` C${A[0]} ${ym} ${B[0]} ${ym} ${B[0]} ${B[1]}`; };
    let d = `M${P[0][0]} ${P[0][1]}`; for (let i = 0; i < N; i++) d += seg(i);
    const svg = el.querySelector('.tr-svg'), base = svg.querySelector('.tr-base'), fe = svg.querySelector('.tr-feito');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); base.setAttribute('d', d); fe.setAttribute('d', d);
    // comprimento do caminho até cada marco (para o progresso coincidir com as bolas)
    const pref = [0]; let dd = `M${P[0][0]} ${P[0][1]}`;
    for (let i = 0; i < N; i++) { dd += seg(i); base.setAttribute('d', dd); pref.push(base.getTotalLength()); }
    base.setAttribute('d', d);
    const feito = si >= N ? pref[N] : pref[si] + frac * (pref[si + 1] - pref[si]);
    fe.style.strokeDasharray = `${feito} ${pref[N] + 10}`; fe.style.display = feito < 1 ? 'none' : '';
    const eu = el.querySelector('.tr-eu'); if (eu) { const q = fe.getPointAtLength(feito); eu.style.left = q.x + 'px'; eu.style.top = q.y + 'px'; }
  });
}
/* ---------- 📅 O mês: dias feitos, escudos usados e hoje ---------- */
async function calendarioChama(body) {
  const cx = body.querySelector('#calChama'); if (!cx) return;
  const { data } = await sb.rpc('streak_calendario'); if (!data || !cx.isConnected) return;
  const ini = new Date(data.inicio + 'T12:00:00'), mapa = {}; (data.dias || []).forEach(x => mapa[x.dia] = x.tipo);
  const nDias = new Date(ini.getFullYear(), ini.getMonth() + 1, 0).getDate(), off = (ini.getDay() + 6) % 7;
  const MES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'], nv = streakNivel(dia.dias);
  let cel = ''; for (let i = 0; i < off; i++) cel += '<i></i>';
  for (let d = 1; d <= nDias; d++) {
    const k = `${data.inicio.slice(0, 8)}${String(d).padStart(2, '0')}`, t = mapa[k], hoje = k === data.hoje, fut = k > data.hoje;
    cel += `<span class="cd ${t || ''}${hoje ? ' hoje' : ''}${fut ? ' fut' : ''}" ${t === 'feito' ? `style="--c:${nv.cor}"` : ''}>${t === 'feito' ? icone('fogo', 14) : t === 'escudo' ? icone('escudo', 14) : d}</span>`;
  }
  cx.innerHTML = `<div class="cal-cab"><b>${tr(MES[ini.getMonth()])} ${ini.getFullYear()}</b><small>${icone('fogo', 12)} ${tr('feito')} · ${icone('escudo', 12)} ${tr('escudo')}</small></div><div class="cal-sem">${['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map(x => `<i>${x}</i>`).join('')}</div><div class="cal-grelha">${cel}</div>`;
}
/* ---------- 🏆 Ranking: pódio como nos Ricos ---------- */
async function rankingChamas(body) {
  const cx = body.querySelector('#rankCaixa'); if (!cx) return;
  const { data, error } = await sb.rpc('streak_ranking', { p_escopo: rankEscopo });
  if (!cx.isConnected) return;
  const lista = data?.lista || [], eu = data?.eu, pod = lista.slice(0, 3), ordem = [1, 0, 2].filter(i => pod[i]);
  const av = (p, i, extra = '') => `<span class="ui2-podav ${i != null ? 'p' + (i + 1) : ''}" ${extra}>${p.aparencia && typeof ui2Retrato === 'function' ? `<img src="${ui2Retrato(p)}" alt="" draggable="false">` : `<b>${esc((p.nome || '?').slice(0, 2).toUpperCase())}</b>`}</span>`;
  const val = p => `<b class="ui2-val rk-v" style="color:${streakNivel(p.dias).cor}">${icone('fogo', 15)} ${p.dias}</b>`;
  const linha = (p, i) => `<div class="ui2-nota${eu && p.id === eu.id ? ' eu' : ''}"><b class="ui2-pos">${i + 1}</b>${av(p, null, 'style="width:38px;height:38px;border-width:2px;flex:none"')}<span class="t"><b data-sem-traducao>${esc(p.nome)}</b><small>${esc(bairro(p.bairro)?.nome || '')} · ${esc(tr(streakNivel(p.dias).nome))}</small></span>${val(p)}</div>`;
  const acima = eu && eu.pos > 1 ? lista[eu.pos - 2] : null;
  cx.innerHTML = (typeof ui2Chips === 'function' ? ui2Chips([['todos', 'Todos'], ['seguidos', 'Quem sigo'], ['bairro', 'O meu bairro']], rankEscopo, 'rk') : '')
    + (error ? `<div class="empty">${tr('Não deu para carregar o ranking.')}</div>`
      : pod.length ? `<div class="ui2-podio">${ordem.map(i => { const p = pod[i]; return `<div class="ui2-pod p${i + 1}${eu && p.id === eu.id ? ' eu' : ''}">${i === 0 ? `<span class="cor">${icone('coroa', 22)}</span>` : ''}${av(p, i)}<b data-sem-traducao>${esc(p.nome)}</b><small style="color:${streakNivel(p.dias).cor}">${p.dias} ${tr('dias')}</small><span class="degrau">${i + 1}</span></div>`; }).join('')}</div>` : `<div class="empty">${tr('Ainda ninguém aqui. Sê o primeiro!')}</div>`)
    + (lista.length > 3 ? `<div class="ui2-caixa">${lista.slice(3).map((p, i) => eu && p.id === eu.id ? '' : linha(p, i + 3)).join('')}</div>` : '')
    + (eu ? `<div class="ui2-eu"><b class="ui2-pos">${eu.pos}</b><span class="t"><b>${tr('Tu')} · ${esc(J.nome)}</b><small>${eu.pos === 1 ? tr('Tens a chama mais forte daqui!') : acima ? tr('Faltam {0} dias para o {1}.º lugar').replace('{0}', Math.max(1, acima.dias - eu.dias)).replace('{1}', eu.pos - 1) : `${eu.dias} ${tr('dias seguidos')}`}</small></span>${val(eu)}</div>`
      : `<div class="ui2-eu"><span class="t"><b>${tr('Tu')} · ${esc(J.nome)}</b><small>${tr('Ainda sem chama. Recolhe as 3 tarefas de hoje para entrares no ranking.')}</small></span></div>`)
    + `<p class="m">${tr('O ranking conta os dias seguidos da chama de cada jogador. «Quem sigo» mostra as pessoas que segues no Mbilu e «O meu bairro» quem mora onde tu moras.')}</p>`;
  cx.querySelectorAll('[data-rk]').forEach(b => b.onclick = () => { rankEscopo = b.dataset.rk; cx.innerHTML = '<div class="empty">A carregar…</div>'; rankingChamas(body); });
}
/* ---------- 🎆 Marco atingido: festa em ecrã inteiro ---------- */
function celebrarMarco(dd) {
  const m = (dd.marcos || []).find(x => x.d === dd.dias); if (!m) return;
  const nv = streakNivel(dd.dias); try { navigator.vibrate?.([60, 40, 120]); } catch { }
  document.getElementById('marcoOv')?.remove();
  const ov = document.createElement('div'); ov.id = 'marcoOv'; ov.className = 'marco-ov'; ov.style.setProperty('--c', nv.cor);
  ov.innerHTML = `<div class="marco-card"><div class="marco-fogo">${icone('fogo', 84)}</div><b class="marco-n">${dd.dias}</b><span class="marco-t">${tr('dias seguidos')}</span><i class="marco-nv">${tr(nv.nome)}</i><small>${fmtMt(m.kz)}${m.ouro ? ` + ${m.ouro} Rubi` : ''}</small><button class="btn full" style="background:${nv.cor};color:#1a0d02">${tr('Continuar')}</button></div>`;
  ov.onclick = e => { if (e.target === ov || e.target.closest('button')) ov.remove(); };
  document.body.appendChild(ov);
  for (let i = 0; i < 26; i++) { const s = document.createElement('span'); s.className = 'estrela'; s.textContent = ['🔥', '✨', '⭐', '🎉'][i % 4]; s.style.left = '50%'; s.style.top = '42%'; s.style.zIndex = 99; s.style.setProperty('--dx', (Math.random() * 320 - 160) + 'px'); s.style.setProperty('--dy', (-80 - Math.random() * 220) + 'px'); document.body.appendChild(s); setTimeout(() => s.remove(), 900); }
}
function ligarDiario(body) {
  body.querySelectorAll('[data-dv]').forEach(b => b.onclick = () => { diaVista = b.dataset.dv; desenharObjetivos(body); });
  if (diaVista === 'ranking') { rankingChamas(body); return; }
  calendarioChama(body);
  body.querySelector('#bIrTarefas')?.addEventListener('click', () => { objAba = 'hoje'; desenharObjetivos(body); });
  body.querySelector('#bPartilhar')?.addEventListener('click', async e => {
    const nv = streakNivel(dia.dias);
    if (!dia.dias) return toast('Ainda não tens chama para partilhar.', 'mau');
    if (!await perguntar(`Partilhar a tua chama de ${dia.dias} dia(s) no Mbilu?`)) return;
    e.target.disabled = true;
    const r = await acao('publicar', { p_texto: `🔥 ${dia.dias} ${dia.dias === 1 ? 'dia seguido' : 'dias seguidos'} no Vida em Moz! ${nv.nome}.`, p_foto: '🔥:' + dia.dias });
    e.target.disabled = false;
  });
  body.querySelector('#bBau')?.addEventListener('click', async e => {
    e.target.disabled = true;
    const r = await acao('diario_bau');
    if (r) { festejar(e.target); await carregarDiario(); desenharObjetivos(body); } else e.target.disabled = false;
  });
  body.querySelector('#bGelo')?.addEventListener('click', async e => {
    if (!await perguntar('Comprar um escudo de streak por 2 Rubi?')) return;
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
    if (r) { const antes = dia?.dias || 0; festejar(b); await carregarObjetivos(); await carregarDiario(); desenharObjetivos(body); if (dia && dia.dias > antes) celebrarMarco(dia); } else b.disabled = false;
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
