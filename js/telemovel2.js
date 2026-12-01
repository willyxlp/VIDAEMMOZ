/* ============================================================
   Telemóvel v2 (brief 30 nov): casca (tiers, bateria, ecrã partido), cartão do relógio,
   Definições (Conta · Aparência), Jornal (Mexericos · Eleições), Loja › Telemóveis.
   Tudo o que conta (tier, ecrã, personalização) vive no servidor: tel_estado / tel_comprar / tel_reparar / tel_personalizar.
   ============================================================ */
let TEL = null, TEL_EM = 0;
const TIERS = { budget: ['Budget', '📱'], okay: ['Okay', '📲'], good: ['Good', '📱✨'], flagship: ['Flagship', '💎'], imperial: ['Imperial', '👑'] };
const MELHORIAS = [
  ['sim', '📶', 'SIM Mbilu+', '+1 fã em cada post que publicares'],
  ['memoria', '💾', 'Cartão de memória 256 GB', '+1 fã extra nos posts com foto (fotos em HD)'],
  ['camara', '📸', 'Lente de câmara melhor', 'Posts virais mais frequentes (18% em vez de 10%) e +80 fãs em vez de +50'],
  ['estudio', '🎙️', 'Kit de estúdio (tripé, luz e microfone)', 'O post patrocinado paga 300 MT em vez de 180'],
  ['dados', '📡', 'Plano de dados ilimitado', 'A receita diária passa a 4 MT por fã (em vez de 3), até 20.000 MT']];
const TIER_ORDEM = ['budget', 'okay', 'good', 'flagship', 'imperial'];
const PAPEIS = [['padrao', 'Padrão', 1], ['marrabenta', 'Marrabenta', 1], ['mar', 'Mar de Maputo', 1], ['noite', 'Noite', 1], ['baobab', 'Baobá', 2], ['capulana', 'Capulana', 2], ['savana', 'Savana', 2], ['ilha', 'Ilha', 3], ['aurora', 'Aurora', 3]];
const CORES = { mar: '#2fd6c0', ouro: '#ffcb00', verde: '#3ecf6b', vermelho: '#e5484d', azul: '#4d9be0', rosa: '#ff7aa8', branco: '#ffffff' };
// no tema Dia as cores de destaque ficam mais escuras (legíveis sobre fundo claro)
const CORES_DIA = { mar: '#0b8f7c', ouro: '#9a7400', verde: '#1b8a45', vermelho: '#c9302f', azul: '#2467b0', rosa: '#c2306f', branco: '#14202b' };
const telRank = t => TIER_ORDEM.indexOf(t) + 1;
async function telCarregar(forcar) {
  if (!forcar && TEL && Date.now() - TEL_EM < 30e3) return TEL;
  const { data } = await sb.rpc('tel_estado'); if (data) { TEL = data; TEL_EM = Date.now(); }
  return TEL;
}
// aplica a casca ao #telefone aberto (chamada sempre que a barra de estado atualiza)
function aplicarCascaTel() {
  const t = document.getElementById('telefone'); if (!t || !J) return;
  const e = Math.max(0, Math.min(100, Math.round(J.energia ?? 0)));
  t.classList.toggle('bat-baixa', e <= 20); t.classList.toggle('bat-poupanca', e > 0 && e <= 5); t.classList.toggle('bat-zero', e === 0);   // nunca desliga: só fica a preto e branco
  if (!TEL) { telCarregar().then(() => aplicarCascaTel()); return; }
  t.dataset.tier = TEL.tier; t.dataset.papel = TEL.custom?.papel || 'padrao'; t.dataset.icones = TEL.custom?.icones || 'redondo';
  const dia = document.documentElement.dataset.tema === 'b', cor = TEL.custom?.cor in CORES ? TEL.custom.cor : 'mar';
  t.style.setProperty('--tel-acc', (dia ? CORES_DIA : CORES)[cor]); t.style.setProperty('--tel-on', dia ? '#fff' : '#141012');
  t.classList.toggle('sem-relogio', TEL.custom?.esconde_relogio === 'sim');
  if (window.foneTier) window.foneTier(t);   // C11 (só com ?fone2=1)
  const tela = t.querySelector('.tela'); let r = tela?.querySelector('.rachado');
  if (TEL.ecra > 0) { if (!r && tela) { r = document.createElement('div'); tela.appendChild(r); } r.className = 'rachado l' + TEL.ecra; r.title = ''; }
  else r?.remove();
}
// toque no relógio: cartão com tempo, energia, dinheiro e sítio (substitui a app Tempo)
function abrirCartaoRelogio() {
  const t = typeof tempoAqui === 'function' ? tempoAqui() : null, e = Math.round(J.energia ?? 0);
  const p = sheetTel(`<h3 style="margin:0">${esc(horaTexto())} · ${esc(dataTexto())}</h3>
    <div class="list" style="margin-top:10px">
      <div class="row"><span class="e">${t ? TEMPO[t][0] : '⛅'}</span><div class="t"><b>${esc(tr(t ? TEMPO[t][1] : 'Tempo'))}</b><small>📍 ${esc(bairro(J.bairro)?.nome || '')}</small></div></div>
      <div class="row"><span class="e">⚡</span><div class="t"><b>${esc(tr('Energia'))} ${e}%</b><div class="meter" style="margin-top:4px"><u style="left:0;width:${e}%;background:${e <= 20 ? 'var(--red)' : 'var(--green)'}"></u></div></div></div>
      <div class="row"><span class="e">💰</span><div class="t"><b>${saldoMt()}</b><small>${esc(tr('Na carteira'))}</small></div></div>
    </div><button class="btn full" id="cTempo" style="margin-top:10px">${esc(tr('Previsão do tempo'))}</button>`);
  p.querySelector('#cTempo').onclick = () => { document.querySelectorAll('.tel-modal').forEach(x => x.remove()); abrirTelemovel('tempo'); };
}
function ligarRelogioTel(ecra) {
  ecra.querySelectorAll('.widget .hora, .widget .data').forEach(el => { el.style.cursor = 'pointer'; el.onclick = abrirCartaoRelogio; });
}

async function renderTel2(sub, body) {
  if (sub === 'aparencia') { await renderAparencia(body); return true; }
  if (sub === 'conta') { renderConta(body); return true; }
  if (sub === 'telemoveis') { await renderTelemoveis(body); return true; }
  if (sub === 'mexericos') { await renderMexericos(body); return true; }
  if (sub === 'eleicoes_jornal') { await renderEleicoesJornal(body); return true; }
  if (sub === 'eleicoes') { await renderGoverno(body); body.querySelector('#elSec, #provTopo')?.scrollIntoView({ block: 'start' }); return true; }
  return false;
}

/* ---------- ⚙️ Definições › Aparência ---------- */
async function renderAparencia(body) {
  const T = await telCarregar(true); if (!T) { body.innerHTML = `<div class="empty">${esc(tr('Esta parte ainda está a ser instalada no servidor. Tenta mais tarde!'))}</div>`; return; }
  const r = telRank(T.tier), c = T.custom || {};
  const chip = (chave, valor, nome, min, extra = '') => { const bloq = r < min; return `<button type="button" class="btn sm ${c[chave] === valor || (!c[chave] && valor === 'padrao') ? '' : 'ghost'}" data-tc="${chave}" data-tv="${valor}" ${bloq ? 'disabled' : ''}>${bloq ? '🔒 ' : ''}${extra}${esc(tr(nome))}</button>`; };
  body.innerHTML = `<div class="rel" style="margin-top:0"><b>${TIERS[T.tier][1]} ${esc(TIERS[T.tier][0])}</b><p class="m" style="margin:4px 0 0">${esc(tr('O teu telemóvel só muda o aspeto: as apps e a velocidade são iguais para toda a gente.'))}</p></div>
    <div class="sub2">🖼️ ${esc(tr('Fundo'))}</div><div style="display:flex;flex-wrap:wrap;gap:6px">${PAPEIS.map(([v, n, m]) => chip('papel', v, n, m)).join('')}</div>
    <div class="sub2">🎨 ${esc(tr('Cor de destaque'))} <small>(Okay+)</small></div><div style="display:flex;flex-wrap:wrap;gap:6px">${Object.keys(CORES).map(k => chip('cor', k, k[0].toUpperCase() + k.slice(1), 2, `<span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${CORES[k]};margin-right:4px"></span>`)).join('')}</div>
    <div class="sub2">⬛ ${esc(tr('Forma dos ícones'))} <small>(Good+)</small></div><div style="display:flex;flex-wrap:wrap;gap:6px">${[['redondo', 'Redondo'], ['quadrado', 'Quadrado'], ['circulo', 'Círculo']].map(([v, n]) => chip('icones', v, n, 3)).join('')}</div>
    <div class="sub2">🔔 ${esc(tr('Toque'))} <small>(Good+)</small></div><div style="display:flex;flex-wrap:wrap;gap:6px">${[['marrabenta', 'Marrabenta'], ['chapa', 'Chapa'], ['sino', 'Sino'], ['silencio', 'Silêncio']].map(([v, n]) => chip('toque', v, n, 3)).join('')}</div>
    <div class="sub2">🕐 ${esc(tr('Relógio no ecrã inicial'))} <small>(Flagship)</small></div><div style="display:flex;gap:6px">${chip('esconde_relogio', 'nao', 'Mostrar', 4)}${chip('esconde_relogio', 'sim', 'Esconder', 4)}</div>
    <p class="m" style="margin-top:12px">${esc(tr('Para ter mais opções, compra um telemóvel melhor na Loja › Telemóveis.'))}</p>`;
  body.querySelectorAll('[data-tc]').forEach(b => b.onclick = async () => {
    const r2 = await acao('tel_personalizar', { p_chave: b.dataset.tc, p_valor: b.dataset.tv }, { silencio: true });
    if (r2) { await telCarregar(true); aplicarCascaTel(); renderAparencia(body); }
  });
}

/* ---------- ⚙️ Definições › Conta ---------- */
function renderConta(body) {
  body.innerHTML = `<div class="list">
    <div class="row"><span class="e">🪪</span><div class="t"><b>${esc(J.nome)}</b><small>${esc(tr('Podes mudar o nome de 7 em 7 dias.'))}</small></div><button class="btn sm" id="cNome">${esc(tr('Mudar'))}</button></div>
    <div class="row"><span class="e">🌍</span><div class="t"><b>${esc(tr('Idioma'))}</b></div>${typeof seletorLinguaHTML === 'function' ? seletorLinguaHTML() : ''}</div>
    <label class="row" style="text-align:left;cursor:pointer"><span class="e">🙈</span><div class="t"><b>${esc(tr('Esconder-me da lista dos mais ricos'))}</b></div><input type="checkbox" id="cEsconder" ${J.esconder_ricos ? 'checked' : ''}></label>
    <div class="row"><span class="e">💌</span><div class="t"><b>${esc(tr('Convidar amigos'))}</b><small>${esc(tr('Partilha o jogo com quem gostas.'))}</small></div><button class="btn sm" id="cConvidar">${esc(tr('Partilhar'))}</button></div>
    <div class="row"><span class="e">📄</span><div class="t"><b>${esc(tr('Termos e privacidade'))}</b></div><a class="btn sm ghost" href="termos.html" target="_blank" rel="noopener">${esc(tr('Ler'))}</a></div>
    <div class="row"><span class="e">🚪</span><div class="t"><b>${esc(tr('Terminar sessão'))}</b></div><button class="btn sm ghost" id="cSair">${esc(tr('Sair'))}</button></div>
    <div class="row"><span class="e">🗑️</span><div class="t"><b>${esc(tr('Apagar conta'))}</b><small>${esc(tr('Apaga a personagem, o dinheiro, as casas e as empresas. Não dá para desfazer.'))}</small></div><button class="btn sm red" id="cApagar">${esc(tr('Apagar'))}</button></div>
  </div>`;
  const sel = body.querySelector('select[data-lingua]'); if (sel) sel.value = lingua;
  body.querySelector('#cNome').onclick = () => {
    const el = sheet(`<h3>🪪 ${esc(tr('Mudar o nome'))}</h3><input class="inp" id="nNome" maxlength="20" value="${esc(J.nome)}"><button class="btn full" id="nOk" style="margin-top:8px">${esc(tr('Guardar'))}</button>`);
    el.querySelector('#nOk').onclick = async () => { const v = el.querySelector('#nNome').value.trim(); if (v && await acao('mudar_nome', { p_nome: v })) { fecharSheets(); hud(); renderConta(body); } };
  };
  body.querySelector('#cEsconder').onchange = async ev => {
    const cx = ev.currentTarget, q = cx.checked; cx.disabled = true;
    const { error } = await sb.rpc('esconder_da_lista_ricos', { p_esconder: q }); cx.disabled = false;
    if (error) { cx.checked = !q; return toast(limparErro(error.message), 'mau'); }
    J.esconder_ricos = q; toast(tr(q ? 'Já não apareces na lista dos mais ricos.' : 'Voltaste a aparecer na lista dos mais ricos.'), 'bom');
  };
  body.querySelector('#cConvidar').onclick = async () => {
    const txt = 'Joga comigo Vida em Moz — a vida em Maputo, com gente a sério!', url = location.origin + location.pathname;
    if (navigator.share) { try { await navigator.share({ title: 'Vida em Moz', text: txt, url }); } catch { } } else { try { await navigator.clipboard.writeText(txt + ' ' + url); toast(tr('Ligação copiada!'), 'bom'); } catch { toast(url, 'info', 6000); } }
  };
  body.querySelector('#cSair').onclick = () => sb.auth.signOut();
  body.querySelector('#cApagar').onclick = () => {
    const el = sheet(`<h3>🗑️ ${esc(tr('Apagar conta'))}</h3><p class="m">${esc(tr('Vais perder a personagem, o dinheiro, as casas, as empresas e tudo o resto. Isto não dá para desfazer.'))}</p>
      <p class="m">${esc(tr('Para confirmar, escreve o teu nome de jogador:'))} <b data-sem-traducao>${esc(J.nome)}</b></p>
      <input class="inp" id="aNome" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="btn full" id="aOk" style="margin-top:8px;background:#c0392b;color:#fff" disabled>${esc(tr('Apagar para sempre'))}</button>`);
    const inp = el.querySelector('#aNome'), ok = el.querySelector('#aOk');
    inp.oninput = () => { ok.disabled = inp.value.trim().toLowerCase() !== String(J.nome).toLowerCase(); };
    ok.onclick = async () => {
      if (ok.disabled) return; ok.disabled = true;
      const { error } = await sb.rpc('apagar_conta', { p_nome: inp.value.trim() });
      if (error) { toast(limparErro(error.message), 'mau'); ok.disabled = false; return; }
      try { await sb.auth.signOut(); } catch { } try { localStorage.clear(); } catch { } location.reload();
    };
  };
}

/* ---------- 🛒 Loja › Telemóveis ---------- */
async function renderTelemoveis(body) {
  const T = await telCarregar(true); if (!T) { body.innerHTML = `<div class="empty">${esc(tr('Esta parte ainda está a ser instalada no servidor. Tenta mais tarde!'))}</div>`; return; }
  const info = { budget: 'Fundo limitado, botões físicos.', okay: 'Mais fundos e cores de destaque.', good: 'Forma dos ícones e toques à escolha.', flagship: 'Tudo, e podes esconder o relógio.', imperial: 'Preto e ouro: só se compra com Ouro e não se vende.' };
  const G = T.guardados || [], tem = new Set([T.tier, ...G.map(g => g.tier)]);
  const partido = e => e > 0 ? ' · 💥 ' + esc(tr(['', 'rachadela', 'ecrã partido', 'ecrã destruído'][e])) : '';
  const comprar = TIER_ORDEM.filter(t => !tem.has(t));
  body.innerHTML = `<p class="m">${esc(tr('Os telemóveis só mudam o aspeto e a personalização: apps e velocidade são iguais. Compra um novo para o usares já; o antigo fica guardado e podes voltar a usá-lo ou vendê-lo.'))}</p>
  <div class="sub2">📱 ${esc(tr('O que estás a usar'))}</div><div class="list"><div class="row mine"><span class="e">${TIERS[T.tier][1]}</span><div class="t"><b>${esc(TIERS[T.tier][0])} · ${esc(tr('o teu'))}</b><small>${esc(tr(info[T.tier]))}${partido(T.ecra)}</small></div>${T.ecra > 0 ? `<button class="btn sm" id="tReparar">🔧 ${fmtMt(T.reparo[T.ecra])}</button>` : ''}</div></div>
  ${G.length ? `<div class="sub2">🎒 ${esc(tr('Guardados'))}</div><div class="list">${G.map(g => `<div class="row"><span class="e">${TIERS[g.tier][1]}</span><div class="t"><b>${esc(TIERS[g.tier][0])}</b><small>${esc(tr(info[g.tier]))}${partido(g.ecra)}</small></div><button class="btn sm" data-tusar="${g.i}">${esc(tr('Usar'))}</button>${g.vendavel === false ? `<small>🔒 ${esc(tr('não se vende'))}</small>` : `<button class="btn sm ghost" data-tvender="${g.i}" data-tval="${g.venda}" data-tnome="${esc(TIERS[g.tier][0])}">${esc(tr('Vender'))} ${fmtMt(g.venda)}</button>`}</div>`).join('')}</div>` : ''}
  ${comprar.length ? `<div class="sub2">🛒 ${esc(tr('Comprar'))}</div><div class="list">${comprar.map(t => `<div class="row"><span class="e">${TIERS[t][1]}</span><div class="t"><b>${esc(TIERS[t][0])}</b><small>${esc(tr(info[t]))}</small></div><button class="btn sm" data-tcomprar="${t}">${T.precos_ouro?.[t] ? '🪙 ' + T.precos_ouro[t] + ' ' + esc(tr('Ouro')) : fmtMt(T.precos[t])}</button></div>`).join('')}</div>` : ''}
  <div class="sub2">✨ ${esc(tr('Melhorias para o Mbilu'))}</div>
  <p class="m">${esc(tr('Ficam contigo, mesmo que mudes de telemóvel. Compram-se nas lojas de telemóveis do mapa.'))}</p>
  <div class="list">${MELHORIAS.map(([id, ic, nome, desc]) => { const tem = (T.melhorias || []).includes(id), naLoja = (T.lojas || []).includes(T.bairro);
    return `<div class="row ${tem ? 'mine' : ''}"><span class="e">${ic}</span><div class="t"><b>${esc(tr(nome))}</b><small>${esc(tr(desc))}</small></div>${tem ? `<small>✅ ${esc(tr('instalada'))}</small>` : naLoja ? `<button class="btn sm" data-tmel="${id}">${fmtMt(T.melhorias_precos[id])}</button>` : `<small>🔒 ${esc(tr('só nas lojas'))}</small>`}</div>`; }).join('')}</div>
  ${T.ecra > 0 ? `<p class="m">${esc(tr('Os acidentes e as detenções partem o ecrã. Só estraga o aspeto, mas desvaloriza o telemóvel se o venderes.'))}</p>` : ''}`;
  const depois = async () => { await telCarregar(true); aplicarCascaTel(); renderTelemoveis(body); };
  body.querySelectorAll('[data-tcomprar]').forEach(b => b.onclick = async () => {
    const po = T.precos_ouro?.[b.dataset.tcomprar];
    if (po && (J.ouro || 0) < po && typeof sugerirOuro === 'function') return sugerirOuro(po);
    if (!await perguntar(`${tr('Comprar o telemóvel')} ${TIERS[b.dataset.tcomprar][0]} (${po ? po + ' ' + tr('Ouro') : fmtMt(T.precos[b.dataset.tcomprar])})? ${tr('Passas a usá-lo já.')}${po ? ' ' + tr('Não se pode vender.') : ''}`)) return;
    if (await acao('tel_comprar', { p_tier: b.dataset.tcomprar })) await depois();
  });
  body.querySelectorAll('[data-tmel]').forEach(b => b.onclick = async () => {
    const m = MELHORIAS.find(x => x[0] === b.dataset.tmel);
    if (!await perguntar(`${tr('Instalar')} ${tr(m[2])} (${fmtMt(T.melhorias_precos[m[0]])})?`)) return;
    if (await acao('tel_melhoria_comprar', { p_id: m[0] })) await depois();
  });
  body.querySelectorAll('[data-tusar]').forEach(b => b.onclick = async () => { if (await acao('tel_usar', { p_i: +b.dataset.tusar })) await depois(); });
  body.querySelectorAll('[data-tvender]').forEach(b => b.onclick = async () => {
    if (!await perguntar(`${tr('Vender o telemóvel')} ${b.dataset.tnome} ${tr('por')} ${fmtMt(+b.dataset.tval)}?`)) return;
    if (await acao('tel_vender', { p_i: +b.dataset.tvender })) await depois();
  });
  body.querySelector('#tReparar')?.addEventListener('click', async () => { if (await acao('tel_reparar')) await depois(); });
}

/* ---------- 📰 Jornal › Mexericos · Eleições ---------- */
async function renderMexericos(body) {
  body.innerHTML = `<div class="empty">${esc(tr('A carregar…'))}</div>`;
  const { data, error } = await sb.from('fofocas').select('id,texto,tipo,criado_em').order('criado_em', { ascending: false }).limit(40);
  if (error) { body.innerHTML = `<div class="empty">${esc(tr('Esta parte ainda está a ser instalada no servidor. Tenta mais tarde!'))}</div>`; return; }
  body.innerHTML = `<p class="m">${esc(tr('Mexericos dos bairros: o que as pessoas andam a fazer, pelo nome de utilizador.'))}</p>` + ((data || []).length
    ? `<div class="list">${data.map(f => `<div class="row"><span class="e">🗣️</span><div class="t"><b>${esc(f.texto)}</b><small>${esc(tempoRel(f.criado_em))}</small></div></div>`).join('')}</div>`
    : `<div class="empty">${esc(tr('Ainda não há mexericos. Vai viver a cidade!'))}</div>`);
}
async function renderEleicoesJornal(body) {
  body.innerHTML = `<div class="empty">${esc(tr('A carregar…'))}</div>`;
  await carregarGoverno();
  const { data: el } = await sb.from('eleicoes').select('id,municipio,fecha_em,resolvida,npc_nome,npc_votos').eq('resolvida', false).order('fecha_em');
  const ids = (el || []).map(e => e.id);
  const { data: cs } = ids.length ? await sb.from('candidatos').select('eleicao_id,nome,votos,campanha,lema').in('eleicao_id', ids) : { data: [] };
  const ms = typeof municipios !== 'undefined' ? municipios : [];
  const secoes = (el || []).map(e => {
    const m = ms.find(x => x.id === e.municipio), lista = [{ nome: e.npc_nome, votos: e.npc_votos, campanha: 0, npc: true }, ...(cs || []).filter(c => c.eleicao_id === e.id)].sort((a, z) => (z.votos * 150 + z.campanha) - (a.votos * 150 + a.campanha));
    return `<div class="sub2">🗳️ ${esc(m?.nome || e.municipio)} · ${esc(tr('fecha'))} ${esc(new Date(e.fecha_em).toLocaleDateString('pt-PT', { weekday: 'long', timeZone: 'Africa/Maputo' }))}</div><div class="list">${lista.map((c, i) => `<div class="row"><span class="e">${i === 0 ? '🥇' : i === 1 ? '🥈' : '🙋'}</span><div class="t"><b>${esc(c.nome)}</b><small>${c.votos} ${esc(tr('votos'))}${c.campanha ? ` · 📣 ${c.campanha}` : ''}${c.npc ? ' · ' + esc(tr('candidato do partido')) : ''}</small></div></div>`).join('')}</div>`;
  }).join('');
  const admins = ms.length ? `<div class="sub2">🏛️ ${esc(tr('Quem governa agora'))}</div><div class="list">${ms.map(m => `<div class="row"><span class="e">🏘️</span><div class="t"><b>${esc(m.nome)}</b><small>${esc(m.admin_nome || '—')}</small></div></div>`).join('')}</div>` : '';
  body.innerHTML = (secoes || `<div class="empty">${esc(tr('Não há eleições abertas agora.'))}</div>`) + admins + `<button class="btn full" id="jVotar" style="margin-top:10px">${esc(tr('Ir votar'))}</button>`;
  body.querySelector('#jVotar').onclick = () => abrirTelemovel('eleicoes');
}
