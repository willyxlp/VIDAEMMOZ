/* ============================================================
   ACONTECIMENTOS ALEATÓRIOS (Moçambique)
   Polícia de trânsito a pedir gasosa, cobradores de chapa, fiscais,
   cortes da EDM, marrabenta na rua… O servidor sorteia e resolve
   (evento_sortear / evento_resolver); aqui só se mostra a escolha.
   ============================================================ */
const eventoAberto = () => !!document.querySelector('[data-ev]');
async function sortearEvento(ctx, meio) {
  if (!J || preso() || eventoAberto() || (typeof emJogoAgora === 'function' && emJogoAgora())) return;
  if (document.querySelector('.veil, .pergunta, .tel-modal')) return;
  const { data, error } = await sb.rpc('evento_sortear', { p_contexto: ctx, p_meio: meio || null });
  if (error || !data?.evento || eventoAberto() || document.querySelector('.veil, .pergunta, .tel-modal')) return;
  mostrarEvento(data.evento);
}
function mostrarEvento(ev) {
  const el = sheet(`<div style="font-size:44px;text-align:center">${esc(ev.e || '❗')}</div>
    <h3 style="text-align:center;margin:4px 0">${esc(tr(ev.titulo))}</h3>
    <p class="m" style="text-align:center">${esc(tr(ev.texto))}</p>
    <div class="list">${(ev.opcoes || []).map(o => `<div class="row"><div class="t"><b>${esc(tr(o.t))}</b>${o.d ? `<small>${esc(tr(o.d))}</small>` : ''}</div><button class="btn sm" data-ev="${esc(o.k)}">${esc(tr('Escolher'))}</button></div>`).join('')}</div>`);
  el.querySelectorAll('[data-ev]').forEach(b => b.onclick = async () => {
    const todos = el.querySelectorAll('[data-ev]'); todos.forEach(x => x.disabled = true);
    const r = await acao('evento_resolver', { p_opcao: b.dataset.ev });
    if (r) fecharSheets(); else todos.forEach(x => x.disabled = false);
  });
}
// de vez em quando, a andar pelo bairro, acontece alguma coisa (com luz cortada, o corte da EDM tem prioridade)
setInterval(() => {
  if (!J || document.hidden || typeof cena === 'undefined' || cena?.tipo !== 'bairro') return;
  if (typeof municipios !== 'undefined' && !municipios.length && typeof carregarGoverno === 'function') { carregarGoverno(); return; }
  sortearEvento(typeof semLuzAqui === 'function' && semLuzAqui() ? 'apagao' : 'rua');
}, 150 * 1000);
