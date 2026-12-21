/* ============================================================
   Vida em Moz — POSSES
   Loja por categorias, stand automóvel, boutique, feira dos
   animais, vender, Estilo, animais e corridas de carrinha.
   ============================================================ */
const CATS = { casa: ['🛋️', 'Casa'], telemovel: ['📱', 'Telemóveis'], moda: ['👗', 'Moda'], veiculo: ['🚗', 'Veículos'], aviao: ['✈️', 'Aviões'], animal: ['🐶', 'Animais'], outros: ['🔌', 'Outros'] };
let lojaCat = 'casa';
const temCarro = () => ['carro', 'carrinha', 'citadino', 'sedan', 'pickup', 'jipe', 'suv_luxo', 'desportivo', 'superdesportivo', 'hipercarro', 'turbilhao'].some(temLar);   // 0cy: os da casa também (cônjuge com quem moras)
const tem4x4 = () => ['pickup', 'jipe', 'suv_luxo'].some(temLar);   // inclui o carro do cônjuge (o servidor também conta)
const temMota = () => ['scooter', 'mota', 'superbike'].some(temLar);
const estilo = () => (J.itens || []).reduce((s, i) => s + (D.itens.find(x => x.id === i)?.nivel || 0), 0);
const diamantes = n => n ? '💎'.repeat(Math.min(5, n)) : '';
function melhorTelemovel() { return tem('tel_ouro') ? 'ouro' : tem('tel_topo') ? 'topo' : tem('tel_android') ? 'android' : ''; }

// +10% de entrega, em contas inteiras (900.000 × 1,1 em vírgula flutuante dava 990.000,0000001 → arredondado para cima 990.001)
const comEntrega = p => Math.ceil(p * 11 / 10);
// 0aq: aviões e carros caros custam todos os dias (igual ao servidor: _custo_diario)
const custoDiario = i => i.categoria === 'aviao' ? Math.round(i.preco * 0.001) : i.categoria === 'veiculo' && i.preco >= 1e7 ? Math.round(i.preco * 0.0005) : 0;
// 7 nov 18:55 (dono, FILA 0el-6): tocar num carro → tu com o carro, em várias poses (js/stand3d.js). Primeiro no teste.
const CARROS_POSE = ['carrinha', 'carro', 'citadino', 'sedan', 'pickup', 'jipe', 'suv_luxo', 'desportivo', 'superdesportivo', 'hipercarro', 'turbilhao', 'candongueiro_ouro'];
const posarCom = i => !!window.VEL_TESTE && CARROS_POSE.includes(i.id) && typeof temWebGL === 'function' && temWebGL();
// 7 nov 19:35 (dono): abre num carro e deixa passar por todos os do Stand (‹ › / deslizar / a fita de carros em baixo)
async function abrirPosesCarro(id) {
  if (!D.itens.find(x => x.id === id)) return;
  try { await import('./stand3d.js'); } catch (e) { toast(tr('O 3D não carregou neste aparelho.'), 'mau'); return; }
  const lista = D.itens.filter(i => CARROS_POSE.includes(i.id) && (i.onde === 'stand' || tem(i.id))).sort((a, z) => a.preco - z.preco);
  const noStand = typeof cena !== 'undefined' && cena?.tipo === 'interior' && (cena.lugar?.spec?.acao || []).some(a => a.t === 'itens' && (a.cats || []).includes('veiculo'));
  const carros = lista.map(i => {
    const meu = tem(i.id), ac = typeof acabDe === 'function' ? acabDe(i.id) : {}, idv = meu && ac?.pintura ? `${i.id}__${ac.pintura}` : i.id;
    const bt = document.querySelector(`[data-a="comprar"][data-v="${i.id}"], [data-encomendar="${i.id}"]`);
    const direto = !bt && noStand && i.onde === 'stand';
    return { id: idv, item: i.id, nome: tr(i.nome), preco: meu ? '✓ ' + tr('É teu') : fmtMt(i.preco),
      comprar: meu || (!bt && !direto) ? null : (bt?.dataset.encomendar ? '🚚 ' : '') + tr('Comprar') + ' · ' + (bt ? bt.textContent.replace(/^🚚\s*/, '').trim() : fmtMt(i.preco)),
      podeComprar: bt ? !bt.disabled : direto ? J.mola >= i.preco : false,
      aoComprar: async () => { if (bt) return bt.click(); if (await perguntar(`${tr('Comprar')} ${tr(i.nome)} · ${fmtMt(i.preco)}?`)) await acao('comprar', { p_item: i.id }); } };
  });
  window.STAND3D.abrir(carros, minhaAparencia(), { i: Math.max(0, lista.findIndex(i => i.id === id)) });
}
document.addEventListener('click', e => { const el = e.target.closest && e.target.closest('[data-posar]'); if (el) { e.preventDefault(); abrirPosesCarro(el.dataset.posar); } });
// itens sem desenho próprio (ou com o desenho errado) mostram um ícone de linha em vez do boneco/carro genérico
const ITEM_IC = { oculos: 'olho', chapeu: 'roupa', brincos: 'estrela', colar: 'gema', relogio: 'relogio', auscultadores: 'som', ventoinha: 'ventoinha', laptop: 'laptop', radio: 'radio', tv: 'tv', mochila: 'caixa', bicicleta: 'mota' };
const iconeImg = nome => 'data:image/svg+xml;utf8,' + encodeURIComponent(icone(nome, 24).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace('viewBox="0 0 24 24"', 'viewBox="-6 -5 36 34"').replace('currentColor', '#2dd4bf').replace('stroke-width="2"', 'stroke-width="1.5"'));
const miniItem = id => ITEM_IC[id] ? `<img class="mini" alt="" src="${iconeImg(ITEM_IC[id])}" draggable="false">` : miniaturaHTML('item', id);
const preLoja = v => v >= 1e6 ? ui2CurtoMt(v) : fmtMt(v);
function linhaItem(i, podeComprar) {
  const meu = tem(i.id);
  const onde = i.onde === 'stand' ? tr('Só no stand') : i.onde === 'feira' ? tr('Só na feira') : '';
  const pose = posarCom(i), cd = custoDiario(i);
  const tags = (cd ? `<i class="ou-tag">${esc(preLoja(cd))}/${esc(tr('dia'))}</i>` : '') + (!meu && !podeComprar && onde ? `<i class="ou-tag">${esc(onde)}</i>` : '') + (i.nivel >= 3 ? `<i class="ou-tag">${icone('gema', 11)} ${esc(tr('Estilo'))} ${i.nivel}</i>` : '');
  return `<div class="row ${meu ? 'mine' : ''}">${pose ? `<button class="posar-mini" data-posar="${i.id}" aria-label="${esc(tr('Ver-me com este carro'))}">${miniaturaHTML('item', i.id)}<span>${icone('olho', 14)}</span></button>` : miniItem(i.id)}<div class="t"${pose ? ` data-posar="${i.id}"` : ''}><b>${esc(tr(i.nome))}${meu ? ` <i class="ou-tag ou-best">${esc(tr('É teu'))}</i>` : ''}</b>${pose ? `<small class="posar-txt">${esc(tr('Ver-me com este carro'))}</small>` : ''}<small>${esc(tr(i.descricao))}</small>${tags ? `<small class="lj-tags">${tags}</small>` : ''}</div>
    ${meu ? `<button class="btn sm ghost" data-vender="${i.id}">${esc(tr('Vender'))} ${preLoja(Math.round(i.preco / 2))}</button>` : podeComprar ? `<button class="btn sm" data-a="comprar" data-v="${i.id}" ${J.mola < i.preco ? 'disabled' : ''}>${preLoja(i.preco)}</button>` : i.onde === 'stand' ? (encomendados.has(i.id) ? `<span class="price">${icone('carro', 14)} ${esc(tr('A caminho'))}</span>` : `<button class="btn sm ghost" data-encomendar="${i.id}" ${J.mola < comEntrega(i.preco) ? 'disabled' : ''}>${icone('carro', 14)} ${preLoja(comEntrega(i.preco))}</button>`) : `<span class="price">${preLoja(i.preco)}</span>`}</div>`;
}
function ligarVender(el, depois) {
  el.querySelectorAll('[data-vender]').forEach(b => b.onclick = async () => {
    const i = D.itens.find(x => x.id === b.dataset.vender);
    const ac = J.acabamentos?.[i.id], perde = ac && Object.keys(ac).length ? ' ' + tr('Os acabamentos de Rubi deste carro perdem-se ({0}).').replace('{0}', resumoAcab(ac)) : '';
    if (!await perguntar(`Vender ${i.nome} por ${fmtMt(Math.round(i.preco / 2))} (metade do preço)?` + perde)) return;
    b.disabled = true; if (await acao('vender_item', { p_item: i.id })) depois && depois(); else b.disabled = false;
  });
}

// categorias de móveis (loja e armazém)
const CAT_MOVEL = { cozinha: ['🍳', 'Cozinha', ['fogao', 'frigorifico', 'microondas', 'bancada', 'maquina']], banho: ['🚿', 'Casa de banho', ['chuveiro', 'banheira', 'jacuzzi', 'sanita', 'lavatorio']],
  quarto: ['🛏️', 'Quarto', ['cama']], sala: ['🛋️', 'Sala', ['sofa', 'tv', 'som', 'mesa', 'cadeira', 'estante']], clima: ['💨', 'Clima e luz', ['ac', 'ventoinha', 'candeeiro']],
  deco: ['🖼️', 'Decoração', ['quadro', 'tapete', 'planta', 'palmeira', 'aquario']] };
const CAT_MOVEL_IC = { cozinha: 'fome', banho: 'agua', quarto: 'cama', sala: 'sofa', clima: 'luz', deco: 'arte' };
const catMovel = tipo => Object.keys(CAT_MOVEL).find(k => CAT_MOVEL[k][2].includes(tipo)) || 'deco';
function gruposMoveis(lista, render) {
  return Object.entries(CAT_MOVEL).map(([k, [e, n]]) => { const ms = lista.filter(m => catMovel((m.tipo || movelDe(m.movel)?.tipo)) === k); return ms.length ? `<div class="sub2">${icone(CAT_MOVEL_IC[k] || 'sofa', 14)} ${n}</div>` + render(ms) : ''; }).join('');
}
/* ---------- 🛒 app Loja ---------- */
let encomendados = new Set();
async function receberEncomendas() {
  const pr = typeof pre === 'function' ? pre('encomendas_rec') : null, pp = typeof pre === 'function' ? pre('encomendas_pend') : null;   // 9 nov: do arranque_tudo
  const { data } = pr ? { data: pr.v } : await sb.rpc('receber_encomendas'); if (data?.msg) { if (data.jogador) setJogador(data.jogador); toast(data.msg, 'bom', 6000); }
  const { data: pend } = pp ? { data: pp.v } : await sb.from('encomendas').select('item').eq('entregue', false); encomendados = new Set((pend || []).map(x => x.item));
}
function renderLoja(body) {
  if (!renderLoja.feito) { renderLoja.feito = true; receberEncomendas().then(() => { if (telSub === 'loja') renderLoja(body); }); }
  if (typeof ui2 === 'function' && ui2() && lojaSecoes) return ui2LojaSecoes(body);   // 8 nov: redesenho (teste) — primeiro a secção
  const tabs = Object.entries(CATS).map(([k, [e, n]]) => `<button class="${lojaCat === k ? 'on' : ''}" data-cat="${k}">${e}<br><small>${n}</small></button>`).join('');
  let h = `<div class="abas cats">${tabs}</div>` + ((typeof ui2 === 'function' && ui2()) ? ui2LojaTopo(lojaCat) : '');
  if (lojaCat === 'casa') {
    const online = p => Math.ceil(p * 115 / 100) + 36;   // (contas inteiras, como o servidor)
    const guardados = minhaMobilia.filter(m => m.x == null).length, lim = 60 + (J.armazem_extra || 0), custoArm = 50000 * (1 + Math.floor((J.armazem_extra || 0) / 20));
    h += `<div class="row lj-arm"><span class="lj-ic">${icone('caixa', 22)}</span><div class="t"><b>${esc(tr('Armazém'))}</b><small>${guardados}/${lim} ${esc(tr('móveis'))}</small><i class="lj-bar"><i style="width:${Math.min(100, Math.round(guardados * 100 / lim))}%"></i></i></div><button class="btn sm ghost" id="bArmazem">+20 · ${fmtMt(custoArm)}</button></div>`;
    h += `<p class="m">Móveis entregues no teu armazém (+15% e 36 MT de entrega). Mais baratos nos Móveis do Mercado Central ou no Casa & Design (Sommerschield).</p>
      ${J.casa ? `<details class="ui2-como lj-como"><summary>${icone('martelo', 18)}<span>${esc(tr('Como pôr na casa'))}</span><b aria-hidden="true">›</b></summary><p class="m" style="margin:8px 12px">${esc(tr('Vai a casa, carrega em Decorar, escolhe o móvel e toca no chão.'))}${guardados ? ` ${esc(tr('Tens {0} no armazém.').replace('{0}', guardados))}` : ''}</p></details>` : ''}
      ${gruposMoveis(D.moveis.filter(m => m.preco > 0 && (!(typeof ui2 === 'function' && ui2()) || !lojaSala || catMovel(m.tipo) === lojaSala)).sort((a, z) => a.preco - z.preco), ms => `<div class="list">${ms.map(m => `<div class="row">${miniaturaHTML('movel', m.id)}<div class="t"><b>${esc(m.nome)}${m.preco >= 90000 ? ` <i class="ou-tag">${icone('gema', 11)} ${esc(tr('Estilo'))}</i>` : ''}</b><small>${esc(m.efeito)} · ${esc(tr('na loja'))} ${fmtMt(m.preco)} + ${esc(tr('entrega'))}</small></div><button class="btn sm" data-a="comprar_online" data-v="${m.id}">${esc(tr('Comprar'))} · ${fmtMt(online(m.preco))}</button></div>`).join('')}</div>`)}`;
  } else {
    const lista = D.itens.filter(i => i.preco_rubi == null && (i.categoria || 'outros') === lojaCat).sort((a, z) => (a.ordem || 0) - (z.ordem || 0));
    const fisico = lojaCat === 'aviao' ? 'Aviões e helicópteros. Só os mais ricos: cada um desbloqueia quando o teu património chega ao valor indicado.' : lojaCat === 'veiculo' ? 'Compra no Stand Automóvel (Sommerschield) ou encomenda aqui: +10% e chega em 2 dias.' : '';
    if (lojaCat === 'animal') {
      h += `<div class="empty lj-vazio"><span class="lj-ic grande">${icone('pata', 30)}</span><b>${esc(tr('Os animais compram-se na Feira dos Animais'))}</b><small>${esc(tr('Vai lá pessoalmente. Os que já tens aparecem no teu perfil.'))}</small></div>`;
    } else {
      const novos = lista.filter(i => !tem(i.id)), meus = lista.filter(i => tem(i.id));
      const sec = (t, l) => l.length ? `<div class="sub2">${esc(tr(t))}</div><div class="list">${l.map(i => linhaItem(i, !i.onde)).join('')}</div>` : '';
      h += `<p class="m">${fisico || 'Entregue onde estiveres.'} ${tr('As posses de luxo dão reputação e Estilo. Podes vender por metade do preço.')}</p>`
        + (novos.length && meus.length ? sec('À venda', novos) + sec('Já tens', meus) : lista.length ? `<div class="list">${lista.map(i => linhaItem(i, !i.onde)).join('')}</div>` : '')
        + (!novos.length && meus.length ? `<p class="lj-nota">${esc(tr('Já tens tudo o que há aqui. Podes vender o que não usas.'))}</p>` : '');
    }
  }
  body.innerHTML = h;
  body.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { lojaCat = b.dataset.cat; renderLoja(body); });
  body.querySelector('#bArmazem')?.addEventListener('click', async () => { if (await acao('comprar_armazem')) renderLoja(body); });
  ligarBotoes(body, () => renderLoja(body));
  ligarVender(body, () => renderLoja(body));
  if (typeof ui2LojaLigar === 'function') ui2LojaLigar(body);
  body.querySelectorAll('[data-encomendar]').forEach(b => b.onclick = async () => {
    const i = D.itens.find(x => x.id === b.dataset.encomendar);
    if (!await perguntar(`Encomendar ${i.nome} por ${fmtMt(comEntrega(i.preco))} (com entrega)? Chega daqui a 2 dias.`)) return;
    b.disabled = true; if (await acao('encomendar_veiculo', { p_item: i.id })) { encomendados.add(i.id); renderLoja(body); } else b.disabled = false;
  });
}

/* ---------- lojas físicas (stand, boutique, feira, shopping) ---------- */
function lojaFisicaHTML(cats) {
  const lista = D.itens.filter(i => i.preco_rubi == null && cats.includes(i.categoria || 'outros')).sort((a, z) => (a.ordem || 0) - (z.ordem || 0));
  return `<div class="sec"><h4>À venda</h4><span>💰 ${saldoMt()}</span></div><div class="list">${lista.map(i => linhaItem(i, true)).join('')}</div>`;
}

/* ---------- Perfil: estilo e animais ---------- */
function blocoPosses() {
  const e = estilo(), animais = ['cao', 'gato', 'galinhas', 'papagaio', 'cavalo_branco'].filter(tem);
  if (!e && !animais.length) return '';
  const pode = J.mimo_em && Date.now() - new Date(J.mimo_em) < 3 * 3600e3;
  const ovos = J.ovos_dia === new Date(Date.now() + 7200e3).toISOString().slice(0, 10);
  return `<div class="rel"><div class="lbl"><span>💎 Estilo</span><span>${e}</span></div><small class="m">Sobe com carros, telemóveis, moda e luxo.</small>
    ${animais.length ? `<div class="list" style="margin-top:8px">
      ${['cao', 'gato', 'papagaio', 'cavalo_branco'].some(tem) ? `<div class="row"><span class="e">${tem('cavalo_branco') ? '🐎' : tem('cao') ? '🐕' : tem('gato') ? '🐈' : '🦜'}</span><div class="t"><b>Dar mimos</b><small>Humor +8, menos solidão · de 3 em 3 horas</small></div><button class="btn sm" data-animal-acao="mimar" ${pode ? 'disabled' : ''}>${pode ? 'Daqui a pouco' : 'Mimar'}</button></div>` : ''}
      ${tem('galinhas') ? `<div class="row"><span class="e">🥚</span><div class="t"><b>Apanhar os ovos</b><small>140–290 MT por dia</small></div><button class="btn sm" data-animal-acao="ovos" ${ovos ? 'disabled' : ''}>${ovos ? 'Amanhã' : 'Apanhar'}</button></div>` : ''}
    </div>` : ''}</div>`;
}
function ligarPosses(el, depois) {
  el.querySelectorAll('[data-animal-acao]').forEach(b => b.onclick = async () => {
    b.disabled = true; if (await acao('animal', { p_acao: b.dataset.animalAcao })) depois && depois(); else b.disabled = false;
  });
  el.querySelectorAll('[data-corrida]').forEach(b => b.onclick = async () => {
    b.disabled = true; const r = await acao('corrida'); b.disabled = false;
    if (r) { eu.fala = { txt: '🚐', ate: performance.now() + 2000 }; depois && depois(); }
  });
}
function corridaHTML() {
  if (!tem('carrinha') || escondido('corrida')) return '';
  return `<div class="sec"><h4>🚐 A tua carrinha</h4></div><div class="list"><div class="row"><span class="e">🚐</span><div class="t"><b>Fazer uma corrida de chapa</b><small>360–640 MT (mais quando a gasolina sobe) · −20 energia · de 30 em 30 min</small></div><button class="btn sm" data-corrida>Fazer</button></div></div>`;
}


/* ---------- 💎 Rubi: a moeda premium ---------- */
// dono 5 nov: «all the rubi payments should be in euros too» — escolher € ou $ (fica lembrado; por omissão € em países do euro e em Moçambique/Portugal)
function moedaRubi() {
  let m = null; try { m = localStorage.getItem('vel_moeda_rubi'); } catch { }
  if (m === 'eur' || m === 'usd') return m;
  const l = (navigator.language || '').toLowerCase();
  return /^(pt|fr|de|es|it|nl|el|fi|et|lv|lt|sk|sl|mt|ga|hr)(-|$)/.test(l) && !/-(br|us|ca|ch)$/.test(l) ? 'eur' : 'usd';
}
function precoRubi(p) {
  const eur = moedaRubi() === 'eur', c = eur ? p.preco_eur_centimos : p.preco_usd_centimos;
  if (!c) return '';
  return eur ? (c / 100).toFixed(2).replace('.', ',') + ' €' : '$' + (c / 100).toFixed(2);
}
// dono 6 nov: «we want to sell the 9.99 one the most so make it the best value for money and ensure the whole game [shows] that it is»
const pacoteMelhor = () => (D.pacotes || []).find(p => p.destaque) || null;
const rubiPorEuro = p => (p.rubi + p.bonus) / ((p.preco_eur_centimos || p.preco_usd_centimos || 1) / 100);
function maisRubiPct(p) {   // quanto mais Rubi por € do que o pacote mais pequeno
  const base = Math.min(...(D.pacotes || []).filter(x => x.preco_eur_centimos || x.preco_usd_centimos).map(rubiPorEuro));
  return base > 0 ? Math.round((rubiPorEuro(p) / base - 1) * 100) : 0;
}
async function comprarPacote(id) {
  toast(tr('A abrir o pagamento…'));
  const { data, error } = await sb.functions.invoke('stripe-checkout', { body: { pacote: id, moeda: moedaRubi() } });
  if (error || !data?.url) { let m = ''; try { m = (await error?.context?.json())?.erro; } catch { } toast(m || data?.erro || tr('Não foi possível abrir o pagamento.'), 'mau'); return false; }
  location.href = data.url; return true;
}
// sem Rubi suficiente: sugestão discreta (só quando o jogador tentou comprar algo), com o preço à vista; «Agora não» fecha
// 7 nov 16:26 (dono): primeiro o pacote de 9,99 € (o melhor valor); o pacote pequeno só aparece por baixo, como «só desta vez»,
// e só se chegar para o que falta (a Stripe leva 20p por compra: compras pequenas rendem muito menos).
async function sugerirRubi(precisa, motivo) {
  const p = pacoteMelhor(), tens = J?.rubi || 0;
  const falta = motivo || tr('Precisas de {0} Rubi. Tens {1}.').replace('{0}', precisa).replace('{1}', tens);
  if (!p || !precoRubi(p)) { toast(falta, 'mau'); return; }
  const qt = n => (n.rubi + n.bonus).toLocaleString('pt-PT');
  const preco = q => moedaRubi() === 'eur' ? q.preco_eur_centimos : q.preco_usd_centimos;
  const peq = (D.pacotes || []).filter(x => x.id !== p.id && preco(x) && preco(x) < preco(p) && (x.rubi + x.bonus) >= (precisa || 0) - tens).sort((a, b) => preco(a) - preco(b))[0];
  const esc2 = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const escolha = await new Promise(res => {
    const v = document.createElement('div'); v.className = 'pergunta';
    v.innerHTML = `<div class="pergCaixa"><p>${esc2(falta)} ${esc2(tr('O pacote de {0} Rubi é o que dá mais Rubi por euro.').replace('{0}', qt(p)))}</p>
      <div class="pergBot" style="flex-direction:column;align-items:stretch">
        <button class="btn" data-o="melhor">💎 ${esc2(tr('Comprar {0} Rubi').replace('{0}', qt(p)))} · ${esc2(precoRubi(p))} · ${esc2(tr('Melhor valor'))}</button>
        ${peq ? `<button class="btn ghost sm" data-o="peq">${esc2(tr('Só desta vez: {0} Rubi').replace('{0}', qt(peq)))} · ${esc2(precoRubi(peq))}</button>` : ''}
        <button class="btn ghost sm" data-o="">${esc2(tr('Agora não'))}</button></div></div>`;
    v.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { v.remove(); res(b.dataset.o); });
    document.body.appendChild(v);
  });
  if (escolha === 'melhor') await comprarPacote(p.id);
  else if (escolha === 'peq') await comprarPacote(peq.id);
}
// jet ski (e outros jogos a meio): o pagamento abre NOUTRA janela para a corrida ficar à espera; a janela abre-se já no toque
// (senão o browser bloqueia) e só depois recebe o endereço da Stripe
async function comprarPacoteNovaJanela(id) {
  const w = window.open('', '_blank');
  const { data, error } = await sb.functions.invoke('stripe-checkout', { body: { pacote: id, moeda: moedaRubi() } });
  if (error || !data?.url) { try { w?.close(); } catch { } let m = ''; try { m = (await error?.context?.json())?.erro; } catch { } toast(m || data?.erro || tr('Não foi possível abrir o pagamento.'), 'mau'); return false; }
  if (w) w.location = data.url; else location.href = data.url;
  return true;
}
async function comprarKzNovaJanela(id) {
  const w = window.open('', '_blank');
  const { data, error } = await sb.functions.invoke('stripe-checkout', { body: { pacote: id, moeda: moedaRubi(), tipo: 'kz' } });
  if (error || !data?.url) { try { w?.close(); } catch { } let m = ''; try { m = (await error?.context?.json())?.erro; } catch { } toast(m || data?.erro || tr('Não foi possível abrir o pagamento.'), 'mau'); return false; }
  if (w) w.location = data.url; else location.href = data.url;
  return true;
}
async function atualizarRubi() {   // depois de pagar noutra janela: o Rubi chega pelo webhook da Stripe
  const { data } = await sb.rpc('estado'); if (data?.jogador) setJogador(data.jogador);
  return J?.rubi || 0;
}
// 6 nov 20:05 (dono): passes do dia no lugar das recargas — os preços verdadeiros estão no servidor (rubi_recargas)
const PASSES_DIA = [
  ['energia_dia', 520, '⚡', 'Energia cheia o dia todo', 'Durante 24 horas a energia fica sempre cheia.', 'energia_cheia_ate'],
  ['fome_dia', 900, '🍲', 'Sem fome o dia todo', 'Durante 24 horas a barriga fica sempre cheia.', 'fome_cheia_ate'],
];
const ateHTML = d => new Date(d).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' });
// 8 nov (FILA 0dd-3 / 0dv-d): vantagens só com Rubi — preços verdadeiros no servidor (rubi_vantagens)
const VANTAGENS = [
  // 👑 VIP retirado (dono 8 nov 17:30: «roll it back, it's not supposed to go to live» — ainda está a decidir o que o VIP inclui)
  ['salario', 250, '💼', '+10% no salário · 7 dias', 'Cada turno do teu emprego paga mais 10%.', 'salario_extra_ate'],
];
// 6 nov (dono): proteção contra roubos — preços verdadeiros no servidor (protecao_pacotes)
const PROTECAO = [[1, 290], [3, 690], [7, 1290]];
const protegidoAte = () => J?.protecao_ate && new Date(J.protecao_ate) > new Date() ? J.protecao_ate : null;
function protecaoHTML() {
  const ate = protegidoAte(), rubi = J.rubi || 0;
  return `<p class="m">${tr('Com proteção ninguém te rouba o dinheiro da carteira. O dinheiro no banco está sempre a salvo.')}${ate ? `<br><b>🛡️ ${tr('Protegido/a até')} ${ateHTML(ate)}</b>` : ''}</p>
    <div class="list">${PROTECAO.map(([d, p]) => `<div class="row ${ate ? 'mine' : ''}"><span class="e">🛡️</span><div class="t"><b>${tr(d === 1 ? 'Proteção · 1 dia' : d === 3 ? 'Proteção · 3 dias' : 'Proteção · 7 dias')}${d === 7 ? ` <i class="ou-tag ou-best">${tr('Melhor valor')}</i>` : ''}</b><small>${tr('Seguranças à tua volta: os roubos falham.')} · ${Math.round(p / d)} ${tr('Rubi/dia')}</small></div><button class="btn sm ${rubi >= p ? '' : 'ghost'}" data-protecao="${d}:${p}">💎 ${p.toLocaleString('pt-PT')}</button></div>`).join('')}</div>`;
}
async function comprarProtecao(d, p, depois) {
  if ((J.rubi || 0) < p) return sugerirRubi(p);
  if (!await perguntar(tr('Comprar {0} de proteção por {1} Rubi?').replace('{0}', tr(d === 1 ? '1 dia' : d + ' dias')).replace('{1}', p.toLocaleString('pt-PT')))) return;
  if (await acao('comprar_protecao', { p_dias: d })) depois && depois();
}
// a proteção acabou → janela a propor renovar (uma vez; «Agora não» não volta a abrir)
let _protEspera = null;
function talvezRenovarProtecao() {
  if (_protEspera || !J?.protecao_avisar) return;
  _protEspera = setInterval(() => {
    if (!J?.protecao_avisar) { clearInterval(_protEspera); _protEspera = null; return; }
    if (!document.querySelector('#carregar.hide') || document.querySelector('.veil, .tel-modal, .pergunta, #nomeForcado') || telAberto) return;
    clearInterval(_protEspera); _protEspera = null;
    J.protecao_avisar = false; sb.rpc('protecao_visto').then(() => { }, () => { });
    const el = sheet(`<h3>🛡️ ${esc(tr('A tua proteção acabou'))}</h3><p class="m">${esc(tr('Sem proteção, qualquer pessoa no teu bairro pode tentar roubar o dinheiro da tua carteira. Renovar?'))}</p>${protecaoHTML()}<button class="btn full ghost" data-fechar style="margin-top:10px">${esc(tr('Agora não'))}</button>`);
    el.querySelectorAll('[data-protecao]').forEach(b => b.onclick = () => { const [d, p] = b.dataset.protecao.split(':').map(Number); comprarProtecao(d, p, () => fecharSheets()); });
  }, 3000);
}
setInterval(() => { if (J?.protecao_avisar) talvezRenovarProtecao(); }, 5000);
// 6 nov (Gold Exclusive C): acabamentos para os carros que já tens — os preços verdadeiros estão no servidor (acabamentos_catalogo)
const ACAB = [
  ['ouro', 2500, '🟡', 'Banhado a ouro', 'Carroçaria e jantes em ouro polido.'],
  ['diamante', 3000, '💎', 'Acabamento diamante', 'Pintura branca perolada que brilha como diamante.'],
  ['neon', 1500, '🌈', 'Luz néon por baixo', 'Brilha por baixo do carro à noite. Mudar a cor depois é grátis.'],
  ['matricula', 1500, '🔤', 'Matrícula personalizada', 'Até 8 letras ou números. Única no jogo.'],
];
const NEON_CORES = ['#00e5ff', '#ff2bd6', '#39ff14', '#9d4dff', '#ff2a2a', '#ffcf3a', '#2a7bff'];
const meusCarros = () => (J.itens || []).map(id => D.itens?.find(i => i.id === id)).filter(i => i?.categoria === 'veiculo').sort((a, z) => z.preco - a.preco);
const resumoAcab = a => [a.pintura === 'ouro' ? '🟡 ' + tr('Dourado') : a.pintura === 'diamante' ? '💎 ' + tr('Diamante') : '', a.neon ? '🌈 ' + tr('Néon') : '', a.matricula ? '🔤 ' + a.matricula : ''].filter(Boolean).join(' · ');
function acabamentosListaHTML() {
  const cs = meusCarros();
  if (!cs.length) return `<p class="m">${tr('Compra um carro ou uma mota no Stand (Sommerschield) para lhe pores acabamentos de luxo.')}</p>`;
  return `<p class="m">${tr('Dourado, diamante, luz néon e matrícula só tua. O acabamento fica no carro: se o venderes, perde-se.')}</p>
    <div class="list">${cs.map(i => { const a = J.acabamentos?.[i.id] || {};
      return `<div class="row">${miniaturaHTML('item', idVisual(i.id))}<div class="t"><b>${esc(tr(i.nome))}</b><small>${esc(resumoAcab(a)) || tr('Sem acabamentos')}</small></div><button class="btn sm" data-acab="${esc(i.id)}">✨ ${tr('Personalizar')}</button></div>`; }).join('')}</div>`;
}
function abrirAcabamentos(id, depois) {
  const i = D.itens.find(x => x.id === id); if (!i) return;
  const a = J.acabamentos?.[id] || {}, rubi = J.rubi || 0;
  const fechar = () => (typeof telAberto !== 'undefined' && telAberto && typeof fecharSheetsTel === 'function') ? fecharSheetsTel() : fecharSheets();
  const reabrir = () => { fechar(); abrirAcabamentos(id, depois); depois && depois(); };
  const linha = ([t, p, e, n, d]) => {
    if (t === 'ouro' && id === 'candongueiro_ouro') return '';
    let extra = '';
    if (t === 'neon') extra = `<div class="neonCores">${NEON_CORES.map(c => `<button class="neonCor ${(a.neon || NEON_CORES[0]) === c ? 'on' : ''}" data-neon="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div>`;
    if (t === 'matricula') extra = `<div class="matriculaLinha"><input id="acabMatricula" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${esc(a.matricula || 'KOTA01')}"></div>`;
    const tem = (t === 'ouro' || t === 'diamante') && a.pintura === t;
    const btn = tem ? `<span class="tag">${tr('Já tem')}</span>`
      : t === 'neon' && a.neon ? `<span class="tag">${tr('Toca numa cor: grátis')}</span>`
      : `<button class="btn sm ${rubi >= p ? '' : 'ghost'}" data-comprar-acab="${t}:${p}">💎 ${p.toLocaleString('pt-PT')}</button>`;
    return `<div class="row acab"><span class="e">${e}</span><div class="t"><b>${tr(n)}</b><small>${tr(d)}</small>${extra}</div>${btn}</div>`;
  };
  const el = sheet(`<h3>✨ ${esc(tr(i.nome))}</h3>
    <div class="acabFoto">${miniaturaHTML('item', idVisual(id), 'mini grande')}${a.matricula ? `<b class="matricula grande" data-sem-traducao>${esc(a.matricula)}</b>` : ''}</div>
    <p class="m">💎 ${rubi.toLocaleString('pt-PT')} Rubi · ${tr('O acabamento fica no carro: se o venderes, perde-se.')}</p>
    <div class="list">${ACAB.map(linha).join('')}</div>`);
  let neon = a.neon || NEON_CORES[0];
  el.querySelectorAll('[data-neon]').forEach(b => b.onclick = async () => {
    neon = b.dataset.neon; el.querySelectorAll('[data-neon]').forEach(x => x.classList.toggle('on', x === b));
    if (a.neon && a.neon !== neon && await acao('comprar_acabamento', { p_carro: id, p_tipo: 'neon', p_valor: neon })) reabrir();   // já tem néon: mudar a cor é grátis
  });
  el.querySelectorAll('[data-comprar-acab]').forEach(b => b.onclick = async () => {
    const [t, p] = b.dataset.comprarAcab.split(':');
    let valor = t === 'neon' ? neon : null;
    if (t === 'matricula') {
      valor = (el.querySelector('#acabMatricula')?.value || '').trim().toUpperCase();
      if (!/^[A-Z0-9]{2,8}$/.test(valor)) return toast(tr('A matrícula leva de 2 a 8 letras ou números, sem espaços nem acentos.'), 'info');
    }
    if ((J.rubi || 0) < +p) return sugerirRubi(+p);
    const nome = tr(ACAB.find(x => x[0] === t)[3]) + (t === 'matricula' ? ` «${valor}»` : '');
    if (!await perguntar(tr('Comprar {0} para o teu {1} por {2} Rubi?').replace('{0}', nome).replace('{1}', tr(i.nome)).replace('{2}', (+p).toLocaleString('pt-PT')))) return;
    b.disabled = true; const r = await acao('comprar_acabamento', { p_carro: id, p_tipo: t, p_valor: valor }); b.disabled = false;
    if (r) reabrir();
  });
}
function extraIc(x) {
  const n = String(x.n || '').toLowerCase();
  if (x.tipo === 'movel') return 'sofa';
  if (/óculos|oculos/.test(n)) return 'olho'; if (/brinco/.test(n)) return 'estrela'; if (/corrente/.test(n)) return 'cadeado';
  if (/colar|diamante/.test(n) && !/anel|rel[óo]gio/.test(n)) return 'gema'; if (/anel/.test(n)) return 'anel'; if (/rel[óo]gio/.test(n)) return 'relogio'; if (/coroa/.test(n)) return 'coroa';
  if (/papagaio|animal|cão|gato/.test(n)) return 'pata'; if (x.cat === 'veiculo') return 'carro';
  return 'estrela';
}
function renderRubi(body) {
  const rubi = J.rubi || 0;
  const extras = [
    ...D.itens.filter(i => i.preco_rubi != null).map(i => ({ tipo: 'item', id: i.id, e: i.emoji, n: i.nome, d: i.descricao, p: i.preco_rubi, cat: i.categoria, nivel: i.nivel, tens: tem(i.id) })),
    ...D.moveis.filter(m => m.preco_rubi != null).map(m => ({ tipo: 'movel', id: m.id, e: m.emoji, n: m.nome, d: m.efeito, p: m.preco_rubi, cat: 'casa' })),
  ].sort((a, z) => a.p - z.p);
  const nomeCat = { moda: 'Visual', veiculo: 'Veículo', casa: 'Para a casa' };
  body.innerHTML = `
    <div class="rubiTopo"><div class="rubiSaldo">💎 <b>${rubi.toLocaleString('pt-PT')}</b> <span>Rubi</span></div>
      <p class="m">Extras exclusivos para te destacares em Maputo. O Rubi é teu para sempre (não se perde quando a personagem morre), não se envia a outros jogadores e não entra nos jogos de sorte.</p></div>
    <div class="sec"><h4>Comprar Rubi</h4><span class="abas" style="margin:0"><button data-moeda="eur" class="${moedaRubi() === 'eur' ? 'on' : ''}">€ EUR</button><button data-moeda="usd" class="${moedaRubi() === 'usd' ? 'on' : ''}">$ USD</button></span></div>
    <div class="pacotes">${(D.pacotes || []).map(p => `<div class="pacote ${p.destaque ? 'dest' : ''}">${p.destaque ? `<i class="selo">${esc(tr(p.destaque))}</i>` : ''}
      <div class="pq">💎 ${(p.rubi + p.bonus).toLocaleString('pt-PT')}</div>${p.bonus ? `<small>${p.rubi} + ${p.bonus} ${tr('de bónus')}</small>` : '<small>&nbsp;</small>'}${maisRubiPct(p) > 0 ? `<small class="mais-rubi"${p.destaque ? ' style="color:var(--gold);font-weight:800"' : ''}>${tr('+{0}% de Rubi por €').replace('{0}', maisRubiPct(p))}</small>` : '<small>&nbsp;</small>'}
      ${precoRubi(p) ? `<button class="btn sm" data-comprar-rubi="${esc(p.id)}">${precoRubi(p)}</button>` : ''}${D.pagaKz ? `<button class="btn sm ghost" data-rubi-kz="${esc(p.id)}" style="margin-top:4px">${fmtMt(p.preco_kz)}</button>` : (p.preco_usd_centimos ? '' : `<button class="btn sm" disabled>${fmtMt(p.preco_kz)}</button>`)}</div>`).join('')}</div>
    <p class="m" style="margin-top:8px">${D.pagaKz ? 'Paga em euros ou dólares com cartão (Visa, Mastercard) numa página segura, ou em MT por e-Moza Express / transferência.' : 'Paga com cartão (Visa, Mastercard) numa página segura da Stripe. O e-Moza Express chega em breve.'}</p>
    ${(D.pacotesMt || []).length ? `<div class="sec"><h4>💵 ${tr('Comprar MT')}</h4><span>${tr('máx. 250.000 MT por semana')}</span></div>
    <p class="m aviso-kz">⚠️ ${tr('Quem compra MT deixa de poder jogar a dinheiro (raspadinha, lotaria, apostas, casino) para sempre — nesta conta e nas do mesmo aparelho. Os MT comprados não se enviam a outros jogadores.')}</p>
    <div class="pacotes">${D.pacotesMt.map(p => `<div class="pacote"><div class="pq">💵 ${fmtMt(p.kz)}</div><small>&nbsp;</small>${precoRubi(p) ? `<button class="btn sm" data-comprar-kz="${esc(p.id)}">${precoRubi(p)}</button>` : ''}</div>`).join('')}</div>` : ''}
    <div class="sec"><h4>${tr('Pagar com Rubi')}</h4><span>1 💎 = 100 MT</span></div>
    <div class="abas" style="margin-bottom:6px"><button data-pagar="kz" class="${pagarComRubi() ? '' : 'on'}">${tr('Pagar compras em MT')}</button><button data-pagar="rubi" class="${pagarComRubi() ? 'on' : ''}">💎 ${tr('Pagar compras em Rubi')}</button></div>
    <p class="m">${tr('Lojas, stand, móveis e casas: escolhe se pagas em MT ou em Rubi. Se te faltarem MT, também podes pagar com Rubi na hora.')}</p>
    <div class="sec"><h4>🛡️ ${tr('Proteção contra roubos')}</h4></div>
    ${protecaoHTML()}
    <div class="sec"><h4>✨ ${tr('Exclusivo Rubi')}</h4></div>
    <p class="m">${tr('Só se compra com Rubi. Quando o passe acaba, tudo volta a descer como sempre.')}${J.pacote2d_ate && new Date(J.pacote2d_ate) > new Date() ? `<br><b>🛡️ ${tr('Pacote de 2 dias ativo até')} ${ateHTML(J.pacote2d_ate)}</b>` : ''}</p>
    <div class="list">${PASSES_DIA.map(([t, p, e, n, d, col]) => { const at = J[col] && new Date(J[col]) > new Date();
      return `<div class="row ${at ? 'mine' : ''}"><span class="e">${e}</span><div class="t"><b>${tr(n)} <i class="ou-tag">24 h</i></b><small>${tr(d)}${at ? `<br><b>${tr('Ativo até')} ${ateHTML(J[col])}</b>` : ''}</small></div><button class="btn sm ${rubi >= p ? '' : 'ghost'}" data-recarga="${t}:${p}">💎 ${p}${at ? ' +24 h' : ''}</button></div>`; }).join('')}</div>
    <div class="list" style="margin-top:8px">${VANTAGENS.map(([t, p, e, n, d, col]) => { const at = J[col] && new Date(J[col]) > new Date();
      return `<div class="row ${at ? 'mine' : ''}"><span class="e">${e}</span><div class="t"><b>${tr(n)} <i class="ou-tag">${tr('7 dias')}</i></b><small>${tr(d)}${at ? `<br><b>${tr('Ativo até')} ${ateHTML(J[col])}</b>` : ''}</small></div><button class="btn sm ${rubi >= p ? '' : 'ghost'}" data-vantagem="${t}:${p}">💎 ${p}</button></div>`; }).join('')}</div>
    <div class="sec"><h4>🚗 ${tr('Acabamentos para o teu carro')}</h4></div>
    ${acabamentosListaHTML()}
    <div class="sec"><h4>${tr('Extras exclusivos')}</h4></div>
    <div class="ou-abas">${[['', 'Todos'], ...Object.entries(nomeCat)].map(([k, n], i) => `<button type="button" class="${i ? '' : 'on'}" data-ocat="${k}">${esc(tr(n))}</button>`).join('')}</div>
    <div class="list" id="ouExtras">${extras.map(x => `<div class="row ${x.tens ? 'mine' : ''}" data-cat="${x.cat || ''}"><span class="ou-ic">${icone(extraIc(x), 22)}</span>
      <div class="t"><b>${esc(x.n)}</b><small>${nomeCat[x.cat] || ''}${x.d ? ' · ' + esc(x.d) : ''}</small></div>
      ${x.tens ? '<span class="tag">Já tens</span>' : `<button class="btn sm ${rubi >= x.p ? '' : 'ghost'}" data-rubi="${x.tipo}:${x.id}">💎 ${x.p}</button>`}</div>`).join('')}</div>`;
  body.querySelectorAll('[data-ocat]').forEach(b => b.onclick = () => { body.querySelectorAll('[data-ocat]').forEach(x => x.classList.toggle('on', x === b)); body.querySelectorAll('#ouExtras > [data-cat]').forEach(r => r.hidden = !!b.dataset.ocat && r.dataset.cat !== b.dataset.ocat); });
  body.querySelectorAll('[data-protecao]').forEach(b => b.onclick = () => { const [d, p] = b.dataset.protecao.split(':').map(Number); comprarProtecao(d, p, () => renderRubi(body)); });
  body.querySelectorAll('[data-acab]').forEach(b => b.onclick = () => abrirAcabamentos(b.dataset.acab, () => renderRubi(body)));
  body.querySelectorAll('[data-moeda]').forEach(b => b.onclick = () => { try { localStorage.setItem('vel_moeda_rubi', b.dataset.moeda); } catch { } renderRubi(body); });
  body.querySelectorAll('[data-pagar]').forEach(b => b.onclick = () => { try { localStorage.setItem('vel_pagar', b.dataset.pagar); } catch { } renderRubi(body); });
  body.querySelectorAll('[data-vantagem]').forEach(b => b.onclick = async () => {
    const [t, p] = b.dataset.vantagem.split(':'), v = VANTAGENS.find(x => x[0] === t);
    if ((J.rubi || 0) < +p) return typeof sugerirRubi === 'function' ? sugerirRubi(+p) : toast(tr('Precisas de {0} Rubi. Tens {1}.').replace('{0}', p).replace('{1}', J.rubi || 0), 'mau');
    if (!await perguntar(tr('Comprar «{0}» por {1} Rubi?').replace('{0}', tr(v[3])).replace('{1}', p))) return;
    b.disabled = true; const r = await acao('comprar_vantagem', { p_tipo: t }); b.disabled = false; if (r) renderRubi(body);
  });
  body.querySelectorAll('[data-recarga]').forEach(b => b.onclick = async () => {
    const [t, p] = b.dataset.recarga.split(':');
    if ((J.rubi || 0) < +p) return sugerirRubi(+p);
    if (!await perguntar(tr('Comprar este passe de 24 horas por {0} Rubi? Quando acaba, tudo volta a descer como sempre.').replace('{0}', p))) return;
    b.disabled = true; const r = await acao('rubi_recarga', { p_tipo: t }); b.disabled = false; if (r) renderRubi(body);
  });
  body.querySelectorAll('[data-rubi-kz]').forEach(b => b.onclick = async () => {
    b.disabled = true;
    const { data: r, error } = await sb.rpc('pedir_pagamento_local', { p_pacote: b.dataset.rubiKz });
    b.disabled = false;
    if (error) { toast(limparErro(error.message), 'mau'); return; }
    const linha = (t, v) => v ? `<div class="row"><div class="t"><small>${t}</small><b data-sem-traducao style="user-select:all">${esc(v)}</b></div></div>` : '';
    sheet(`<h3>Pagar em MT</h3>
      <p class="m">Transfere <b>${fmtMt(r.valor_kz)}</b> e escreve o código no descritivo. Quando confirmarmos, recebes 💎 ${r.rubi} Rubi (normalmente no mesmo dia).</p>
      <div class="list">${linha('Código (escreve no descritivo)', r.codigo)}${linha('e-Mola / M-Pesa', r.multicaixa)}${linha('NIB', r.iban)}${linha('Titular', r.titular)}${linha('Banco', r.banco)}</div>
      ${r.contacto ? `<p class="m" style="margin-top:8px">Envia o comprovativo com o código para <b data-sem-traducao>${esc(r.contacto)}</b>.</p>` : ''}
      <button class="btn full" data-fechar>Já percebi</button>`);
  });
  // 7 nov (dono): comprar MT — caro, com limite por semana; primeiro confirma que deixa de jogar a dinheiro
  body.querySelectorAll('[data-comprar-kz]').forEach(b => b.onclick = async () => {
    const p = (D.pacotesMt || []).find(x => x.id === b.dataset.comprarKz); if (!p) return;
    if (!await perguntar(tr('Comprar {0} por {1}? Depois disto não podes jogar a dinheiro (raspadinha, lotaria, apostas, casino) — nunca mais, nesta conta e nas do mesmo aparelho.').replace('{0}', fmtMt(p.kz)).replace('{1}', precoRubi(p)))) return;
    b.disabled = true; if (!await comprarKzNovaJanela(p.id)) b.disabled = false;
  });
  body.querySelectorAll('[data-comprar-rubi]').forEach(b => b.onclick = async () => {
    b.disabled = true; if (!await comprarPacote(b.dataset.comprarRubi)) b.disabled = false;
  });
  body.querySelectorAll('[data-rubi]').forEach(b => b.onclick = async () => {
    const [tipo, id] = b.dataset.rubi.split(':');
    const x = extras.find(e => e.tipo === tipo && e.id === id);
    if ((J.rubi || 0) < x.p) return sugerirRubi(x.p);
    if (!await perguntar(`Comprar ${x.n} por ${x.p} Rubi?`)) return;
    b.disabled = true;
    const r = await acao('comprar_com_rubi', { p_tipo: tipo, p_id: id });
    b.disabled = false;
    if (r) { if (tipo === 'movel') await carregarMinhaMobilia(); renderRubi(body); }
  });
  if (typeof ui2 === 'function' && ui2()) ui2Rubi(body);   // 8 nov: redesenho (teste)
  if (typeof vidaBoaBanner === 'function') vidaBoaBanner(body);   // 9 nov: Pacote Vida Boa
}
