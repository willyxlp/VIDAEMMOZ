/* ============================================================
   Vida em Moz — DINHEIRO E IMÓVEIS
   Banco (poupança, empréstimos), comprar casas, ser senhorio,
   vender, e o ranking pelo património.
   Usa as variáveis globais de jogo.js e vida.js.
   ============================================================ */
const precoCasa = c => c.preco_rubi ? 0 : c.renda * 60;   // 8 nov: casas VIP (Rubi) não têm preço em MT

/* ---------- 👑 Cartão Imperial (só visual; vira ao tocar) ---------- */
function cartaoImperial() {
  const id = String(J.id || J.nome || 'x'); let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const n = String(h % 10000).padStart(4, '0'), m = String((h >>> 8) % 10000).padStart(4, '0'), serie = String(h % 9000 + 1).padStart(5, '0');
  return `<div class="cart-imp" onclick="this.classList.toggle('vira')" role="button" tabindex="0"><div class="ci-in">
    <div class="ci-f"><div class="ci-top"><b class="ci-tit">Imperial</b><span class="ci-mem">${esc(tr('MEMBRO'))}</span></div><i class="ci-chip"></i><span class="ci-nfc">${icone('radio', 20)}</span><span class="ci-num" data-sem-traducao>•••• •••• ${m} ${n}</span><span class="ci-nome" data-sem-traducao>${esc((J.nome || '').toUpperCase())}</span><span class="ci-cor">${icone('coroa', 22)}</span></div>
    <div class="ci-t"><span class="ci-faixa"></span><span class="ci-ass" data-sem-traducao>${esc(J.nome || '')}</span><span class="ci-cvv" data-sem-traducao>${serie.slice(-3)}</span><small>${esc(tr('Edição Imperial'))} · Nº ${serie}. ${esc(tr('Cartão de colecionador. Não dá vantagens no jogo.'))}</small></div>
  </div></div>`;
}

/* ---------- 🏦 Banco ---------- */
async function renderBanco(body) {
  if (J.poupanca == null) { body.innerHTML = '<div class="empty">Esta parte ainda está a ser instalada no servidor. Tenta mais tarde!</div>'; return; }
  const [{ data: cr }, { data: irt }] = await Promise.all([sb.rpc('meu_credito'), sb.rpc('meus_impostos')]);
  const atraso = J.divida > 0 && J.divida_prazo && new Date(J.divida_prazo) < new Date();
  const prazo = J.divida > 0 && J.divida_prazo ? Math.ceil((new Date(J.divida_prazo) - Date.now()) / 864e5) : null;
  if (typeof ui2 === 'function' && ui2()) { ui2Banco(body, cr, irt, atraso, prazo); if (typeof TEL !== 'undefined' && TEL?.tier === 'imperial') body.insertAdjacentHTML('afterbegin', cartaoImperial()); return; }   // 8 nov: redesenho (teste)
  body.innerHTML = `
    <div class="rel" style="margin-top:0">
      <div class="lbl"><span>👛 Carteira</span><span class="price">${saldoMt()}</span></div>
      <div class="lbl" style="margin-top:8px"><span>🐷 Poupança · 0,5%/dia até 71.000 MT</span><span class="price" style="color:var(--green)">${fmtMt(J.poupanca)}</span></div>
      <div class="lbl" style="margin-top:8px"><span>💳 Dívida · 1,5%/dia</span><span class="price" style="color:${J.divida ? 'var(--red)' : 'var(--dim)'}">${fmtMt(J.divida)}</span></div>
      ${J.divida ? `<small style="display:block;margin-top:6px;color:${atraso ? '#ff9b9b' : 'var(--muted)'};font-size:12px">${atraso ? '📞 Em atraso! Os cobradores levam 30% da carteira por dia e, ao fim de 7 dias, penhoram um imóvel.' : `Prazo: ${prazo} dia${prazo === 1 ? '' : 's'}.`}</small>` : ''}
      ${irt ? `<div class="lbl" style="margin-top:8px"><span>🧾 IRPS desta semana · ${irt.taxa}%</span><span class="price" style="color:var(--dim)">${fmtMt(irt.imposto)}</span></div>
      <small style="display:block;margin-top:4px;color:var(--muted);font-size:12px"><span>Salário da semana: ${fmtMt(irt.bruto)}</span> · <span>${irt.proximo ? `Próximo escalão a partir de ${fmtMt(irt.proximo)}` : 'Escalão máximo'}</span></small>` : ''}
      ${cr ? `<div class="lbl" style="margin-top:12px;font-weight:600;color:var(--muted)"><span>📊 Património</span><span>${fmtMt(cr.patrimonio)}</span></div>` : ''}
    </div>
    <label>Valor (MT)</label><input class="inp" id="iBanco" type="number" min="100" step="100" placeholder="ex: 10000">
    <div class="grelha">
      <button data-b="depositar"><span class="e">🐷</span><span>Pôr na poupança</span></button>
      <button data-b="levantar"><span class="e">🏧</span><span>Levantar</span></button>
      ${J.divida ? `<button data-b="pagar"><span class="e">💳</span><span>Pagar dívida</span></button>` : ''}
      <button data-b="emprestar" ${J.bairro !== 'baixa' ? 'disabled' : ''}><span class="e">🏦</span><span>Pedir empréstimo${J.bairro !== 'baixa' ? '<small style="display:block;font-weight:600;color:var(--dim);font-size:11px">Só ao balcão, na Baixa</small>' : ''}</span></button>
    </div>
    <p class="m" style="margin-top:12px">💡 Podes pedir até <b>${cr ? fmtMt(Math.max(0, cr.limite - J.divida)) : '…'}</b>. O limite sobe com a reputação, o estudo, o salário e os imóveis que tens. Comissão de 5% e 7 dias para pagar.</p>
    <p class="m">🧾 IRPS: nos empregos formais, o salário da semana (segunda a domingo) paga imposto por escalões: até 3.000 MT não paga, depois 10%, 15% acima de 8.000, 20% acima de 20.000 e 25% acima de 50.000. É retido em cada turno.</p>`;
  body.querySelectorAll('[data-b]').forEach(b => b.onclick = async () => {
    const v = parseInt(body.querySelector('#iBanco').value, 10);
    if (!v || v < 100) return toast('Escreve um valor (mínimo 100 MT).', 'mau');
    const op = b.dataset.b;
    if (op === 'emprestar') return confirmar(`Pedir ${fmtMt(v)} emprestado?`, `Vais dever ${fmtMt(Math.ceil(v * 1.05))} e a dívida cresce 1,5% por dia. Tens 7 dias. Se não pagares, vêm os cobradores — e depois a penhora.`, 'Pedir empréstimo',
      async () => { if (await acao('banco', { p_acao: op, p_valor: v })) abrirTelemovel('banco'); });
    if (await acao('banco', { p_acao: op, p_valor: v })) abrirTelemovel('banco');
  });
}

/* ---------- 🏘️ Imóveis ---------- */
async function lerImoveis(filtro) {
  let q = sb.from('propriedades').select('*');
  q = filtro(q);
  const { data, error } = await q;
  if (error) return null;
  const nomes = await nomesDe(data.flatMap(p => [p.dono, p.inquilino]).filter(Boolean));
  return data.map(p => ({ ...p, c: casaDe(p.casa), donoNome: nomes[p.dono], inqNome: nomes[p.inquilino] }));
}
async function renderImoveis(body) {
  body.innerHTML = '<div class="empty">A carregar…</div>';
  const meus = await lerImoveis(q => q.eq('dono', uid).order('id'));
  if (!meus) { body.innerHTML = '<div class="empty">Esta parte ainda está a ser instalada no servidor. Tenta mais tarde!</div>'; return; }
  if (typeof ui2 === 'function' && ui2() && !meus.length) return ui2ImoveisVazio(body);   // 8 nov: redesenho (teste)
  const total = meus.reduce((s, p) => s + precoCasa(p.c), 0), nVip = meus.filter(p => p.c.preco_rubi).length;
  const rendas = meus.filter(p => p.inquilino).reduce((s, p) => s + p.renda, 0), nArr = meus.filter(p => p.inquilino || p.npc).length, nVenda = meus.filter(p => p.a_venda).length;
  const rendaNpc = c => Math.max(Math.floor(c.renda * 0.4), 21);
  const IC = { entrar: ['porta', 'azul'], morar: ['casa', 'turq'], npc: ['pessoas', 'viol'], arrendar: ['documento', 'viol'], retirar: ['mao', 'cinza'], anunciar: ['dinheiro', 'laranja'] };
  const btn = (k, txt, extra = '') => `<button data-x="${k}" class="im-b im-${IC[k][1]}"><span class="lj-ic">${icone(IC[k][0], 18)}</span><span>${txt}</span></button>`;
  body.innerHTML = `<div class="im-resumo"><small>${esc(tr('Os teus imóveis'))}</small><b>${fmtMt(total)}</b><div class="es-tags"><span class="ou-tag">${icone('casa', 12)} ${meus.length} ${esc(tr(meus.length === 1 ? 'imóvel' : 'imóveis'))}${nVip ? ` · ${nVip} VIP` : ''}</span>${rendas ? `<span class="ou-tag" style="color:var(--green)">${icone('dinheiro', 12)} ${esc(tr('Recebes'))} ${fmtMt(rendas)}/${esc(tr('dia'))}</span>` : ''}${nArr ? `<span class="ou-tag" style="color:#c4a8ff">${icone('chave', 12)} ${nArr} ${esc(tr(nArr === 1 ? 'arrendado' : 'arrendados'))}</span>` : ''}${nVenda ? `<span class="ou-tag" style="color:#fb923c">${icone('dinheiro', 12)} ${nVenda} ${esc(tr('à venda'))}</span>` : ''}</div></div>
    ${meus.length ? meus.map(p => {
      const moro = J.propriedade === p.id, vip = !!p.c.preco_rubi;
      const [est, estCor, estIc] = moro ? [tr('Moras aqui'), 'turq', 'casa'] : p.npc ? [`${tr('Arrendada a qualquer pessoa')} · ${fmtMt(p.renda)}/${tr('dia')}`, 'verde', 'chave'] : p.inquilino ? [`${tr('Arrendada a')} ${esc(p.inqNome || '?')} · ${fmtMt(p.renda)}/${tr('dia')}`, 'verde', 'chave'] : p.a_venda ? [`${tr('À venda por')} ${fmtMt(p.preco_venda)}`, 'laranja', 'dinheiro'] : p.renda ? [`${tr('Para arrendar a')} ${fmtMt(p.renda)}/${tr('dia')}`, 'viol', 'documento'] : [tr('Vazia'), 'cinza', 'porta'];
      return `<div class="im-card" data-p="${p.id}"><div class="im-foto"><img src="img/bairros/${esc(p.bairro)}.webp" alt="" loading="lazy" draggable="false"><div class="im-nome"><b>${esc(tr(p.c.nome))}</b><span>${icone('pin', 12)} ${esc(bairro(p.bairro)?.nome || '')}</span></div>${vip ? `<span class="im-vip">${icone('coroa', 13)} VIP</span>` : ''}</div>
        <div class="im-corpo"><span class="im-estado im-${estCor}">${icone(estIc, 14)} ${est}</span>
        <div class="im-acoes">
          ${!moro && p.bairro === J.bairro ? btn('entrar', esc(tr('Entrar'))) : ''}
          ${!moro && !p.inquilino ? btn('morar', esc(tr('Morar aqui'))) : ''}
          ${!moro && !p.inquilino && !p.a_venda && !p.npc ? btn('npc', `${esc(tr('Arrendar a qualquer pessoa'))} · ${fmtMt(rendaNpc(p.c))}/${esc(tr('dia'))}`) : ''}
          ${!moro && !p.inquilino && !p.a_venda ? btn('arrendar', esc(tr(p.renda ? 'Mudar a renda' : 'Arrendar a jogadores'))) : ''}
          ${(p.renda && !p.inquilino) || p.npc ? btn('retirar', esc(tr('Tirar do mercado'))) : ''}
          ${vip ? '' : !p.a_venda ? btn('anunciar', esc(tr('Pôr à venda'))) : btn('retirar', esc(tr('Tirar de venda')))}
        </div>
        ${vip ? `<small class="m im-nota">${icone('coroa', 12)} ${esc(tr('Casa VIP: comprada com Rubi, não se vende. Podes morar nela ou arrendá-la.'))}</small>` : `<details class="im-mais"><summary>${esc(tr('Mais opções'))}</summary><button data-x="vender" class="im-b im-verm"><span class="lj-ic">${icone('empresas', 18)}</span><span>${esc(tr('Vender à imobiliária'))} · ${fmtMt(Math.floor(precoCasa(p.c) * 0.85))}</span></button></details>`}</div></div>`;
    }).join('') : '<div class="empty">Ainda não tens imóveis. Vai a um prédio ou quintal e carrega em "Comprar".</div>'}
    <p class="m">Comprar uma casa custa 60 dias de renda — e depois nunca mais pagas renda. As casas que não usas podes arrendar a outros jogadores (tu defines a renda), a qualquer pessoa (renda fixa mais baixa, sem esperar) ou vender.</p>`;
  for (const p of meus) {
    const el = body.querySelector(`[data-p="${p.id}"]`);
    const x = k => el.querySelector(`[data-x="${k}"]`);
    const depois = () => abrirTelemovel('imoveis');
    x('entrar')?.addEventListener('click', () => entrarImovel(p));
    x('morar')?.addEventListener('click', async () => { if (await acao('mudar_para', { p_prop: p.id })) { await carregarMinhaMobilia(); depois(); } });
    x('arrendar')?.addEventListener('click', () => {
      const vip = !!p.c.preco_rubi, lo = vip ? 36 : Math.floor(p.c.renda / 2), hi = vip ? 3600 : p.c.renda * 3, base = vip ? 300 : p.c.renda, cl = v => Math.max(lo, Math.min(hi, Math.round(v / 10) * 10));
      pedirValor(`Renda por dia · ${esc(tr(p.c.nome))}`, `Entre ${fmtMt(lo)} e ${fmtMt(hi)}.${vip ? '' : ` A imobiliária cobra ${fmtMt(p.c.renda)}.`}`, p.renda || base,
        async v => { if (await acao('anunciar_imovel', { p_prop: p.id, p_renda: v, p_preco: null })) depois(); },
        { chips: [['−20%', cl(base * .8)], [vip ? 'Médio' : 'Preço da imobiliária', cl(base)], ['+50%', cl(base * 1.5)]], nota: v => `Recebes ${fmtMt(v)} por dia, ${fmtMt(v * 7)} por semana.` });
    });
    x('anunciar')?.addEventListener('click', () => pedirValor(`Vender ${esc(tr(p.c.nome))} a outro jogador`, `Entre ${fmtMt(precoCasa(p.c) / 2)} e ${fmtMt(precoCasa(p.c) * 5)}. Novo custa ${fmtMt(precoCasa(p.c))}.${p.inquilino ? ' O inquilino fica com o novo dono.' : ''}`, precoCasa(p.c),
      async v => { if (await acao('anunciar_imovel', { p_prop: p.id, p_renda: p.inquilino ? p.renda : null, p_preco: v })) depois(); },
      { chips: [['−20%', Math.round(precoCasa(p.c) * .8)], ['Preço novo', precoCasa(p.c)], ['+50%', Math.round(precoCasa(p.c) * 1.5)]], nota: v => `Se vendesses à imobiliária recebias ${fmtMt(Math.floor(precoCasa(p.c) * 0.85))}. A este preço: ${v >= precoCasa(p.c) * 0.85 ? 'ganhas mais' : 'ganhas menos'}.` }));
    x('npc')?.addEventListener('click', async () => { if (await acao('anunciar_imovel', { p_prop: p.id, p_renda: null, p_preco: null, p_npc: true })) depois(); });
    x('retirar')?.addEventListener('click', async () => { if (await acao('anunciar_imovel', { p_prop: p.id, p_renda: p.inquilino ? p.renda : null, p_preco: null })) depois(); });
    x('vender')?.addEventListener('click', () => confirmar(`Vender ${esc(p.c.nome)} à imobiliária?`, `Recebes já ${fmtMt(Math.floor(precoCasa(p.c) * 0.85))}.${p.inquilino ? ' O inquilino vai ter de sair.' : ''}${J.propriedade === p.id ? ' Ficas sem casa.' : ''}`, 'Vender',
      async () => { if (await acao('vender_imovel', { p_prop: p.id })) { await carregarMinhaMobilia(); depois(); } }));
  }
  if (typeof ui2Como === 'function') ui2Como(body, 'Como funcionam a compra e o arrendamento');
}
function pedirValor(titulo, texto, inicial, fn, opts = {}) {
  const chips = (opts.chips || []).map(([t, v]) => `<button type="button" class="chip" data-pv="${v}">${esc(t)} · ${fmtMt(v)}</button>`).join('');
  const el = sheet(`<h3>${titulo}</h3><p class="m">${texto}</p><label>Valor (MT)</label><input class="inp" id="iValor" type="number" min="${opts.min || 1}" step="1" value="${inicial}">${chips ? `<div class="chips" style="margin-top:8px">${chips}</div>` : ''}${opts.nota ? `<small class="m" id="pvNota" style="display:block;margin-top:8px"></small>` : ''}<button class="btn full" id="sim" style="margin-top:12px">Confirmar</button>`);
  const nota = () => { if (opts.nota) el.querySelector('#pvNota').textContent = opts.nota(parseInt(el.querySelector('#iValor').value, 10) || 0); };
  el.querySelectorAll('[data-pv]').forEach(b => b.onclick = () => { el.querySelector('#iValor').value = b.dataset.pv; nota(); });
  el.querySelector('#iValor').addEventListener('input', nota); nota();
  el.querySelector('#sim').onclick = () => { const v = parseInt(el.querySelector('#iValor').value, 10); if (!v) return toast('Escreve um valor.', 'mau'); fn(v); };
}

/* ---------- no prédio / quintal: comprar, e casas de jogadores ---------- */
async function imoveisNoLugar(div, casaId, depois) {
  const c = casaDe(casaId);
  const [ps, minhas, { data: kota }] = await Promise.all([lerImoveis(q => q.eq('casa', casaId).neq('dono', uid)), lerImoveis(q => q.eq('casa', casaId).eq('dono', uid)), sb.rpc('meu_preco_kota')]);
  // LL16: «preço de kota» — quem é mais rico/a paga mais à imobiliária
  const pk = kota || 0, precoK = precoCasa(c) + Math.floor(precoCasa(c) * pk / 100);
  const notaK = pk ? ` · ${tr('preço de kota')} +${pk}%` : '';
  if (!div.isConnected) return;
  const jaTenho = (minhas || []).length > 0 || J.casa === casaId;
  const livres = (ps || []).filter(p => (p.renda && !p.inquilino && !p.npc) || p.a_venda);
  // #1/#2: as tuas casas aqui onde não moras (vazias ou arrendadas) — podes sempre entrar
  const outras = (minhas || []).filter(p => p.id !== J.propriedade);
  div.innerHTML = (outras.length ? `<div class="sec"><h4>As tuas casas aqui</h4></div><div class="list">${outras.map(p => `<div class="row mine"><span class="e">🔑</span><div class="t"><b>A tua casa · ${esc(c.nome)}</b><small>${p.inquilino ? `Arrendada a ${esc(p.inqNome || '?')} · ${fmtMt(p.renda)}/dia` : 'Não moras aqui'}</small></div><button class="btn sm" data-ent-imovel="${p.id}">Entrar</button>${p.inquilino ? '' : `<button class="btn sm ghost" data-morar-imovel="${p.id}">Morar aqui</button>`}</div>`).join('')}</div>` : '') + `<div class="sec"><h4>Comprar</h4><span>Sem renda para sempre</span></div>
    ${jaTenho ? `<div class="list"><div class="row mine"><span class="e">🔑</span><div class="t"><b>${(minhas || []).length ? 'Já és dono/a de uma casa aqui' : 'Já arrendas uma casa aqui'}</b><small>${(minhas || []).length ? 'Vê e gere os teus imóveis em 📱 → Imóveis.' : 'Vives aqui de renda. Para seres dono/a, compra uma casa à venda.'}</small></div></div></div>` : c.preco_rubi ? `<div class="list"><div class="row"><span class="e">👑</span><div class="t"><b>${tr('Casa VIP · só com Rubi')}</b><small>${c.largura}×${c.fundo} · ${tr('conforto')} ${'★'.repeat(c.conforto)} · ${tr('2 andares')}</small></div><button class="btn sm" data-comprar-rubi-casa>💎 ${c.preco_rubi.toLocaleString('pt-PT')}</button></div></div>` : `<div class="list"><div class="row"><span class="e">🔑</span><div class="t"><b>Comprar à imobiliária</b><small>${fmtMt(precoK)}${notaK} · ou pede um empréstimo no banco</small></div><button class="btn sm" data-comprar>Comprar</button></div></div>`}
    ${livres.length ? `<div class="sec"><h4>Casas de jogadores</h4></div><div class="list">${livres.map(p => `
      ${p.renda && !p.inquilino ? `<div class="row"><span class="e">🏠</span><div class="t"><b>Arrendar a ${esc(p.donoNome || '?')}</b><small>${fmtMt(p.renda)}/dia (imobiliária: ${fmtMt(c.renda)})</small></div><button class="btn sm" data-arr="${p.id}">Arrendar</button></div>` : ''}
      ${p.a_venda ? `<div class="row"><span class="e">🪧</span><div class="t"><b>À venda por ${esc(p.donoNome || '?')}</b><small>${p.inquilino ? `Com inquilino (${esc(p.inqNome || '?')}) a pagar ${fmtMt(p.renda)}/dia` : 'Vazia'}</small></div><button class="btn sm" data-comp="${p.id}">${fmtMt(p.preco_venda)}</button></div>` : ''}`).join('')}</div>` : ''}`;
  if (div.querySelector('[data-comprar-rubi-casa]')) div.querySelector('[data-comprar-rubi-casa]').onclick = () => {
    if ((J.rubi || 0) < c.preco_rubi) return typeof sugerirRubi === 'function' ? sugerirRubi(c.preco_rubi) : toast(tr('Precisas de {0} Rubi. Tens {1}.').replace('{0}', c.preco_rubi).replace('{1}', J.rubi || 0), 'mau');
    const el = sheet(`<h3>👑 ${esc(tr(c.nome))}</h3><p class="m">${esc(tr(c.descricao))}</p><p class="m">${tr('Custa {0} Rubi. Não pagas renda; podes arrendá-la a outros jogadores. As casas VIP não se vendem.').replace('{0}', c.preco_rubi.toLocaleString('pt-PT'))}</p>
      <button class="btn full" id="cMorarO">${tr('Comprar e morar lá')}</button><button class="btn full ghost" id="cInvestO" style="margin-top:8px">${tr('Comprar para investir')}</button>`);
    const vai = async morar => { if (await acao('comprar_casa_rubi', { p_casa: casaId, p_morar: morar })) { fecharSheets(); await carregarMinhaMobilia(); } };
    el.querySelector('#cMorarO').onclick = () => vai(true); el.querySelector('#cInvestO').onclick = () => vai(false);
  };
  if (div.querySelector('[data-comprar]')) div.querySelector('[data-comprar]').onclick = () => {
    const el = sheet(`<h3>Comprar ${esc(c.nome)} 🔑</h3><p class="m">Custa ${fmtMt(precoK)}${pk ? ` (${tr('preço de kota')}: +${pk}% — ${tr('quem tem mais património paga mais')})` : ''}. Depois não pagas renda — e se não morares lá, podes arrendá-la a outros jogadores.</p>
      <button class="btn full" id="cMorar">Comprar e morar lá</button><button class="btn full ghost" id="cInvest" style="margin-top:8px">Comprar para investir</button>`);
    const vai = async morar => { if (await acao('comprar_casa', { p_casa: casaId, p_morar: morar })) { fecharSheets(); await carregarMinhaMobilia(); } };
    el.querySelector('#cMorar').onclick = () => vai(true); el.querySelector('#cInvest').onclick = () => vai(false);
  };
  div.querySelectorAll('[data-arr]').forEach(b => b.onclick = () => confirmar('Arrendar esta casa?', 'Pagas o primeiro dia já, e depois todos os dias ao dono. Se não pagares, ficas na rua.', 'Arrendar',
    async () => { if (await acao('arrendar_imovel', { p_prop: +b.dataset.arr })) { fecharSheets(); await carregarMinhaMobilia(); } }));
  div.querySelectorAll('[data-comp]').forEach(b => b.onclick = () => confirmar('Comprar esta casa?', 'O dinheiro vai direto para o dono.', 'Comprar',
    async () => { if (await acao('comprar_imovel', { p_prop: +b.dataset.comp })) { fecharSheets(); } }));
  div.querySelectorAll('[data-ent-imovel]').forEach(b => b.onclick = () => entrarImovel(outras.find(p => p.id === +b.dataset.entImovel)));
  div.querySelectorAll('[data-morar-imovel]').forEach(b => b.onclick = async () => { if (await acao('mudar_para', { p_prop: +b.dataset.morarImovel })) { fecharSheets(); await carregarMinhaMobilia(); } });
}

// Entrar numa casa tua onde não moras. Sem inquilino: entras e podes decorar (os móveis ficam nessa casa).
// Arrendada a um jogador: entras como visita (só ver, nada se mexe).
async function entrarImovel(p) {
  if (!p) return;
  if (p.bairro !== J.bairro) return toast(`Essa casa fica em ${bairro(p.bairro)?.nome || p.bairro}. Vai até lá primeiro.`, 'info');
  fecharSheets(); fecharTelemovel();
  if (p.inquilino) {
    const { data: t } = await sb.from('jogadores').select('id,nome,casa,parede,chao').eq('id', p.inquilino).maybeSingle();
    if (!t || t.casa !== p.casa) return toast('Não foi possível entrar agora.', 'mau');
    await irParaCasa(t);
    return toast(`A tua casa, arrendada a ${t.nome}. Estás de visita: não podes mexer em nada. 🔑`, 'info', 5000);
  }
  await irParaCasa({ id: 'imovel-' + p.id, nome: J.nome, casa: p.casa, parede: J.parede, chao: J.chao }, { prop: p.id });
  toast('A tua casa (não moras aqui). Podes decorá-la: o que puseres cá fica cá. 🔑', 'info', 5000);
}

/* ---------- 🏆 Ranking pelo património ---------- */
async function renderRanking(body) {
  body.innerHTML = '<div class="empty">A carregar…</div>';
  const { data, error } = await sb.rpc('ranking_ricos');
  if (error || !Array.isArray(data)) return false;
  if (typeof ui2 === 'function' && ui2()) { await ui2Ranking(body, data); return true; }   // 8 nov: redesenho (teste)
  const CL = { musseque: '🏚️', media: '🏠', rica: '🏛️' };
  // LL44 · o pódio: os 3 mais ricos em cima, com as personagens (2.º · 1.º · 3.º)
  const pod = data.slice(0, 3), ordem = [1, 0, 2].filter(i => pod[i]);
  const podio = pod.length ? `<div class="podio">${ordem.map(i => { const p = pod[i]; return `<div class="pod p${i + 1} ${p.id === uid ? 'eu' : ''}">
      ${i === 0 ? '<div class="coroa">👑</div>' : ''}<canvas id="pod${i}" width="160" height="200"></canvas>
      <b>${esc(p.nome)}</b><small>${fmtMt(p.patrimonio)}</small><div class="degrau"><span>${i + 1}</span></div></div>`; }).join('')}</div>` : '';
  if (jogamHoje == null && typeof carregarJogamHoje === 'function') carregarJogamHoje();
  body.innerHTML = `${podio}<p class="m">${typeof textoJogamHoje === 'function' && jogamHoje != null ? `<span class="online">${textoJogamHoje()}</span><br>` : ''}Património = carteira + poupança + imóveis − dívidas. O ícone mostra onde cada um nasceu.</p><div class="list">${data.map((p, i) => i < 3 ? '' : `<div class="row ${p.id === uid ? 'mine' : ''}"><span class="e" style="font-family:'Bricolage Grotesque';font-weight:800;color:${i ? 'var(--dim)' : 'var(--gold)'}">${i + 1}</span><div class="t"><b>${CL[p.classe] || ''} ${esc(p.nome)}</b><small>${p.emprego ? esc(emprego(p.emprego)?.nome || '') : 'Desempregado'} · ${esc(bairro(p.bairro)?.nome || '')}${p.imoveis ? ` · 🏘️ ${p.imoveis}` : ''}</small></div><span class="price">${fmtMt(p.patrimonio)}</span></div>`).join('')}</div>`;
  pod.forEach((p, i) => registarPreview('pod' + i, apVisivel(p.aparencia || {}, p.idade)));
  if (pod.length && !previewAnim) animarPreview();
  return true;
}

/* ---------- 💸 Transferir: sem complicações ---------- */
async function renderMola(body, extra) {
  const recentes = ls.get('vel_env_' + uid) || [];
  const { data: rel } = await sb.from('relacoes').select('a,b,nivel').or(`a.eq.${uid},b.eq.${uid}`).order('nivel', { ascending: false }).limit(12);
  const ids = (rel || []).map(r => r.a === uid ? r.b : r.a);
  const nm = await nomesDe(ids);   // 8 nov (I4): nomes guardados no telemóvel
  const nomes = [...new Set([...recentes, ...ids.map(i => nm[i]).filter(Boolean)])].slice(0, 10);
  if (typeof ui2 === 'function' && ui2()) return ui2Mola(body, extra, nomes, recentes);   // 8 nov: redesenho (teste)
  body.innerHTML = `<div class="rel" style="margin-top:0;text-align:center"><small class="m">O teu saldo</small><div style="font-family:'Bricolage Grotesque';font-size:30px;font-weight:800;color:var(--gold)">${saldoMt()}</div></div>
    <form id="fEnviar" style="margin-top:12px"><label>Para quem?</label><input class="inp" id="iDest" required maxlength="16" value="${esc(extra || '')}" placeholder="Nome do jogador" autocomplete="off">
      ${nomes.length ? `<div class="chips">${nomes.map(n => `<button type="button" class="chip" data-n="${esc(n)}">👤 ${esc(n)}</button>`).join('')}</div>` : ''}
      <label style="margin-top:10px">Quanto?</label><input class="inp" id="iVal" type="number" min="1" step="1" required placeholder="0">
      <div class="chips">${[500, 1000, 5000, 10000, 50000].map(v => `<button type="button" class="chip" data-v="${v}">${fmtMt(v)}</button>`).join('')}</div>
      <button class="btn full" type="submit" style="margin-top:12px">Enviar 💸</button></form>
    <p class="m" style="margin-top:10px">Chega na hora, sem taxas. Qualquer pessoa pode enviar e receber.</p>`;
  body.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { body.querySelector('#iDest').value = b.dataset.n; });
  body.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { body.querySelector('#iVal').value = b.dataset.v; });
  body.querySelector('#fEnviar').onsubmit = async e => {
    e.preventDefault();
    const nome = body.querySelector('#iDest').value.trim(), v = parseInt(body.querySelector('#iVal').value, 10);
    const bt = body.querySelector('button[type=submit]'); bt.disabled = true;
    const r = await acao('enviar_mola', { p_nome: nome, p_valor: v });
    bt.disabled = false;
    if (r) { ls.set('vel_env_' + uid, [nome, ...recentes.filter(x => x.toLowerCase() !== nome.toLowerCase())].slice(0, 5)); renderMola(body); }
  };
}
