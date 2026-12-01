/* Ecrãs de teste das apps (só para fone_preview.html) — a marcação copia as classes reais do jogo. ?app=perfil|fam|obj|casa|trab */
(function () {
  const topo = (ic, n) => `<div class="topo tom-k"><button class="voltar" aria-label="Voltar">‹</button><span class="t">${ic} ${n}</span><span></span></div>`;
  const abas = (l, on) => `<div class="tel-tabs">${l.map((x, i) => `<button class="${i === on ? 'on' : ''}">${x}</button>`).join('')}</div>`;
  const pg = (t, ic, n, tabs, on, body) => `<div class="ecra app ui2 ui2-${t}">${topo(ic, n)}${tabs ? abas(tabs, on) : ''}<div class="app-body">${body}</div></div>`;
  const bar = (n, v, c) => `<div class="ui2-stat"><span><span>${n}</span><b>${v}</b></span><i><u style="width:${v}%;background:${c}"></u></i></div>`;
  const D = {};
  D.perfil = pg('eu', '👤', 'Perfil', ['Perfil', 'Família', 'Ricos'], 0, `
    <div class="ui2-topo" style="display:flex;gap:14px;align-items:center"><div class="ui2-av" style="width:84px;height:84px;font-size:36px"><b>B</b></div><div><h3>bit_test</h3><p class="m" style="margin:0">Estilista</p><p class="m" style="margin:2px 0 0">🔑 Vivenda em Sommerschield · casa própria</p></div></div>
    <div class="chips"><span class="chip">🎉 22 anos · Jovem</span><span class="chip">🏠 Classe média</span></div>
    <div class="rel"><div class="lbl"><span>💼 Estilista · Estagiário/a</span><span style="color:var(--dim);font-weight:600">+0% salário</span></div>
      <div class="lbl" style="margin-top:8px;font-weight:600"><span>📊 Desempenho</span><span>50</span></div>
      <div class="meter"><u style="left:0;width:50%;background:var(--gold)"></u></div>
      <div class="lbl" style="margin-top:8px;font-weight:600"><span>🔁 Turnos feitos</span><span>0</span></div>
      <div class="list" style="margin-top:10px"><div class="row"><span class="e">🕒</span><div class="t"><b>Turnos: 0/4</b><small>Faltam 4 turno(s) neste cargo.</small></div></div>
      <div class="row"><span class="e">📈</span><div class="t"><b>Desempenho: 50/60</b><small>Trabalha bem-disposto/a (humor 60+), em forma (60+) e sem stress (abaixo de 80).</small></div></div>
      <div class="row"><span class="e">📈</span><div class="t"><b>Próximo cargo: Júnior</b><small>+25% de salário. Quando os dois estiverem feitos, pede a promoção.</small></div></div></div>
      <small style="display:block;color:var(--muted);font-size:12px;margin-top:6px">Bom humor e boa forma ajudam; stress estraga.</small>
      <div class="grelha"><button disabled><span class="e">📈</span><span>Pedir promoção</span></button></div></div>
    <div class="ui2-stats"><div class="ui2-stat"><span><span>Humor</span><b>Feliz</b></span><i><u style="width:92%;background:#34c77b"></u></i></div>${bar('Forma física', 64, '#34c77b')}${bar('Stress', 0, '#ff9500')}${bar('Solidão', 0, '#5ac8fa')}</div>
    <div class="sec"><h4>Hoje</h4></div>
    <div class="ui2-grid ui2-hoje"><div class="row"><span class="e">📞</span><div class="t"><b>Ligar à família</b><small>Uma chamada por dia: menos solidão, mais humor.</small></div><button class="btn sm">Ligar</button></div>
    <div class="row"><span class="e">💸</span><div class="t"><b>Pedir dinheiro aos pais</b><small>Uma vez por dia.</small></div><button class="btn sm ghost">Pedir</button></div></div>
    <div class="sec"><h4>Definições</h4></div>
    <div class="list"><button class="row" style="text-align:left"><span class="e">🔗</span><div class="t"><b>Convidar amigos</b><small>O teu link pessoal e quantos entraram por ele</small></div></button>
    <button class="row" style="text-align:left"><span class="e">💅</span><div class="t"><b>Mudar o visual</b><small>Cabelo, roupa, cores</small></div></button>
    <button class="row" style="text-align:left"><span class="e">👗</span><div class="t"><b>O meu guarda-roupa</b><small>As peças das coleções que compraste</small></div></button>
    <div class="row"><span class="e">🌍</span><div class="t"><b>Idioma</b><small>A língua do jogo</small></div><select class="inp" style="width:auto"><option>Português</option></select></div>
    <button class="row" style="text-align:left"><span class="e">🗑️</span><div class="t"><b style="color:#e0564a">Apagar conta</b><small>Não dá para desfazer.</small></div></button></div>`);
  D.fam = pg('familia', '👤', 'Perfil', ['Perfil', 'Família', 'Ricos'], 1, `
    <div class="row"><span class="e">🙂</span><div class="t"><b>Solteiro/a</b><small>Toca em alguém no jogo → Convidar para sair.</small></div></div>
    <div class="sub2">👨‍👩‍👧 Os teus pais</div>
    <div class="rel" style="margin-bottom:8px"><div class="row"><span class="e">🏘️</span><div class="t"><b>Armando Machava &amp; Amélia Machava</b><small>Família da classe média · Maputo</small></div></div>
      <div style="display:flex;gap:8px;margin-top:8px"><button class="btn sm ghost" disabled>Pedir ajuda</button><button class="btn sm">Ligar</button></div></div>
    <div class="sub2">Os teus filhos</div><div class="empty">Ainda não tens filhos.</div>
    <div class="grelha"><button><span class="e">🧸</span><span>Adotar · 2.100 MT</span></button><button><span class="e">🌳</span><span>Árvore da família</span></button></div>
    <div class="grelha" style="margin-top:8px"><div class="row"><div class="t"><small>🏠 Casa</small><b>Vivenda em Sommerschield</b></div></div></div>
    <div class="sub2">📜 Testamento</div><button class="row" style="text-align:left;width:100%"><span class="e">📜</span><div class="t"><b>O teu testamento: quem fica com tudo</b></div><span>›</span></button>`);
  D.obj = pg('objetivos', '🎯', 'Objetivos', null, 0, `
    <button class="ui2-seq"><span class="e">🔥</span><div><b>1 dia seguido</b><i><u style="width:14%"></u></i><small>Próximo prémio aos 7 dias · melhor: 2</small></div></button>
    <p class="ui2-q">O que queres ver?</p>
    <div class="ui2-grid">
      <button class="ui2-acao"><span class="ui2-ic">🎁</span><b>Diário</b><small>Baú e roda</small></button>
      <button class="ui2-acao"><span class="ui2-ic">⭐</span><b>Hoje</b><small>1 de 3 tarefas</small><small class="ui2-ouro">+360 MT</small></button>
      <button class="ui2-acao"><span class="ui2-ic">✨</span><b>Ambição</b><small>Escolhe a tua ambição</small></button>
      <button class="ui2-acao"><span class="ui2-ic">🏆</span><b>Conquistas</b><small>5 de 10</small></button></div>
    <details class="ui2-como"><summary><i>❓</i><span>Como funciona</span><b>›</b></summary><p class="m">Todos os dias: abre o baú e faz as três tarefas do dia.</p></details>`);
  const casa = (nome, b, v) => `<div class="rel"><div class="lbl"><span>🏠 ${nome}</span><span style="color:var(--dim);font-weight:600">📍 ${b}</span></div><p class="m" style="margin:6px 0 0">🚪 Vazia</p>
    <div class="grelha"><button><span class="e">🏠</span><span>Morar aqui</span></button><button><span class="e">🧑</span><span>Arrendar a qualquer pessoa · 300 MT/dia</span></button><button><span class="e">🪧</span><span>Arrendar a jogadores</span></button><button><span class="e">💰</span><span>Pôr à venda</span></button><button class="perigo"><span class="e">🏢</span><span>Vender à imobiliária · ${v}</span></button></div></div>`;
  D.casa = pg('imoveis', '🔑', 'Casa', ['Imóveis', 'Empregados'], 0, `<div class="chips" style="margin-top:0"><span class="chip">🏘️ 5 imóveis · 161.040 MT</span></div>${casa('Casa em Catembe', 'Catembe', '3.264 MT')}${casa('Casa de Praia na Costa do Sol', 'Costa do Sol', '12.750 MT')}`);
  D.trab = pg('trabalho', '💼', 'Trabalho', ['Vagas', 'Guia', 'Estudos'], 0, `<p class="m">Aceita uma vaga aqui e depois vai ao local de trabalho para fazer turnos.</p><div class="list">
    <div class="row"><span class="e">🌽</span><div class="t"><b>Agricultor/a · 130 MT/turno</b><small>Trabalha a terra, planta e colhe.</small></div><button class="btn sm">Aceitar</button></div>
    <div class="row"><span class="e">🚐</span><div class="t"><b>Cobrador/a de chapa · 210 MT/turno</b><small>Cobra e ajuda os passageiros.</small></div><button class="btn sm">Aceitar</button></div>
    <div class="row"><span class="e">⚖️</span><div class="t"><b>Advogado/a · 4.300 MT/turno</b><small>Defende clientes no Tribunal.</small></div><button class="btn sm ghost">Requisitos</button></div></div>`);
  window.DEMO = D;
})();
