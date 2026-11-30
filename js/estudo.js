/* ---------- 🎓 Estudo: licenciaturas, mestrados, exames, cursos curtos (servidor: univ_painel & co) ---------- */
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
  let h = `<div class="sec"><h4>🎓 ${esc(tr('Estudo'))} ${J.estudo}/12</h4><span>${esc(tr('hoje {0}/{1}').replace('{0}', P.hoje).replace('{1}', P.limite))}</span></div>`;
  if (ativa) {
    const u = UNIVS[ativa.univ] || {};
    h += `<div class="list"><div class="row mine"><div class="t"><b>${esc(ativa.nome || ativa.curso)} · ${esc(GRAU_NOME[ativa.grau] || ativa.grau)}</b>
      <small>${esc(u.nome || ativa.univ)} · ${esc(tr('Semestre'))} ${ativa.semestre + 1}/${ativa.total_semestres} · ${esc(tr('Aulas'))} ${ativa.aulas}/3${ativa.media != null ? ' · ' + esc(tr('Média')) + ' ' + ativa.media : ''}${ativa.bolsa ? ' · 🏅 ' + esc(tr('Bolsa −50%')) : ''}${ativa.reprovacoes ? ' · ' + esc(tr('Reprovações')) + ' ' + ativa.reprovacoes : ''}</small>
      <div class="lbl"><span>🧠 ${esc(tr('Confiança'))} ${ativa.confianca}% · +${ativa.bonus_confianca} ${esc(tr('pontos no exame'))}</span><span class="price">${esc(tr('Chance de passar'))}: ${ativa.chance_exame}%</span></div><div class="meter"><u style="left:0;width:${ativa.confianca}%;background:var(--green)"></u></div>
      <small>${esc(tr('A chance sobe com estudo em casa, descanso, barriga cheia e pouco stress. Cursos difíceis (Medicina, Direito, Engenharia) e mestrados são mais duros.'))}</small>
      <small>📍 ${esc(bairro(ativa.cfg.bairro)?.nome || '')} · ${esc(tr('Aula'))} ${fmtMt(ativa.custo_aula)} (${esc(tr('à distância'))} −25%)</small></div></div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin:6px 0">
      <button class="btn sm" data-eaula="0" ${ativa.aulas >= 3 ? 'disabled' : ''}>📚 ${esc(tr('Aula presencial'))}</button>
      <button class="btn sm ghost" data-eaula="1" ${ativa.aulas >= 3 || P.sem_luz ? 'disabled' : ''}>💻 ${esc(tr(P.sem_luz ? 'Sem luz' : 'À distância'))}</button>
      <button class="btn sm ghost" data-eestudar ${ativa.confianca >= 100 || ativa.estudos_hoje >= 4 ? 'disabled' : ''}>📖 ${esc(tr('Estudar em casa'))} ${ativa.estudos_hoje}/4</button>
      <button class="btn sm" data-eexame ${ativa.aulas < 3 ? 'disabled' : ''}>📝 ${esc(tr('Exame'))} · 60 MT</button>
      <button class="btn sm red" data-edesistir>${esc(tr('Desistir'))}</button></div></div>`;
  }
  if ((BOL || []).length) {
    h += `<div class="sec"><h4>📋 ${esc(tr('Boletim de notas'))}</h4></div><div class="list">${BOL.map(m => `<div class="row ${m.estado === 'ativa' ? 'mine' : ''}"><div class="t"><b>${esc(m.nome || CURSOS[m.curso] || m.curso)} · ${esc(GRAU_NOME[m.grau] || m.grau)}</b>
      <small>${esc((UNIVS[m.univ] || {}).nome || m.univ)} · ${m.estado === 'concluida' ? '🎓 ' + esc(tr('Concluído')) : m.estado === 'desistiu' ? esc(tr('Desistiu')) : esc(tr('A decorrer'))} · ${esc(tr('Média'))} ${m.media ?? '—'}${m.reprovacoes ? ' · ' + esc(tr('Reprovações')) + ' ' + m.reprovacoes : ''}</small>
      <small>${(m.historico || []).length ? m.historico.map(x => `<span style="color:${x.passou ? (x.nota >= 15 ? 'var(--gold)' : 'var(--green)') : 'var(--red)'}">S${x.sem}: ${x.nota}${x.passou ? '' : ' ✗'}</span>`).join(' · ') : esc(tr('Ainda sem exames'))}</small></div></div>`).join('')}</div>`;
  }
  if ((P.diplomas || []).length) {
    h += `<div class="sec"><h4>📜 ${esc(tr('Diplomas'))}</h4></div><div class="list">${P.diplomas.map(d => `<div class="row"><div class="t"><b>${esc(GRAU_NOME[d.grau] || d.grau)} · ${esc(CURSOS[d.curso] || d.curso)}</b><small>${esc((UNIVS[d.univ] || {}).nome || d.univ)} · ${esc(tr('Média'))} ${d.nota}/20</small></div></div>`).join('')}</div>`;
  }
  const per = Object.entries(P.pericias || {}).filter(([, v]) => v > 0);
  if (per.length) h += `<div class="chips" style="margin:6px 0">${per.map(([k, v]) => `<span class="chip">⭐ ${esc(PERICIA_NOME[k] || k)} ${k === 'carta' ? '✔' : Number(v).toFixed(1)}</span>`).join('')}</div>`;
  const unis = Object.keys(UNIVS).filter(id => !filtro || id === filtro);
  for (const id of unis) {
    const u = UNIVS[id], cs = (P.cursos || []).filter(c => c.univ === id), publica = ['uem', 'upe', 'isaf'].includes(id);
    h += `<div class="sec"><h4>${esc(u.nome)}</h4><span>${publica ? esc(tr('Pública')) : esc(tr('Privada'))} · 📍 ${esc(bairro(u.bairro)?.nome || '')}</span></div><div class="list">`;
    for (const c of cs) {
      const adm = (P.admissoes || {})[id + ':' + c.curso], admOk = adm && adm.passou && adm.ate && new Date(adm.ate) > new Date();
      const lic = tem(c.curso), mest = tem(c.curso, 'mestrado'), vagasL = c.vagas - c.ocupadas, vagasM = Math.max(1, Math.ceil(c.vagas / 2)) - c.ocupadas_m;
      let btns = '';
      if (!ativa) {
        if (!lic) {
          if (publica && !admOk) btns += `<button class="btn sm ghost" data-eadm="${id}|${c.curso}">📝 ${esc(tr('Exame de admissão'))} · 200 MT</button>`;
          else btns += `<button class="btn sm" data-emat="${id}|${c.curso}|licenciatura" ${vagasL <= 0 ? 'disabled' : ''}>${esc(tr('Matricular'))}</button>`;
        } else if (c.mestrado && !mest && (mediaDe(c.curso) || 0) >= 12) btns += `<button class="btn sm" data-emat="${id}|${c.curso}|mestrado" ${vagasM <= 0 ? 'disabled' : ''}>${esc(tr('Mestrado'))}</button>`;
      }
      h += `<div class="row ${lic ? 'mine' : ''}"><div class="t"><b>${c.emoji || ''} ${esc(c.nome)}${lic ? ' ✔' : ''}${mest ? ' 🎓🎓' : ''}</b>
        <small>${c.semestres} ${esc(tr('semestres'))} · ${esc(tr('vagas'))} ${Math.max(0, vagasL)}/${c.vagas}${publica ? ' · ' + esc(tr('exame mín.')) + ' ' + c.exame_min : ''}${c.mestrado ? ' · ' + esc(tr('tem mestrado')) : ''}${admOk ? ' · ✅ ' + esc(tr('admitido')) : adm && adm.dia ? ' · ' + esc(tr('última nota')) + ' ' + adm.nota : ''}</small></div>${btns}</div>`;
    }
    h += `</div>`;
  }
  if (!filtro && (P.curtos || []).length) {
    h += `<div class="sec"><h4>🏅 ${esc(tr('Cursos curtos'))}</h4><span>${esc(tr('Dão perícias que melhoram empregos e entrevistas'))}</span></div><div class="list">${P.curtos.map(c => `<div class="row"><div class="t"><b>${c.emoji || ''} ${esc(c.nome)}</b><small>${esc(PERICIA_NOME[c.pericia] || c.pericia)} ${c.pericia === 'carta' ? '' : esc(tr('nível')) + ' ' + c.nivel + '/3'} · ${c.feitas}/${c.aulas} ${esc(tr('aulas'))} · ${fmtMt(c.custo_aula)}/${esc(tr('aula'))} · 📍 ${esc(bairro(c.bairro)?.nome || '')}</small></div>
      <button class="btn sm" data-ecurto="${c.id}|0">${esc(tr('Ir'))}</button>${c.online ? `<button class="btn sm ghost" data-ecurto="${c.id}|1" ${P.sem_luz ? 'disabled' : ''}>💻</button>` : ''}</div>`).join('')}</div>`;
  }
  el.innerHTML = h;
  const faz = async (fn, args) => { const r = await acao(fn, args); if (r) depois(); };
  el.querySelectorAll('[data-eaula]').forEach(b => b.onclick = () => faz('univ_aula', { p_online: b.dataset.eaula === '1' }));
  el.querySelectorAll('[data-eestudar]').forEach(b => b.onclick = () => faz('univ_estudar'));
  el.querySelectorAll('[data-eexame]').forEach(b => b.onclick = () => faz('univ_exame'));
  el.querySelectorAll('[data-edesistir]').forEach(b => b.onclick = async () => { if (await perguntar(tr('Desistir do curso? Os semestres feitos ficam guardados.'))) faz('univ_desistir'); });
  el.querySelectorAll('[data-eadm]').forEach(b => b.onclick = () => { const [u, c] = b.dataset.eadm.split('|'); faz('univ_admissao', { p_univ: u, p_curso: c }); });
  el.querySelectorAll('[data-emat]').forEach(b => b.onclick = () => { const [u, c, g] = b.dataset.emat.split('|'); faz('univ_matricular_curso', { p_univ: u, p_curso: c, p_grau: g }); });
  el.querySelectorAll('[data-ecurto]').forEach(b => b.onclick = () => { const [c, o] = b.dataset.ecurto.split('|'); faz('curso_curto', { p_id: c, p_online: o === '1' }); });
}
