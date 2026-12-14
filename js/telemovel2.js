/* ============================================================
   Telemóvel v2 (brief 30 nov): casca (tiers, bateria, ecrã partido), cartão do relógio,
   Definições (Conta · Aparência), Jornal (Mexericos · Eleições), Loja › Telemóveis.
   Tudo o que conta (tier, ecrã, personalização) vive no servidor: tel_estado / tel_comprar / tel_reparar / tel_personalizar.
   ============================================================ */
let TEL = null, TEL_EM = 0;
const TIERS = { budget: ['Budget', '📱'], okay: ['Okay', '📲'], good: ['Good', '📱✨'], flagship: ['Flagship', '💎'], imperial: ['Imperial', '👑'] };
const MELHORIAS = [
  ['sim', '📶', 'SIM Mbilu+ · nível 1', '+1 fã em cada post que publicares'],
  ['sim2', '📶', 'SIM Mbilu+ · nível 2', '+1 fã extra em cada post (precisa do nível 1)', 'sim'],
  ['sim3', '📶', 'SIM Mbilu+ · nível 3', '+1 fã extra em cada post (precisa do nível 2)', 'sim2'],
  ['memoria', '💾', 'Cartão de memória 256 GB', '+1 fã extra nos posts com foto (fotos em HD)'],
  ['camara', '📸', 'Lente de câmara melhor', 'Posts virais mais frequentes (18% em vez de 10%) e +80 fãs em vez de +50'],
  ['estudio', '🎙️', 'Kit de estúdio (tripé, luz e microfone)', 'O post patrocinado paga 300 MT em vez de 180'],
  ['dados', '📡', 'Plano de dados ilimitado', 'A receita diária passa a 4 MT por fã (em vez de 3), até 20.000 MT']];
// capas e películas (não são do Mbilu): menos acidentes que partem o ecrã
const PROTECOES = [
  ['pelicula', '🛡️', 'Película de vidro', 'Menos 40% de probabilidade de partir o ecrã (acidentes e detenções)'],
  ['capa', '🧱', 'Capa reforçada', 'Menos 60% de probabilidade de partir o ecrã. Junta com a película para proteger quase tudo']];
const TIER_ORDEM = ['budget', 'okay', 'good', 'flagship', 'imperial'];
const PAPEIS = [['padrao', 'Padrão', 1], ['marrabenta', 'Marrabenta', 1], ['mar', 'Mar de Maputo', 1], ['noite', 'Noite', 1], ['baobab', 'Baobá', 2], ['capulana', 'Capulana', 2], ['savana', 'Savana', 2], ['ilha', 'Ilha', 3], ['aurora', 'Aurora', 3], ['dourado', 'Dourado Imperial', 5]];
const CORES = { mar: '#2fd6c0', ouro: '#ffcb00', verde: '#3ecf6b', vermelho: '#e5484d', azul: '#4d9be0', rosa: '#ff7aa8', branco: '#ffffff' };
// no tema Dia as cores de destaque ficam mais escuras (legíveis sobre fundo claro)
const CORES_DIA = { mar: '#0b8f7c', ouro: '#9a7400', verde: '#1b8a45', vermelho: '#c9302f', azul: '#2467b0', rosa: '#c2306f', branco: '#14202b' };
const telRank = t => TIER_ORDEM.indexOf(t) + 1;
async function telCarregar(forcar) {
  if (!forcar && TEL && Date.now() - TEL_EM < 30e3) return TEL;
  const { data } = await sb.rpc('tel_estado'); if (data) { TEL = data; TEL_EM = Date.now(); }
  return TEL;
}
// o que está guardado em «custom» só vale se o telemóvel atual o permitir (ex.: fundo Dourado só no Imperial)
function telCustom(T) {
  T = T || TEL; const c = T?.custom || {}, r = telRank(T?.tier), o = {};
  const papel = PAPEIS.find(p => p[0] === c.papel); o.papel = papel && r >= papel[2] ? c.papel : 'padrao';
  o.cor = c.cor in CORES && r >= 2 ? c.cor : 'mar';
  o.icones = r >= 3 ? (c.icones === 'ouro' && r < 5 ? 'redondo' : (c.icones || 'redondo')) : 'redondo';
  o.sons = r >= 5 && c.sons !== 'padrao' ? 'imperial' : 'padrao';
  o.toque = c.toque ? (c.toque === 'imperial' ? (r >= 5 ? c.toque : 'sino') : r >= 3 ? c.toque : 'sino') : 'sino';
  o.esconde_relogio = r >= 4 ? (c.esconde_relogio || 'nao') : 'nao';
  return o;
}
// aplica a casca ao #telefone aberto (chamada sempre que a barra de estado atualiza)
function aplicarCascaTel() {
  const t = document.getElementById('telefone'); if (!t || !J) return;
  const e = Math.max(0, Math.min(100, Math.round(J.energia ?? 0)));
  t.classList.toggle('bat-baixa', e <= 20); t.classList.toggle('bat-poupanca', e > 0 && e <= 5); t.classList.toggle('bat-zero', e === 0);   // nunca desliga: só fica a preto e branco
  if (!TEL) { telCarregar().then(() => aplicarCascaTel()); return; }
  const cu = telCustom(TEL);
  t.dataset.tier = TEL.tier; t.dataset.papel = cu.papel; t.dataset.icones = cu.icones;
  const dia = document.documentElement.dataset.tema === 'b', cor = cu.cor;
  t.style.setProperty('--tel-acc', (dia ? CORES_DIA : CORES)[cor]); t.style.setProperty('--tel-on', dia ? '#fff' : '#141012');
  t.classList.toggle('sem-relogio', cu.esconde_relogio === 'sim');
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
  if (sub === 'sons') { await renderSons(body); return true; }
  if (sub === 'telemoveis') { await renderTelemoveis(body); return true; }
  if (sub === 'mexericos') { await renderMexericos(body); return true; }
  if (sub === 'eleicoes_jornal') { await renderEleicoesJornal(body); return true; }
  if (sub === 'eleicoes') { await renderGoverno(body); body.querySelector('#elSec, #provTopo')?.scrollIntoView({ block: 'start' }); return true; }
  return false;
}

/* ---------- ⚙️ Definições (redesenho: ícones, interruptores, perfil, pré-visualização, Sons) ---------- */
const TIER_NOME_MIN = { 1: 'Budget', 2: 'Okay', 3: 'Good', 4: 'Flagship', 5: 'Imperial' };
const TIER_DESBLOQUEIA = { 2: 'Mais fundos e cores de destaque.', 3: 'Forma dos ícones e toques à escolha.', 4: 'Tudo, e podes esconder o relógio.', 5: 'Preto e ouro: só se compra com Rubi.' };
const PAPEL_BG = { padrao: 'linear-gradient(165deg,#0e1736,#2a1348)', marrabenta: 'linear-gradient(160deg,#1d3c2e,#1f7a52 55%,#7fd6b0)', mar: 'linear-gradient(180deg,#0b3a5b,#1e7fb5 60%,#8fd3f4)', noite: 'linear-gradient(180deg,#05070f,#1a1f3a)', baobab: 'linear-gradient(180deg,#f2a65a,#7a3e1d 70%,#2b1a0f)', capulana: 'repeating-linear-gradient(45deg,#1f7a52 0 6px,#8fd6e0 6px 12px,#1d3c4a 12px 18px)', savana: 'linear-gradient(180deg,#ffd78a,#c58a3a 65%,#6b7a2e)', ilha: 'linear-gradient(180deg,#7fe0d8,#2aa6a0 55%,#f6e2b0)', aurora: 'linear-gradient(200deg,#0d1b3d,#2d8a6e 50%,#b46bd6)', dourado: 'radial-gradient(70% 60% at 80% 8%,rgba(212,175,55,.6),transparent 65%),linear-gradient(170deg,#0a0a0c,#1b1608 60%,#050505)' };
const defIc = (n, cor) => `<span class="def-ic" style="background:${cor}" aria-hidden="true">${icone(n, 18)}</span>`;
const defSw = (id, on) => `<span class="def-sw"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><i></i></span>`;
const defSec = t => `<div class="def-sec">${esc(tr(t))}</div>`;
const defMin = m => `${TIER_NOME_MIN[m]}+`;

function defPreviewHTML(c, T) {
  const forma = c.icones === 'quadrado' ? '22%' : c.icones === 'circulo' ? '50%' : '34%';
  const cores = ['#6b7cff', '#3fcf9f', '#5aa0f0', '#cdbf9a', '#8a93a8', '#5f7390', '#b98457', '#f19a62'];
  return `<div class="ap-prev" style="--acc:${CORES[c.cor]}"><div class="ap-tela" style="background:${PAPEL_BG[c.papel] || PAPEL_BG.padrao}">
    ${c.esconde_relogio === 'sim' ? '' : `<b class="ap-h">${esc(horaTexto())}</b>`}<span class="ap-pill">Hoje</span>
    <div class="ap-g">${cores.map(k => `<i style="background:${k};border-radius:${forma}"></i>`).join('')}</div><div class="ap-d"></div></div></div>`;
}
async function renderAparencia(body) {
  const T = await telCarregar(true); if (!T) { body.innerHTML = `<div class="empty">${esc(tr('Esta parte ainda está a ser instalada no servidor. Tenta mais tarde!'))}</div>`; return; }
  const r = telRank(T.tier), c = telCustom(T);
  const chip = (chave, valor, nome, min, extra = '') => { const bloq = r < min; return `<button type="button" class="btn sm ${c[chave] === valor || (!c[chave] && valor === 'padrao') ? '' : 'ghost'}" data-tc="${chave}" data-tv="${valor}" ${bloq ? 'disabled' : ''}>${bloq ? '🔒 ' : ''}${extra}${esc(tr(nome))}</button>`; };
  const animOn = !document.documentElement.dataset.semAnim;
  const wp = PAPEIS.map(([v, n, m]) => { const bloq = r < m, on = c.papel === v; return `<button type="button" class="ap-wp ${on ? 'on' : ''}" data-tc="papel" data-tv="${v}" ${bloq ? 'disabled' : ''}><span style="background:${PAPEL_BG[v]}">${bloq ? '🔒' : on ? '✓' : ''}</span><small>${esc(tr(n))}${bloq ? `<em>${esc(defMin(m))}</em>` : ''}</small></button>`; }).join('');
  const prox = TIER_ORDEM[r] || null, proxN = r + 1;
  const cartao = `<div class="ap-fone"><span class="ap-fe">${TIERS[T.tier][1]}</span><div class="t"><b>${esc(TIERS[T.tier][0])}</b><small>${prox ? `${esc(tr('Próximo'))}: ${esc(TIERS[prox][0])} — ${esc(tr(TIER_DESBLOQUEIA[proxN]))}` : esc(tr('Tens o melhor telemóvel. Todas as opções estão abertas.'))}</small></div>${prox ? `<button class="btn sm" id="aLoja">${esc(tr('Ver na Loja'))}</button>` : ''}</div>
    <p class="m" style="margin:6px 2px 0">${esc(tr('O telemóvel só muda o aspeto: as apps e a velocidade são iguais para toda a gente.'))}</p>`;
  body.innerHTML = `${defPreviewHTML(c, T)}${cartao}
    ${defSec('Fundo')}<div class="ap-wps">${wp}</div>
    ${defSec('Cor de destaque')}<div class="ap-cores">${Object.keys(CORES).map(k => { const bloq = r < 2, on = c.cor === k; return `<button type="button" class="ap-cor ${on ? 'on' : ''}" data-tc="cor" data-tv="${k}" ${bloq ? 'disabled' : ''} aria-label="${esc(k)}" style="--k:${CORES[k]}">${bloq ? '🔒' : on ? '✓' : ''}</button>`; }).join('')}${r < 2 ? `<small class="m">${esc(defMin(2))}</small>` : ''}</div>
    ${defSec('Forma dos ícones')}<div class="def-list"><div class="def-row">${defIc('arte', '#6b7cff')}<div class="t"><b>${esc(tr('Forma dos ícones'))}</b><small>${r < 3 ? '🔒 ' + esc(defMin(3)) : esc(tr('Como os ícones aparecem no ecrã inicial'))}</small></div></div><div class="ap-linha">${[['redondo', 'Redondo'], ['quadrado', 'Quadrado'], ['circulo', 'Círculo'], ['ouro', '✦ Ouro', 5]].map(([v, n, m]) => chip('icones', v, n, m || 3)).join('')}</div></div>
    ${defSec('Ecrã inicial')}<div class="def-list"><div class="def-row">${defIc('relogio', '#f19a62')}<div class="t"><b>${esc(tr('Relógio'))}</b><small>${r < 4 ? '🔒 ' + esc(defMin(4)) : esc(tr('Mostrar ou esconder o relógio grande'))}</small></div></div><div class="ap-linha">${chip('esconde_relogio', 'nao', 'Mostrar', 4)}${chip('esconde_relogio', 'sim', 'Esconder', 4)}</div></div>
    ${defSec('Visual do jogo')}<div class="def-list">
      <label class="def-row">${defIc('estrela', '#9b6bff')}<div class="t"><b>${esc(tr('Animações'))}</b><small>${esc(tr('Transições ao abrir apps. Desliga se o telemóvel for lento.'))}</small></div>${defSw('aAnim', animOn)}</label>
      <div class="def-row">${defIc('tema', '#5aa0f0')}<div class="t"><b>${esc(tr('Tema'))}</b><small>${esc(tr('Noite, Dia ou automático'))}</small></div>${typeof seletorTemaHTML === 'function' ? seletorTemaHTML() : ''}</div>
      ${typeof temWebGL === 'function' && temWebGL() ? `<div class="def-row">${defIc('caixa', '#3fcf9f')}<div class="t"><b>${esc(tr('Gráficos 3D'))}</b><small>${m3dFalhou ? esc(tr(m3dFalhou)) : m3dPedido ? (window.M3D ? esc(tr('Ligado — ruas e casas em 3D, a câmara roda')) : esc(tr('A carregar…'))) : esc(tr('Desligado — o desenho clássico (mais leve)'))}</small></div><button class="btn sm ${m3dPedido ? '' : 'ghost'}" id="b3d">${esc(tr(m3dPedido ? 'Desligar' : 'Ligar'))}</button></div>` : ''}
    </div>`;
  body.querySelector('#aAnim').onchange = ev => {
    const q = ev.currentTarget.checked;
    try { localStorage.setItem('vel_anim', q ? 'on' : 'off'); } catch { }
    if (q) delete document.documentElement.dataset.semAnim; else document.documentElement.dataset.semAnim = '1';
  };
  body.querySelector('#aLoja')?.addEventListener('click', () => abrirTelemovel('telemoveis'));
  body.querySelector('#b3d')?.addEventListener('click', () => { const ligar = !m3dPedido; try { localStorage.setItem('vel_3d', ligar ? '1' : '0'); localStorage.removeItem('vel_3d_auto'); } catch { } vigia.nivel = 0; vigia.t0 = null; m3dFalhou = ''; carregar3D(); abrirTelemovel('aparencia'); });
  body.querySelectorAll('[data-tc]').forEach(b => b.onclick = async () => {
    const r2 = await acao('tel_personalizar', { p_chave: b.dataset.tc, p_valor: b.dataset.tv }, { silencio: true });
    if (r2) { await telCarregar(true); aplicarCascaTel(); if (b.dataset.tc === 'toque') tocarToque(b.dataset.tv); renderAparencia(body); }
  });
}

/* ---------- ⚙️ Definições › Sons ---------- */
const vibraLigada = () => { try { return localStorage.getItem('vel_vibra') !== 'off'; } catch { return true; } };
async function renderSons(body) {
  const T = await telCarregar(true); if (!T) { body.innerHTML = `<div class="empty">${esc(tr('Esta parte ainda está a ser instalada no servidor. Tenta mais tarde!'))}</div>`; return; }
  const r = telRank(T.tier), c = telCustom(T), toques = [['sino', 'Sino', 1], ['chapa', 'Chapa', 3], ['marrabenta', 'Marrabenta', 3], ['imperial', '👑 Imperial', 5], ['silencio', 'Silêncio', 1]];
  body.innerHTML = `${defSec('Toque das mensagens')}<div class="def-list">${toques.map(([v, n, m]) => { const bloq = r < m; return `<div class="def-row ${c.toque === v ? 'sel' : ''}">${defIc(v === 'silencio' ? 'mudo' : 'som', '#f5b942')}<div class="t"><b>${esc(tr(n))}</b>${bloq ? `<small>🔒 ${esc(defMin(m))}</small>` : c.toque === v ? `<small>${esc(tr('Em uso'))}</small>` : ''}</div>${v !== 'silencio' && !bloq ? `<button type="button" class="ap-play" data-play="${v}" aria-label="${esc(tr('Ouvir'))}">▶</button>` : ''}<button type="button" class="btn sm ${c.toque === v ? '' : 'ghost'}" data-tv="${v}" ${bloq || c.toque === v ? 'disabled' : ''}>${esc(tr(c.toque === v ? 'Ativo' : 'Usar'))}</button></div>`; }).join('')}</div>
    ${r >= 5 ? `${defSec('Sons do sistema')}<div class="def-list"><div class="def-row ${c.sons === 'imperial' ? 'sel' : ''}">${defIc('som', '#d4af37')}<div class="t"><b>${esc(tr('Pacote Imperial'))}</b><small>${esc(tr('Som ao ligar, ao tocar nos ícones e ao desbloquear'))}</small></div><button type="button" class="ap-play" data-play="imp_ligar" aria-label="${esc(tr('Ouvir'))}">▶</button><button type="button" class="btn sm ${c.sons === 'imperial' ? '' : 'ghost'}" data-ts="${c.sons === 'imperial' ? 'padrao' : 'imperial'}">${esc(tr(c.sons === 'imperial' ? 'Desligar' : 'Ligar'))}</button></div></div>` : ''}${defSec('Vibração')}<div class="def-list"><label class="def-row">${defIc('telefone', '#3fcf9f')}<div class="t"><b>${esc(tr('Vibrar ao receber mensagens'))}</b><small>${esc(tr('Só em telemóveis que vibram.'))}</small></div>${defSw('sVibra', vibraLigada())}</label></div>
    ${defSec('Avisos no ecrã')}<div class="def-list"><label class="def-row">${defIc('mudo', '#c08cff')}<div class="t"><b>${esc(tr('Não incomodar'))}</b><small>${esc(tr('Só aparecem os avisos importantes (ganhos e erros).'))}</small></div>${defSw('sDnd', !!ls.get('vel_dnd'))}</label></div>
    <button class="btn full" id="sTestar" style="margin-top:14px">🔔 ${esc(tr('Testar'))}</button>
    <p class="m" style="margin-top:10px">${esc(tr('Para ouvir os avisos, toca no ecrã uma vez depois de abrires o jogo (o navegador exige isso).'))}</p>`;
  body.querySelectorAll('[data-play]').forEach(b => b.onclick = () => tocarToque(b.dataset.play));
  body.querySelector('#sVibra').onchange = ev => { try { localStorage.setItem('vel_vibra', ev.currentTarget.checked ? 'on' : 'off'); } catch { } if (ev.currentTarget.checked) try { navigator.vibrate?.(60); } catch { } };
  body.querySelector('#sDnd').onchange = ev => ls.set('vel_dnd', ev.currentTarget.checked);
  body.querySelector('#sTestar').onclick = () => { tocarToque(); if (vibraLigada() && c.toque !== 'silencio') try { navigator.vibrate?.([120, 60, 120]); } catch { } };
  body.querySelectorAll('[data-ts]').forEach(b => b.onclick = async () => { if (await acao('tel_personalizar', { p_chave: 'sons', p_valor: b.dataset.ts }, { silencio: true })) { await telCarregar(true); if (b.dataset.ts === 'imperial') tocarToque('imp_ligar'); renderSons(body); } });
  body.querySelectorAll('[data-tv]').forEach(b => b.onclick = async () => { if (await acao('tel_personalizar', { p_chave: 'toque', p_valor: b.dataset.tv }, { silencio: true })) { await telCarregar(true); tocarToque(b.dataset.tv); renderSons(body); } });
}

/* ---------- ⚙️ Definições › Conta ---------- */
function renderConta(body) {
  const row = (e, cor, titulo, sub, dir, extra = '') => `<${extra ? 'button' : 'div'} class="def-row" ${extra}>${defIc(e, cor)}<div class="t"><b>${esc(tr(titulo))}</b>${sub ? `<small>${esc(tr(sub))}</small>` : ''}</div>${dir}</${extra ? 'button' : 'div'}>`;
  body.innerHTML = `<div class="def-perfil">${typeof ui2Av === 'function' ? ui2Av(J) : ''}<div class="t"><b data-sem-traducao>${esc(J.nome)}</b><small>${esc(tr('Podes mudar o nome de 7 em 7 dias.'))}</small></div><button class="btn sm" id="cNome">${esc(tr('Mudar'))}</button></div>
    ${defSec('Preferências')}<div class="def-list">${row('mundo', '#5aa0f0', 'Idioma', '', typeof seletorLinguaHTML === 'function' ? seletorLinguaHTML() : '')}</div>
    ${defSec('Privacidade')}<div class="def-list"><label class="def-row">${defIc('olho', '#8a93a8')}<div class="t"><b>${esc(tr('Esconder-me da lista dos mais ricos'))}</b></div>${defSw('cEsconder', J.esconder_ricos)}</label></div>
    ${defSec('Convidar e instalar')}<div class="def-list">${row('presente', '#ff7aa8', 'Convidar amigos', 'Partilha o jogo com quem gostas.', `<button class="btn sm" id="cConvidar">${esc(tr('Partilhar'))}</button>`)}
      <button class="def-row hide" data-instalar>${defIc('telefone', '#3fcf9f')}<div class="t"><b>${esc(tr('Instalar a app'))}</b><small>${esc(tr('Abre o jogo direto do ecrã do telemóvel'))}</small></div></button>
      ${matchMedia('(pointer:fine)').matches ? `<button class="def-row" id="cAtalhos">${defIc('chave', '#8a93a8')}<div class="t"><b>${esc(tr('Atalhos de teclado'))}</b><small>${esc(tr('Carrega em ? em qualquer altura'))}</small></div></button>` : ''}</div>
    ${defSec('Legal')}<div class="def-list">${row('documento', '#8a93a8', 'Termos e privacidade', '', `<a class="btn sm ghost" href="termos.html" target="_blank" rel="noopener">${esc(tr('Ler'))}</a>`)}</div>
    <div class="def-perigo">${row('porta', '#8a93a8', 'Terminar sessão', '', `<button class="btn sm ghost" id="cSair">${esc(tr('Sair'))}</button>`)}${row('fechar', '#e5484d', 'Apagar conta', 'Apaga a personagem, o dinheiro, as casas e as empresas. Não dá para desfazer.', `<button class="btn sm red" id="cApagar">${esc(tr('Apagar'))}</button>`)}</div>`;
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
  body.querySelector('#cAtalhos')?.addEventListener('click', abrirAtalhos);
  if (typeof mostrarBotoesInstalar === 'function') mostrarBotoesInstalar();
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

/* ---------- 👁️ Pré-ver um telemóvel antes de o comprar ---------- */
// só muda o aspeto do telemóvel aberto (nada é comprado nem guardado); fechar o telemóvel ou «Sair» repõe o teu.
async function preverTelemovel(tier, volta) {
  if (!TIERS[tier]) return;
  window._prever = telRank(tier);   // o foneTier (telemovel_tier.js) respeita isto sempre que se redesenha
  await abrirTelemovel();           // ecrã inicial já com o aspeto do telemóvel escolhido
  const t = document.getElementById('telefone'), tela = t?.querySelector('.tela'); if (!t || !tela) { window._prever = 0; return; }
  if (window.foneTier) window.foneTier(t);
  tela.querySelectorAll('.prever-faixa').forEach(x => x.remove());
  const f = document.createElement('div'); f.className = 'prever-faixa';
  f.innerHTML = `<span>👁️ ${esc(tr('A pré-ver o'))} <b>${esc(TIERS[tier][0])}</b></span><button type="button">${esc(tr('Sair'))}</button>`;
  f.querySelector('button').onclick = () => { window._prever = 0; f.remove(); delete t.dataset.fone; if (window.foneTier) window.foneTier(t); aplicarCascaTel(); if (volta) { fecharTelemovel(); volta(); } else abrirTelemovel('telemoveis'); };
  tela.appendChild(f);
  toast(`${tr('A pré-ver o')} ${TIERS[tier][0]}. ${tr('Abre as apps para ver como ficam.')}`, 'bom');
}

/* ---------- 🔔 Toques: sons gerados no aparelho (sem ficheiros) ---------- */
let _ac = null, _toqueEm = 0, _toquePend = null, _avisouMudo = false;
function _audioCtx() { try { _ac = _ac || new (window.AudioContext || window.webkitAudioContext)(); if (_ac.state !== 'running') _ac.resume().then(_toqueSePendente, () => { }); return _ac; } catch { return null; } }
// um aviso chegou com o som bloqueado pelo navegador: toca assim que o áudio ficar livre (se ainda for recente)
function _toqueSePendente() { const n = _toquePend; if (!n || !_ac || _ac.state !== 'running') return; _toquePend = null; if (Date.now() - n.em < 60000) tocarToque(n.nome); }
// [início (s), frequência (Hz), duração (s), onda, volume]
const TOQUES = {
  sino: [[0, 880, 1.1, 'sine', .22], [0, 1760, .6, 'sine', .08], [.28, 1318.5, 1.0, 'sine', .2]],
  chapa: [[0, 415.3, .16, 'sawtooth', .1], [0, 523.25, .16, 'sawtooth', .08], [.24, 415.3, .3, 'sawtooth', .1], [.24, 523.25, .3, 'sawtooth', .08]],
  marrabenta: [[0, 130.8, .3, 'sine', .3], [0, 523.25, .2, 'triangle', .22], [.16, 659.25, .2, 'triangle', .22], [.32, 783.99, .2, 'triangle', .22], [.48, 130.8, .3, 'sine', .3], [.56, 659.25, .2, 'triangle', .22], [.72, 523.25, .2, 'triangle', .22], [.88, 587.33, .35, 'triangle', .22]],
  imp_ligar: [[0, 261.6, 1.4, 'sine', .14], [0, 523.25, 1.4, 'sine', .08], [.25, 659.25, 1.1, 'triangle', .1], [.5, 783.99, 1.1, 'triangle', .1], [.75, 1046.5, 1.4, 'triangle', .12], [.75, 2093, 1.6, 'sine', .04]],
  imp_toque: [[0, 1568, .09, 'sine', .07], [.03, 2349.3, .12, 'sine', .04]],
  imp_desbloq: [[0, 783.99, .18, 'triangle', .1], [.09, 1046.5, .3, 'triangle', .1], [.09, 2093, .4, 'sine', .03]],
  imperial: [[0, 523.25, .5, 'triangle', .2], [0, 1046.5, .5, 'sine', .06], [.18, 659.25, .5, 'triangle', .2], [.36, 783.99, .5, 'triangle', .2], [.54, 1046.5, .9, 'triangle', .22], [.54, 2093, 1.3, 'sine', .05], [.54, 1318.5, 1.1, 'sine', .08]]
};
// os navegadores só deixam tocar sons depois de um toque/clique do jogador: preparamos o áudio no primeiro (senão os avisos que chegam sozinhos ficam mudos)
['pointerdown', 'keydown', 'touchend', 'click'].forEach(ev => window.addEventListener(ev, () => { if (!_ac || _ac.state !== 'running') _audioCtx(); }, { capture: true, passive: true }));
function tocarToque(nome) {
  nome = nome || (TEL ? telCustom(TEL).toque : 'sino');
  const notas = TOQUES[nome]; if (!notas) return;   // 'silencio' e desconhecidos: nada
  const ac = _audioCtx(); if (!ac) return;
  if (ac.state !== 'running') {   // o navegador ainda não deixou tocar: guarda e avisa uma vez
    _toquePend = { nome, em: Date.now() };
    if (!_avisouMudo) { _avisouMudo = true; try { toast(tr('🔇 O navegador bloqueou o som dos avisos. Toca no ecrã uma vez para o ativar.'), 'info', 7000); } catch { } }
    return;
  }
  const t0 = ac.currentTime + .02;
  for (const [t, f, d, tipo, v] of notas) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = tipo; o.frequency.value = f;
    g.gain.setValueAtTime(.0001, t0 + t); g.gain.exponentialRampToValueAtTime(v, t0 + t + .015); g.gain.exponentialRampToValueAtTime(.0001, t0 + t + d);
    o.connect(g); g.connect(ac.destination); o.start(t0 + t); o.stop(t0 + t + d + .05);
  }
}
// sons de sistema do Imperial (só se o áudio já estiver livre; nunca mostra aviso)
function somImp(nome) {
  try { if (!TEL || TEL.tier !== 'imperial') return; const c = telCustom(TEL); if (c.sons !== 'imperial' || c.toque === 'silencio') return; if (!_ac || _ac.state !== 'running') return; tocarToque(nome); } catch { }
}
window.somImp = somImp;
// chamada quando chega uma mensagem (SMS ou conversa); no máximo uma vez a cada 2 s
function toqueNotificacao() { if (Date.now() - _toqueEm < 2000) return; _toqueEm = Date.now(); try { tocarToque(); } catch (e) { console.warn('toque', e); } try { if ((TEL ? telCustom(TEL).toque : 'sino') !== 'silencio' && vibraLigada()) navigator.vibrate?.([120, 60, 120]); } catch { } }

let _lojaTelCat = 'telemoveis';
const LOJA_CATS = [['telemoveis', 'telefone', 'Telemóveis'], ['sim', 'radio', 'SIM e dados'], ['estudio', 'arte', 'Câmara e estúdio'], ['protecao', 'cadeado', 'Proteção']];
const LOJA_GRUPO = { sim: ['sim', 'sim2', 'sim3', 'dados'], estudio: ['memoria', 'camara', 'estudio'], protecao: ['pelicula', 'capa'] };
const LOJA_NOTA = {
  sim: 'Cada nível de SIM dá mais fãs por post no Mbilu. Fazem-se por ordem: 1, 2, 3. O plano de dados rende mais por fã.',
  estudio: 'Fotos em HD, posts virais mais frequentes e patrocínios que pagam melhor.',
  protecao: 'Os acidentes e as detenções partem o ecrã. Película e capa juntam-se e reduzem a probabilidade.'
};
const TIER_IC = { budget: 'telefone', okay: 'telefone', good: 'telefone', flagship: 'gema', imperial: 'coroa' };
const lojaOnlineTel = p => Math.ceil(p * 115 / 100) + 36;   // igual ao servidor (tel_comprar_online)
function renderTelemoveisApp(body, T) {
  const info = { budget: 'Fundo limitado, botões físicos.', okay: 'Mais fundos e cores de destaque.', good: 'Forma dos ícones e toques à escolha.', flagship: 'Tudo, e podes esconder o relógio.', imperial: 'Preto e ouro: só se compra com Rubi e não se vende.' };
  const G = T.guardados || [], tem = new Set([T.tier, ...G.map(g => g.tier)]), meus = T.melhorias || [], TODAS = [...MELHORIAS, ...PROTECOES];
  const partido = e => e > 0 ? ` · ${esc(tr(['', 'rachadela', 'ecrã partido', 'ecrã destruído'][e]))}` : '';
  const ic = t => `<span class="lj-ic">${icone(TIER_IC[t] || 'telefone', 22)}</span>`;
  const comprar = TIER_ORDEM.filter(t => !tem.has(t));
  const instaladas = TODAS.filter(m => meus.includes(m[0])).map(m => `<i class="ou-tag">${esc(tr(m[2]))}</i>`).join('');
  const lojas = (T.lojas || []).map(id => ({ id, nome: (typeof bairro === 'function' && bairro(id)?.nome) || id }));
  const aqui = lojas.some(l => l.id === T.bairro), nMel = TODAS.filter(m => meus.includes(m[0])).length;
  body.innerHTML = `<div class="list"><div class="row mine${T.tier === 'imperial' ? ' tel-imp' : ''}">${ic(T.tier)}<div class="t"><b>${esc(TIERS[T.tier][0])}</b><small>${nMel ? esc(tr('{0} de {1} melhorias').replace('{0}', nMel).replace('{1}', TODAS.length)) : esc(tr('Sem melhorias'))}${partido(T.ecra)}</small></div>${T.ecra > 0 ? `<button class="btn sm" id="tReparar">${icone('martelo', 14)} ${fmtMt(T.reparo[T.ecra])}</button>` : ''}<i class="ou-tag ou-best">${esc(tr('O teu'))}</i></div></div>
  ${G.length ? `<div class="sub2">${esc(tr('Guardados'))}</div><div class="list">${G.map(g => `<div class="row${g.tier === 'imperial' ? ' tel-imp' : ''}">${ic(g.tier)}<div class="t"><b>${esc(TIERS[g.tier][0])}</b>${g.tier === 'imperial' ? `<small>${esc(tr('Preto e ouro'))}</small>` : ''}${partido(g.ecra) ? `<small>${partido(g.ecra).slice(3)}</small>` : ''}</div><button class="btn sm" data-tusar="${g.i}">${esc(tr('Usar'))}</button>${g.vendavel === false ? `<span class="lj-bloq">${icone('cadeado', 14)}</span>` : `<button class="btn sm ghost" data-tvender="${g.i}" data-tval="${g.venda}" data-tnome="${esc(TIERS[g.tier][0])}">${fmtMt(g.venda)}</button>`}</div>`).join('')}</div>` : ''}
  <div class="sub2">${esc(tr('Lojas'))}</div>
  <div class="list"><div class="row"><span class="lj-ic">${icone('pin', 20)}</span><div class="t"><b>${esc(tr('Melhorias e preço de loja'))}</b><small>${lojas.map(l => esc(l.nome)).join(' · ')}</small></div>${aqui ? `<i class="ou-tag ou-best">${esc(tr('Estás aqui'))}</i>` : ''}</div></div>
  ${comprar.length ? `<div class="sub2">${esc(tr('Comprar online'))}</div><div class="list">${comprar.map(t => `<div class="row${t === 'imperial' ? ' tel-imp' : ''}">${ic(t)}<div class="t"><b>${esc(TIERS[t][0])}</b></div><button class="btn sm ghost" data-tprever="${t}" aria-label="${esc(tr('Pré-ver'))}">${icone('olho', 16)}</button><button class="btn sm" data-tonline="${t}">${T.precos_ouro?.[t] ? icone('ouro', 14) + ' ' + T.precos_ouro[t] : fmtMt(lojaOnlineTel(T.precos[t]))}</button></div>`).join('')}</div>
  <p class="lj-nota" style="text-align:left;margin:8px 2px 0">${esc(tr('Online custa mais (+15% e entrega). Nas lojas é mais barato e só lá se instalam SIM, câmara e proteção.'))}</p>` : ''}`;
  const depois = async () => { await telCarregar(true); aplicarCascaTel(); renderTelemoveis(body); };
  body.querySelectorAll('[data-tprever]').forEach(b => b.onclick = () => preverTelemovel(b.dataset.tprever));
  body.querySelectorAll('[data-tonline]').forEach(b => b.onclick = async () => {
    const t = b.dataset.tonline, po = T.precos_ouro?.[t];
    if (po && (J.ouro || 0) < po && typeof sugerirOuro === 'function') return sugerirOuro(po);
    const pr = po ? `${po} ${tr('Rubi')}` : fmtMt(lojaOnlineTel(T.precos[t]));
    if (!await perguntar(`${tr('Comprar o telemóvel')} ${TIERS[t][0]} (${pr})? ${tr('Passas a usá-lo já.')}${po ? ' ' + tr('Não se pode vender.') : ''}`)) return;
    if (await acao(po ? 'tel_comprar' : 'tel_comprar_online', { p_tier: t })) await depois();
  });
  body.querySelectorAll('[data-tusar]').forEach(b => b.onclick = async () => { if (await acao('tel_usar', { p_i: +b.dataset.tusar })) await depois(); });
  body.querySelectorAll('[data-tvender]').forEach(b => b.onclick = async () => {
    if (!await perguntar(`${tr('Vender o telemóvel')} ${b.dataset.tnome} ${tr('por')} ${fmtMt(+b.dataset.tval)}?`)) return;
    if (await acao('tel_vender', { p_i: +b.dataset.tvender })) await depois();
  });
  body.querySelector('#tReparar')?.addEventListener('click', async () => { if (await acao('tel_reparar')) await depois(); });
}
async function renderTelemoveis(body, T0, volta) {
  const T = T0 || await telCarregar(true); if (!T) { body.innerHTML = `<div class="empty">${esc(tr('Esta parte ainda está a ser instalada no servidor. Tenta mais tarde!'))}</div>`; return; }
  if (!volta) return renderTelemoveisApp(body, T);   // na app: só os teus telemóveis; melhorias e preço de loja só nas lojas
  const info = { budget: 'Fundo limitado, botões físicos.', okay: 'Mais fundos e cores de destaque.', good: 'Forma dos ícones e toques à escolha.', flagship: 'Tudo, e podes esconder o relógio.', imperial: 'Preto e ouro: só se compra com Rubi e não se vende.' };
  const G = T.guardados || [], tem = new Set([T.tier, ...G.map(g => g.tier)]);
  const partido = e => e > 0 ? ' · 💥 ' + esc(tr(['', 'rachadela', 'ecrã partido', 'ecrã destruído'][e])) : '';
  const comprar = TIER_ORDEM.filter(t => !tem.has(t));
  const meus = T.melhorias || [], naLoja = (T.lojas || []).includes(T.bairro), TODAS = [...MELHORIAS, ...PROTECOES];
  const linhaMel = ([id, ic, nome, desc, req]) => { const ja = meus.includes(id);
    return `<div class="row ${ja ? 'mine' : ''}"><span class="e">${ic}</span><div class="t"><b>${esc(tr(nome))}</b><small>${esc(tr(desc))}</small></div>${ja ? `<small>✅ ${esc(tr('instalada'))}</small>` : req && !meus.includes(req) ? `<small>🔒 ${esc(tr('precisa do nível anterior'))}</small>` : naLoja ? `<button class="btn sm" data-tmel="${id}">${fmtMt(T.melhorias_precos[id])}</button>` : `<small>🔒 ${esc(tr('só nas lojas'))}</small>`}</div>`; };
  const cat = LOJA_CATS.some(c => c[0] === _lojaTelCat) ? _lojaTelCat : 'telemoveis';
  const chips = LOJA_CATS.map(([id, ic, nome]) => { const g = LOJA_GRUPO[id], n = g ? g.filter(x => meus.includes(x)).length : 0;
    return `<button type="button" class="btn sm ${id === cat ? '' : 'ghost'}" data-lcat="${id}">${icone(ic, 14)} ${esc(tr(nome))}${g ? ` <small>${n}/${g.length}</small>` : ''}</button>`; }).join('');
  let corpo;
  if (cat === 'telemoveis') {
    corpo = `<p class="m">${esc(tr('Os telemóveis só mudam o aspeto e a personalização: apps e velocidade são iguais. Compra um novo para o usares já; o antigo fica guardado e podes voltar a usá-lo ou vendê-lo.'))}</p>
  <div class="sub2">📱 ${esc(tr('O que estás a usar'))}</div><div class="list"><div class="row mine"><span class="e">${TIERS[T.tier][1]}</span><div class="t"><b>${esc(TIERS[T.tier][0])} · ${esc(tr('o teu'))}</b><small>${esc(tr(info[T.tier]))}${partido(T.ecra)}</small></div>${T.ecra > 0 ? `<button class="btn sm" id="tReparar">🔧 ${fmtMt(T.reparo[T.ecra])}</button>` : ''}</div></div>
  ${G.length ? `<div class="sub2">🎒 ${esc(tr('Guardados'))}</div><div class="list">${G.map(g => `<div class="row"><span class="e">${TIERS[g.tier][1]}</span><div class="t"><b>${esc(TIERS[g.tier][0])}</b><small>${esc(tr(info[g.tier]))}${partido(g.ecra)}</small></div><button class="btn sm" data-tusar="${g.i}">${esc(tr('Usar'))}</button>${g.vendavel === false ? `<small>🔒 ${esc(tr('não se vende'))}</small>` : `<button class="btn sm ghost" data-tvender="${g.i}" data-tval="${g.venda}" data-tnome="${esc(TIERS[g.tier][0])}">${esc(tr('Vender'))} ${fmtMt(g.venda)}</button>`}</div>`).join('')}</div>` : ''}
  ${comprar.length ? `<div class="sub2">🛒 ${esc(tr('Comprar'))}</div><div class="list">${comprar.map(t => `<div class="row"><span class="e">${TIERS[t][1]}</span><div class="t"><b>${esc(TIERS[t][0])}</b><small>${esc(tr(info[t]))}</small></div><button class="btn sm ghost" data-tprever="${t}">${icone('olho', 14)} ${esc(tr('Pré-ver'))}</button> <button class="btn sm" data-tcomprar="${t}">${T.precos_ouro?.[t] ? '💎 ' + T.precos_ouro[t] + ' ' + esc(tr('Rubi')) : fmtMt(T.precos[t])}</button></div>`).join('')}</div>` : ''}`;
  } else {
    const itens = LOJA_GRUPO[cat].map(id => TODAS.find(x => x[0] === id)).filter(Boolean);
    corpo = `<p class="m">${esc(tr(LOJA_NOTA[cat]))} ${esc(tr('Ficam contigo, mesmo que mudes de telemóvel. Compram-se nas lojas de telemóveis do mapa.'))}</p>
  <div class="list">${itens.map(linhaMel).join('')}</div>
  ${cat === 'protecao' && T.ecra > 0 ? `<div class="sub2">💥 ${esc(tr('Ecrã partido'))}</div><div class="list"><div class="row"><span class="e">🔧</span><div class="t"><b>${esc(tr('Arranjar o ecrã'))}</b><small>${esc(tr('Só estraga o aspeto, mas desvaloriza o telemóvel se o venderes.'))}${partido(T.ecra)}</small></div><button class="btn sm" id="tReparar">${fmtMt(T.reparo[T.ecra])}</button></div></div>` : ''}`;
  }
  body.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">${chips}</div>${corpo}`;
  const depois = async () => { await telCarregar(true); aplicarCascaTel(); renderTelemoveis(body, null, volta); };
  body.querySelectorAll('[data-lcat]').forEach(b => b.onclick = () => { _lojaTelCat = b.dataset.lcat; renderTelemoveis(body, T, volta); body.scrollTop = 0; });
  body.querySelectorAll('[data-tprever]').forEach(b => b.onclick = () => preverTelemovel(b.dataset.tprever, volta));
  body.querySelectorAll('[data-tcomprar]').forEach(b => b.onclick = async () => {
    const po = T.precos_ouro?.[b.dataset.tcomprar];
    if (po && (J.ouro || 0) < po && typeof sugerirOuro === 'function') return sugerirOuro(po);
    if (!await perguntar(`${tr('Comprar o telemóvel')} ${TIERS[b.dataset.tcomprar][0]} (${po ? po + ' ' + tr('Rubi') : fmtMt(T.precos[b.dataset.tcomprar])})? ${tr('Passas a usá-lo já.')}${po ? ' ' + tr('Não se pode vender.') : ''}`)) return;
    if (await acao('tel_comprar', { p_tier: b.dataset.tcomprar })) await depois();
  });
  body.querySelectorAll('[data-tmel]').forEach(b => b.onclick = async () => {
    const m = TODAS.find(x => x[0] === b.dataset.tmel);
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
  const [f, v] = await Promise.all([sb.from('fofocas').select('id,texto,bairro,criado_em').order('criado_em', { ascending: false }).limit(40), sb.from('mbilu_posts').select('*').eq('viral', true).order('criado_em', { ascending: false }).limit(3)]);
  if (f.error) { body.innerHTML = `<div class="empty">${esc(tr('Esta parte ainda está a ser instalada no servidor. Tenta mais tarde!'))}</div>`; return; }
  const corpo = t => t.replace(/^\p{Extended_Pictographic}️?\s*/u, ''), lista = f.data || [], virais = v.data || [];
  body.innerHTML = `<p class="m">${esc(tr('Mexericos dos bairros: o que as pessoas andam a fazer, pelo nome de utilizador.'))}</p>`
    + (virais.length ? `<div class="ui2-rot">${esc(tr('Viral no Mbilu'))}</div><div class="list">${virais.map(p => `<div class="row"><span class="lj-ic">${icone('fogo', 20)}</span><div class="t"><b>"${esc(p.texto.slice(0, 70))}"</b><small>${esc(p.nome)} · ${fmtN(gostosDe(p))} ${esc(tr('gostos'))}</small></div></div>`).join('')}</div>` : '')
    + (lista.length ? `<div class="ui2-rot">${esc(tr('Últimas'))}</div><div class="list">${lista.map(n => `<div class="row"><span class="lj-ic">${icone('mensagens', 20)}</span><div class="t"><b>${esc(corpo(n.texto))}</b><small>${esc(bairro(n.bairro)?.nome || 'Maputo')} · ${esc(tr('há'))} ${esc(tempoRel(n.criado_em))}</small></div></div>`).join('')}</div>`
      : `<div class="empty lj-vazio"><span class="lj-ic grande">${icone('mensagens', 30)}</span><b>${esc(tr('Ainda não há mexericos'))}</b><small>${esc(tr('Vai viver a cidade!'))}</small></div>`);
}
async function renderEleicoesJornal(body) {
  if (!body) return;
  body.innerHTML = `<div class="empty">${esc(tr('A carregar…'))}</div>`;
  await carregarGoverno();
  const { data: el } = await sb.from('eleicoes').select('id,municipio,fecha_em,resolvida,npc_nome,npc_votos').eq('resolvida', false).order('fecha_em');
  const ids = (el || []).map(e => e.id);
  const { data: cs } = ids.length ? await sb.from('candidatos').select('eleicao_id,nome,votos,campanha,lema').in('eleicao_id', ids) : { data: [] };
  const ms = typeof municipios !== 'undefined' ? municipios : [];
  const meu = typeof munDe === 'function' && typeof residencia === 'function' ? munDe(residencia())?.id : null;
  const ord = [...(el || [])].sort((a, z) => (z.municipio === meu) - (a.municipio === meu));
  const secoes = ord.map(e => {
    const m = ms.find(x => x.id === e.municipio), lista = [{ nome: e.npc_nome, votos: e.npc_votos, campanha: 0, npc: true }, ...(cs || []).filter(c => c.eleicao_id === e.id)].sort((a, z) => (z.votos * 150 + z.campanha) - (a.votos * 150 + a.campanha));
    const dia = new Date(e.fecha_em).toLocaleDateString('pt-PT', { weekday: 'long', timeZone: 'Africa/Maputo' });
    return `<div class="ui2-rot">${esc(m?.nome || e.municipio)}${e.municipio === meu ? ` <span class="ou-tag jn-teu">${esc(tr('O teu'))}</span>` : ''} · ${esc(tr('fecha'))} ${esc(dia)}</div><div class="list">${lista.map((c, i) => `<div class="row">${ui2Av({ nome: c.nome })}<div class="t"><b>${esc(c.nome)}${i === 0 ? ` <span class="ou-tag">${esc(tr('Na frente'))}</span>` : ''}</b><small>${c.votos} ${esc(tr('votos'))}${c.campanha ? ` · ${icone('megafone', 12)} ${c.campanha}` : ''}${c.npc ? ' · ' + esc(tr('candidato do partido')) : ''}</small></div></div>`).join('')}</div>`;
  }).join('');
  const com = ms.filter(m => m.admin_nome), sem = ms.length - com.length;
  const admins = ms.length ? `<div class="ui2-rot">${esc(tr('Quem governa agora'))}</div>${com.length ? `<div class="list">${com.map(m => `<div class="row"><span class="lj-ic">${icone('casa', 20)}</span><div class="t"><b>${esc(m.nome)}</b><small>${esc(m.admin_nome)}</small></div></div>`).join('')}</div>` : ''}${sem ? `<p class="m">${esc(tr('Sem administrador em {0} municípios.').replace('{0}', sem))}</p>` : ''}` : '';
  body.innerHTML = (secoes || `<div class="empty lj-vazio"><span class="lj-ic grande">${icone('governo', 30)}</span><b>${esc(tr('Sem eleições abertas'))}</b><small>${esc(tr('Volta cá em breve.'))}</small></div>`) + admins + `<button class="btn full" id="jVotar" style="margin-top:10px">${esc(tr('Ir votar'))}</button>`;
  body.querySelector('#jVotar').onclick = () => abrirTelemovel('eleicoes');
}
