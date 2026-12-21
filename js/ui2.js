/**
 * @file UI2 — redesenho das apps do telemóvel (Loja, Banco, Vagas, Imóveis, Perfil, Social, Transferir, Ranking…).
 * Regras do desenho: uma escolha por ecrã; cartões grandes, 2 por linha; nome + uma linha + preço/›;
 * explicações compridas escondidas em «Como funciona ›». Cada função ui2Xxx(body, …) desenha dentro de `body`.
 * Se este ficheiro não carregar, jogo.js define versões vazias das funções ui2* para o jogo não rebentar.
 */
// 8 nov 08:35 (dono, FILA 0et): «redesign every page on the app to be like [the candongueiro stop] … using claude design».
// Grupo 1 aprovado às 12:35 («Yes this is it. I like this.»): Loja, Banco, Vagas, Imóveis e Perfil.
// Regras da paragem: uma escolha por ecrã; cartões grandes 2 por linha com imagem; nome + uma linha + preço/›;
// explicações compridas escondidas em «Como funciona ›». Por agora só no site de teste (VEL_TESTE).
const ui2 = () => true;   // 9 nov 21:00 (dono): o redesenho vai ao ar para todos

// textos compridos (p.m soltos no ecrã) → um «Como funciona ›» fechado no fim
function ui2Como(body, titulo) {
  if (!ui2() || !body) return;
  const ps = [...body.querySelectorAll(':scope > p.m')]; if (!ps.length) return;
  const d = document.createElement('details'); d.className = 'ui2-como';
  d.innerHTML = `<summary>${icone('ajuda', 18)}<span>${esc(tr(titulo))}</span><b aria-hidden="true">›</b></summary>`;
  ps.forEach(p => d.appendChild(p)); body.appendChild(d);
}
const ui2Chips = (lista, atual, attr) => `<div class="ui2-chips">${lista.map(([k, n]) => `<button class="${k === atual ? 'on' : ''}" data-${attr}="${k}">${esc(tr(n))}</button>`).join('')}</div>`;

/* ---------- 🛒 Loja: passo 1, escolher a secção ---------- */
let lojaSecoes = true, lojaSala = null;
const LOJA_IC = { casa: 'sofa', moda: 'roupa', veiculo: 'carro', aviao: 'aviao', animal: 'pata', outros: 'tv', telemovel: 'telefone' };
const UI2_SEC = {
  casa: ['img/lojas/casa.webp', 0], moda: ['img/lojas/loja_moda.webp', 0],
  veiculo: ['img/modelos/suv_luxo_r0.webp', 1], aviao: ['img/modelos/jato_privado_r0.webp', 1],
};
const UI2_SEC_SUB = { moda: 'Roupa, sapatos e joias', veiculo: 'Carros, motas e carrinhas', aviao: 'Jatos e helicópteros' };
const lojaOnline = p => Math.ceil(p * 115 / 100) + 36;   // igual ao renderLoja (e ao servidor)
function ui2Desde(k) {
  const ps = k === 'casa' ? D.moveis.filter(m => m.preco > 0).map(m => lojaOnline(m.preco))
    : D.itens.filter(i => i.preco_ouro == null && (i.categoria || 'outros') === k).map(i => i.preco);
  return ps.length ? Math.min(...ps) : 0;
}
function ui2CurtoMt(v) { return v >= 1e6 ? (Math.round(v / 1e5) / 10).toLocaleString('pt-PT') + 'M MT' : fmtMt(v); }
function linhaMovelLoja(m) {
  return `<div class="row">${miniaturaHTML('movel', m.id)}<div class="t"><b>${esc(m.nome)}${m.preco >= 90000 ? ` <i class="ou-tag">${icone('gema', 11)} ${esc(tr('Estilo'))}</i>` : ''}</b><small>${esc(m.efeito)} · ${esc(tr('Loja física'))} ${fmtMt(m.preco)} · ${esc(tr('online: entrega incluída'))}</small></div><button class="btn sm" data-a="comprar_online" data-v="${m.id}">${esc(tr('Comprar'))} · ${fmtMt(lojaOnline(m.preco))}</button></div>`;
}
function ui2LojaSecoes(body) {
  const guardados = minhaMobilia.filter(m => m.x == null).length, lim = 60 + (J.armazem_extra || 0);
  const grande = k => {
    const [img, objeto] = UI2_SEC[k], d = ui2Desde(k);
    const sub = k === 'casa' ? tr('Móveis · {0}/{1} guardados').replace('{0}', guardados).replace('{1}', lim) : tr(UI2_SEC_SUB[k]);
    return `<button class="row dest-card" data-sec="${k}"><div class="dest-foto${objeto ? ' obj' : ''}"><span class="e">${icone(LOJA_IC[k], 18)}</span><img src="${img}" alt="" loading="lazy" draggable="false"></div>
      <div class="t"><b>${esc(tr(CATS[k][1]))}</b><small>${esc(sub)}</small></div><span class="dest-preco">${d ? `${esc(tr('desde'))} ${ui2CurtoMt(d)}` : ''} ›</span></button>`;
  };
  const pequeno = k => `<button class="ui2-mini" data-sec="${k}"><span class="e">${icone(LOJA_IC[k], 20)}</span><b>${esc(tr(CATS[k][1]))}</b></button>`;
  body.innerHTML = `<p class="ui2-q">${esc(tr('O que vais comprar? Escolhe a secção.'))}</p>
    <label class="ui2-busca">${icone('procurar', 18)}<input type="search" id="ui2Busca" placeholder="${esc(tr('Procurar na loja toda'))}" aria-label="${esc(tr('Procurar na loja toda'))}" autocomplete="off"></label>
    <div id="ui2Res"></div>
    <div id="ui2Secs"><div class="dest-grelha">${['casa', 'moda', 'veiculo', 'aviao'].map(grande).join('')}</div>
    <div class="ui2-tres" style="grid-template-columns:repeat(2,1fr)">${['animal', 'outros'].map(pequeno).join('')}</div></div>`;
  body.querySelectorAll('[data-sec]').forEach(b => b.onclick = () => { lojaCat = b.dataset.sec; lojaSecoes = false; lojaSala = null; renderLoja(body); body.scrollTop = 0; });
  const inp = body.querySelector('#ui2Busca'), res = body.querySelector('#ui2Res'), secs = body.querySelector('#ui2Secs');
  inp.oninput = () => {
    const q = inp.value.trim().toLowerCase();
    secs.classList.toggle('hide', q.length >= 2);
    if (q.length < 2) { res.innerHTML = ''; return; }
    const bate = n => (n || '').toLowerCase().includes(q) || tr(n || '').toLowerCase().includes(q);
    const ms = D.moveis.filter(m => m.preco > 0 && bate(m.nome)).slice(0, 12);
    const is = D.itens.filter(i => i.preco_ouro == null && bate(i.nome)).slice(0, 24 - ms.length);
    res.innerHTML = ms.length + is.length ? `<div class="list">${ms.map(linhaMovelLoja).join('')}${is.map(i => linhaItem(i, !i.onde)).join('')}</div>` : `<div class="empty">${esc(tr('Nada com esse nome.'))}</div>`;
    ligarBotoes(res, () => renderLoja(body)); ligarVender(res, () => renderLoja(body));
  };
}
// passo 2: cabeçalho com «‹ Secções» e, na Casa, as divisões em pílulas
function ui2LojaTopo(k) {
  const salas = k === 'casa' ? ui2Chips([['', 'Tudo'], ...Object.entries(CAT_MOVEL).map(([s, [, n]]) => [s, n])], lojaSala || '', 'sala') : '';
  return `<div class="lj-fixo"><div class="ui2-cab"><button class="ui2-volta" data-secoes>${icone('voltar', 16)} ${esc(tr('Secções'))}</button><b>${esc(tr(CATS[k][1]))}</b><small class="lj-saldo">${icone('dinheiro', 14)} ${saldoMt()}</small></div>${salas}</div>`;
}
function ui2LojaLigar(body) {
  if (!ui2()) return;
  body.querySelector('[data-secoes]')?.addEventListener('click', () => { lojaSecoes = true; renderLoja(body); });
  body.querySelectorAll('[data-sala]').forEach(b => b.onclick = () => { lojaSala = b.dataset.sala || null; renderLoja(body); });
  ui2Como(body, lojaCat === 'casa' ? 'Como funcionam a entrega e o armazém' : 'Como funciona');
}

/* ---------- 💼 Vagas ---------- */
let vagasFiltro = 'todas';
function ui2Vagas(body) {
  const atual = J.emprego ? emprego(J.emprego) : null;
  let lista = D.empregos.filter(e => e.id !== J.emprego);
  if (vagasFiltro === 'posso') lista = lista.filter(e => !requisitos(e).length);
  if (vagasFiltro === 'perto') lista = lista.filter(e => !e.bairro || e.bairro === J.bairro);
  if (vagasFiltro === 'paga') lista = [...lista].sort((a, z) => z.salario - a.salario);
  const cartao = e => {
    const f = requisitos(e), onde = e.bairro ? bairro(e.bairro)?.nome || '' : tr('Qualquer bairro');
    return `<div class="row dest-card ui2-vaga${f.length ? ' lock' : ''}" data-vaga="${e.id}" role="button" tabindex="0"><div class="dest-foto${e.bairro ? '' : ' obj'}">${e.bairro ? `<img src="img/bairros/${esc(e.bairro)}.webp" alt="" loading="lazy" draggable="false">` : ''}<span class="ui2-arte">${arteListaHTML('emprego', e.id, e.emoji)}</span></div>
      <div class="t"><b>${esc(tr(e.nome))}</b><span class="ui2-paga">${fmtMt(e.salario)}<small> / ${esc(tr('turno'))}</small></span><small class="vg-onde">${icone('pin', 12)} ${esc(onde)}</small>
      ${f.length ? `<div class="vg-req">${f.map(x => `<span class="ou-tag vg-nao">${icone('cadeado', 11)} ${esc(x)}</span>`).join('')}</div>` : `<div class="vg-req"><span class="ou-tag vg-sim">${icone('ok', 11)} ${esc(tr('Podes aceitar'))}</span></div>`}</div>
      <button class="btn sm" data-a="escolher_emprego" data-v="${e.id}" ${f.length ? 'disabled' : ''}>${esc(tr(f.length ? 'Ainda não' : 'Aceitar'))}</button></div>`;
  };
  body.innerHTML = (atual ? `<div class="list" style="margin-bottom:12px">${blocoEmprego(atual)}</div>` : '') +
    ui2Chips([['todas', 'Todas'], ['posso', 'Posso aceitar'], ['perto', 'Perto de ti'], ['paga', 'Pagam mais']], vagasFiltro, 'vf') +
    `<div class="dest-grelha">${lista.map(cartao).join('') || `<div class="empty">${esc(tr('Nenhuma vaga aqui.'))}</div>`}</div>
    <p class="m">${esc(tr('Aceita um emprego aqui e depois vai ao local de trabalho fazer turnos. O estudo e a reputação abrem empregos melhores.'))}</p>
    ${atual ? `<button class="btn ghost full vg-desp" id="bDemitir">${icone('porta', 16)} ${esc(tr('Despedir-me deste emprego'))}</button>` : ''}`;
  body.querySelectorAll('[data-vf]').forEach(b => b.onclick = () => { vagasFiltro = b.dataset.vf; ui2Vagas(body); ui2VagasLigar(body); });
}
function abrirVaga(id) {
  const e = D.empregos.find(x => x.id === id); if (!e) return;
  const reqs = requisitosTodos(e), falta = reqs.filter(r => !r[0]).length;
  const onde = e.bairros?.length ? nomesBairrosEmp(e) : (e.bairro ? bairro(e.bairro)?.nome : tr('Qualquer bairro'));
  const per = e.pericia || e.pericia_ganha, cur = e.curso_req || EMP_CURSOS[e.id] || [];
  const par = D.empregos.filter(x => x.id !== e.id && ((per && (x.pericia || x.pericia_ganha) === per) || (cur.length && (x.curso_req || EMP_CURSOS[x.id] || []).some(c => cur.includes(c))))).sort((a, z) => a.salario - z.salario).slice(0, 6);
  const degraus = CARGOS.map((c, i) => `<div class="vg-deg${i === 0 ? ' ini' : ''}"><b>${esc(tr(c))}</b><small>${fmtMt(Math.round(e.salario * (1 + .25 * i)))}</small></div>`).join('<span class="vg-seta">›</span>');
  const el = sheet(`<div class="vg-folha"><div class="vg-cab"><span class="lj-ic grande">${arteListaHTML('emprego', e.id, e.emoji)}</span><div class="t"><h3>${esc(tr(e.nome))}</h3><span class="ui2-paga">${fmtMt(e.salario)}<small> / ${esc(tr('turno'))}</small></span></div></div>
    <p class="m">${esc(e.descricao || '')}</p>
    <div class="vg-info"><span class="ou-tag">${icone('pin', 12)} ${esc(onde)}</span><span class="ou-tag">${icone('energia', 12)} −${e.energia} ${esc(tr('energia'))}</span>${e.horario_ini != null ? `<span class="ou-tag">${icone('relogio', 12)} ${e.horario_ini}h–${e.horario_fim}h</span>` : ''}${e.vagas_max ? `<span class="ou-tag">${icone('pessoas', 12)} ${e.vagas_max} ${esc(tr('vagas'))}</span>` : ''}${e.publico ? `<span class="ou-tag">${icone('governo', 12)} ${esc(tr('Função pública'))}</span>` : ''}</div>
    <div class="ui2-rot">${esc(tr('Requisitos'))}</div>
    ${reqs.length ? `<div class="vg-reqs">${reqs.map(([ok, t]) => `<span class="ou-tag ${ok ? 'vg-sim' : 'vg-nao'}">${icone(ok ? 'ok' : 'cadeado', 11)} ${esc(t)}</span>`).join('')}</div>` : `<p class="m">${esc(tr('Sem requisitos: podes começar já.'))}</p>`}
    <div class="ui2-rot">${esc(tr('Carreira neste emprego'))}</div>
    <div class="vg-degraus">${degraus}</div>
    <small class="m">${esc(tr('Cada promoção aumenta o salário: ×1,25, ×1,6, ×2 e, no topo, ×2,6. Precisas de 4 turnos por nível e de bom desempenho. Depois pedes a promoção no Perfil.'))}</small>
    ${par.length ? `<div class="ui2-rot">${esc(tr('Carreiras ligadas'))}</div><div class="vg-par">${par.map(x => `<div class="vg-par-l"><span class="t"><b>${esc(tr(x.nome))}</b></span><span class="ui2-paga">${fmtMt(x.salario)}</span><span class="ou-tag ${x.salario > e.salario ? 'vg-sim' : ''}">${x.salario > e.salario ? '↑' : '↓'}</span></div>`).join('')}</div>` : ''}
    <div class="vg-acoes">${falta && reqs.some(r => !r[0] && /estudo|licenciatura|mestrado|curso|média/i.test(r[1])) ? `<button class="btn ghost full" id="vgEstudos">${icone('capelo', 16)} ${esc(tr('Ir para Estudos'))}</button>` : ''}
    ${J.emprego === e.id ? '' : `<button class="btn full" id="vgAceitar" ${falta ? 'disabled' : ''}>${esc(tr(falta ? 'Ainda não cumpres os requisitos' : 'Aceitar este emprego'))}</button>`}</div></div>`);
  el.querySelector('#vgEstudos')?.addEventListener('click', () => { fecharSheets(); abrirTelemovel('universidade'); });
  el.querySelector('#vgAceitar')?.addEventListener('click', async () => { const r = await acao('escolher_emprego', { p_emprego: e.id }); if (r) { fecharSheets(); abrirTelemovel('vagas'); } });
}
function ui2VagasLigar(body) {
  ligarBotoes(body, () => abrirTelemovel('vagas'));
  body.querySelectorAll('.ui2-vaga[data-vaga]').forEach(c => { const abre = ev => { if (ev.target.closest('button')) return; abrirVaga(c.dataset.vaga); }; c.addEventListener('click', abre); c.addEventListener('keydown', ev => { if (ev.key === 'Enter') abre(ev); }); });
  body.querySelectorAll('[data-irtrab]').forEach(b => b.onclick = irTrabalhar);
  body.querySelector('#bDemitir')?.addEventListener('click', async () => { if (!await perguntar('Despedir-te deste emprego? Deixas de receber salário.')) return; if (await acao('demitir_me')) abrirTelemovel('vagas'); });
  ui2Como(body, 'Como funcionam os empregos e os turnos');
}

/* ---------- 🏦 Banco ---------- */
function ui2Banco(body, cr, irt, atraso, prazo) {
  const lin = (op, ic, cor, nome, sub, des) => `<button class="def-row" data-b="${op}" ${des ? 'disabled' : ''}>${defIc(ic, cor)}<div class="t"><b>${esc(tr(nome))}</b><small>${sub}</small></div><span class="def-go">›</span></button>`;
  const podePedir = cr ? fmtMt(Math.max(0, cr.limite - J.divida)) : '…';
  body.innerHTML = `<div class="ui2-saldo"><small>${esc(tr('Carteira'))}</small><b>${saldoMt()}</b>
      <div class="ui2-tres"><span><small>${esc(tr('Poupança'))}</small><b style="color:var(--green)">${fmtMt(J.poupanca)}</b></span><span><small>${esc(tr('Dívida'))}</small><b style="color:${J.divida ? 'var(--red)' : 'inherit'}">${fmtMt(J.divida)}</b></span><span><small>${esc(tr('IRPS esta semana'))}</small><b>${irt ? irt.taxa : 0}%</b></span></div>
      ${J.divida ? `<small class="ui2-aviso${atraso ? ' mau' : ''}">${esc(atraso ? tr('📞 Em atraso! Os cobradores levam 30% da carteira por dia e, ao fim de 7 dias, penhoram um imóvel.') : tr('Prazo: {0} dias.').replace('{0}', prazo))}</small>` : ''}</div>
    ${defSec('O que queres fazer')}<div class="def-list">
      ${lin('depositar', 'dolares', '#3fcf9f', 'Pôr na poupança', esc(tr('Rende 0,5% por dia, até 71.000 MT')))}
      ${lin('levantar', 'mola', '#f19a62', 'Levantar', esc(tr('Volta para a carteira')))}
      ${J.divida ? lin('pagar', 'ok', '#e5484d', 'Pagar dívida', fmtMt(J.divida)) : ''}
      ${lin('emprestar', 'banco', '#5aa0f0', 'Pedir empréstimo', (cr ? esc(tr('Até {0}').replace('{0}', podePedir)) : esc(tr('Indisponível agora'))) + (J.bairro !== 'baixa' ? ' · ' + esc(tr('só ao balcão, na Baixa')) : ''), J.bairro !== 'baixa' || !cr)}
      ${cr ? `<div class="def-row">${defIc('ranking', '#9b6bff')}<div class="t"><b>${esc(tr('Património'))}</b><small>${fmtMt(cr.patrimonio)}</small></div></div>` : ''}
    </div>
    <p class="m">💡 ${esc(tr('Podes pedir até {0}. O limite sobe com a reputação, o estudo, o salário e os imóveis que tens. Comissão de 5% e 7 dias para pagar.').replace('{0}', podePedir))}</p>
    <p class="m">🧾 ${esc(tr('IRPS: nos empregos formais, o salário da semana (segunda a domingo) paga imposto por escalões: até 3.000 MT não paga, depois 10%, 15% acima de 8.000, 20% acima de 20.000 e 25% acima de 50.000. É retido em cada turno.'))}${irt ? ' ' + esc(tr('Salário da semana: {0}.').replace('{0}', fmtMt(irt.bruto))) : ''}</p>`;
  const NOMES = { depositar: 'Pôr na poupança', levantar: 'Levantar', pagar: 'Pagar dívida', emprestar: 'Pedir empréstimo' };
  body.querySelectorAll('[data-b]').forEach(b => b.onclick = () => {
    const op = b.dataset.b;
    pedirValor(esc(tr(NOMES[op])), esc(tr('Quanto? (mínimo 100 MT)')), op === 'pagar' ? J.divida : '', async v => {
      if (!v || v < 100) return toast('Escreve um valor (mínimo 100 MT).', 'mau');
      if (op === 'emprestar') return confirmar(`Pedir ${fmtMt(v)} emprestado?`, `Vais dever ${fmtMt(Math.ceil(v * 1.05))} e a dívida cresce 1,5% por dia. Tens 7 dias. Se não pagares, vêm os cobradores — e depois a penhora.`, 'Pedir empréstimo',
        async () => { if (await acao('banco', { p_acao: op, p_valor: v })) { fecharSheets(); abrirTelemovel('banco'); } });
      if (await acao('banco', { p_acao: op, p_valor: v })) { fecharSheets(); abrirTelemovel('banco'); }
    });
  });
  ui2Historico(body);   // Q18: últimos movimentos de mola
  ui2Como(body, 'Como funcionam os impostos e os empréstimos');
}

/* ---------- 📒 Histórico de dinheiro (Q18) ----------
   Lê as últimas linhas de mola_historico (preenchida por um trigger no servidor) e mostra
   quanto entrou/saiu, de quê e quando. O "motivo" é o nome da função do servidor; traduzimos os mais comuns. */
const MOTIVOS_MOLA = { biscato: 'Biscato', trabalhar: 'Trabalho', banco: 'Banco', comprar_comida: 'Comida', comer: 'Comida', dar_festa: 'Festa', lavra_colher: 'Colheita',
  recolher: 'Prémio diário', enviar_mola: 'Transferência', viajar: 'Viagem', comprar_bilhete: 'Lotaria' };
/* Uma linha do histórico (usada na Carteira e no ecrã "ver mais"). */
function ui2LinhaMola(m) {
  const nome = MOTIVOS_MOLA[m.motivo] || (m.motivo ? m.motivo.replace(/_/g, ' ') : 'Movimento');
  const hora = new Date(m.criado_em).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const cor = m.delta >= 0 ? 'var(--green)' : 'var(--red)';
  return `<div class="def-row"><div class="t"><b>${esc(tr(nome))}</b><small>${hora} · ${esc(tr('saldo'))} ${fmtMt(m.saldo)}</small></div><b style="color:${cor}">${m.delta >= 0 ? '+' : '−'}${fmtMt(Math.abs(m.delta))}</b></div>`;
}
/* Na Carteira só aparecem os 3 últimos; "Ver mais" abre um ecrã com os últimos 50 (guardados 14 dias). */
async function ui2Historico(body) {
  const caixa = document.createElement('div');
  caixa.innerHTML = defSec('Últimos movimentos') + '<div class="def-list" data-hist><p class="m">…</p></div>';
  body.insertBefore(caixa, body.querySelector('.ui2-como') || null);
  const { data } = await sb.from('mola_historico').select('delta,saldo,motivo,criado_em').order('criado_em', { ascending: false }).limit(3);
  const lista = caixa.querySelector('[data-hist]');
  if (!data?.length) { lista.innerHTML = `<p class="m">${esc(tr('Ainda sem movimentos. Aparecem aqui assim que ganhares ou gastares.'))}</p>`; return; }
  lista.innerHTML = data.map(ui2LinhaMola).join('') +
    `<button class="def-row" data-mais><div class="t"><b>${esc(tr('Ver mais'))}</b><small>${esc(tr('Todos os movimentos dos últimos 14 dias'))}</small></div><span class="def-go">›</span></button>`;
  lista.querySelector('[data-mais]').onclick = async () => {
    const el = sheet(`<h3>${esc(tr('Movimentos'))}</h3><div class="def-list"><p class="m">…</p></div>`);
    const r = await sb.from('mola_historico').select('delta,saldo,motivo,criado_em').order('criado_em', { ascending: false }).limit(50);
    el.querySelector('.def-list').innerHTML = (r.data || []).map(ui2LinhaMola).join('') || `<p class="m">${esc(tr('Sem movimentos.'))}</p>`;
  };
}


/* ---------- 🏘️ Imóveis (sem casas ainda) ---------- */
function ui2ImoveisVazio(body) {
  const sitios = ['sommerschield', 'polana_canico', 'costa_do_sol', 'magoanine', 'alto_mae', 'catembe'].filter(id => id !== J.bairro && bairro(id) && provDe(id) === provDe(J.bairro)).slice(0, 4).map(bairro);
  body.innerHTML = `<div class="ui2-heroi"><img src="img/bairros/sommerschield.webp" alt="" draggable="false"><div><b>${esc(tr('Compra a tua primeira casa'))}</b>
      <span>${esc(tr('Custa 60 dias de renda — e depois nunca mais pagas renda. As casas que não usas podes arrendar ou vender.'))}</span></div></div>
    ${sitios.length ? `<div class="ui2-cab"><b class="ui2-rot">${esc(tr('Onde procurar'))}</b><small>${esc(tr('Toca num sítio para ir lá'))}</small></div>${grelhaDestinos(sitios.map(cartaoCidade))}` : ''}
    <p class="m">${esc(tr('Vai a um prédio ou quintal e carrega em «Comprar».'))}</p>`;
  ui2Como(body, 'Como funcionam a compra e o arrendamento');
}

/* ---------- 👤 Perfil ---------- */
function ui2Corpo() {
  const [e, t] = humor();
  const tile = (nome, v, txt, bom) => { const ok = bom ? v >= 50 : v < 60; return `<div class="ui2-stat"><span><span>${esc(tr(nome))}</span><b>${txt}</b></span><i><u style="width:${Math.max(0, Math.min(100, v))}%;background:${ok ? 'var(--green)' : v >= 80 || (bom && v < 25) ? 'var(--red)' : 'var(--gold)'}"></u></i></div>`; };
  const dica = J.stress >= 80 ? 'Precisas de descansar: praia, ginásio, igreja ou uma festa.' : J.solidao >= 70 ? 'Sentes-te sozinho/a. Conversa com alguém ou entra num grupo.' : '';
  return `<div class="ui2-grid ui2-stats">${tile('Humor', J.felicidade ?? 50, `${e} ${esc(tr(t))}`, true)}${tile('Forma física', J.forma, Math.round(J.forma), true)}${tile('Stress', J.stress, Math.round(J.stress), false)}${tile('Solidão', J.solidao, Math.round(J.solidao), false)}</div>
    ${dica ? `<small class="ui2-dica">${esc(tr(dica))}</small>` : ''}
    ${meuLar() ? `<button class="btn full" id="bFesta" style="margin-top:10px">🎉 ${esc(tr('Dar uma festa em casa'))} · ${fmtMt(1100)}</button>` : ''}`;
}
function ui2Perfil(body) {
  if (!ui2()) return;
  body.querySelector('#pvEu')?.parentElement?.classList.add('ui2-topo');
  const lista = body.querySelector(':scope > .list'); if (!lista) return;
  const hoje = document.createElement('div'); hoje.className = 'ui2-grid ui2-hoje';
  [...lista.querySelectorAll(':scope > .row')].filter(r => r.querySelector('#bFamilia, #bPais, [data-a=trabalhar], [data-irtrab]')).forEach(r => hoje.appendChild(r));
  const sec = t => { const d = document.createElement('div'); d.className = 'sec'; d.innerHTML = `<h4>${esc(tr(t))}</h4>`; return d; };
  hoje.querySelectorAll('#bFamilia[disabled], #bPais[disabled]').forEach(b => b.replaceWith(Object.assign(document.createElement('span'), { className: 'ou-tag pf-feito', innerHTML: `${icone('ok', 12)} ${esc(tr('Feito hoje'))}` })));
  if (hoje.children.length) lista.before(sec('Hoje'), hoje);
  lista.before(sec('Definições'));
}

/* ================= grupo 2 (dono 8 nov 12:47 «yes»): Social, Mensagens, Família, Mbilu, Grupos ================= */
const _ui2Retratos = new Map();
function ui2Retrato(j) {
  const ap = typeof apVisivel === 'function' ? apVisivel(j.aparencia || {}, j.idade ?? idadeDe(j)) : (j.aparencia || {});
  const k = JSON.stringify(ap); if (_ui2Retratos.has(k)) return _ui2Retratos.get(k);
  const W = 120, H = 120, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  try { desenhaPessoa(cv.getContext('2d'), W / 2, H + 45, ap, 0.3, false, 1, false, 2.4); } catch (e) { /* sem desenho */ }
  const u = cv.toDataURL(); _ui2Retratos.set(k, u); return u;
}
// retrato largo para os cartões da Social: cabeça e ombros inteiros (o quadrado cortava a cara)
const _ui2RetratosC = new Map();
function ui2RetratoCartao(j) {
  const ap = typeof apVisivel === 'function' ? apVisivel(j.aparencia || {}, j.idade ?? idadeDe(j)) : (j.aparencia || {});
  const k = JSON.stringify(ap); if (_ui2RetratosC.has(k)) return _ui2RetratosC.get(k);
  const W = 240, H = 112, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  try { desenhaPessoa(cv.getContext('2d'), W / 2, 170, ap, 0.3, false, 1, false, 2.4); } catch (e) { /* sem desenho */ }
  const u = cv.toDataURL(); _ui2RetratosC.set(k, u); return u;
}
async function ui2Perfis(ids) {
  ids = [...new Set(ids)].filter(Boolean); if (!ids.length) return {};
  const { data } = await sb.from('jogadores').select('id,nome,aparencia,visto_em,nascido_em,idade_base,bairro').in('id', ids.slice(0, 150));
  return Object.fromEntries((data || []).map(j => [j.id, j]));
}
const ui2Online = j => !!(j?.visto_em && Date.now() - new Date(j.visto_em) < 300e3);
const ui2Av = (j, largo) => `<span class="ui2-av">${j?.aparencia ? `<img src="${(largo ? ui2RetratoCartao(j) : ui2Retrato(j))}" alt="" draggable="false">` : `<b>${esc((j?.nome || '?').slice(0, 1).toUpperCase())}</b>`}${ui2Online(j) ? `<i class="ui2-on" title="${esc(tr('online'))}"></i>` : ''}</span>`;

// 💞 Social: as tuas pessoas em cartões com cara; pílulas «As tuas pessoas · Online · Fofocas»
let socialFiltro = 'pessoas';
async function ui2Social(body, n) {
  if (!ui2()) return;
  const lista = body.querySelector('.list[data-ui2="p"]');
  const chips = document.createElement('div');
  chips.innerHTML = ui2Chips([['pessoas', tr('As tuas pessoas') + ' · ' + n], ['online', 'Online'], ['fofocas', 'Fofocas']], socialFiltro, 'sf');
  const ancora = body.querySelector('.sub2[data-ui2="p"]'); ancora?.before(chips.firstChild);
  body.dataset.f = socialFiltro;
  const vazio = document.createElement('div'); vazio.className = 'empty lj-vazio'; vazio.dataset.ui2 = 'p'; vazio.hidden = true;
  vazio.innerHTML = `<span class="lj-ic grande">${icone('social', 30)}</span><b>${esc(tr('Ninguém online agora'))}</b><small>${esc(tr('Quando os teus amigos entrarem, aparecem aqui.'))}</small>`;
  (lista || ancora)?.after(vazio);
  const aplicar = () => {
    body.dataset.f = socialFiltro;
    body.querySelectorAll('[data-sf]').forEach(x => x.classList.toggle('on', x.dataset.sf === socialFiltro));
    if (ancora) ancora.textContent = socialFiltro === 'online' ? tr('Online agora') : tr('As tuas pessoas');
    vazio.hidden = !(socialFiltro === 'online' && lista && !lista.querySelector('.row.on'));
  };
  body.querySelectorAll('[data-sf]').forEach(b => b.onclick = () => { socialFiltro = b.dataset.sf; aplicar(); });
  aplicar();
  if (!lista) return;
  lista.classList.add('ui2-pessoas');
  const rows = [...lista.querySelectorAll('.row[data-o]')], ps = await ui2Perfis(rows.map(r => r.dataset.o));
  rows.forEach(r => {
    const j = ps[r.dataset.o]; if (!j) return;
    const e = r.querySelector(':scope > .e'); const tag = e?.textContent || '';
    e?.insertAdjacentHTML('beforebegin', ui2Av(j, true)); e?.classList.add('ui2-tag');
    r.classList.toggle('on', ui2Online(j));
    r.style.cursor = 'pointer';
    aplicar();
    r.addEventListener('click', ev => { if (ev.target.closest('button')) return; if (typeof tocarPessoa === 'function') { fecharTelemovel(); tocarPessoa({ id: j.id, nome: j.nome }); } });
  });
}

// 💬 Mensagens: «Online agora» (amigos) e conversas com cara
async function ui2Conversas(c, l) {
  if (!ui2()) return;
  const rows = [...l.querySelectorAll('[data-cv]')];
  const ids = [...new Set([...rows.map(r => r.dataset.cv), ...(typeof amigos !== 'undefined' ? amigos : [])])];
  const ps = await ui2Perfis(ids);
  rows.forEach(r => { const j = ps[r.dataset.cv], e = r.querySelector(':scope > .e'); if (j && e) e.outerHTML = ui2Av(j); });
  const on = [...(typeof amigos !== 'undefined' ? amigos : [])].map(id => ps[id]).filter(ui2Online);
  if (on.length && c.isConnected) {
    const d = document.createElement('div'); d.className = 'ui2-onlines';
    d.innerHTML = `<div class="sub2">${esc(tr('Online agora'))}</div><div class="ui2-fila">${on.map(j => `<button data-cv2="${j.id}" data-nome="${esc(j.nome)}">${ui2Av(j)}<span data-sem-traducao>${esc(j.nome)}</span></button>`).join('')}</div>`;
    c.querySelector('#cvLista')?.before(d);
    d.querySelectorAll('[data-cv2]').forEach(b => b.onclick = () => abrirConversa(b.dataset.cv2, b.dataset.nome));
  }
}

// 👶 Família: o testamento fica num «›» fechado
function ui2Familia(body) {
  if (!ui2()) return;
  const sub = [...body.querySelectorAll('.sub2')].find(s => s.textContent.includes('📜')), rel = sub?.nextElementSibling;
  if (!sub || !rel) return;
  const d = document.createElement('details'); d.className = 'ui2-como';
  d.innerHTML = `<summary>${icone('documento', 18)}<span>${esc(tr('O teu testamento: quem fica com tudo'))}</span><b aria-hidden="true">›</b></summary>`;
  sub.before(d); sub.remove(); d.appendChild(rel); rel.style.margin = '0 12px 12px';
}

// 🤝 Grupos: primeiro o tipo, depois os grupos em cartões com foto; fundar abre uma janela
let grupoTipo = '';
let grupoAqui = false;
function ui2Grupos(body, gs, fundou, formHTML, aoFundar) {
  const filtra = l => l.filter(g => (!grupoTipo || g.tipo === grupoTipo) && (!grupoAqui || g.bairro === J.bairro));
  const meus = filtra(gs.filter(g => g.eu)), outros = filtra(gs.filter(g => !g.eu));
  const lin = g => {
    const [e] = TIPO_GRUPO[g.tipo] || ['👥'], nb = esc(bairro(g.bairro)?.nome || g.bairro);
    const u = g.eu && g.ultima, sub = u ? `${esc(u.de === uid ? tr('Tu') : (u.nome || '?'))}: ${esc(String(u.texto).slice(0, 48))}` : `📍 ${nb} · ${g.n} ${esc(tr(g.n === 1 ? 'membro' : 'membros'))}`;
    const dir = g.eu ? `<div class="cv-dir">${u ? `<time>${cvQuando(u.em)}</time>` : ''}${g.novas ? `<span class="cv-n">${g.novas > 99 ? '99+' : g.novas}</span>` : ''}</div>` : `<button class="btn sm ghost" data-entrar-g="${g.id}">${esc(tr('Juntar-me'))}</button>`;
    return `<div class="cv-lin gr-lin ${g.novas ? 'nova' : ''}" data-gr="${g.id}" role="button" tabindex="0"><span class="e gr-ic">${e}</span><div class="t"><b data-sem-traducao>${esc(g.nome)}</b><small data-sem-traducao>${sub}</small>${g.eu ? '' : `<small class="gr-mais" data-sem-traducao>${g.descricao ? esc(g.descricao) : nb}</small>`}</div>${dir}</div>`;
  };
  body.innerHTML = `<div class="gr-topo"><p class="ui2-q">${esc(tr('Menos stress, menos solidão, amigos novos. Escolhe um tipo de grupo.'))}</p>${fundou ? '' : `<button class="gr-novo" id="ui2Fundar" aria-label="${esc(tr('Fundar o teu grupo'))}" title="${esc(tr('Fundar o teu grupo'))} · ${fmtMt(3600)}">＋</button>`}</div>
    <div class="ui2-tres ui2-tipos">${[['', '✨', 'Todos'], ['clube', '⚽', 'Futebol'], ['igreja', '⛪', 'Igrejas'], ['associacao', '🤝', 'Associações']].map(([k, e, n]) => `<button class="ui2-mini${grupoTipo === k ? ' on' : ''}" data-gt="${k}"><span class="e">${e}</span><b>${esc(tr(n))}</b></button>`).join('')}</div>
    <div class="gr-filtro"><button class="ui2-pil${grupoAqui ? ' on' : ''}" data-gb>📍 ${esc(tr('Só no meu bairro'))}</button></div>
    ${meus.length ? `<div class="sub2">${esc(tr('Os teus grupos'))}</div><div class="cv-lista">${meus.map(lin).join('')}</div>` : ''}
    <div class="sub2">${esc(tr('Outros grupos'))}</div>${outros.length ? `<div class="cv-lista">${outros.map(lin).join('')}</div>` : `<div class="empty">${esc(tr('Nenhum grupo aqui.'))}</div>`}
    <p class="m">${esc(tr('Igrejas, equipas e associações: participar tira stress e solidão, e ficas amigo/a de quem lá estiver. Para participar tens de estar no bairro do grupo.'))}</p>`;
  const refaz = () => ui2Grupos(body, gs, fundou, formHTML, aoFundar);
  body.querySelectorAll('[data-gt]').forEach(b => b.onclick = () => { grupoTipo = b.dataset.gt; refaz(); });
  body.querySelector('[data-gb]')?.addEventListener('click', () => { grupoAqui = !grupoAqui; refaz(); });
  body.querySelector('#ui2Fundar')?.addEventListener('click', () => { const el = sheetTel(`<h3>${esc(tr('Fundar um grupo'))} · ${fmtMt(3600)}</h3>${formHTML}`); el.querySelector('#fGrupo')?.addEventListener('submit', e => { e.preventDefault(); aoFundar(el); }); });
  ligarGrupos(body, () => abrirTelemovel('grupos'));
  body.querySelectorAll('[data-gr]').forEach(r => { const ir = ev => { if (ev.target.closest('button')) return; abrirGrupo(+r.dataset.gr); }; r.onclick = ir; r.onkeydown = ev => { if (ev.key === 'Enter') ir(ev); }; });
  ui2Como(body, 'Como funcionam os grupos');
}

// 📸 Mbilu (e onde houver o compositor): fechado numa linha; abre ao tocar
document.addEventListener('focusin', e => { if (e.target?.id === 'mTxt' && e.target.closest('.ui2')) e.target.closest('.compor')?.classList.add('aberto'); });

/* ================= grupo 3 (dono 8 nov 14:03 «yes / do that»): Objetivos, Notícias, Jornal, Canal, Ricos, Tempo ================= */
// pílula no canto direito do topo da app («3 por recolher», «Tu: 7.º»…)
function ui2Pilula(body, txt) {
  const s = body?.parentElement?.querySelector(':scope > .topo > span:last-child'); if (!s) return;
  s.innerHTML = txt ? `<b class="ui2-pil">${esc(txt)}</b>` : '';
}
const ui2Badge = n => n ? `<i class="ui2-badge">${n}</i>` : '';

/* ---------- ⭐ Objetivos: primeiro escolher o quê (Diário · Hoje · Ambição · Conquistas) ---------- */
let objCasa = true;
function ui2Objetivos(body, contar) {
  const ks = ['diario', 'hoje', 'ambicao', 'conquistas'], tot = ks.reduce((s, k) => s + contar(k), 0);
  const h = obj.hoje, feitas = h.lista.filter(t => t.feito >= t.n).length;
  const a = (obj.ambicoes || []).find(x => x.id === obj.ambicao), marcos = obj.marcos || [];
  const cs = obj.conquistas || [], tem = cs.filter(c => c.tem).length;
  const pg = dia ? streakProg(dia) : { pct: 4, faltam: 0 }, pct = pg.pct, faltam = pg.faltam, nv = streakNivel(dia ? dia.dias : 0);
  const maisCheio = ks.map(k => [k, contar(k)]).sort((x, y) => y[1] - x[1])[0];
  const card = (k, ic, nome, sub, extra) => `<button class="ui2-acao ob-c-${k}${contar(k) ? ' ob-pend' : ''}" data-objk="${k}"${k === 'ambicao' && a && typeof ambCor === 'function' && ambCor(a) ? ` style="--ac:${ambCor(a)}"` : ''}>${ui2Badge(contar(k))}<span class="ui2-ic">${ic}</span><b>${esc(tr(nome))}</b><small>${sub}</small>${extra ? `<small class="ui2-ouro">${extra}</small>` : ''}</button>`;
  body.innerHTML = `${dia ? `<div class="ui2-seq info" style="--fogo:${nv.cor}"><span class="lj-ic ob-chama">${icone('fogo', 30)}</span><div><b>${dia.dias} ${esc(tr(dia.dias === 1 ? 'dia seguido' : 'dias seguidos'))} · ${esc(tr(nv.nome))}</b>
      <i><u style="width:${pct}%;background:${nv.cor}"></u></i><small>${esc(tr('Faltam {0} dias para o próximo prémio').replace('{0}', faltam))} · ${esc(tr('melhor'))}: ${dia.melhor}</small></div></div>` : ''}
    ${tot ? `<button class="jn-calmo ob-rec" data-objk="${maisCheio[0]}"><span class="lj-ic">${icone('presente', 22)}</span><span class="t"><b>${esc(tr(tot === 1 ? 'Tens 1 prémio por recolher' : 'Tens {0} prémios por recolher').replace('{0}', tot))}</b><small>${esc(tr('Toca para recolher'))}</small></span><b class="ui2-val">›</b></button>` : ''}
    <p class="ui2-q">${esc(tr('O que queres ver?'))}</p>
    <div class="ui2-grid">
      ${card('diario', icone('fogo', 22), 'Diário', esc(tr('Chama, baú e ranking')), dia && (dia.bau || dia.roda) ? esc(tr('Por abrir')) : '')}
      ${card('hoje', icone('relogio', 22), 'Hoje', esc(tr('{0} de {1} tarefas').replace('{0}', feitas).replace('{1}', h.lista.length)), h.bonus ? esc(tr('Completo')) : '+' + fmtMt(360))}
      ${card('ambicao', a ? ambIc(a, 22) : icone('bandeira', 22), 'Ambição', a ? `${esc(a.nome)} · ${marcos.filter(m => m.feito).length} ${esc(tr('de'))} 4` : esc(tr('Escolhe a tua ambição')))}
      ${card('conquistas', icone('ranking', 22), 'Conquistas', esc(tr('{0} de {1}').replace('{0}', tem).replace('{1}', cs.length)))}
    </div>
    <p class="m">${esc(tr('Todos os dias: abre o baú, roda a roda e faz as três tarefas do dia. A ambição é o teu grande objetivo de vida, com quatro marcos. As conquistas vêm sozinhas, à medida que jogas. Cada prémio recolhe-se aqui.'))}</p>`;
  body.querySelectorAll('[data-objk]').forEach(b => b.onclick = () => { objAba = b.dataset.objk; objCasa = false; desenharObjetivos(body); body.scrollTop = 0; });
  ui2Como(body, 'Como funciona');
}
// dentro de uma secção: as abas dão lugar a uma barra «‹ Objetivos» sempre à vista
function ui2ObjVoltar(body) {
  if (!ui2()) return;
  const ab = body.querySelector(':scope > .abas'); if (!ab) return;
  const nomes = { diario: 'Diário', hoje: 'Hoje', ambicao: 'Ambição', escolher: 'Ambição', conquistas: 'Conquistas' };
  const c = document.createElement('div'); c.className = 'lj-fixo'; c.innerHTML = ui2Voltar4('Objetivos', nomes[objAba] || '');
  c.querySelector('[data-ui2v]').onclick = () => { objCasa = true; desenharObjetivos(body); };
  ab.replaceWith(c); ui2Pilula(body, '');
  ui2Como(body, 'Como funciona');
}

/* ---------- 🔔 Notícias: o que é novo primeiro, com filtros ---------- */
let notFiltro = 'tudo', notAntigas = false;
const NOT_CAT = [
  ['premios', /conquista|prémio|recolhe|objetivo|coroa|ouro|vip/i, '#ffcb00', '🏆'],
  ['casa', /casa|arrend|móve|armaz|renda|vivenda|apartamento|quarto|penthouse/i, '#ffcb00', '🏠'],
  ['pessoas', /amizade|amig|namor|casou|casar|bebé|filh|mensagem|elogi|presente|festa|seguir|segue/i, '#8fa8ff', '👥'],
  ['dinheiro', /kz|banco|salário|pag|dívida|mola|empréstimo|imposto/i, '#4cc38a', '💰']];
const notCats = ev => NOT_CAT.filter(([, re]) => re.test(ev.texto)).map(([k]) => k);
const NT_TIPOS = [   // a primeira que bater é a categoria da notificação
  ['premios', /conquista|prémio|marco|recolhe|objetivo|coroa|\bouro\b|vip|ambição/i, 'presente', '#a78bfa'],
  ['dinheiro', /mola-?pay|m-?mola|m-?mola|banco|salário|\bkz\b|\bmt\b|\bpag|dívida|mola|empréstimo|imposto/i, 'carteira', '#4cc38a'],
  ['casa', /casa|arrend|móve|armaz|renda|vivenda|apartamento|quarto|penthouse/i, 'casa', '#ff9a5a'],
  ['pessoas', /amizade|amig|namor|casou|casar|bebé|filh|mensagem|elogi|presente|festa|seguir|segue/i, 'pessoas', '#ff8fb1']];
const ntCat = t => NT_TIPOS.find(([, re]) => re.test(t)) || ['outras', null, 'noticias', '#8fa8ff'];
const ntLimpo = () => ls.get('vel_limpo_' + uid) || '';
const ntTempo = t => { const r = String(tempoRel(t)); return /^\d/.test(r) ? 'há ' + r.replace(/^(\d+) d$/, (m, n) => n + (n === '1' ? ' dia' : ' dias')) : r; };
function ui2Noticias(body) {
  const lido = ls.get('vel_lido_' + uid) || '', limpo = ntLimpo();
  const todas = (eventos || []).filter(e => e.criado_em > limpo);
  const novas = todas.filter(e => e.criado_em > lido).length;
  marcarLidas();
  const info = e => {
    const txt = e.texto.replace(/^\p{Extended_Pictographic}️?\s*/u, ''), c = ntCat(txt), msg = txt.match(/^Nova mensagem de (.+?)\.?$/);
    const amigo = /quer ser teu amigo/i.test(txt), seg = /seguir-te/i.test(txt), rec = e.tipo === 'objetivo' || /Recolhe/.test(e.texto);
    return { e, txt, cat: c[0], ic: msg ? 'mensagens' : c[2], cor: msg ? '#2dd4bf' : c[3], msg: msg ? msg[1] : null, rec,
      dest: msg ? 'mensagens' : amigo ? 'social' : seg ? 'muxima' : c[0] === 'premios' ? 'objetivos' : c[0] === 'dinheiro' ? 'banco' : c[0] === 'casa' ? 'imoveis' : null };
  };
  const todasI = todas.map(info);
  const cont = k => k === 'tudo' ? todasI.length : todasI.filter(x => x.cat === k).length;
  const lista = todasI.filter(x => notFiltro === 'tudo' || x.cat === notFiltro);
  const idade = x => (Date.now() - new Date(x.e.criado_em)) / 1000;
  const agora = lista.filter(x => idade(x) < 3600), hoje = lista.filter(x => idade(x) >= 3600 && idade(x) < 86400), antigas = lista.filter(x => idade(x) >= 86400);
  const verAntigas = notAntigas || (!agora.length && !hoje.length);
  // várias mensagens do mesmo remetente numa só linha
  const juntar = l => { const m = new Map(); l.forEach(x => { const k = x.msg ? 'm:' + x.msg : 'u:' + x.e.id + x.txt; if (m.has(k)) m.get(k).n++; else m.set(k, { ...x, n: 1 }); }); return [...m.values()]; };
  const linha = (x, grande) => {
    const nova = x.e.criado_em > lido, tit = x.msg ? (x.n > 1 ? `${x.msg} · ${x.n} ${tr('mensagens')}` : tr('Nova mensagem de {0}').replace('{0}', x.msg)) : x.txt;
    const corte = x.msg ? -1 : tit.search(/[.!?](\s|$)/), t1 = corte > 0 && corte < 90 ? tit.slice(0, corte + 1) : tit.slice(0, 90), resto = x.msg ? '' : tit.slice(t1.length).trim();
    const tag = x.dest || x.rec ? 'button' : 'div';
    return `<${tag} class="ui2-nota nt-l${grande ? ' grande' : ''}${nova ? ' nt-nova' : ''}" ${x.dest || x.rec ? `data-ntd="${x.rec ? 'objetivos' : x.dest}"` : ''}><span class="lj-ic nt-ic" style="--c:${x.cor}">${icone(x.ic, 20)}</span>
      <span class="t"><b>${esc(t1)}</b><small>${resto ? esc(resto.length > 80 ? resto.slice(0, 78) + '…' : resto) + ' · ' : ''}${esc(ntTempo(x.e.criado_em))}</small></span>${nova ? '<i class="nt-ponto"></i>' : ''}${x.rec ? `<span class="dest-preco">${esc(tr('Recolher'))} ›</span>` : ''}</${tag}>`;
  };
  const sec = (t, l, grande) => l.length ? `<div class="ui2-rot">${esc(tr(t))}</div><div class="${grande ? 'nt-grupo' : 'ui2-caixa'}">${juntar(l).map(x => linha(x, grande)).join('')}</div>` : '';
  const chips = [['tudo', 'Tudo'], ['dinheiro', 'Dinheiro'], ['pessoas', 'Pessoas'], ['casa', 'Casa'], ['premios', 'Prémios']];
  const topo = todasI.length ? `<div class="nt-topo"><span>${novas ? `<b>${esc(tr(novas === 1 ? '1 nova' : '{0} novas').replace('{0}', novas))}</b>` : esc(tr('Tudo lido'))}</span><button type="button" id="ntLimpar">${icone('fechar', 14)} ${esc(tr('Limpar tudo'))}</button></div>` : '';
  body.innerHTML = topo + `<div class="ui2-chips">${chips.map(([k, n]) => `<button class="${k === notFiltro ? 'on' : ''}${k !== 'tudo' && !cont(k) ? ' nt-vazio' : ''}" data-nf="${k}">${esc(tr(n))}${cont(k) ? ` <i class="nt-n">${cont(k)}</i>` : ''}</button>`).join('')}</div>`
    + (lista.length ? sec('Agora mesmo', agora, true) + sec('Hoje', hoje) + (antigas.length ? verAntigas ? sec('Mais antigas', antigas) : `<button class="ui2-mais" id="ui2Antigas">${esc(tr('Ver mais antigas'))} · ${antigas.length} <b aria-hidden="true">›</b></button>` : '')
      : `<div class="empty lj-vazio"><span class="lj-ic grande">${icone('noticias', 30)}</span><b>${esc(tr(notFiltro === 'tudo' ? 'Nada de novo por aqui' : 'Nada nesta categoria'))}</b><small>${esc(tr('Quando acontecer alguma coisa, aparece aqui.'))}</small></div>`);
  body.querySelectorAll('[data-nf]').forEach(b => b.onclick = () => { notFiltro = b.dataset.nf; notAntigas = false; ui2Noticias(body); });
  body.querySelector('#ui2Antigas')?.addEventListener('click', () => { notAntigas = true; ui2Noticias(body); });
  body.querySelector('#ntLimpar')?.addEventListener('click', async () => {
    if (!await perguntar(tr('Limpar todas as notificações?'))) return;
    ls.set('vel_limpo_' + uid, new Date().toISOString()); notAntigas = false; atualizarPontoTel(); ui2Noticias(body);
  });
  body.querySelectorAll('[data-ntd]').forEach(b => b.onclick = () => { if (b.dataset.ntd === 'objetivos') window._objDireto = false; abrirTelemovel(b.dataset.ntd); });
}

/* ---------- 📰 Jornal: a manchete e secções ---------- */
let jornalSec = null;
function ui2Jornal(body, noticias, coroas, virais) {
  const corpo = t => t.replace(/^\p{Extended_Pictographic}️?\s*/u, '');
  const passadas = COROAS.map(([t, e, nome, fmt]) => { const c = (coroas?.coroas || []).find(x => x.tipo === t); return c && { t, e, nome, fmt, c }; }).filter(Boolean);
  const rico = passadas.find(p => p.t === 'rico'), capa = noticias[0];
  const loc = typeof provLoc === 'function' ? provLoc() : 'pt-PT';
  const dia = new Date().toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Maputo' });
  const diasSeg = (8 - new Date().getDay()) % 7 || 7;
  const voltar = t => { const c = document.createElement('div'); c.className = 'lj-fixo'; c.innerHTML = ui2Voltar4('Jornal', t); c.querySelector('[data-ui2v]').onclick = () => { jornalSec = null; ui2Jornal(body, noticias, coroas, virais); body.scrollTop = 0; }; return c; };
  const vazio = (ic, t, s) => `<div class="empty lj-vazio"><span class="lj-ic grande">${icone(ic, 30)}</span><b>${esc(tr(t))}</b><small>${esc(s)}</small></div>`;
  const regra = `<p class="m">${esc(tr('Fecha domingo à meia-noite. Quem ganhar leva a coroa e +5 de reputação.'))}</p>`;
  let h = '', barra = null;
  if (jornalSec === 'coroas') {
    barra = voltar('Coroas');
    h = passadas.length ? `<div class="coroas">${passadas.map(({ t, e, nome, fmt, c }, i) => `<div class="coroa-c ${c.id === uid ? 'eu' : ''}">
        ${t === 'crew' || !c.aparencia ? `<div class="sem-av">${e}</div>` : `<canvas id="cor${i}" width="160" height="200"></canvas>`}
        <small class="tit">${e} ${nome}</small><b>${esc(c.nome)}</b><small>${fmt(c.valor)}</small></div>`).join('')}</div>` + regra
      : vazio('coroa', 'Ainda ninguém foi coroado/a', tr('As coroas saem à segunda-feira, daqui a {0} dias.').replace('{0}', diasSeg)) + regra;
  } else if (jornalSec === 'semana') {
    barra = voltar('Esta semana');
    const agora = COROAS.map(([t, e, nome]) => { const l = (coroas?.agora || {})[t] || []; return l.length ? `<div class="nota"><span>${e}</span><div><b>${nome}</b><small>${l.map((p, i) => `${i + 1}. ${esc(p.nome)} — ${t === 'rico' ? fmtMt(p.valor) : fmtN(p.valor)}`).join(' · ')}</small></div></div>` : ''; }).join('');
    h = (agora || vazio('grafico', 'Ainda ninguém pontuou', tr('Sê o primeiro a pontuar esta semana.'))) + regra;
  } else if (jornalSec === 'mexericos') {
    barra = voltar('Mexericos');
    h = `<p class="m">${esc(tr('Aparecem sozinhos, conforme as pessoas vivem a cidade. Não se escrevem. Mostram o nome de utilizador, e um casamento só aparece se os dois quiserem.'))}</p>`
      + (virais.length ? `<div class="ui2-rot">${esc(tr('Viral no Mbilu'))}</div><div class="list">${virais.map(p => `<div class="row"><span class="lj-ic">${icone('fogo', 20)}</span><div class="t"><b>"${esc(p.texto.slice(0, 70))}"</b><small>${esc(p.nome)} · ${fmtN(gostosDe(p))} ${esc(tr('gostos'))}</small></div></div>`).join('')}</div>` : '')
      + (noticias.length ? `<div class="ui2-rot">${esc(tr('Últimas'))}</div><div class="list">${noticias.map(n => `<div class="row"><span class="lj-ic">${icone('mensagens', 20)}</span><div class="t"><b>${esc(corpo(n.texto))}</b><small>${esc(bairro(n.bairro)?.nome || 'Maputo')} · ${esc(tr('há'))} ${esc(tempoRel(n.criado_em))}</small></div></div>`).join('')}</div>`
        : vazio('mensagens', 'Ainda não há mexericos', tr('Vai viver a cidade!')));
  } else if (jornalSec === 'eleicoes') {
    barra = voltar('Eleições');
    h = '<div id="jnEl"></div>';
  } else {
    const fof24 = noticias.filter(n => Date.now() - new Date(n.criado_em) < 864e5).length;
    const el = typeof PROV !== 'undefined' && PROV ? (PROV.eleicoes || [])[0] : null;
    const foto = capa?.bairro && bairro(capa.bairro) ? capa.bairro : 'mutamba';
    const manchete = rico ? [tr('{0} é o/a mais rico/a da semana').replace('{0}', rico.c.nome), fmtMt(rico.c.valor), 'coroas'] : capa ? [corpo(capa.texto), `${bairro(capa.bairro)?.nome || 'Maputo'} · há ${tempoRel(capa.criado_em)}`, 'mexericos'] : null;
    const sec = (k, ic, cor, nome, sub, acao, dest) => `<button class="row dest-card ui2-secj${dest ? ' jn-ativa' : ''}" data-js="${k}"><div class="dest-foto" style="--c:${cor}"><span class="e">${icone(ic, 34)}</span></div><div class="t"><b>${esc(tr(nome))}</b><small>${esc(sub)}</small></div><span class="dest-preco">${esc(acao)} ›</span></button>`;
    h = `<div class="ui2-rot" style="margin-top:0">${esc(dia)}</div>`
      + (manchete ? `<button class="ui2-manchete" data-js="${manchete[2]}"><img src="img/bairros/${esc(foto)}.webp" alt="" draggable="false"><span><i>${esc(tr('MANCHETE'))}</i><b>${esc(manchete[0])}</b><small>${esc(manchete[1])}</small></span></button>`
        : `<div class="jn-calmo"><span class="lj-ic">${icone('jornal', 22)}</span><span class="t"><b>${esc(tr('Dia calmo em Maputo'))}</b><small>${esc(tr('Nada a reportar por agora.'))}</small></span></div>`)
      + `<p class="ui2-q">${esc(tr('Secções do jornal'))}</p><div class="dest-grelha">
        ${sec('coroas', 'coroa', '#ffcb00', 'Coroas', tr('Os campeões da semana'), passadas.length ? tr(passadas.length === 1 ? '{0} coroa' : '{0} coroas').replace('{0}', passadas.length) : tr('Saem segunda'))}
        ${sec('semana', 'grafico', '#8fa8ff', 'Esta semana', tr('Quem vai à frente'), tr('Ver tabela'))}
        ${sec('mexericos', 'mensagens', '#ff8fb1', 'Mexericos', tr('O que se diz nos bairros'), fof24 ? tr('{0} novos').replace('{0}', fof24) : tr('Ler'))}
        ${sec('eleicoes', 'governo', '#4cc38a', 'Eleições', tr('Quem se candidata nos municípios'), el ? tr('Fecha {0}').replace('{0}', new Date(el.fecha_em).toLocaleDateString(loc, { weekday: 'long', timeZone: 'Africa/Maputo' })) : tr('Ver'), !!el)}
      </div>
      <p class="m"><b>${esc(tr('Coroas'))}:</b> ${esc(tr('Todas as semanas há sete coroas: o/a mais rico/a, o/a mais popular, o/a melhor cozinheiro/a, condutor/a, o/a mais trabalhador/a, o rei ou a rainha do Jet Ski e a melhor crew. Ganha-se vivendo o jogo, sem votação: contam o dinheiro, os gostos, os pratos, as viagens, os turnos e os pontos da semana. Fecha domingo à meia-noite, as coroas saem à segunda e quem ganhar leva a coroa e +5 de reputação.'))}</p>
      <p class="m"><b>${esc(tr('Esta semana'))}:</b> ${esc(tr('A tabela provisória: quem vai à frente em cada coroa até agora. Muda ao longo da semana.'))}</p>
      <p class="m"><b>${esc(tr('Mexericos'))}:</b> ${esc(tr('O que acontece nos bairros, com o nome de utilizador. Aparece sozinho conforme as pessoas vivem a cidade, não se escreve. Um casamento só aparece se os dois quiserem.'))}</p>
      <p class="m"><b>${esc(tr('Eleições'))}:</b> ${esc(tr('Quem se candidata a administrador de cada município e como vão os votos. Para votar vais ao Governo.'))}</p>`;
  }
  body.innerHTML = h;
  if (barra) body.prepend(barra);
  body.querySelectorAll('[data-js]').forEach(b => b.onclick = () => {
    jornalSec = b.dataset.js || null; ui2Jornal(body, noticias, coroas, virais); body.scrollTop = 0;
  });
  if (jornalSec === 'coroas') ligarCoroas(coroas);
  if (jornalSec === 'eleicoes') renderEleicoesJornal(body.querySelector('#jnEl'));
  if (!jornalSec) ui2Como(body, 'Como funciona o Jornal');
}

/* ---------- 📢 Canal: a última novidade em grande, as outras em cartões ---------- */
function ui2Canal(body) {
  ui2Pilula(body, tr('Equipa oficial'));
  const quando = p => new Date(p.publicar_em).toLocaleDateString(typeof lingua !== 'undefined' && lingua === 'en' ? 'en-GB' : typeof lingua !== 'undefined' && lingua === 'fr' ? 'fr-FR' : 'pt-PT', { day: 'numeric', month: 'short' });
  const tag = p => `<i class="ui2-tag">${esc(tr(p.patrocinado ? 'Patrocinado' : 'Novidade'))}</i>`;
  const st = p => canalTexto(p).proprio ? ' data-sem-traducao' : '';
  const curto = (t, n) => t.length > n ? t.slice(0, n - 1) + '…' : t;
  const [p0, ...resto] = canalPosts, dois = resto.slice(0, 2), antes = resto.slice(2);
  const cab = `<div class="cn-cab"><span class="cn-logo">V</span><div><b>Vida em Moz <i class="cn-ok" title="${esc(tr('Equipa oficial'))}">✓</i></b><small>${esc(tr('Canal oficial · novidades, eventos e avisos'))}</small></div></div>`;
  body.innerHTML = cab + (p0 ? `
    <button class="ui2-post" data-cp="0"><img src="${esc(p0.imagem || 'img/bairros/mutamba.webp')}" alt="" loading="lazy" draggable="false"><span>
      <span class="ui2-quando">${tag(p0)}<small>${quando(p0)}</small></span><b${st(p0)}>${esc(canalTexto(p0).titulo)}</b><small${st(p0)}>${esc(curto(canalTexto(p0).texto, 120))}</small></span></button>
    ${dois.length ? `<div class="dest-grelha">${dois.map((p, i) => `<button class="row dest-card" data-cp="${i + 1}"><div class="dest-foto">${p.imagem ? `<img src="${esc(p.imagem)}" alt="" loading="lazy" draggable="false">` : `<span class="e">${p.patrocinado ? '🤝' : '📢'}</span>`}</div>
      <div class="t"><b${st(p)}>${esc(curto(canalTexto(p).titulo, 50))}</b><small>${quando(p)}</small></div><span class="dest-preco">${esc(tr('Ler'))} ›</span></button>`).join('')}</div>` : ''}
    ${antes.length ? `<div class="ui2-rot">${esc(tr('Anteriores'))}</div><div class="ui2-caixa">${antes.map((p, i) => `<button class="ui2-nota" data-cp="${i + 3}"><span class="t"><b${st(p)}>${esc(curto(canalTexto(p).titulo, 60))}</b><small>${quando(p)}</small></span><span class="dest-preco">›</span></button>`).join('')}</div>` : ''}`
    : `<div class="cn-vazio"><span>📢</span><b>${esc(tr('Ainda não há publicações'))}</b><small>${esc(tr('Quando a equipa tiver novidades, eventos ou sorteios, aparecem aqui.'))}</small></div>`);
  const appNome = id => (APPS.find(a => a.id === id) || {}).n;
  body.querySelectorAll('[data-cp]').forEach(b => b.onclick = () => {
    const p = canalPosts[+b.dataset.cp], c = canalTexto(p), s = st(p);
    const el = sheetTel(`${p.patrocinado ? `<small class="canalPat">${tr('Patrocinado')}${p.marca ? ` · <span data-sem-traducao>${esc(p.marca)}</span>` : ''}</small>` : ''}
      ${p.imagem ? `<img src="${esc(p.imagem)}" alt="" style="width:100%;border-radius:12px;display:block;margin-bottom:10px">` : ''}
      <h3${s} style="margin:0 0 6px">${esc(c.titulo)}</h3><p class="m"${s} style="white-space:pre-line;margin:0">${esc(c.texto)}</p>
      <small style="display:block;color:var(--dim);margin-top:8px">${quando(p)}</small>
      ${p.botao_app && appNome(p.botao_app) ? `<button class="btn full" data-canal-app="${esc(p.botao_app)}" style="margin-top:12px">${tr('Abrir')} ${esc(tr(appNome(p.botao_app)))}</button>` : ''}`);
    el.querySelector('[data-canal-app]')?.addEventListener('click', () => abrirTelemovel(p.botao_app));
  });
}

/* ---------- 🏆 Ricos: pódio, filtros e a tua posição sempre à vista ---------- */
let ricosFiltro = 'maputo', ricosAmigos = null;
async function ui2Ranking(body, data) {
  if (ricosFiltro === 'amigos' && !ricosAmigos) {
    const { data: rel } = await sb.from('relacoes').select('a,b').or(`a.eq.${uid},b.eq.${uid}`);
    ricosAmigos = new Set([uid, ...(rel || []).map(r => r.a === uid ? r.b : r.a)]);
  }
  const lista = data.filter(p => ricosFiltro === 'bairro' ? p.bairro === J.bairro || p.id === uid : ricosFiltro === 'amigos' ? ricosAmigos.has(p.id) : true);
  const meu = data.findIndex(p => p.id === uid);
  const pod = lista.slice(0, 3), ordem = [1, 0, 2].filter(i => pod[i]);
  const av = (p, i) => `<span class="ui2-podav p${i + 1}">${p.aparencia ? `<img src="${ui2Retrato(p)}" alt="" draggable="false">` : `<b>${esc(p.nome.slice(0, 2).toUpperCase())}</b>`}</span>`;
  const eu = lista.findIndex(p => p.id === uid);
  const linha = (p, i) => `<div class="ui2-nota${p.id === uid ? ' eu' : ''}"><b class="ui2-pos">${i + 1}</b><span class="ui2-podav" style="width:38px;height:38px;border-width:2px;flex:none">${p.aparencia ? `<img src="${ui2Retrato(p)}" alt="" draggable="false">` : `<b>${esc(p.nome.slice(0, 2).toUpperCase())}</b>`}</span><span class="t"><b>${esc(p.nome)}</b><small>${esc(bairro(p.bairro)?.nome || '')}${p.imoveis ? ` · 🏘️ ${p.imoveis}` : ''}</small></span><b class="ui2-val">${ui2CurtoMt(p.patrimonio)}</b></div>`;
  body.innerHTML = ui2Chips([['maputo', 'Moçambique'], ['bairro', 'O meu bairro'], ['amigos', 'Amigos']], ricosFiltro, 'rf')
    + (pod.length ? `<div class="ui2-podio">${ordem.map(i => { const p = pod[i]; return `<div class="ui2-pod p${i + 1}${p.id === uid ? ' eu' : ''}">${i === 0 ? `<span class="cor">${icone('coroa', 22)}</span>` : ''}${av(p, i)}<b>${esc(p.nome)}</b><small>${ui2CurtoMt(p.patrimonio)}</small><span class="degrau">${i + 1}</span></div>`; }).join('')}</div>` : `<div class="empty">${esc(tr('Ninguém aqui ainda.'))}</div>`)
    + (lista.length > 3 ? `<div class="ui2-caixa">${lista.slice(3).map((p, i) => p.id === uid ? '' : linha(p, i + 3)).join('')}</div>` : '')
    + (eu >= 0 ? `<div class="ui2-eu"><b class="ui2-pos">${eu + 1}</b><span class="t"><b>${esc(tr('Tu'))} · ${esc(J.nome)}</b><small>${eu === 0 ? esc(tr('És o/a mais rico/a daqui!')) : esc(tr('Faltam {0} para o {1}.º lugar').replace('{0}', ui2CurtoMt(Math.max(1, lista[eu - 1].patrimonio - lista[eu].patrimonio))).replace('{1}', eu))}</small></span><b class="ui2-val">${ui2CurtoMt(lista[eu].patrimonio)}</b></div>`
      : `<div class="ui2-eu"><span class="t"><b>${esc(tr('Tu'))} · ${esc(J.nome)}</b><small>${esc(tr('Ainda fora da lista dos 30 mais ricos. Trabalha, poupa e compra casas!'))}</small></span></div>`)
    + `<p class="m">${esc(tr('Património = carteira + poupança + imóveis − dívidas. A lista mostra os 30 mais ricos de Moçambique; «O meu bairro» e «Amigos» mostram quem deles mora onde tu moras ou é teu amigo/a.'))}</p>`;
  body.querySelectorAll('[data-rf]').forEach(b => b.onclick = () => { ricosFiltro = b.dataset.rf; ui2Ranking(body, data); });
  ui2Como(body, 'Como se conta o património');
}

/* ---------- ⛅ Tempo: aqui em grande com a foto do bairro; o resto de Moçambique em cartões ---------- */
const UI2_REG_FOTO = { maputo: 'baixa', sofala: 'maxaquene', nampula: 'costa_do_sol', zambezia: 'maxaquene', cabo_delgado: 'costa_do_sol', niassa: 'magoanine', inhambane: 'catembe' };
function ui2Tempo(body) {
  const r = climaHoje?.regioes || {}, aqui = tempoAqui(), minha = regiaoDe(J.bairro);
  const nomes = { maputo: 'Maputo', sofala: 'Sofala', nampula: 'Nampula', zambezia: 'Zambézia', cabo_delgado: 'Cabo Delgado', niassa: 'Niassa', inhambane: 'Inhambane' };
  const noite = escuridao() > 0.24, ver = t => t === 'sol' && noite ? ['🌙', 'Céu limpo'] : TEMPO[t] || ['…', ''];
  const chuva = k => { const j = janelaChuva(k); return j ? (r[k] === 'tempestade' ? tr('Tempestade das {0}h às {1}h') : tr('Chuva das {0}h às {1}h')).replace('{0}', j[0]).replace('{1}', j[1]) : ''; };
  const cor = t => t === 'sol' ? 'var(--gold)' : t === 'chuva' || t === 'tempestade' ? '#8fc4ff' : 'var(--muted)';
  ui2Pilula(body, `${String(Math.floor(horaMaputo())).padStart(2, '0')}:${String(Math.floor(horaMaputo() % 1 * 60)).padStart(2, '0')} · ${tr(noite ? 'noite' : 'dia')}`);
  const fotoAqui = bairro(J.bairro) && ['baixa', 'alto_mae', 'sommerschield', 'bairro_central', 'costa_do_sol', 'catembe', 'mussequene', 'magoanine', 'maxaquene', 'polana_canico', 'ilha'].includes(J.bairro) ? J.bairro : UI2_REG_FOTO[minha] || 'baixa';
  body.innerHTML = `<div class="ui2-agora"><img src="img/bairros/${esc(fotoAqui)}.webp" alt="" draggable="false"><span>
      <small>${esc(tr('Aqui'))} · ${esc(bairro(J.bairro)?.nome || '')}</small><b><em>${aqui ? ver(aqui)[0] : '…'}</em>${esc(tr(aqui ? ver(aqui)[1] : ''))}</b><small>${esc(chuva(minha) || tr('Sem chuva hoje'))}</small></span></div>
    <p class="ui2-q">${esc(tr('No resto de Moçambique'))}</p>
    <div class="dest-grelha">${Object.entries(nomes).filter(([k]) => r[k] && k !== minha).map(([k, n]) => { const t = tempoEm(k);
      return `<div class="row dest-card ui2-reg"><div class="dest-foto"><img src="img/bairros/${UI2_REG_FOTO[k]}.webp" alt="" loading="lazy" draggable="false"><span class="ui2-tic">${ver(t)[0]}</span></div><div class="t"><b>${n}</b><small style="color:${cor(t)};font-weight:700">${esc(chuva(k) || tr(ver(t)[1]))}</small></div></div>`; }).join('')}</div>
    <p class="m">${esc(tr(climaHoje?.epoca === 'chuvas' ? '🌧️ Época das chuvas (outubro a abril): cuidado com as tempestades, as estradas e as inundações. Boa altura para as lavras.' : '🌫️ Cacimbo (maio a setembro): céu cinzento, noites frescas, quase sem chuva. Rega as lavras!'))}</p>`;
  ui2Como(body, 'Época das chuvas e lavras');
}

/* ================= grupo 4 (dono 8 nov 14:24 «yes»): Saúde, Justiça, Governo, Universidade, Empregados, Empresas ================= */
const ui2Card = (attr, foto, ic, cor, nome, sub, preco, extra = '') => `<button class="row dest-card ui2-c4" ${attr}${extra}><div class="dest-foto" style="--c:${cor}">${foto ? `<img src="${foto}" alt="" loading="lazy" draggable="false">` : `<span class="e">${ic}</span>`}</div>
  <div class="t"><b>${esc(nome)}</b><small>${esc(sub)}</small></div><span class="dest-preco">${preco}</span></button>`;
const ui2Voltar4 = (txt, titulo) => `<div class="ui2-cab"><button class="ui2-volta" data-ui2v>‹ ${esc(tr(txt))}</button><b>${esc(tr(titulo))}</b></div>`;

/* ---------- 🏥 Saúde: como estás, depois onde te tratar ---------- */
function ui2Saude(body) {
  const d = J.doenca ? DOENCAS[J.doenca] : null, s = Math.round(J.saude);
  const seguro = J.seguro_ate && new Date(J.seguro_ate) > new Date();
  const aqui = k => SAUDE_LUGARES[k].includes(J.bairro), onde = k => SAUDE_LUGARES[k].map(b => bairro(b)?.nome || b)[0];
  const preco = { farmacia: J.doenca === 'malaria' ? 430 : 110, centro: 0, clinica: seguro ? 0 : 1800, hospital: seguro ? 140 : 860, curandeiro: 140 };
  const pode = { farmacia: aqui('farmacia') && J.doenca && J.doenca !== 'tifoide', farmacia_online: J.doenca && J.doenca !== 'tifoide', centro: aqui('centro') && (J.doenca || s < 80), clinica: aqui('clinica'), hospital: aqui('hospital') && (J.doenca || s < 80), curandeiro: aqui('curandeiro') && J.doenca };
  const cor = s < 30 ? 'var(--red)' : s < 60 ? 'var(--gold)' : 'var(--green)';
  const estado = s < 30 ? 'Crítica' : s < 60 ? 'Fraca' : 'Boa';
  // o cartão certo para o teu estado fica com contorno
  const ordem = s < 30 ? ['hospital', 'clinica', 'centro'] : J.doenca === 'tifoide' ? ['centro', 'clinica', 'hospital'] : J.doenca && J.doenca !== 'gripe' ? ['farmacia', 'centro', 'clinica', 'hospital'] : J.doenca ? ['farmacia', 'centro'] : s < 60 ? ['clinica', 'centro', 'hospital'] : s < 80 ? ['centro', 'clinica'] : [];
  const rec = ordem.find(k => pode[k]);
  const pr = (k, v) => !pode[k] ? esc(aqui(k) ? tr('Não precisas') : tr('Em {0}').replace('{0}', onde(k))) : `<span style="${J.mola < v ? 'color:var(--red)' : ''}">${v === 0 ? esc(tr('Grátis')) : fmtMt(v)}</span> ›`;
  const card = (k, ic, c, nome, sub) => `<button class="sd-card${rec === k ? ' sd-rec' : ''}" data-tratar="${k}" ${pode[k] ? '' : 'disabled'}${rec === k ? ` title="${esc(tr('Recomendado'))}"` : ''}><span class="sd-ic" style="--c:${c}">${icone(ic, 26)}</span><b>${esc(nome)}</b><small>${esc(sub)}</small><em>${pr(k, preco[k])}</em></button>`;
  const lin = (k, ic, nome, sub, dir, off) => `<button class="row sd-lin" data-tratar="${k}" ${off ? 'disabled' : ''}><span class="lj-ic">${icone(ic, 22)}</span><span class="t"><b>${esc(nome)}</b><small>${esc(sub)}</small></span><b class="sd-dir">${dir}</b></button>`;
  const ateTxt = seguro ? new Date(J.seguro_ate).toLocaleDateString(typeof provLoc === 'function' ? provLoc() : 'pt-PT', { weekday: 'long' }) : '';
  body.innerHTML = `<div class="ui2-estado"><span class="ui2-ic" style="--c:#ff8fa0">${icone(d ? 'saude' : 'vida', 24)}</span><div><span class="ui2-l"><span style="display:flex;align-items:center;gap:8px;min-width:0"><b>${esc(tr(d ? d[1] : 'Estás de boa saúde'))}</b><span class="ou-tag" style="color:${cor}">${esc(tr(estado))}</span></span><b style="color:${cor}">${s} / 100</b></span>
      <i><u style="width:${s}%;background:${cor}"></u></i><small>${esc(tr(d ? d[2] : 'Trabalha, come bem e dorme: a saúde aguenta-se sozinha.'))}</small></div></div>
    <p class="ui2-q">${esc(tr('Onde te queres tratar?'))}</p>
    <div class="sd-grelha">
      ${card('farmacia', 'pilula', '#4cc38a', tr('Farmácia'), tr(J.doenca === 'tifoide' ? 'A tifoide precisa de receita' : 'Medicamentos'))}
      ${card('clinica', 'estetoscopio', '#ff8fb5', tr('Clínica privada'), tr('Trata tudo · +35 saúde'))}
      ${card('hospital', 'hospital', '#8fa8ff', tr('Hospital'), tr('Uma noite internado · saúde 80+'))}
      ${card('centro', 'saude', '#ffb36b', tr('Centro de saúde'), tr('Grátis · fila longa'))}
    </div>
    <div class="list sd-extras">
      ${lin('farmacia_online', 'mota', tr('Medicamentos ao domicílio'), tr('Chegam onde estiveres'), fmtMt(preco.farmacia + 140), !pode.farmacia_online)}
      ${lin('curandeiro', 'lavras', tr('Curandeiro'), pode.curandeiro ? tr('Chá de raízes · às vezes resulta') : tr('Em {0}').replace('{0}', onde('curandeiro')), pode.curandeiro ? fmtMt(140) : '', !pode.curandeiro)}
    </div>
    <button class="row sd-seguro${seguro ? ' ativo' : ''}" id="bSeguro"><span class="lj-ic">${icone('admin', 22)}</span><span class="t"><b>${esc(tr('Seguro de saúde'))}</b><small>${seguro ? `<span style="color:var(--green);font-weight:700">${esc(tr('Ativo até {0}').replace('{0}', ateTxt))}</span> · ` : ''}${esc(tr('Clínica grátis, hospital a 140 MT'))}</small></span><b class="sd-dir">${seguro ? esc(tr('Renovar')) + ' ' : ''}${fmtMt(1100)}</b></button>
    <p class="m">${esc(tr(climaHoje?.epoca === 'chuvas' ? '🦟 Época das chuvas: muita malária. Casas melhores (conforto 3+) protegem.' : '🤧 Cacimbo: gripes. Manter a forma ajuda.'))} ${esc(tr('Casas muito fracas apanham febre tifoide.'))}</p>
    <p class="m">${esc(tr('Centro de saúde: grátis, mas a fila é longa e às vezes não há médico. O curandeiro dá chá de raízes: às vezes resulta… O seguro dura 7 dias.'))}</p>`;
  body.querySelectorAll('[data-tratar]').forEach(b => b.onclick = async () => { if (await acao('tratar', { p_onde: b.dataset.tratar })) abrirTelemovel('saude'); });
  body.querySelector('#bSeguro').onclick = async () => { if (await acao('comprar_seguro')) abrirTelemovel('saude'); };
  ui2Como(body, 'Como funciona');
}

/* ---------- ⚖️ Justiça: dois números e os crimes contra ti ---------- */
function ui2Justica(body) {
  const p = Math.round(J.procurado || 0), cad = J.cadastro || 0;
  const cor = p >= 50 ? 'var(--red)' : p > 0 ? 'var(--gold)' : 'var(--green)';
  const velho = c => Date.now() - new Date(c.criado_em) > 3 * 864e5;
  const novos = crimesContra.filter(c => !velho(c) || c.queixa), velhos = crimesContra.filter(c => velho(c) && !c.queixa);
  const linha = (c, grande) => { const t = TIPO_CRIME[c.tipo] || ['⚠️', c.tipo];
    return `<div class="ui2-nota${grande ? ' grande' : ''}"><span class="ui2-ic" style="--c:${c.queixa ? '#4cc38a' : '#ff8fa0'}">${t[0]}</span><span class="t"><b>${esc(tr(t[1]))}${c.valor ? ' · ' + fmtMt(c.valor) : ''}</b><small>${esc(bairro(c.bairro)?.nome || '')} · ${tempoRel(c.criado_em)}</small></span>
      ${c.queixa ? `<span class="dest-preco" style="color:var(--green)">${esc(tr('Queixa feita'))}</span>` : velho(c) ? `<small class="m">${esc(tr('Arquivado'))}</small>` : `<button class="btn sm" data-queixa="${c.id}">${esc(tr('Fazer queixa'))}</button>`}</div>`; };
  body.innerHTML = (J.detencao ? blocoDetencao() : preso() ? `<div class="ui2-estado mau"><span class="ui2-ic" style="--c:#ff8fa0">⛓️</span><div><b>${esc(tr('Na Cadeia da Machava'))}</b><small>${esc(tr('Faltam {0}. Na oficina sai-se mais cedo; a fiança é {1}.').replace('{0}', tempoFalta(J.preso_ate)).replace('{1}', fmtMt(Math.ceil((new Date(J.preso_ate) - Date.now()) / 3600e3) * 1100)))}</small></div></div>` : '')
    + `<div class="ui2-grid">
      <div class="ui2-stat"><span><span class="gv-n">${icone('admin', 16)} ${esc(tr('Procurado/a'))}</span><b style="color:${cor}">${p}</b></span><i><u style="width:${p}%;background:${cor}"></u></i><small class="m">${esc(tr(p >= 50 ? 'Há um mandado contra ti' : p > 0 ? 'A polícia anda de olho em ti' : 'Ninguém te procura'))}</small></div>
      <div class="ui2-stat"><span><span class="gv-n">${icone('documento', 16)} ${esc(tr('Cadastro'))}</span><b style="color:${cad ? 'var(--red)' : 'var(--green)'}">${cad}</b></span><i></i><small class="m">${esc(tr(cad ? 'Condenações no registo' : 'Nenhuma condenação'))}</small></div></div>
    <div class="ui2-rot">${esc(tr('Crimes contra ti'))}</div>
    ${novos.length ? novos.map(c => linha(c, true)).join('') : velhos.length ? '' : `<div class="empty">${esc(tr('Nada. Que continue assim! 🙏'))}</div>`}
    ${velhos.length ? `<div class="ui2-caixa">${velhos.map(c => linha(c)).join('')}</div>` : ''}
    <div class="ui2-nota gv-dica"><span class="lj-ic">${icone('banco', 20)}</span><span class="t"><small>${esc(tr('Guarda o dinheiro no banco: quem te assalta só leva o que trazes. E nunca pagues «taxas» pedidas por SMS.'))}</small></span></div>
    <p class="m">${esc(tr(p >= 50 ? 'Há um mandado contra ti: a polícia pode bater-te à porta a qualquer momento. Podes entregar-te na esquadra.' : 'O «calor» da polícia baixa com o tempo. Se fores apanhado/a: gasosa, advogado ou defensor oficioso. Na cadeia, a oficina encurta a pena.'))}</p>
    <p class="m">${esc(tr('Tens 3 dias para fazer queixa de um crime; depois é arquivado.'))}</p>`;
  body.querySelectorAll('[data-decidir]').forEach(b => b.onclick = async () => { b.disabled = true; const r = await acao('decidir_detencao', { p_escolha: b.dataset.decidir }); b.disabled = false; if (r) abrirTelemovel('justica'); });
  body.querySelectorAll('[data-queixa]').forEach(b => b.onclick = async () => { b.disabled = true; const r = await acao('queixar', { p_crime: b.dataset.queixa }); if (r) renderJustica(body); else b.disabled = false; });
  ui2Como(body, 'Polícia, cadeia e fiança');
}

/* ---------- 🏛️ Governo: hoje onde moras, as eleições e duas portas ---------- */
let govSec = null;
function ui2Governo(body, m, e, hp) {
  const aba = typeof telSub !== 'undefined' && telSub === 'eleicoes' ? 'eleicoes' : 'local';
  if (!body.dataset.ui2Gov) { body.dataset.ui2Gov = '1'; govSec = window._provFoco ? 'prov' : null; }
  if (aba === 'eleicoes') govSec = null;
  const tmp = document.createElement('div'); tmp.innerHTML = hp; const nProv = tmp.children.length;
  const filhos = [...body.children], resto = filhos.slice(nProv);
  const iEl = resto.findIndex(el => el.id === 'elSec'), iOut = resto.findIndex(el => el.id === 'outrosMun');
  const podeVotar = !!body.querySelector('[data-votar]');
  const temProv = !!PROV?.provincias?.length;
  const voltar = (txt, titulo) => { const c = document.createElement('div'); c.className = 'lj-fixo'; c.innerHTML = ui2Voltar4(txt, titulo); return c; };
  // eleições: só o que é de votar
  if (aba === 'eleicoes') {
    filhos.forEach((el, i) => el.hidden = i < nProv || !(iEl >= 0 && i - nProv >= iEl && (iOut < 0 || i - nProv < iOut)));
    if (iEl < 0) {
      const v = document.createElement('div'); v.className = 'empty lj-vazio';
      v.innerHTML = `<span class="lj-ic grande">${icone('governo', 30)}</span><b>${esc(tr('Sem eleições abertas'))}</b><small>${esc(tr('Há eleições de 2 em 2 semanas. Volta cá em breve.'))}</small>`;
      body.prepend(v);
    }
    const inf = document.createElement('p'); inf.className = 'm';
    inf.textContent = tr('Há eleições de 2 em 2 semanas. Para administrador/a votas no município onde moras. Quem ganha recebe salário, escolhe medidas e investe nos serviços: luz, água, estradas, segurança. Política 100% fictícia.');
    body.appendChild(inf); ui2Como(body, 'Como funcionam as eleições');
    return;
  }
  // um município (ou províncias, se existirem) em ecrã próprio, com a barra de voltar sempre à vista
  if (govSec) {
    if (govSec === 'prov' && !temProv) govSec = null;
  }
  if (govSec) {
    filhos.forEach((el, i) => el.hidden = govSec === 'prov' ? i >= nProv : (i < nProv || i - nProv === 0 || (iEl >= 0 && i - nProv >= iEl && (iOut < 0 || i - nProv < iOut))));
    const c = voltar('Governo', govSec === 'prov' ? 'Governos provinciais' : 'O teu município');
    body.prepend(c); c.querySelector('[data-ui2v]').onclick = () => { govSec = null; renderGoverno(body); };
    return;
  }
  filhos.forEach(el => el.hidden = true);
  const subiu = combustivel.hoje - combustivel.ontem, semAgua = m.sem_agua && J.agua_dia !== hoje();
  const tile = (ic, t, s, mau, extra = '') => `<div class="ui2-tile${mau ? ' mau' : ''}"><span>${icone(ic, 20)}</span><b>${esc(tr(t))}</b><small>${s}</small>${extra}</div>`;
  const dias = e ? new Date(e.fecha_em).toLocaleDateString(provLoc(), { weekday: 'long', timeZone: 'Africa/Maputo' }) : '';
  const faixa = e ? `<button class="ui2-eleicao" data-ir-el><span class="ui2-foto"><img src="img/bairros/${esc(m.bairros?.[0] || 'mutamba')}.webp" alt=""><i class="ui2-tag">${esc(tr('Eleições'))}</i></span>
      <span class="t"><b>${esc(tr('Administrador/a de {0}').replace('{0}', m.nome))}</b><span class="ui2-l"><small>${esc(tr('fecha {0}').replace('{0}', dias))}</small><b class="ui2-val">${esc(tr(podeVotar ? 'Votar' : 'Ver'))} ›</b></span></span></button>` : '';
  const casa = document.createElement('div'); casa.className = 'ui2-gov';
  casa.innerHTML = `<div class="ui2-rot" style="margin-top:0">${esc(tr('Hoje onde moras'))}</div>
    <div class="ui2-tres3">
      ${tile('luz', m.sem_luz ? 'Sem luz' : 'Há luz', esc(tr(m.sem_luz ? (tem('gerador') ? 'O gerador aguenta' : 'Dorme-se mal') : 'Aproveita')), m.sem_luz)}
      ${tile('agua', m.sem_agua ? 'Sem água' : 'Há água', semAgua ? '' : esc(tr(m.sem_agua ? 'Bidões cheios' : 'Corre a água')), m.sem_agua, semAgua ? `<button class="ui2-mini-b" id="bAgua2">${esc(tr('Bidões'))} ${fmtMt(71)}</button>` : '')}
      ${tile('carro', fmtMt(combustivel.hoje) + '/l', esc(subiu > 0 ? tr('Subiu {0}').replace('{0}', subiu) : subiu < 0 ? tr('Desceu {0}').replace('{0}', -subiu) : tr('Igual a ontem')))}
    </div>
    ${faixa}
    <button class="ui2-eleicao ui2-mun" data-gs="mun"><span class="ui2-foto"><img src="img/bairros/${esc(m.bairros?.[0] || 'mutamba')}.webp" alt=""><i class="ui2-tag">${esc(m.nome)}</i></span>
      <span class="t"><b>${esc(tr('O teu município'))}</b><small class="gv-onde">${icone('casa', 13)} ${esc(bairro(residencia())?.nome || '')} · ${esc(m.nome)}</small><span class="ui2-l"><small>${esc(tr('Admin.: {0}').replace('{0}', m.admin_nome || '—'))}</small><b class="ui2-val">${esc(tr('Serviços'))} ›</b></span></span></button>
    <div class="dest-grelha">
      ${temProv ? ui2Card('data-gs="prov"', '', icone('governo', 26), '#ffcb00', tr('{0} províncias').replace('{0}', PROV.provincias.length), tr('Quem governa e as medidas'), esc(tr('Ver')) + ' ›') : ''}
    </div>`;
  body.prepend(casa);
  casa.querySelectorAll('[data-gs]').forEach(b => b.onclick = () => { govSec = b.dataset.gs; renderGoverno(body); body.scrollTop = 0; });
  casa.querySelector('[data-ir-el]')?.addEventListener('click', () => abrirTelemovel('eleicoes'));
  casa.querySelector('#bAgua2')?.addEventListener('click', async () => { if (await acao('comprar_agua')) renderGoverno(body); });
}

/* ---------- 🎓 Universidade: o teu curso e um botão; depois as universidades ---------- */
function ui2Universidade(body) { renderUniversidade(body); }

/* ---------- 🧹 Empregados: quanto pagas e quem queres ---------- */
function ui2Empregados(body, meus) {
  const total = Object.entries(EMPREGADOS).filter(([k]) => meus.has(k)).reduce((s, [, v]) => s + v[2], 0);
  const c = J.casa ? casaDe(J.casa) : null, dias = total ? Math.floor(Math.max(0, J.mola || 0) / total) : 0;
  const duracao = d => { const u = (n, a, b) => `${n} ${tr(n === 1 ? a : b)}`; if (d >= 36500) return tr('mais de 100 anos'); if (d >= 365) return u(Math.floor(d / 365), 'ano', 'anos'); if (d >= 30) return u(Math.floor(d / 30), 'mês', 'meses'); return u(d, 'dia', 'dias'); };
  const COR = { empregada: 'viol', cozinheiro: 'laranja', seguranca: 'verm', motorista: 'azul' };
  const cartao = ([k, [e, n, sal, txt]]) => {
    const [desc, ben] = String(txt).split(':').length > 1 ? [String(txt).split(':')[0], String(txt).split(':').slice(1).join(':')] : [txt, ''];
    const chips = ben.split(',').map(x => x.trim().replace(/\.$/, '')).filter(Boolean);
    const tem = meus.has(k);
    return `<div class="em-card em-${COR[k] || 'viol'}${tem ? ' tem' : ''}"><div class="em-cab"><span class="lj-ic">${icone(icDoEmoji(e) || 'eu', 22)}</span><div class="t"><b>${esc(tr(n))}</b><small>${esc(tr(desc.trim()))}</small></div>${tem ? `<span class="em-tag">${icone('ok', 12)}<span>${esc(tr('Em casa'))}</span></span>` : ''}</div>
      ${chips.length ? `<div class="es-tags">${chips.map(x => `<span class="ou-tag em-ben">${esc(tr(x))}</span>`).join('')}</div>` : ''}
      <div class="em-pe"><b class="em-sal">${fmtMt(sal)}<small>/${esc(tr('dia'))}</small></b>${tem ? `<button class="em-desp" data-desp="${k}">${icone('porta', 14)}<span>${esc(tr('Despedir'))}</span></button>` : `<button class="btn sm" data-contr="${k}" ${J.casa ? '' : 'disabled'}>${esc(tr('Contratar'))}</button>`}</div></div>`;
  };
  const todos = Object.entries(EMPREGADOS), emCasa = todos.filter(([k]) => meus.has(k)), livres = todos.filter(([k]) => !meus.has(k));
  body.innerHTML = `<div class="ui2-estado em-topo">${c ? `<img src="img/bairros/${esc(c.bairro)}.webp" alt="">` : `<span class="ui2-ic">${icone('casa', 24)}</span>`}<div><small>${c ? esc(tr('A tua casa')) + ' · ' + esc(bairro(c.bairro)?.nome || '') : esc(tr('Sem casa'))}</small>
      <b style="font-size:18px">${c ? esc(tr('{0} por dia').replace('{0}', fmtMt(total))) : esc(tr('Primeiro precisas de uma casa'))}</b><small>${esc(tr(c ? 'Paga-se sozinho. Sem mola, vão-se embora.' : 'Arrenda ou compra em 📱 → Imóveis.'))}</small>
      ${c ? `<div class="es-tags"><span class="ou-tag">${icone('social', 12)} ${esc(tr('{0} em casa').replace('{0}', meus.size))}</span>${total ? `<span class="ou-tag" style="color:${dias >= 7 ? 'var(--green)' : dias >= 2 ? 'var(--gold)' : 'var(--red)'}">${icone('relogio', 12)} ${esc(tr('O teu saldo paga {0}').replace('{0}', duracao(dias)))}</span>` : ''}</div>` : ''}</div></div>
    ${emCasa.length ? `<div class="sec"><h4>${icone('casa', 18)} ${esc(tr('Em casa'))}</h4></div><div class="em-lista">${emCasa.map(cartao).join('')}</div>` : ''}
    ${livres.length ? `<div class="sec"><h4>${icone('mais', 18)} ${esc(tr('Contratar'))}</h4></div><div class="em-lista">${livres.map(cartao).join('')}</div>` : ''}
    <p class="m">${esc(tr('O salário sai sozinho da tua carteira todos os dias. Se não tiveres mola, vão-se embora. Podes despedir quando quiseres.'))}</p>`;
  body.querySelectorAll('[data-contr]').forEach(b => b.onclick = async () => { b.disabled = true; if (await acao('contratar_empregado', { p_tipo: b.dataset.contr })) renderEmpregados(body); else b.disabled = false; });
  body.querySelectorAll('[data-desp]').forEach(b => b.onclick = async () => { if (!await perguntar('Despedir?')) return; if (await acao('contratar_empregado', { p_tipo: b.dataset.desp, p_sim: false })) renderEmpregados(body); });
  ui2Como(body, 'Como funcionam os salários');
}

/* ---------- 🏢 Empresas: os teus negócios em cartões; gerir e abrir em ecrãs à parte ---------- */
let empSec = null;
function ui2Empresas(body, minhas, nOutras) {
  if (Date.now() - (ui2Empresas.t || 0) > 60000) empSec = null;   // volta ao princípio se a app foi aberta de novo
  ui2Empresas.t = Date.now();
  const filhos = [...body.children], form = body.querySelector('#fEmp');
  const iForm = filhos.indexOf(form), iAbrir = filhos.findIndex((el, i) => i < iForm && el.classList.contains('sub2') && filhos.slice(i + 1, iForm).every(x => !x.classList.contains('sub2')));
  const iLista = filhos.findIndex((el, i) => i > iForm && el.classList.contains('sub2'));
  const rels = filhos.filter(el => el.matches('.rel[data-e]'));
  const intro = filhos.filter(el => el.matches('p.m, .dicas') && filhos.indexOf(el) < (iAbrir < 0 ? iForm : iAbrir) && !el.closest('.rel'));
  const voltar = titulo => { const c = document.createElement('div'); c.className = 'lj-fixo'; c.innerHTML = ui2Voltar4('Empresas', titulo); c.querySelector('[data-ui2v]').onclick = () => { empSec = null; abrirTelemovel('empresas'); }; return c; };
  if (empSec) {
    filhos.forEach(el => el.hidden = true);
    if (empSec === 'abrir') { filhos.slice(iAbrir < 0 ? iForm : iAbrir + 1, iForm + 1).forEach(el => el.hidden = false); body.prepend(voltar(filhos[iAbrir]?.textContent || 'Abrir um negócio')); }
    else { const r = body.querySelector(`.rel[data-e="${empSec}"]`); if (r) { r.hidden = false; body.prepend(voltar(minhas.find(x => String(x.id) === empSec)?.nome || '')); } else { empSec = null; return ui2Empresas(body, minhas, nOutras); } }
    body.scrollTop = 0; return;
  }
  // ecrã principal: cartões + «Abrir» + a lista de Maputo (que fica como está, com pesquisa)
  rels.forEach(el => el.hidden = true); filhos.slice(iAbrir < 0 ? iForm : iAbrir, iForm + 1).forEach(el => el.hidden = true);
  const T = id => TIPOS_EMP[id] || {};
  const casa = document.createElement('div');
  casa.innerHTML = `${minhas.length ? `<div class="ui2-rot" style="margin-top:0">${esc(tr('Os teus negócios'))} <span class="ou-tag">${tr(minhas.length === 1 ? '1 negócio' : '{0} negócios').replace('{0}', minhas.length)}</span></div><div class="dest-grelha">${minhas.map(e => { const espera = new Date(e.licenca_ate) > new Date();
      return `<button class="row dest-card ui2-c4" data-emp="${e.id}"><div class="dest-foto"><img src="img/bairros/${esc(e.bairro)}.webp" alt="" loading="lazy" draggable="false">${typeof tycoonTem === 'function' && tycoonTem(e.tipo) ? `<span class="ui2-jogar" role="button" tabindex="0" data-tyemp="${e.id}">${icone('play', 12)} ${esc(tr('Jogar'))}</span>` : ''}<i class="ui2-selo${espera ? ' ouro' : ''}">${esc(espera ? tr('À espera da licença') : (TAM_EMP[e.tamanho] || TAM_EMP.quiosque).replace(/^\S+\s/, ''))}</i></div>
        <div class="t"><b>${T(e.tipo).e || ''} ${esc(e.nome)}</b><small>${e.ultimo_dia ? esc(tr('Último fecho: {0}').replace('{0}', fmtMt(e.ultimas_vendas || 0))) : esc(tr('Primeiras vendas às 18:00'))}</small><span class="es-pips" title="${esc(tr('Nível'))}">${[1, 2, 3].map(n => `<i class="${n <= ({ quiosque: 1, loja: 2, plaza: 3 }[e.tamanho] || 1) ? 'on' : ''}"></i>`).join('')}</span></div>
        <span class="dest-preco" style="color:${e.caixa < 0 ? 'var(--red)' : ''}">${esc(tr('Caixa'))} ${ui2CurtoMt(e.caixa)} ›</span></button>`; }).join('')}</div>` : ''}
    <button class="row ui2-fundar" data-emp="abrir"><span class="ui2-ic">＋</span><div class="t"><b>${esc(tr('Abrir um negócio'))}</b><small>${esc(tr('Aqui em {0}').replace('{0}', bairro(J.bairro)?.nome || ''))} · ${esc(tr('{0} tipos').replace('{0}', Object.keys(TIPOS_EMP).length))}</small></div><span class="dest-preco">${esc(tr('desde'))} ${ui2CurtoMt(Math.min(...Object.values(TIPOS_EMP).map(t => t.custo || 1e12)))} ›</span></button>`;
  const ancora = filhos[iLista] || null;
  body.insertBefore(casa, ancora);
  casa.querySelectorAll('[data-emp]').forEach(b => b.onclick = () => { empSec = b.dataset.emp; ui2Empresas(body, minhas, nOutras); });
  casa.querySelectorAll('[data-tyemp]').forEach(x => x.onclick = ev => { ev.stopPropagation(); const e = minhas.find(m => String(m.id) === x.dataset.tyemp); if (e) abrirTycoon(e); });
  // o texto de cima vai para o «Como funciona» do fim
  if (intro.length) { const d = document.createElement('details'); d.className = 'ui2-como'; d.innerHTML = `<summary>${icone('ajuda', 18)}<span>${esc(tr('Como funcionam os negócios'))}</span><b aria-hidden="true">›</b></summary>`; intro.forEach(p => d.appendChild(p)); body.appendChild(d); }
}

/* ================= grupo 5 (dono 8 nov 17:51 «yes.»): Câmbio, Transferir, Rubi, Sorte, Lavras, Rádio, Ajuda ================= */
/* ---------- 💵 Câmbio: os teus dólares, depois onde trocar ---------- */
let cambioOnde = null, cambioUsd = 100;
function ui2Dolares(body, c) {
  const naBaixa = J.bairro === 'baixa', semCambistas = ['sommerschield', 'bairro_central'].includes(J.bairro);
  if (!cambioOnde) cambioOnde = naBaixa ? 'banco' : 'cambista';
  const pode = cambioOnde === 'banco' ? naBaixa : !semCambistas;
  const compra = cambioOnde === 'banco' ? c.banco_compra : c.kinguila_compra, venda = cambioOnde === 'banco' ? c.banco_venda : c.kinguila_venda;
  const op = (k, ic, cor, nome, sub, taxa, selo, ok) => `<button class="def-row cw-op${cambioOnde === k ? ' sel' : ''}" data-co="${k}">${defIc(ic, cor)}<div class="t"><b>${esc(tr(nome))}${selo ? ` <i class="ui2-selo${k === 'banco' ? ' verde' : ''}">${esc(tr(selo))}</i>` : ''}</b><small>${esc(sub)}</small></div><span class="cw-taxa"${ok ? '' : ' style="opacity:.5"'}>1 $ = ${fmtTaxa(taxa)} MT</span></button>`;
  body.innerHTML = `<div class="ui2-saldo cw-usd"><small>${esc(tr('Os teus dólares'))}</small><b style="color:var(--green)">${fmtUsd(J.dolares)}</b><small>≈ ${fmtMt(J.dolares * c.oficial)}</small></div>
    ${defSec('Onde queres trocar?')}<div class="def-list">
      ${op('banco', 'banco', '#5aa0f0', 'Banco BCI / Millennium', naBaixa ? tr('Até {0} por troca').replace('{0}', fmtUsd(200)) : tr('Só ao balcão, na Baixa'), c.banco_compra, 'Melhor preço', naBaixa)}
      ${op('cambista', 'pin', '#f19a62', 'Cambistas informais', semCambistas ? tr('Não há aqui') : tr('Quanto quiseres, mais caro'), c.kinguila_compra, 'Na rua', !semCambistas)}
    </div>
    <div class="ui2-troca"><span class="ui2-l"><b>${esc(tr(cambioOnde === 'banco' ? 'Banco' : 'Cambistas'))}</b><small>${!pode ? esc(tr(cambioOnde === 'banco' ? 'Vai à Baixa para trocar no banco' : 'Não há cambistas neste bairro')) : ''}</small></span>
      <span class="ui2-qts">${[50, 100, 200].map(v => `<button class="${cambioUsd === v ? 'on' : ''}" data-usd="${v}">$ ${v}</button>`).join('')}<button class="${[50, 100, 200].includes(cambioUsd) ? '' : 'on'}" data-usd="">${[50, 100, 200].includes(cambioUsd) ? esc(tr('Outro')) : '$ ' + cambioUsd}</button></span>
      <span class="ui2-dois" style="margin:0"><button class="btn" data-t="comprar" ${pode ? '' : 'disabled'}>${esc(tr('Comprar'))} · ${fmtMt(Math.round(cambioUsd * compra))}</button><button class="btn ghost" data-t="vender" ${pode ? '' : 'disabled'}>${esc(tr('Vender'))} · ${fmtMt(Math.round(cambioUsd * venda))}</button></span></div>
    <p class="m">${esc(tr('O metical pode desvalorizar: guardar em dólares protege-te. O banco BCI ou Millennium tem o melhor câmbio, mas só vende até 200 $ de cada vez e só ao balcão, na Baixa. Os cambistas informais vendem quanto quiseres, mais caro — às vezes com notas falsas.'))}</p>`;
  body.querySelectorAll('[data-co]').forEach(b => b.onclick = () => { cambioOnde = b.dataset.co; ui2Dolares(body, c); });
  body.querySelectorAll('[data-usd]').forEach(b => b.onclick = () => {
    if (b.dataset.usd) { cambioUsd = +b.dataset.usd; return ui2Dolares(body, c); }
    pedirValor(esc(tr('Quantos dólares?')), '', cambioUsd, v => { if (v >= 1) { cambioUsd = Math.floor(v); fecharSheets(); ui2Dolares(body, c); } });
  });
  body.querySelectorAll('[data-t]').forEach(b => b.onclick = async () => { b.disabled = true; const onde = cambioOnde === 'cambista' ? 'kinguila' : cambioOnde; if (await acao('trocar', { p_onde: onde, p_acao: b.dataset.t, p_usd: cambioUsd })) abrirTelemovel('dolares'); else b.disabled = false; });
  ui2Como(body, 'Porquê guardar em dólares?');
}

/* ---------- 💸 Transferir: para quem, quanto, e um botão que diz tudo ---------- */
let molaPara = '', molaVal = 500;
async function ui2Mola(body, extra, nomes, recentes) {
  if (extra) molaPara = extra;
  const desenhar = () => {
    const ok = molaPara.trim() && molaVal >= 1 && molaVal <= J.mola;
    body.querySelector('#kvVal').innerHTML = `<b>${(molaVal || 0).toLocaleString('pt-PT')}</b><span>MT</span>`;
    body.querySelector('#ui2Env').textContent = molaPara.trim() ? tr('Enviar {0} a {1}').replace('{0}', fmtMt(molaVal || 0)).replace('{1}', molaPara.trim()) : tr('Escolhe para quem');
    body.querySelector('#ui2Env').disabled = !ok;
    body.querySelector('#ui2Fica').textContent = molaVal > J.mola ? tr('Não tens tanto mola') : tr('Ficas com {0}').replace('{0}', fmtMt(J.mola - (molaVal || 0)));
    body.querySelectorAll('[data-kn]').forEach(b => b.classList.toggle('on', b.dataset.kn.toLowerCase() === molaPara.trim().toLowerCase()));
    body.querySelectorAll('[data-kv]').forEach(b => b.classList.toggle('on', +b.dataset.kv === molaVal));
  };
  body.innerHTML = `<p class="ui2-q">${esc(tr('Para quem?'))}</p>
    ${nomes.length ? `<div class="ui2-fila ui2-kfila">${nomes.slice(0, 8).map(n => `<button type="button" data-kn="${esc(n)}"><span class="ui2-av"><b>${esc(n.slice(0, 2).toUpperCase())}</b></span><span data-sem-traducao>${esc(n)}</span></button>`).join('')}</div>` : ''}
    <label class="ui2-busca">${icone('procurar', 18)}<input id="ui2Para" maxlength="16" autocomplete="off" placeholder="${esc(tr('Nome do jogador'))}" aria-label="${esc(tr('Nome do jogador'))}" value="${esc(molaPara)}"></label>
    <div class="kp-valor" id="kvVal" aria-live="polite"></div><small class="ui2-fica kp-fica" id="ui2Fica"></small>
    <div class="ui2-qts kp-chips">${[100, 500, 1000, 5000].map(v => `<button type="button" data-kv="${v}">${v.toLocaleString('pt-PT')}</button>`).join('')}</div>
    <div class="kp-teclas">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', '⌫'].map(k => `<button type="button" data-kp="${k}" aria-label="${k === '⌫' ? esc(tr('Apagar')) : k}">${k === '⌫' ? '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7z"/><path d="M12.500 9.500l5 5M17.500 9.500l-5 5"/></svg>' : k}</button>`).join('')}</div>
    <button class="btn full ui2-grande" id="ui2Env" style="justify-content:center"></button>
    <small class="ui2-fica">${esc(tr('Chega na hora, sem taxas.'))}</small>`;
  const ip = body.querySelector('#ui2Para');
  ip.oninput = () => { molaPara = ip.value; desenhar(); };
  body.querySelectorAll('[data-kn]').forEach(b => b.onclick = () => { molaPara = ip.value = b.dataset.kn; desenhar(); });
  body.querySelectorAll('[data-kv]').forEach(b => b.onclick = () => { molaVal = +b.dataset.kv; desenhar(); });
  body.querySelectorAll('[data-kp]').forEach(b => b.onclick = () => {
    const k = b.dataset.kp;
    molaVal = k === '⌫' ? Math.floor((molaVal || 0) / 10) : Math.min(999999999, parseInt(String(molaVal || '') + k, 10) || 0);
    desenhar();
  });
  body.querySelector('#ui2Env').onclick = async e => {
    const nome = molaPara.trim(); e.target.disabled = true;
    const r = await acao('enviar_mola', { p_nome: nome, p_valor: molaVal });
    if (r) { ls.set('vel_env_' + uid, [nome, ...recentes.filter(x => x.toLowerCase() !== nome.toLowerCase())].slice(0, 5)); molaPara = ''; molaVal = 500; renderMola(body); } else desenhar();
  };
  desenhar();
}

/* ---------- 💎 Rubi: o saldo, «Comprar Rubi» e quatro portas (o código das compras não muda: é do chat do dinheiro) ---------- */
let ouroSec = null;
function ui2Ouro(body) {
  if (Date.now() - (ui2Ouro.t || 0) > 60000) ouroSec = null;
  ui2Ouro.t = Date.now();
  // partes do ecrã antigo, pela ordem dos títulos (.sec)
  // cada parte = um título (.sec) e o que vem a seguir; a chave sai do que lá está dentro (não do texto, que pode estar traduzido)
  const filhos = [...body.children], grupos = [[]];
  for (const el of filhos) { if (el.classList.contains('sec')) grupos.push([]); grupos[grupos.length - 1].push(el); }
  const MARCA = [['[data-comprar-ouro],[data-moeda],[data-comprar-kz],[data-ouro-kz],.pacotes', 'comprar'], ['[data-pagar]', 'pagar'], ['[data-protecao]', 'protecao'], ['[data-vantagem],[data-recarga]', 'vip'], ['[data-acab],[data-ouro]', 'extras']];
  const partes = {};
  grupos.forEach((g, i) => { const k = i === 0 ? 'topo' : (MARCA.find(([sel]) => g.some(el => el.matches(sel) || el.querySelector(sel))) || [, 'outro'])[1]; (partes[k] = partes[k] || []).push(...g); });
  const voltar = titulo => { const c = document.createElement('div'); c.innerHTML = ui2Voltar4('Rubi', titulo); c.querySelector('[data-ui2v]').onclick = () => { ouroSec = null; renderOuro(body); }; return c.firstElementChild; };
  filhos.forEach(el => el.hidden = true);
  if (ouroSec) {
    (partes[ouroSec] || []).forEach(el => el.hidden = false);
    const NOMES = { comprar: 'Comprar Rubi', vip: 'Passes', extras: 'Móveis, animais e carros', protecao: 'Proteção contra roubos' };
    body.prepend(voltar(NOMES[ouroSec] || '')); body.scrollTop = 0; return;
  }
  const precoMin = l => l.length ? Math.min(...l) : 0;
  const pVip = precoMin([...(typeof VANTAGENS !== 'undefined' ? VANTAGENS.map(v => +v[1]) : []), ...(typeof PASSES_DIA !== 'undefined' ? PASSES_DIA.map(v => +v[1]) : [])]);
  const pExt = precoMin([...D.itens.filter(i => i.preco_ouro != null).map(i => i.preco_ouro), ...D.moveis.filter(m => m.preco_ouro != null).map(m => m.preco_ouro)]);
  const ouroT = (k, ic, cor, nome, sub, preco) => `<button type="button" class="ouro-t" data-os="${k}">${defIc(ic, cor)}<b>${esc(nome)}</b><small>${esc(sub)}</small><em>${preco}</em></button>`;
  const casa = document.createElement('div');
  casa.innerHTML = `<div class="ui2-estado ui2-ourocard"><span class="ui2-ic">${icone('gema', 26)}</span><div><b style="font-size:24px;color:#ff5d73">${esc(tr('{0} Rubi').replace('{0}', (J.ouro || 0).toLocaleString('pt-PT')))}</b><small>${esc(tr('É teu para sempre, mesmo se a personagem morrer'))}</small></div></div>
    <button class="btn full ui2-grande" data-os="comprar">${esc(tr('Comprar Rubi'))}<span>${esc(tr('Ver pacotes'))} ›</span></button>
    <p class="ui2-q">${esc(tr('O que queres com o teu Rubi?'))}</p>
    <div class="ouro-grelha">
      ${ouroT('vip', 'coroa', '#e0a800', tr('Passes'), tr('Proteção, salário +10% e mais'), pVip ? `${esc(tr('desde'))} ${pVip} ›` : '›')}
      ${ouroT('casas', 'casa', '#3fcf9f', tr('Casas VIP'), tr('Penthouse e Costa do Sol'), `${esc(tr('desde'))} 5.000 ›`)}
      ${ouroT('extras', 'sofa', '#8a7bff', tr('Móveis, animais e carros'), tr('Piano, trono, papagaio…'), pExt ? `${esc(tr('desde'))} ${pExt} ›` : '›')}
      ${ouroT('protecao', 'admin', '#e5484d', tr('Proteção'), tr('Contra roubos'), esc(tr('Ver')) + ' ›')}
      ${ouroT('escudo', 'fogo', '#fb923c', tr('Escudo de streak'), tr('Salva um dia da tua chama'), '2 Rubi')}
    </div>
    <div class="ui2-eu" id="ui2PagarOuro" style="cursor:pointer"><span class="t"><b>${esc(tr('Pagar compras com Rubi'))}</b><small>${esc(tr('1 Rubi = 100 MT nas lojas'))}</small></span><span class="def-sw" role="switch" aria-checked="${pagarComOuro()}"><input type="checkbox" tabindex="-1" style="pointer-events:none" ${pagarComOuro() ? 'checked' : ''}><i></i></span></div>`;
  body.prepend(casa);
  casa.querySelectorAll('[data-os]').forEach(b => b.onclick = () => {
    if (b.dataset.os === 'escudo') { perguntar('Comprar um escudo de streak por 2 Rubi?').then(async ok => { if (ok && await acao('diario_gelo')) { try { await carregarDiario(); } catch { } renderOuro(body); } }); return; }
    if (b.dataset.os === 'casas') { const el = sheet(`<h3>${esc(tr('Casas VIP'))}</h3><p class="m">${esc(tr('A Penthouse VIP fica na Marginal, no Bairro Central. A vivenda VIP fica na Costa do Sol. Vai lá e toca no prédio para comprar com Rubi.'))}</p><button class="btn full" data-ir-paragem>${esc(tr('Ir à paragem'))}</button>`); el.querySelector('[data-ir-paragem]').onclick = () => { fecharSheets(); irParaParagem(); }; return; }
    ouroSec = b.dataset.os; ui2Ouro(body);
  });
  casa.querySelector('#ui2PagarOuro').onclick = () => { try { localStorage.setItem('vel_pagar', pagarComOuro() ? 'kz' : 'ouro'); } catch { } renderOuro(body); };
  const intro = partes.topo?.[0]?.querySelector('p.m');
  if (intro) { const d = document.createElement('details'); d.className = 'ui2-como'; d.innerHTML = `<summary>${icone('ajuda', 18)}<span>${esc(tr('Como funciona o Rubi'))}</span><b aria-hidden="true">›</b></summary>`; d.appendChild(intro.cloneNode(true)); body.appendChild(d); }
}

/* ---------- 🎲 Sorte: a lotaria em grande, depois raspadinha e blackjack ---------- */
let sorteSec = null;
function ui2Sorte(body, s) {
  const { jogos, proxima, ultima, meusBil, aberto, nomeJogo, dataCurta, aps } = s;
  const fechado = J?.comprou_kz ? `<div class="row lock sem-jogos"><span class="lj-ic">${icone('cadeado', 20)}</span><div class="t"><b>${tr('Os jogos a dinheiro estão fechados para ti')}</b><small>${tr('Compraste MT (nesta conta ou noutra do mesmo aparelho). Quem compra MT não pode jogar a dinheiro.')}</small></div></div>` : '';
  if (sorteSec === 'blackjack') {
    ui2Blackjack(body, s);
  } else {
    body.innerHTML = fechado + `<div class="ui2-lotaria"><span class="ui2-l"><i class="ui2-tag">${esc(tr('Lotaria de hoje'))}</i><small>${meusBil.length ? esc(tr('Os teus bilhetes')) + ': ' + meusBil.map(b => String(b.numero).padStart(3, '0')).join(' · ') : ''}</small></span>
        <small>${esc(tr('Pote'))} · ${esc(tr('sorteio às 20h, falta'))} <span data-conta style="font-weight:700;color:var(--ink)">--</span></small><b>${fmtMt(proxima?.pote ?? 71000)}</b>
        <small>${ultima ? esc(tr('Último número: {0}').replace('{0}', String(ultima.numero ?? '').padStart(3, '0'))) + (ultima.vencedores ? '' : ' ' + esc(tr('(ninguém acertou, o pote acumulou)'))) + (ultima.meu_premio > 0 ? ' ' + esc(tr('Ganhaste {0}!').replace('{0}', fmtMt(ultima.meu_premio))) : '') : ''}</small>
        <span class="ui2-l"><input class="inp" id="iNum" type="number" min="0" max="999" placeholder="${esc(tr('Nº ou vazio = sorte'))}" aria-label="${esc(tr('Número do bilhete'))}"><button class="btn" id="bBilhete">${esc(tr('Comprar bilhete'))} · ${fmtMt(71)}</button></span></div>
      <p class="ui2-q">${esc(tr('Ou tenta outra coisa'))}</p>
      <div class="dest-grelha">
        ${ui2Card('id="bRaspa"', '', icone('bilhete', 34), '#ffcb00', tr('Raspadinha'), tr('Vês na hora · até 7.100'), fmtMt(36) + ' ›')}
        ${ui2Card('data-ss="blackjack"', '', icone('cartas', 34), '#1f9d63', tr('Blackjack'), tr('Chega a 21 contra a banca'), fmtMt(36) + ' ›')}
      </div>
      <p class="m">${esc(tr('Lotaria: bilhete de 71 MT, sorteio todos os dias às 20h. Acerta os 3 números para levar o pote; os 2 últimos dão até 710 MT. Cada bilhete soma ao pote e, se ninguém acertar, o pote acumula. Raspadinha: 36 MT, prémios até 7.100 MT. Blackjack: chega a 21 sem passar; o blackjack paga 3 para 2 e a banca pára em 17. Joga só o que podes perder.'))}</p>`;
    body.querySelector('[data-ss]').onclick = () => { sorteSec = 'blackjack'; ui2Sorte(body, s); body.scrollTop = 0; };
    body.querySelector('#bRaspa').onclick = async () => { const r = await acao('raspadinha', {}, { silencio: true }); if (r) raspar(r.premio, r.msg); };
    body.querySelector('#bBilhete').onclick = async () => { const v = body.querySelector('#iNum').value; if (await acao('comprar_bilhete', { p_numero: v === '' ? null : parseInt(v, 10) })) abrirTelemovel('sorte'); };
    ui2Como(body, 'Regras e jogo responsável');
  }
  body.insertAdjacentHTML('beforeend', '<i data-sorte="sorte" hidden></i>');   // 27 nov: marca que a Sorte está aberta (a recarga automática só corre aqui)
  contagemSorte(body, s);
}

/* ---------- ⚽ Apostas: jogos da Liga de Moçambique ---------- */
let apFiltro = 'jogos';
function ui2Apostas(body, s) {
  const { jogos, aberto, nomeJogo, dataCurta, aps } = s;
  const fechado = J?.comprou_kz ? `<div class="row lock sem-jogos"><span class="lj-ic">${icone('cadeado', 20)}</span><div class="t"><b>${tr('Os jogos a dinheiro estão fechados para ti')}</b><small>${tr('Compraste MT (nesta conta ou noutra do mesmo aparelho). Quem compra MT não pode jogar a dinheiro.')}</small></div></div>` : '';
  const abertos = jogos.filter(aberto), res = jogos.filter(g => g.golos_casa != null);
  const minha = (id, k) => aps.some(a => a.jogo_id === id && a.escolha === k && a.premio == null);
  const jogo = g => `<div class="ap-jogo"><div class="ap-eq"><b>${esc(g.casa)}</b><span>x</span><b>${esc(g.fora)}</b></div><small class="ap-data">${esc(dataCurta(g.dia))} · ${g.hora.slice(0, 5)}</small>
      <div class="ap-odds">${[['1', g.odd1, 'Casa'], ['X', g.oddx, 'Empate'], ['2', g.odd2, 'Fora']].map(([k, o, t]) => `<button data-ap="${g.id}:${k}:${o}" class="${minha(g.id, k) ? 'ap-on' : ''}"><b>${k}</b><small>${esc(tr(t))} · ${fmtTaxa(o)}</small></button>`).join('')}</div></div>`;
  const aposta = a => { const g = jogos.find(x => x.id === a.jogo_id), nome = g ? `${g.casa} x ${g.fora}` : (s.nomesAp?.[a.jogo_id] || tr('Jogo de {0}').replace('{0}', dataCurta((a.criado_em || '').slice(0, 10)))); return `<div class="ui2-nota ap-min ${a.premio == null ? '' : a.premio > 0 ? 'ganhou' : 'perdeu'}"><span class="t"><b>${esc(nome)}</b><small>${esc(tr('Aposta'))} ${esc(a.escolha)} · ${fmtMt(a.valor)} @ ${fmtTaxa(a.odd)}${g?.golos_casa != null ? ' · ' + g.golos_casa + '-' + g.golos_fora : ''}</small></span><b class="ui2-val" style="color:${a.premio == null ? 'var(--muted)' : a.premio > 0 ? 'var(--green)' : 'var(--red)'}">${a.premio == null ? esc(tr('A decorrer')) : a.premio > 0 ? '+' + fmtMt(a.premio) : esc(tr('Perdeste'))}</b></div>`; };
  const vazio = (ic, t, sub) => `<div class="empty lj-vazio"><span class="lj-ic grande">${icone(ic, 30)}</span><b>${esc(tr(t))}</b><small>${esc(sub)}</small></div>`;
  let h;
  if (apFiltro === 'minhas') h = aps.length ? `<div class="ap-lista">${aps.slice(0, 15).map(aposta).join('')}</div>` : vazio('bola', 'Ainda não apostaste', tr('Escolhe um jogo e põe o teu palpite.'));
  else if (apFiltro === 'res') h = res.length ? `<div class="ap-lista">${res.slice().reverse().map(g => {
      const r = g.golos_casa > g.golos_fora ? 'c' : g.golos_casa < g.golos_fora ? 'f' : 'x', ma = aps.filter(a => a.jogo_id === g.id && a.premio != null), ganho = ma.reduce((t, a) => t + (a.premio > 0 ? a.premio - a.valor : -a.valor), 0);
      return `<div class="ap-res${ma.length ? (ganho > 0 ? ' ganhou' : ' perdeu') : ''}"><div class="ap-placar"><b class="${r === 'c' ? 'v' : r === 'f' ? 'd' : ''}">${esc(g.casa)}</b><i>${g.golos_casa} - ${g.golos_fora}</i><b class="${r === 'f' ? 'v' : r === 'c' ? 'd' : ''}">${esc(g.fora)}</b></div>
        <small>${esc(dataCurta(g.dia))} · ${esc(tr(r === 'c' ? 'Ganhou a casa' : r === 'f' ? 'Ganhou o visitante' : 'Empate'))}</small>${ma.length ? `<span class="ap-tu">${esc(tr(ganho > 0 ? 'Ganhaste' : 'Perdeste'))} ${fmtMt(Math.abs(ganho))}</span>` : ''}</div>`; }).join('')}</div>` : vazio('bola', 'Sem resultados ainda', tr('Os resultados aparecem depois dos jogos.'));
  else h = `<div class="ui2-rot" style="margin-top:0">${esc(tr('Liga de Moçambique'))}</div>` + (abertos.length ? abertos.map(jogo).join('') : vazio('bola', 'Não há jogos abertos agora', tr('Volta mais tarde.')));
  body.innerHTML = fechado + ui2Chips([['jogos', 'Jogos'], ['minhas', 'As minhas'], ['res', 'Resultados']], apFiltro, 'af') + h
    + `<p class="m">${esc(tr('Liga de Moçambique: aposta no vencedor (1), no empate (X) ou no visitante (2). Se acertares, recebes o valor vezes a odd. Aposta mínima 71 MT, máximo 36.000 MT por dia. Joga só o que podes perder.'))}</p>`;
  body.querySelectorAll('[data-af]').forEach(b => b.onclick = () => { apFiltro = b.dataset.af; ui2Apostas(body, s); });
  body.querySelectorAll('[data-ap]').forEach(b => b.onclick = () => {
    const [id, esc_, odd] = b.dataset.ap.split(':'); const g = jogos.find(x => x.id === +id);
    pedirValor(`Apostar em ${esc_ === '1' ? esc(g.casa) : esc_ === '2' ? esc(g.fora) : 'empate'} · @ ${fmtTaxa(odd)}`, `${esc(g.casa)} x ${esc(g.fora)}, ${g.hora.slice(0, 5)}. Se acertares, recebes o valor × ${fmtTaxa(odd)}.`, 1000,
      async v => { if (await acao('apostar', { p_jogo: +id, p_escolha: esc_, p_valor: v })) abrirTelemovel('apostas'); });
  });
  ui2Como(body, 'Regras e jogo responsável');
  body.insertAdjacentHTML('beforeend', '<i data-sorte="apostas" hidden></i>');   // a recarga automática (apito inicial de um jogo com aposta tua) só corre aqui
}

/* ---------- 🃏 Blackjack (as regras e as cartas estão no servidor) ---------- */
const BJ_NAIPE = ['♠', '♥', '♦', '♣'], BJ_VALOR = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
let bjAposta = 180;
const bjCarta = (c, atraso = 0) => `<i class="bj-carta ${Math.floor(c / 13) === 1 || Math.floor(c / 13) === 2 ? 'verm' : ''}" style="--d:${atraso * 90}ms"><b>${BJ_VALOR[c % 13]}</b><span>${BJ_NAIPE[Math.floor(c / 13)]}</span></i>`;
const bjVerso = (atraso = 0) => `<i class="bj-carta bj-verso" style="--d:${atraso * 90}ms"></i>`;
async function ui2Blackjack(body, s) {
  body.innerHTML = ui2Voltar4('Sorte', 'Blackjack') + `<div class="empty">${esc(tr('A carregar…'))}</div>`;
  body.querySelector('[data-ui2v]').onclick = () => { sorteSec = null; ui2Sorte(body, s); };
  const { data, error } = await sb.rpc('blackjack_estado');
  if (error || !data) { body.querySelector('.empty').textContent = tr('Esta parte ainda está a ser instalada no servidor. Tenta mais tarde!'); return; }
  bjDesenhar(body, s, data, data.mao, false);
}
function bjDesenhar(body, s, est, mao, anima) {
  if (!body.isConnected) return;
  const ativa = mao?.estado === 'ativa', fim = mao?.estado === 'fim', fechado = !!J?.comprou_kz;
  const liquido = fim ? mao.premio - mao.aposta : 0;
  const titulo = !fim ? '' : { blackjack: 'Blackjack!', ganhou: 'Ganhaste', empate: 'Empate', perdeu: 'Perdeste', estourou: 'Passaste de 21' }[mao.resultado] || '';
  const cartasBanca = !mao ? '' : mao.banca.map((c, i) => bjCarta(c, anima ? i : 0)).join('') + (ativa ? bjVerso(anima ? 1 : 0) : '');
  const cartasTu = !mao ? '' : mao.cartas.map((c, i) => bjCarta(c, anima ? i : 0)).join('');
  const fichas = [36, 180, 360, 710, 1800, 3600].filter(v => v <= est.max);
  body.innerHTML = ui2Voltar4('Sorte', 'Blackjack') + (fechado ? `<div class="row lock sem-jogos"><span class="lj-ic">${icone('cadeado', 20)}</span><div class="t"><b>${esc(tr('Os jogos a dinheiro estão fechados para ti'))}</b><small>${esc(tr('Compraste MT (nesta conta ou noutra do mesmo aparelho). Quem compra MT não pode jogar a dinheiro.'))}</small></div></div>` : '') + `
    <div class="bj-mesa">
      <div class="bj-lado"><span class="bj-nome">${esc(tr('Banca'))}${mao ? ` · <b>${mao.total_banca}${ativa ? '+' : ''}</b>` : ''}</span><div class="bj-mao">${cartasBanca || '<i class="bj-carta bj-vazio"></i><i class="bj-carta bj-vazio"></i>'}</div></div>
      <div class="bj-centro">${fim ? `<div class="bj-res ${mao.resultado}"><b>${esc(tr(titulo))}</b><small>${liquido > 0 ? '+' + fmtMt(liquido) : liquido < 0 ? '−' + fmtMt(-liquido) : esc(tr('Aposta devolvida'))}</small></div>` : ativa ? `<small class="bj-aposta">${esc(tr('Aposta'))} ${fmtMt(mao.aposta)}${mao.dobrou ? ' ×2' : ''}</small>` : `<small class="bj-aposta">${esc(tr('Escolhe a aposta e dá as cartas'))}</small>`}</div>
      <div class="bj-lado"><span class="bj-nome">${esc(tr('Tu'))}${mao ? ` · <b>${mao.total}</b>` : ''}</span><div class="bj-mao">${cartasTu || '<i class="bj-carta bj-vazio"></i><i class="bj-carta bj-vazio"></i>'}</div></div>
    </div>
    ${ativa ? `<div class="bj-acoes"><button class="btn" data-bj="pedir">${esc(tr('Pedir carta'))}</button><button class="btn ghost" data-bj="parar">${esc(tr('Parar'))}</button>${mao.pode_dobrar ? `<button class="btn ghost" data-bj="dobrar">${esc(tr('Dobrar'))} · ${fmtMt(mao.aposta)}</button>` : ''}</div>`
      : `<div class="bj-fichas">${fichas.map(v => `<button type="button" class="btn sm ${v === bjAposta ? '' : 'ghost'}" data-bjf="${v}">${fmtMt(v)}</button>`).join('')}</div>
      <div class="bj-acoes"><input class="inp" id="bjValor" type="number" min="${est.min}" max="${est.max}" step="1" value="${bjAposta}" aria-label="${esc(tr('Valor da aposta'))}"><button class="btn" id="bjDar" ${fechado ? 'disabled' : ''}>${esc(tr(fim ? 'Outra mão' : 'Dar cartas'))}</button></div>`}
    <small class="bj-nota">${esc(tr('Tens'))} ${fmtMt(J?.mola || 0)} · ${esc(tr('aposta de {0} a {1}').replace('{0}', fmtMt(est.min)).replace('{1}', fmtMt(est.max)))} · ${esc(tr('hoje'))} ${fmtMt(est.hoje)} / ${fmtMt(est.limite)}</small>
    <details class="ui2-como"><summary>${icone('ajuda', 18)}<span>${esc(tr('Regras e jogo responsável'))}</span><b aria-hidden="true">›</b></summary><p class="m">${esc(tr('Chega o mais perto de 21 sem passar. Cartas de 2 a 10 valem o número, J, Q e K valem 10 e o ás vale 1 ou 11. Pede carta, pára ou dobra a aposta (só com as duas primeiras cartas; recebes mais uma e a mão acaba). A banca joga depois de ti e pára em 17. Vences e recebes o dobro da aposta; blackjack (ás com 10 à primeira) paga 3 para 2; empate devolve a aposta. Sem separar cartas nem seguro. Joga só o que podes perder.'))}</p></details>`;
  body.querySelector('[data-ui2v]').onclick = () => { sorteSec = null; ui2Sorte(body, s); };
  const jogar = async (fn, args) => {
    const r = await acao(fn, args, { silencio: true }); if (!r) return;
    if (fn === 'blackjack_apostar') est.hoje += args.p_valor; else if (args.p_acao === 'dobrar') est.hoje += mao.aposta;
    est.mao = r.mao; bjDesenhar(body, s, est, r.mao, fn === 'blackjack_apostar');
  };
  body.querySelectorAll('[data-bj]').forEach(b => b.onclick = () => jogar('blackjack_acao', { p_acao: b.dataset.bj }));
  body.querySelectorAll('[data-bjf]').forEach(b => b.onclick = () => { bjAposta = +b.dataset.bjf; body.querySelector('#bjValor').value = bjAposta; body.querySelectorAll('[data-bjf]').forEach(x => x.classList.toggle('ghost', x !== b)); });
  const dar = body.querySelector('#bjDar'); if (dar) dar.onclick = () => {
    const v = parseInt(body.querySelector('#bjValor').value, 10);
    if (!v || v < est.min || v > est.max) return toast(tr('A aposta é de {0} a {1}.').replace('{0}', fmtMt(est.min)).replace('{1}', fmtMt(est.max)), 'mau');
    bjAposta = v; jogar('blackjack_apostar', { p_valor: v });
  };
}

/* ---------- 🌱 Lavras: as tuas em cartões, plantar, armazém ---------- */
function ui2Lavras(body, data) {
  if (!LAVRAS_ABERTAS) {   // bloqueado até haver terra de cultivo (ver clima.js)
    body.innerHTML = `<div class="ui2-heroi"><img src="img/bairros/maxaquene.webp" alt="" draggable="false"><div><b>${esc(tr('Machambas · em breve'))}</b><span>${esc(tr('Ainda não há terra de cultivo no jogo. Quando chegarmos a zonas rurais, poderás plantar e colher aqui.'))}</span></div></div>`;
    return;
  }
  const agora = Date.now(), cheio = data.length >= LAVRAS_MAX;
  const FOTO = b => ['maxaquene', 'magoanine', 'costa_do_sol', 'catembe'].includes(b) ? b : 'maxaquene';
  const lista = data.length ? `<div class="ui2-rot" style="margin-top:0">${esc(tr('As tuas lavras'))} · ${data.length}/${LAVRAS_MAX}</div><div class="dest-grelha">${data.map(l => {
      const c = CULTURAS[l.cultura], pronta = new Date(l.pronta_em) <= agora, h = Math.max(0, Math.ceil((new Date(l.pronta_em) - agora) / 3600e3));
      const pct = Math.max(4, Math.min(100, 100 - h / c.horas * 100));
      return `<div class="row dest-card ui2-lavra${pronta ? ' pronta' : ''}"><div class="dest-foto"><img src="img/bairros/${FOTO(l.bairro)}.webp" alt="" loading="lazy" draggable="false"><i class="ui2-selo${pronta ? ' verde' : ''}">${esc(pronta ? tr('Pronta') : tr('Faltam {0} h').replace('{0}', h))}</i></div>
        <div class="t"><b>${c.e} ${esc(tr(c.nome))} · ${esc(bairro(l.bairro)?.nome || '')}</b>${pronta ? `<small>${esc(tr('{0} à tua espera').replace('{0}', fmtMt(c.ganho)))}</small>` : `<i class="ui2-barra"><u style="width:${pct}%"></u></i>`}</div>
        ${pronta ? `<button class="btn sm" data-colher="${l.id}">${esc(tr('Colher'))}</button>` : ''}</div>`; }).join('')}</div>`
    : `<div class="ui2-heroi"><img src="img/bairros/maxaquene.webp" alt="" draggable="false"><div><b>${esc(tr('Planta a tua primeira lavra'))}</b><span>${esc(tr('Começa com milho: custa pouco e fica pronto em 2 horas.'))}</span></div></div>`;
  const plantar = cheio ? `<p class="m">${esc(tr('Já tens {0} lavras. Colhe uma para plantar outra.').replace('{0}', LAVRAS_MAX))}</p>`
    : `<p class="ui2-q">${esc(tr('Plantar aqui em {0}').replace('{0}', bairro(J.bairro).nome))}</p><div class="ui2-grid ui2-plantar">${Object.entries(CULTURAS).map(([k, c]) => `<button class="ui2-peq" data-plantar="${k}"><span>${c.e}</span><b>${esc(tr(c.nome))}<small>${c.horas} h · ${fmtMt(c.ganho)}</small><small class="ui2-ouro">${fmtMt(c.semente)} ›</small></b></button>`).join('')}</div>`;
  body.innerHTML = lista + plantar + `<p class="m">${esc(tr('Pagas a semente, esperas o tempo indicado e colhes. Podes ter até {0} lavras ao mesmo tempo, em qualquer bairro.').replace('{0}', LAVRAS_MAX))}</p>`;
  const depois = () => abrirTelemovel('lavras');
  body.querySelectorAll('[data-plantar]').forEach(b => b.onclick = async () => { if (await acao('lavra_plantar', { p_cultura: b.dataset.plantar })) depois(); });
  body.querySelectorAll('[data-colher]').forEach(b => b.onclick = async () => { if (await acao('lavra_colher', { p_lavra_id: b.dataset.colher })) depois(); });
  ui2Como(body, 'Como funcionam as lavras');
}

/* ---------- 📻 Rádio: o leitor em grande, as estações em botões ---------- */
function ui2Radio(body, lista) {
  const m = musicaAtual() || ESTACOES[0], aTocar = !!musicaAtual() && !leitor().paused;
  body.innerHTML = `<div class="ui2-leitor"><span class="ui2-capa">${m.capa ? `<img src="${esc(m.capa)}" alt="">` : icone('musica', 56)}</span>
      <small>${aTocar ? `<i class="ui2-tag ao-vivo">${esc(tr('AO VIVO'))}</i> ` : ''}${esc(tr(aTocar ? 'A tocar agora' : 'Pronto a tocar'))}${m.gen ? ' · ' + esc(m.gen) : ''}</small><b ${m.gen ? '' : 'data-sem-traducao'}>${esc(m.gen ? tr(m.titulo) : m.titulo)}</b><small ${m.gen ? '' : 'data-sem-traducao'}>${esc(m.gen ? tr(m.artista) : m.artista)}</small>
      <span class="ui2-ctl">${aTocar && radio.lista.length > 1 ? `<button data-rm="next" aria-label="${esc(tr('Seguinte'))}">${icone('proximo', 22)}</button>` : ''}<button class="pp" data-musica="${m.id}" data-lista="radio" aria-label="${esc(tr(aTocar ? 'Pausa' : 'Tocar'))}">${icone(aTocar ? 'pausa' : 'play', 28)}</button>${aTocar ? `<button data-rm="x" aria-label="${esc(tr('Parar'))}">${icone('parar', 20)}</button>` : ''}</span>
      <small>${esc(tr('Continua a tocar enquanto andas pela cidade'))}</small></div>
    <p class="ui2-q">${esc(tr('Estações'))}</p>
    <div class="ui2-tres3">${ESTACOES.map(e => `<button class="ui2-tile ui2-est${musicaAtual()?.id === e.id ? ' on' : ''}" data-musica="${e.id}" data-lista="radio"><b>${esc(e.gen[0].toUpperCase() + e.gen.slice(1))}</b><small>${esc(tr(e.titulo))}</small></button>`).join('')}</div>
    ${lista.length ? `<div class="ui2-rot">${esc(tr('Música dos artistas'))}</div><div class="list">${lista.map(x => linhaMusica(x, 'radio')).join('')}</div><p class="adPub">${esc(tr('Músicas promovidas pelos artistas'))}</p>` : ''}
    <a class="row ui2-fundar" href="mailto:${CONTACTO_MUSICA}?subject=${encodeURIComponent('Promover música no Vida em Moz')}"><span class="ui2-ic">${icone('megafone', 22)}</span><div class="t"><b>${esc(tr('És artista?'))}</b><small>${esc(tr('Põe a tua música na rádio e nas discotecas'))}</small></div><span class="dest-preco">›</span></a>`;
  const atualizar = () => { if (telSub === 'radio' && body.isConnected) ui2Radio(body, musicasPara('radio')); };
  if (radio.audio) { radio.audio.onplay = atualizar; radio.audio.onpause = atualizar; }
  body.querySelectorAll('[data-musica], [data-rm]').forEach(b => b.addEventListener('click', () => setTimeout(atualizar, 150)));
}

/* ---------- ❓ Ajuda: o que fazer agora, procurar, quatro temas ---------- */
let ajudaTema = null;
const AJUDA_TEMAS = {
  dinheiro: ['💰', '#4cc38a', 'Ganhar dinheiro', 'Trabalho, estudo, negócios', ['Arranjar emprego', 'Ganhar dinheiro', 'Estudar', 'Abrir um negócio', 'Guardar dinheiro no banco', 'Enviar mola a alguém', 'Ganhar Rubi']],
  casa: ['🏠', '#ffcb00', 'Casa', 'Arrendar, comprar, decorar', ['Arrendar ou comprar casa', 'Decorar a casa', 'Comprar móveis', 'Contratar empregados', 'Convidar alguém para a tua casa', 'Voltar para casa']],
  amigos: ['💞', '#ff8fb1', 'Amigos e amor', 'Conversar, namorar, casar', ['Fazer amigos', 'Mensagens privadas', 'Visitar a casa de um amigo', 'Namorar', 'Casar', 'Ter um bebé ou adotar']],
  energia: ['⚡', '#ff8fa0', 'Energia e saúde', 'Comer, dormir, stress', ['Comer', 'Dormir e recuperar energia', 'Dormir fora (pensão ou hotel)', 'Ir à praia', 'Rezar ou ir ao culto', 'Viajar para outro bairro']],
};
const AGORA_IC = { '🍲': 'fome', '😴': 'energia', '🏥': 'saude', '💼': 'vagas', '🏠': 'casa', '😰': 'humor', '🎁': 'presente', '🛠️': 'martelo', '⭐': 'estrela' };
const ui2AgoraIc = e => AGORA_IC[e] ? icone(AGORA_IC[e], 24) : e;
function ui2AjudaAgora() {
  const g = t => indiceProcura().find(e => e.tipo === 'guia' && e.t === t);
  const lugar = q => procurarNoJogo(q).find(e => e.tipo === 'lugar' && e.bairro === J.bairro && !/paragem/i.test(e.t));   // Q5: a paragem de chapas também vende comida, mas o ecrã dela é sobre viagens: leva a uma cantina a sério
  const s = [];
  if ((J.fome ?? 100) < 30) s.push(['🍲', tr('Estás com fome (barriga {0})').replace('{0}', Math.round(J.fome)), tr('Come numa cantina antes que a barriga fique vazia.'), lugar('comer cantina') || g('Comer'), tr('Levar-me')]);
  if ((J.energia ?? 100) < 25) s.push(['😴', tr('Estás sem energia'), tr('Dorme em casa, ou numa pensão se estiveres longe.'), g('Dormir e recuperar energia'), tr('Como')]);
  if (J.doenca || (J.saude ?? 100) < 40) s.push(['🏥', tr('A tua saúde está fraca'), tr('Trata-te na farmácia, clínica ou hospital.'), { tipo: 'app', app: 'saude' }, tr('Abrir')]);
  if (!J.emprego && !J.empresa_id) s.push(['💼', tr('Ainda não tens trabalho'), tr('Escolhe um emprego em Vagas e depois vai lá fazer turnos.'), { tipo: 'app', app: 'vagas' }, tr('Ver vagas')]);
  if (!J.casa && !(typeof donoLar === 'function' && donoLar())) s.push(['🏠', tr('Ainda não tens casa'), tr('Arrenda uma casa barata: dormes melhor e podes decorar.'), { tipo: 'app', app: 'imoveis' }, tr('Ver casas')]);
  if ((J.stress ?? 0) >= 80) s.push(['😰', tr('Estás muito stressado/a'), tr('Vai à praia, ao ginásio, à igreja ou a uma festa.'), g('Ir à praia'), tr('Como')]);
  if (typeof premiosPorRecolher === 'function' && premiosPorRecolher()) s.push(['🎁', tr('Tens prémios por recolher'), tr('Abre os Objetivos e recolhe-os.'), { tipo: 'app', app: 'objetivos' }, tr('Recolher')]);
  if (J.emprego) s.push(['🛠️', tr('Faz o teu turno'), tr('Cada turno dá salário e reputação.'), { tipo: 'app', app: 'eu' }, tr('Ir')]);
  if (!s.length) s.push(['⭐', tr('Vê as tarefas de hoje'), tr('Três tarefas novas todos os dias, com prémio.'), { tipo: 'app', app: 'objetivos' }, tr('Abrir')]);
  return s.slice(0, 2);
}
// «Tudo o que se pode fazer» é a lista antiga (jogo.js); aqui só ganha o «‹ Ajuda»
function ui2AjudaVoltar(body) {
  const c = document.createElement('div'); c.innerHTML = ui2Voltar4('Ajuda', 'Tudo o que se pode fazer');
  c.querySelector('[data-ui2v]').onclick = () => abrirTelemovel('ajuda'); body.prepend(c.firstElementChild);
}
function ui2Ajuda(body) {
  if (ajudaTema === 'tudo') { ajudaTema = null; window._ajudaTudo = true; return abrirTelemovel('ajuda'); }
  if (ajudaTema) {
    const lista = AJUDA_TEMAS[ajudaTema][4].map(t => indiceProcura().find(e => e.tipo === 'guia' && e.t === t)).filter(Boolean);
    body.innerHTML = ui2Voltar4('Ajuda', AJUDA_TEMAS[ajudaTema][2]) + `<div class="list">${lista.map(linhaProcura).join('')}</div>`;
    body.querySelector('[data-ui2v]').onclick = () => { ajudaTema = null; ui2Ajuda(body); };
    body.querySelectorAll('[data-res]').forEach(b => b.onclick = () => abrirResultado(lista[+b.dataset.res]));
    return;
  }
  const agora = ui2AjudaAgora();
  body.innerHTML = `<div class="ui2-rot" style="margin-top:0">${esc(tr('O que fazer agora'))}</div>
    ${agora.map(([e, t, s], i) => `<button class="ui2-eu${i ? '' : ' ui2-ouro-l'} ui2-agora-${i}" data-ag="${i}" style="margin:0 0 10px"><span class="ui2-pos" style="font-size:22px;width:auto">${ui2AgoraIc(e)}</span><span class="t"><b>${esc(t)}</b><small>${esc(s)}</small></span><b class="ui2-val">${esc(agora[i][4])} ›</b></button>`).join('')}
    <label class="ui2-busca" style="margin-top:6px">${icone('procurar', 18)}<input type="search" id="ui2AjBusca" placeholder="${esc(tr('Como faço para… (ex: casar, comprar casa)'))}" aria-label="${esc(tr('Procurar na ajuda'))}" autocomplete="off"></label>
    <div id="ui2AjRes"></div>
    <div id="ui2AjTemas" class="ui2-grid">${Object.entries(AJUDA_TEMAS).map(([k, [e, cor, n, sub]]) => `<button class="ui2-acao" data-tema="${k}"><span class="ui2-ic" style="background:color-mix(in srgb,${cor} 16%,transparent)">${e}</span><b>${esc(tr(n))}</b><small>${esc(tr(sub))}</small></button>`).join('')}</div>
    <button class="row ui2-fundar" data-tema="tudo"><span class="ui2-ic">📖</span><div class="t"><b>${esc(tr('Ainda perdido/a?'))}</b><small>${esc(tr('Vê tudo o que se pode fazer no jogo'))}</small></div><span class="dest-preco">›</span></button>`;
  body.querySelectorAll('[data-ag]').forEach(b => b.onclick = () => abrirResultado(agora[+b.dataset.ag][3]));
  body.querySelectorAll('[data-tema]').forEach(b => b.onclick = () => { ajudaTema = b.dataset.tema; ui2Ajuda(body); body.scrollTop = 0; });
  const inp = body.querySelector('#ui2AjBusca'), res = body.querySelector('#ui2AjRes'), temas = body.querySelector('#ui2AjTemas');
  inp.oninput = () => {
    const q = inp.value.trim(); temas.classList.toggle('hide', q.length >= 2);
    if (q.length < 2) { res.innerHTML = ''; return; }
    const l = procurarNoJogo(q);
    res.innerHTML = l.length ? `<div class="list">${l.map(linhaProcura).join('')}</div>` : `<div class="empty">${esc(tr('Nada encontrado. Tenta outra palavra.'))}</div>`;
    res.querySelectorAll('[data-res]').forEach(b => b.onclick = () => abrirResultado(l[+b.dataset.res]));
  };
}

/* ================= grupo 6 (dono 8 nov 18:19 «yes»): sítios da cidade e tocar num jogador ================= */
// cada sítio: foto + nome + horário; depois «O que queres fazer?» com um cartão por parte (Comer e beber, Trabalho, Curtir…)
const UI2_LUGAR_IC = { 'Comer e beber': ['🍲', '#ffcb00'], 'Curtir': ['🎉', '#c08cff'], 'Trabalho': ['💼', '#4cc38a'], 'Biscato': ['🔧', '#4cc38a'], 'Treinar': ['💪', '#ff8fa0'], 'Correr': ['🏃', '#ff8fa0'],
  'Saúde': ['🏥', '#ff8fa0'], 'Lavras': ['🌱', '#4cc38a'], 'Balcão': ['🏦', '#8fa8ff'], 'Jogos de mesa': ['🎲', '#ff8fb1'], 'Esquemas': ['🕶️', '#a8a2ad'], 'Mora aqui': ['🏠', '#ffcb00'] };
let ui2LugarMem = { k: '', sec: null, t: 0 };
function ui2Lugar(el, o) {
  const s = o.spec || {};
  if (!el || (s.acao || []).some(a => a.t === 'paragem')) return;
  el.classList.add('ui2-lugar');
  const hr = horarioLugar(s), tt = el.querySelector('.heroiT');
  if (hr && tt) tt.insertAdjacentHTML('beforeend', `<i class="ui2-hora${hr.aberto ? '' : ' fechado'}">${esc(hr.aberto ? tr('Aberto até às {0}h').replace('{0}', hr.fecha) : tr('Abre às {0}h').replace('{0}', hr.abre))}</i>`);
  // o menu de comida em cartões, 2 por linha; o melhor para a fome fica marcado
  el.querySelectorAll('.list').forEach(l => {
    if (!l.querySelector('[data-a="comer"]')) return;
    l.classList.add('ui2-menu');
    if ((J.fome ?? 100) < 50) {
      let melhor = null, mv = 0;
      l.querySelectorAll('[data-a="comer"]').forEach(b => { const c = D.comidas.find(x => x.id === b.dataset.v); if (c && c.preco <= J.mola && c.fome > mv) { mv = c.fome; melhor = b.closest('.row'); } });
      if (melhor && mv >= 20) melhor.insertAdjacentHTML('afterbegin', `<i class="ui2-selo ouro">${esc(tr('Mata a fome'))}</i>`);
    }
  });
  // partes: cada .sec (filho direto) até à próxima
  const filhos = [...el.children], partes = [];
  filhos.forEach(n => { if (n.matches('.sec')) partes.push([n]); else if (partes.length && !n.matches('#vizinhos, #fechadoAgora')) partes[partes.length - 1].push(n); });
  if (partes.length < 2) return;
  const nome = el.querySelector('.heroiT h3')?.textContent || '';
  const titulo = p => (p[0].querySelector('h4')?.textContent || '').trim();
  const limpo = t => t.replace(/^\p{Extended_Pictographic}️?\s*/u, '');
  const cartao = (p, i) => {
    const t = limpo(titulo(p)), [ic, cor] = UI2_LUGAR_IC[t] || [(titulo(p).match(/^\p{Extended_Pictographic}️?/u) || ['✨'])[0], '#ffcb00'];
    const precos = p.flatMap(n => [...n.querySelectorAll('button.btn')].map(b => { const m = b.textContent.replace(/\./g, '').match(/(\d+)\s*MT/); return m ? +m[1] : null; })).filter(x => x > 0);
    const linhas = p.reduce((a, n) => a + n.querySelectorAll('.row').length, 0);
    const sub = p[0].querySelector('span')?.textContent?.trim() || (linhas > 1 ? tr('{0} opções').replace('{0}', linhas) : (p[1]?.querySelector('.row .t small')?.textContent || '').slice(0, 40));
    return `<button class="ui2-acao" data-lsec="${i}"><span class="ui2-ic" style="--c:${cor}">${ic}</span><b>${esc(t)}</b><small>${esc(sub)}</small><small class="ui2-ouro">${precos.length ? `${esc(tr('desde'))} ${fmtMt(Math.min(...precos))} ›` : '›'}</small></button>`;
  };
  const casa = document.createElement('div'); casa.className = 'ui2-lcasa';
  casa.innerHTML = `<p class="ui2-q">${esc(tr('O que queres fazer?'))}</p><div class="ui2-grid">${partes.map(cartao).join('')}</div>`;
  partes[0][0].before(casa);
  const voltar = document.createElement('div'); voltar.className = 'ui2-cab'; voltar.hidden = true;
  voltar.innerHTML = `<button class="ui2-volta">‹ ${esc(nome)}</button>`;
  casa.after(voltar);
  const mostrar = sec => {
    ui2LugarMem = { k: nome, sec, t: Date.now() };
    casa.hidden = sec != null; voltar.hidden = sec == null;
    partes.forEach((p, i) => p.forEach(n => n.hidden = sec != null ? i !== sec : true));
  };
  casa.querySelectorAll('[data-lsec]').forEach(b => b.onclick = () => { mostrar(+b.dataset.lsec); el.scrollTop = 0; });
  voltar.querySelector('button').onclick = () => mostrar(null);
  // depois de comprar alguma coisa o sítio volta a abrir: fica na mesma parte
  mostrar(ui2LugarMem.k === nome && Date.now() - ui2LugarMem.t < 60000 && ui2LugarMem.sec != null && ui2LugarMem.sec < partes.length ? ui2LugarMem.sec : null);
}

// 👤 tocar num jogador: seis botões grandes; o resto num «Mais» fechado
function ui2Pessoa(el) {
  if (!ui2() || !el) return;
  const grelhas = [...el.querySelectorAll(':scope > .grelha')]; if (!grelhas.length) return;
  el.classList.add('ui2-pessoa');
  const pega = ac => el.querySelector(`.grelha [data-ac="${ac}"]`);
  const escolha = ['conversar', 'elogiar', 'presente', 'mola', 'sair', 'visitar', 'mensagem', 'namoriscar', 'encontro'].map(pega).filter(Boolean).slice(0, 6);
  if (escolha.length < 3) return;
  const g = document.createElement('div'); g.className = 'ui2-pgrid';
  escolha.forEach(b => g.appendChild(b));
  const rel = el.querySelector(':scope > .rel'); (rel || grelhas[0]).after(g);
  const d = document.createElement('details'); d.className = 'ui2-como ui2-mais-p';
  d.innerHTML = `<summary>${icone('ajuda', 18)}<span>${esc(tr('Mais: jogar, romance, família…'))}</span><b aria-hidden="true">›</b></summary>`;
  let n = g.nextElementSibling;
  while (n) { const prox = n.nextElementSibling; if (n.matches('.sub2, .grelha, button.row')) d.appendChild(n); n = prox; }
  [...d.querySelectorAll('.grelha')].forEach(x => { if (!x.children.length) { x.previousElementSibling?.matches('.sub2') && x.previousElementSibling.remove(); x.remove(); } });
  g.after(d);
}

// toque leve nos botões principais (só onde o aparelho suporta e o jogador não pediu menos movimento)
document.addEventListener('click', e => { try { if (!navigator.vibrate || matchMedia('(prefers-reduced-motion: reduce)').matches) return; if (e.target.closest?.('.baixo button, #telefone .btn, #telefone .grelha button')) navigator.vibrate(8); } catch { } }, true);

/* Botões de compra com dinheiro (Mola) ficam verdes: qualquer botão cujo texto traz um preço em MT (e não é Rubi nem «Vender») */
(function () {
  const RE = /\d[\d.,\s]*(?:mil|M|k)?\s?MT\b/i, SKIP = /rubi|vender|receber|ganhas|ganho|\+\s*\d/i;
  let pend = false;
  const marcar = () => {
    pend = false;
    document.querySelectorAll('button.btn:not(.pg-mola):not([data-ouro]):not([data-comprar-ouro])').forEach(b => {
      if (b.closest('#hud, #toast')) return;
      const t = (b.textContent || '').trim();
      if (t.length > 60 || !RE.test(t) || SKIP.test(t)) return;
      b.classList.add('pg-mola');
    });
  };
  const agendar = () => { if (!pend) { pend = true; requestAnimationFrame(marcar); } };
  try { new MutationObserver(agendar).observe(document.body, { childList: true, subtree: true }); agendar(); } catch (e) { }
})();
