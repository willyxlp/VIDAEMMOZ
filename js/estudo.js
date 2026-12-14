/**
 * @file ESTUDO — a app/painel 🎓: licenciaturas, mestrados, exames e cursos curtos.
 * Mostra o que o servidor devolve (univ_painel e funções ligadas) e envia as escolhas; não calcula notas nem prazos.
 * Exporta: estudoPainel(el, opts). Usa: sb, acao(), esc(), tr(), fmtMt() (jogo.js).
 */
/* ---------- 🎓 Estudo: licenciaturas, mestrados, exames, cursos curtos (servidor: univ_painel & co) ---------- */
let estArea = 'todas';
const GRAU_NOME = { licenciatura: 'Licenciatura', mestrado: 'Mestrado' };
const PERICIA_NOME = { ingles: 'Inglês', informatica: 'Informática', lideranca: 'Liderança', carta: 'Carta de condução', cozinha: 'Cozinha', vendas: 'Vendas', conducao: 'Condução', contabilidade: 'Contabilidade' };
async function estudoPainel(el, opts = {}) {
  if (!el) return;
  el.innerHTML = `<p class="m">${esc(tr('A carregar…'))}</p>`;
  const [{ data: P, error }, { data: BOL }] = await Promise.all([sb.rpc('univ_painel'), opts.univ ? { data: [] } : sb.rpc('univ_boletim')]);
  if (error || !P) { el.innerHTML = `<p class="m">${esc(tr('Esta parte ainda está a ser instalada no servidor. Tenta mais tarde!'))}</p>`; return; }
  const depois = () => estudoPainel(el, opts);
  const ativa = P.ativa, filtro = opts.univ || null;
  const tem = (curso, grau) => (P.diplomas || []).some(d => d.curso === curso && (grau === 'mestrado' ? d.grau === 'mestrado' : true));
  const mediaDe = curso => ((P.diplomas || []).find(d => d.curso === curso && d.grau === 'licenciatura') || {}).nota;
  const ic = (emoji, t = 18) => icone(icDoEmoji(emoji || '') || 'livro', t);
  const emojiCurso = cid => ((P.cursos || []).find(c => c.curso === cid) || {}).emoji;
  const bar = (v, max, cor) => `<i class="gv-bar"><u style="width:${Math.max(3, Math.min(100, max ? v / max * 100 : 0))}%;background:${cor || '#2dd4bf'}"></u></i>`;
  const prog = (nome, v, max, txt) => `<div class="es-prog"><div class="lbl"><span>${esc(nome)}</span><b>${txt ?? `${v}/${max}`}</b></div>${bar(v, max)}</div>`;
  let h = `<div class="sec es-topo"><h4>${icone('capelo', 18)} ${esc(tr('Estudo'))} ${J.estudo}/12</h4><span class="ou-tag">${esc(tr('hoje {0}/{1}').replace('{0}', P.hoje).replace('{1}', P.limite))}</span></div>`;
  if (ativa) {
    const u = UNIVS[ativa.univ] || {}, ch = ativa.chance_exame, corCh = ch >= 70 ? 'var(--green)' : ch >= 40 ? 'var(--gold)' : 'var(--red)';
    h += `<div class="es-ativa"><div class="es-cab"><span class="lj-ic grande">${ic(emojiCurso(ativa.curso), 26)}</span><div class="t"><b>${esc(ativa.nome || ativa.curso)} · ${esc(GRAU_NOME[ativa.grau] || ativa.grau)}</b><small>${esc(u.nome || ativa.univ)} · ${icone('pin', 12)} ${esc(bairro(ativa.cfg.bairro)?.nome || '')}</small></div></div>
      <div class="es-tags"><span class="ou-tag" style="color:${corCh}">${icone('ok', 12)} ${esc(tr('Chance de passar'))}: ${ch}%</span><span class="ou-tag">+${ativa.bonus_confianca} ${esc(tr('pontos no exame'))}</span>${ativa.media != null ? `<span class="ou-tag">${esc(tr('Média'))} ${ativa.media}</span>` : ''}${ativa.bolsa ? `<span class="ou-tag" style="color:var(--gold)">${esc(tr('Bolsa −50%'))}</span>` : ''}${ativa.reprovacoes ? `<span class="ou-tag" style="color:var(--red)">${esc(tr('Reprovações'))} ${ativa.reprovacoes}</span>` : ''}</div>
      ${prog(tr('Semestre'), ativa.semestre + 1, ativa.total_semestres)}${prog(tr('Aulas'), ativa.aulas, 3)}${prog(tr('Confiança'), ativa.confianca, 100, ativa.confianca + '%')}${prog(tr('Estudo em casa hoje'), ativa.estudos_hoje, 4)}
      <small class="m">${esc(tr('Aula'))} ${fmtMt(ativa.custo_aula)} (${esc(tr('à distância'))} −25%)</small>
      <div class="es-btns">
        <button class="btn sm" data-eaula="0" ${ativa.aulas >= 3 ? 'disabled' : ''}>${icone('livro', 16)} ${esc(tr('Aula presencial'))}</button>
        <button class="btn sm ghost" data-eaula="1" ${ativa.aulas >= 3 || P.sem_luz ? 'disabled' : ''}>${icone('laptop', 16)} ${esc(tr(P.sem_luz ? 'Sem luz' : 'À distância'))}</button>
        <button class="btn sm ghost" data-eestudar ${ativa.confianca >= 100 || ativa.estudos_hoje >= 4 ? 'disabled' : ''}>${icone('documento', 16)} ${esc(tr('Estudar em casa'))} ${ativa.estudos_hoje}/4</button>
        <button class="btn sm es-exame" data-eexame ${ativa.aulas < 3 ? 'disabled' : ''}>${icone('ok', 16)} ${esc(tr('Exame'))} · 60 MT</button>
      </div>
      <details class="es-dica"><summary>${esc(tr('Como subir a chance de passar'))}</summary><p class="m">${esc(tr('A chance sobe com estudo em casa, descanso, barriga cheia e pouco stress. Cursos difíceis (Medicina, Direito, Engenharia) e mestrados são mais duros.'))}</p></details>
      <button class="es-desistir" data-edesistir>${esc(tr('Desistir do curso'))}</button></div>`;
  }
  const bolAtivos = (BOL || []).filter(m => m.estado === 'ativa' || m.estado === 'concluida'), bolVelhos = (BOL || []).filter(m => m.estado !== 'ativa' && m.estado !== 'concluida');
  const bolLinha = m => `<div class="row es-bol ${m.estado === 'ativa' ? 'mine' : ''}"><span class="lj-ic">${ic(emojiCurso(m.curso), 18)}</span><div class="t"><b>${esc(m.nome || CURSOS[m.curso] || m.curso)} · ${esc(GRAU_NOME[m.grau] || m.grau)}</b>
      <small>${esc((UNIVS[m.univ] || {}).nome || m.univ)}</small>
      <div class="es-tags"><span class="ou-tag" style="color:${m.estado === 'concluida' ? 'var(--green)' : m.estado === 'ativa' ? '#2dd4bf' : 'var(--muted)'}">${esc(m.estado === 'concluida' ? tr('Concluído') : m.estado === 'desistiu' ? tr('Desistiu') : m.estado === 'ativa' ? tr('A decorrer') : tr('Arquivada'))}</span><span class="ou-tag">${esc(tr('Média'))} ${m.media ?? '—'}</span>${m.reprovacoes ? `<span class="ou-tag" style="color:var(--red)">${esc(tr('Reprovações'))} ${m.reprovacoes}</span>` : ''}</div>
      <small>${(m.historico || []).length ? m.historico.map(x => `<span style="color:${x.passou ? (x.nota >= 15 ? 'var(--gold)' : 'var(--green)') : 'var(--red)'}">S${x.sem}: ${x.nota}${x.passou ? '' : ' ✗'}</span>`).join(' · ') : esc(tr('Ainda sem exames'))}</small></div></div>`;
  if (bolAtivos.length || bolVelhos.length) {
    h += `<div class="sec"><h4>${icone('documento', 18)} ${esc(tr('Boletim de notas'))}</h4></div>`;
    if (bolAtivos.length) h += `<div class="list">${bolAtivos.map(bolLinha).join('')}</div>`;
    if (bolVelhos.length) h += `<details class="ui2-como es-hist"><summary>${icone('relogio', 18)}<span>${esc(tr('Histórico'))} (${bolVelhos.length})</span><b aria-hidden="true">›</b></summary><div class="list" style="padding:0 12px 12px">${bolVelhos.map(bolLinha).join('')}</div></details>`;
  }
  if ((P.diplomas || []).length) {
    h += `<div class="sec"><h4>${icone('estrela', 18)} ${esc(tr('Diplomas'))}</h4></div><div class="es-dips">${P.diplomas.map(d => `<div class="es-dip-c" title="${esc((UNIVS[d.univ] || {}).nome || d.univ)}"><span class="lj-ic">${ic(emojiCurso(d.curso), 16)}</span><b>${esc(CURSOS[d.curso] || d.curso)}</b><small>${esc(GRAU_NOME[d.grau] || d.grau)} · ${d.nota}/20</small></div>`).join('')}</div>`;
  }
  const per = Object.entries(P.pericias || {}).filter(([, v]) => v > 0);
  if (per.length) h += `<div class="chips" style="margin:6px 0">${per.map(([k, v]) => `<span class="chip">${icone('estrela', 13)} ${esc(PERICIA_NOME[k] || k)} ${k === 'carta' ? '✔' : Number(v).toFixed(1)}</span>`).join('')}</div>`;
  const AREAS = { saude: ['medicina', 'enfermagem'], direito: ['direito'], negocios: ['gestao', 'economia', 'financas', 'contabilidade', 'turismo', 'gastronomia'], tecnologia: ['engenharia', 'informatica', 'petroleo', 'arquitetura'] };
  const areaDe = cid => Object.entries(AREAS).find(([, l]) => l.includes(cid))?.[0] || 'outros';
  if (!filtro) h += `<div class="sec"><h4>${icone('capelo', 18)} ${esc(tr('Faculdades'))}</h4></div>` + ui2Chips([['todas', 'Todas'], ['saude', 'Saúde'], ['direito', 'Direito'], ['negocios', 'Negócios'], ['tecnologia', 'Tecnologia'], ['outros', 'Outros']], estArea, 'ea');
  const unis = Object.keys(UNIVS).filter(id => !filtro || id === filtro);
  for (const id of unis) {
    const u = UNIVS[id], publica = ['uem', 'upe', 'isaf'].includes(id);
    const cs = (P.cursos || []).filter(c => c.univ === id && (filtro || estArea === 'todas' || areaDe(c.curso) === estArea));
    if (!cs.length) continue;
    let linhas = '';
    for (const c of cs) {
      const adm = (P.admissoes || {})[id + ':' + c.curso], admOk = adm && adm.passou && adm.ate && new Date(adm.ate) > new Date();
      const lic = tem(c.curso), mest = tem(c.curso, 'mestrado'), vagasL = c.vagas - c.ocupadas, vagasM = Math.max(1, Math.ceil(c.vagas / 2)) - c.ocupadas_m;
      let btns = '';
      if (!ativa) {
        if (!lic) {
          if (publica && !admOk) btns += `<button class="btn sm ghost" data-eadm="${id}|${c.curso}">${icone('documento', 14)} ${esc(tr('Exame de admissão'))} · 200 MT</button>`;
          else btns += `<button class="btn sm" data-emat="${id}|${c.curso}|licenciatura" ${vagasL <= 0 ? 'disabled' : ''}>${esc(tr('Matricular'))}</button>`;
        } else if (c.mestrado && !mest && (mediaDe(c.curso) || 0) >= 12) btns += `<button class="btn sm" data-emat="${id}|${c.curso}|mestrado" ${vagasM <= 0 ? 'disabled' : ''}>${esc(tr('Mestrado'))}</button>`;
      }
      linhas += `<div class="row es-curso ${lic ? 'mine' : ''}"><span class="lj-ic">${ic(c.emoji, 18)}</span><div class="t"><b>${esc(c.nome)}</b>
        <div class="es-tags"><span class="ou-tag">${c.semestres} ${esc(tr('semestres'))}</span>${publica ? `<span class="ou-tag">${esc(tr('exame mín.'))} ${c.exame_min}</span>` : ''}${c.mestrado ? `<span class="ou-tag" style="color:#c08cff">${esc(tr('tem mestrado'))}</span>` : ''}${lic ? `<span class="ou-tag" style="color:var(--green)">${icone('ok', 11)} ${esc(tr('Licenciado'))}</span>` : ''}${mest ? `<span class="ou-tag" style="color:var(--gold)">${esc(tr('Mestre'))}</span>` : ''}${admOk ? `<span class="ou-tag" style="color:var(--green)">${esc(tr('admitido'))}</span>` : adm && adm.dia ? `<span class="ou-tag">${esc(tr('última nota'))} ${adm.nota}</span>` : ''}</div>
        <div class="es-vagas">${bar(Math.max(0, vagasL), c.vagas, vagasL <= 0 ? 'var(--red)' : '#2dd4bf')}<small>${esc(tr('vagas'))} ${Math.max(0, vagasL)}/${c.vagas}</small></div></div>${btns}</div>`;
    }
    h += `<details class="es-uni" ${filtro || estArea !== 'todas' ? 'open' : ''}><summary><span class="lj-ic">${icone('capelo', 18)}</span><span class="es-un"><strong>${esc(u.nome)}</strong><small>${publica ? esc(tr('Pública')) : esc(tr('Privada'))} · ${icone('pin', 11)} ${esc(bairro(u.bairro)?.nome || '')} · ${cs.length} ${esc(tr('cursos'))}</small></span><b aria-hidden="true">›</b></summary><div class="list" style="padding:0 12px 12px">${linhas}</div></details>`;
  }
  if (!filtro && (P.curtos || []).length) {
    h += `<div class="sec"><h4>${icone('estrela', 18)} ${esc(tr('Cursos curtos'))}</h4></div><p class="m" style="margin:0 0 10px">${esc(tr('Aulas rápidas que dão uma perícia. A perícia melhora empregos e entrevistas.'))}</p><div class="es-curtos">${P.curtos.map(c => {
      const lic = c.pericia === 'carta';
      return `<div class="es-curto"><div class="es-curto-cab"><span class="lj-ic">${ic(c.emoji, 20)}</span><div class="t"><b>${esc(c.nome)}</b><small>${esc(tr('Perícia'))}: ${esc(PERICIA_NOME[c.pericia] || c.pericia)}</small></div>${lic ? `<span class="ou-tag">${esc(tr('Licença'))}</span>` : `<span class="es-pips" title="${esc(tr('nível'))} ${c.nivel}/3">${[1, 2, 3].map(n => `<i class="${n <= c.nivel ? 'on' : ''}"></i>`).join('')}</span>`}</div>
        <div class="es-vagas">${bar(c.feitas, c.aulas, '#fb923c')}<small>${c.feitas}/${c.aulas} ${esc(tr('aulas'))}</small></div>
        <div class="es-curto-pe"><span class="ou-tag">${fmtMt(c.custo_aula)}/${esc(tr('aula'))}</span><span class="ou-tag">${icone('pin', 11)} ${esc(bairro(c.bairro)?.nome || '')}</span></div>
        <div class="es-btns"><button class="btn sm" data-ecurto="${c.id}|0">${icone('pin', 15)} ${esc(tr('Ir à aula'))}</button>${c.online ? `<button class="btn sm ghost" data-ecurto="${c.id}|1" ${P.sem_luz ? 'disabled' : ''}>${icone('laptop', 15)} ${esc(tr(P.sem_luz ? 'Sem luz' : 'Online'))}</button>` : ''}</div></div>`; }).join('')}</div>`;
  }
  el.innerHTML = h;
  const faz = async (fn, args) => { const r = await acao(fn, args); if (r) depois(); };
  el.querySelectorAll('[data-ea]').forEach(b => b.onclick = () => { estArea = b.dataset.ea; depois(); });
  el.querySelectorAll('[data-eaula]').forEach(b => b.onclick = () => faz('univ_aula', { p_online: b.dataset.eaula === '1' }));
  el.querySelectorAll('[data-eestudar]').forEach(b => b.onclick = () => faz('univ_estudar'));
  el.querySelectorAll('[data-eexame]').forEach(b => b.onclick = () => faz('univ_exame'));
  el.querySelectorAll('[data-edesistir]').forEach(b => b.onclick = async () => { if (await perguntar(tr('Desistir do curso? Os semestres feitos ficam guardados.'))) faz('univ_desistir'); });
  el.querySelectorAll('[data-eadm]').forEach(b => b.onclick = () => { const [u, c] = b.dataset.eadm.split('|'); faz('univ_admissao', { p_univ: u, p_curso: c }); });
  el.querySelectorAll('[data-emat]').forEach(b => b.onclick = () => { const [u, c, g] = b.dataset.emat.split('|'); faz('univ_matricular_curso', { p_univ: u, p_curso: c, p_grau: g }); });
  el.querySelectorAll('[data-ecurto]').forEach(b => b.onclick = () => { const [c, o] = b.dataset.ecurto.split('|'); faz('curso_curto', { p_id: c, p_online: o === '1' }); });
}
