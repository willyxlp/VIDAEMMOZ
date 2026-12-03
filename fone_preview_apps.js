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

  // Lazer: corre as funções REAIS de js/ui2.js (Sorte, Apostas, Blackjack) com dados de exemplo. ?app=sorte|apostas|bj|bjativa|bjfim
  const lz = new URLSearchParams(location.search).get('app');
  if (/^(sorte|apostas|bj|bjativa|bjfim|bjblack)$/.test(lz || '')) {
    const w = window; w.esc = x => String(x ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    w.tr = x => x; w.fmtMt = n => Number(n).toLocaleString('pt-PT') + ' MT'; w.fmtTaxa = n => Number(n).toFixed(2).replace('.', ','); w.icone = () => '❓';
    w.J = { kumbu: 5200, comprou_kz: false }; w.ui2Pilula = () => { }; w.ui2Como = () => { }; w.contagemSorte = () => { }; w.toast = () => { };
    const x = new XMLHttpRequest(); x.open('GET', 'js/ui2.js?x=' + Date.now(), false); x.send(); const src = x.responseText;
    const i1 = src.indexOf('const ui2Card ='), i2 = src.indexOf('const ui2Voltar4'), i2e = src.indexOf('\n', i2);
    const j1 = src.indexOf('/* ---------- 🎲 Sorte'), j2 = src.indexOf('/* ---------- 🌱 Lavras');
    (0, eval)(src.slice(i1, i2e) + '\n' + src.slice(j1, j2) + '\nwindow.ui2Card=ui2Card;window.ui2Voltar4=ui2Voltar4;window.ui2Sorte=ui2Sorte;window.ui2Apostas=ui2Apostas;window.bjDesenhar=bjDesenhar;');
    const jogos = [{ id: 1, casa: 'Costa do Sol', fora: 'Black Bulls', dia: '2026-12-01', hora: '17:30:00', odd1: 2.1, oddx: 3.2, odd2: 3.4 }, { id: 2, casa: 'Ferroviário Maputo', fora: 'UD Songo', dia: '2026-12-02', hora: '15:00:00', odd1: 1.9, oddx: 3.1, odd2: 4.2 }, { id: 3, casa: 'Maxaquene', fora: 'Liga Desportiva', dia: '2026-11-30', hora: '15:00:00', odd1: 2, oddx: 3, odd2: 3.6, golos_casa: 2, golos_fora: 1 }];
    const S = { jogos, proxima: { pote: 85200 }, ultima: { numero: 41, vencedores: 0 }, meusBil: [{ numero: 7 }, { numero: 123 }], aberto: g => g.golos_casa == null, nomeJogo: id => { const g = jogos.find(y => y.id === id); return g ? g.casa + ' x ' + g.fora : 'Jogo'; }, dataCurta: d => d.slice(8, 10) + '/' + d.slice(5, 7), desvio: 0, aps: [{ jogo_id: 1, escolha: '1', odd: 2.1, valor: 360, premio: null }, { jogo_id: 3, escolha: '1', odd: 2, valor: 180, premio: 360 }, { jogo_id: 3, escolha: 'X', odd: 3, valor: 100, premio: 0 }] };
    const E = { min: 36, max: 3600, limite: 36000, hoje: 540 };
    const body = document.createElement('div'); body.style.display = 'none'; document.body.appendChild(body);
    if (lz === 'sorte') w.ui2Sorte(body, S);
    else if (lz === 'apostas') w.ui2Apostas(body, S);
    else if (lz === 'bjativa') w.bjDesenhar(body, S, E, { estado: 'ativa', aposta: 180, cartas: [12, 22], total: 20, banca: [5], total_banca: 6, banca_n: 2, resultado: null, premio: 0, dobrou: false, pode_dobrar: true }, false);
    else if (lz === 'bjfim') w.bjDesenhar(body, S, E, { estado: 'fim', aposta: 360, cartas: [12, 22, 35], total: 26, banca: [5, 8], total_banca: 16, banca_n: 2, resultado: 'estourou', premio: 0, dobrou: true, pode_dobrar: false }, false);
    else if (lz === 'bjblack') w.bjDesenhar(body, S, E, { estado: 'fim', aposta: 180, cartas: [0, 12], total: 21, banca: [4, 7], total_banca: 14, banca_n: 2, resultado: 'blackjack', premio: 450, dobrou: false, pode_dobrar: false }, false);
    else w.bjDesenhar(body, S, E, null, false);
    body.remove();
    D[lz] = pg('lazer', '🎲', 'Lazer', ['Rádio', 'Sorte', 'Apostas'], lz === 'apostas' ? 2 : 1, body.innerHTML);
  }
  if (new URLSearchParams(location.search).get('faixa')) setTimeout(() => { const t = document.querySelector('#telefone .tela'); if (!t) return; const f = document.createElement('div'); f.className = 'prever-faixa'; f.innerHTML = '<span>👁️ A pré-ver o <b>Okay</b></span><button type="button">Sair</button>'; t.appendChild(f); }, 80);   // só para ver a faixa do pré-ver

  // Mensagens: corre o cvHTML REAL de js/vida.js. ?app=conv|msglista|avisos
  const mg = new URLSearchParams(location.search).get('app');
  if (/^(conv|msglista|avisos|grupos|gruposl|grupo|menu|canal|grinfo)$/.test(mg || '')) {
    const w = window; w.esc = x => String(x ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); w.uid = 'eu';
    const x = new XMLHttpRequest(); x.open('GET', 'js/vida.js?x=' + Date.now(), false); x.send(); const src = x.responseText;
    const a = src.indexOf('const cvHM'), b = src.indexOf('async function abrirConversa');
    (0, eval)(src.slice(a, b) + '\nwindow.cvHTML=cvHTML;window.cvQuando=cvQuando;');
    const ag = Date.now(), m = (min, de, t, lida) => ({ de, texto: t, lida: !!lida, criado_em: new Date(ag - min * 60e3).toISOString() });
    const msgs = [m(1700, 'el', 'Ei, viste o jogo ontem?', 1), m(1698, 'eu', 'Vi! A Costa do Sol quase empatou', 1), m(1697, 'eu', 'Apostei 360 MT no empate 😅', 1), m(1690, 'el', 'Hahaha tu e a tua sorte', 1), m(300, 'el', 'Bora ao Mercado Central amanhã?'), m(299, 'el', 'Preciso de comprar matapa'), m(298, 'el', 'e pão com bife claro'), m(40, 'eu', 'Bora! A que horas?', 1), m(38, 'eu', 'Posso ir de chapa', 0), m(2, 'el', 'Às 9h na Baixa'), m(1, 'eu', 'Combinado ✌️', 0)];
    if (mg === 'conv') D.conv = `<div class="ecra app cv-ecra"><div class="cv-topo"><button class="voltar" aria-label="Voltar">‹</button><span class="ui2-av"><b>W</b><i class="ui2-on"></i></span><div class="cv-quem"><b>will123</b><small class="${new URLSearchParams(location.search).get('digita') ? 'esc' : ''}">${new URLSearchParams(location.search).get('digita') ? 'a escrever…' : 'online'}</small></div></div><div class="cv-msgs" id="cvMsgs">${w.cvHTML(msgs)}${new URLSearchParams(location.search).get('digita') ? '<div class="cv-b el fim cv-digita"><span class="cv-t cv-pts"><i></i><i></i><i></i></span></div>' : ''}</div><form class="cv-entrada"><input placeholder="Mensagem"><button type="button" disabled>↑</button></form></div>`;
    if (mg === 'msglista') D.msglista = pg('mensagens', '💬', 'Mensagens', ['Conversas', 'Grupos', 'Canais'], 0, `<div class="abas"><button class="on">💬 Conversas (2)</button><button>✉️ Avisos (1)</button></div><div class="cv-lista">
      <button class="cv-lin nova"><span class="ui2-av"><b>W</b></span><div class="t"><b>will123</b><small>Às 9h na Baixa</small></div><div class="cv-dir"><time>${w.cvQuando(msgs[9].criado_em)}</time><span class="cv-n">2</span></div></button>
      <button class="cv-lin"><span class="ui2-av"><b>M</b></span><div class="t"><b>Maria_Moz</b><small><i class="cv-tk lida">✓✓</i> Combinado ✌️</small></div><div class="cv-dir"><time>${w.cvQuando(msgs[0].criado_em)}</time></div></button>
      <button class="cv-lin"><span class="ui2-av"><b>T</b></span><div class="t"><b>Tio_Chapa</b><small><i class="cv-tk">✓</i> Quanto é a viagem?</small></div><div class="cv-dir"><time>03/11</time></div></button></div>`);
    if (mg === 'grupos') { const ic = '<i class="ie"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8"/><path d="M12 7v10M7 12h10"/></svg></i>'; const on = new URLSearchParams(location.search).get('on') || '0'; D.grupos = pg('grupos', '💬', 'Mensagens', ['Conversas', 'Grupos', 'Canais'], 1, `<div class="ui2-tres ui2-tipos">${['Todos', 'Futebol', 'Igrejas', 'Associações'].map((n, k) => `<button class="ui2-mini${String(k) === on ? ' on' : ''}"><span class="e">${ic}</span><b>${n}</b></button>`).join('')}</div>`); }

    const ico = e => `<span class="e">${e}</span>`;
    if (mg === 'gruposl') D.gruposl = pg('grupos', '💬', 'Mensagens', ['Conversas', 'Grupos', 'Canais'], 1, `<div class="gr-topo"><p class="ui2-q">Menos stress, menos solidão, amigos novos. Escolhe um tipo de grupo.</p><button class="gr-novo">＋</button></div>
      <div class="ui2-tres ui2-tipos">${[['✨', 'Todos', 1], ['⚽', 'Futebol'], ['⛪', 'Igrejas'], ['🤝', 'Associações']].map(([e, n, on]) => `<button class="ui2-mini${on ? ' on' : ''}">${ico(e)}<b>${n}</b></button>`).join('')}</div>
      <div class="gr-filtro"><button class="ui2-pil">📍 Só no meu bairro</button></div>
      <div class="sub2">Os teus grupos</div><div class="cv-lista">
        <div class="cv-lin gr-lin nova"><span class="e gr-ic">⚽</span><div class="t"><b>Maxaquene Leões</b><small>Zito: Treino amanhã às 17h?</small></div><div class="cv-dir"><time>13:16</time><span class="cv-n">3</span></div></div>
        <div class="cv-lin gr-lin"><span class="e gr-ic">⛪</span><div class="t"><b>Igreja Zion</b><small>Tu: Paz a todos 🙏</small></div><div class="cv-dir"><time>Ontem</time></div></div></div>
      <div class="sub2">Outros grupos</div><div class="cv-lista">
        <div class="cv-lin gr-lin"><span class="e gr-ic">🤝</span><div class="t"><b>Associação Polana</b><small>📍 Polana Caniço · 12 membros</small><small class="gr-mais">Ajuda mútua do bairro</small></div><button class="btn sm ghost">Juntar-me</button></div>
        <div class="cv-lin gr-lin"><span class="e gr-ic">⚽</span><div class="t"><b>asds</b><small>📍 Sommerschield · 1 membro</small><small class="gr-mais">asda</small></div><button class="btn sm ghost">Juntar-me</button></div></div>`);
    const gm = (min, de, nome, t) => ({ de, nome, texto: t, criado_em: new Date(Date.now() - min * 60e3).toISOString() });
    const gmsgs = [gm(200, 'a1', 'Zito', 'Bom dia malta'), gm(199, 'a1', 'Zito', 'Treino amanhã às 17h?'), gm(150, 'a2', 'Tânia', 'Eu vou!'), gm(149, 'eu', 'eu', 'Também vou 💪'), gm(60, 'a2', 'Tânia', 'Levo bolas novas'), gm(59, 'a1', 'Zito', 'Boa, aprovado ✅')];
    const gtopo = `<div class="cv-topo"><button class="voltar">‹</button><span class="cv-gic e">⚽</span><div class="cv-quem"><b>Maxaquene Leões</b><small>14 membros · 📍 Maxaquene</small></div><button class="cv-mais">⋯</button></div>`;
    if (mg === 'grupo') D.grupo = `<div class="ecra app cv-ecra">${gtopo}<div class="cv-part"><span>⚽ Estás no bairro do grupo</span><button class="btn sm">Treinar</button></div><div class="cv-msgs">${w.cvHTML(gmsgs, true)}</div><form class="cv-entrada"><input placeholder="Mensagem para o grupo"><button type="button" disabled>↑</button></form></div>`;
    if (mg === 'grinfo') D.grinfo = `<div class="ecra app cv-ecra">${gtopo.replace('Maxaquene Leões', 'Associação Polana').replace('⚽', '🤝')}<div class="cv-msgs cv-info"><div class="cv-card"><span class="cv-gic grande e">🤝</span><b>Associação Polana</b><small>12 membros · 📍 Polana Caniço</small><p>Ajuda mútua do bairro</p><button class="btn">Juntar-me ao grupo</button><small class="cv-nota">Só os membros veem e escrevem as mensagens.</small></div><div class="sub2">Membros</div><div class="cv-membros"><div class="cv-mem"><span class="ui2-av"><b>M</b></span><div class="t"><b>Marta</b><small>👑 Líder</small></div></div><div class="cv-mem"><span class="ui2-av"><b>J</b></span><div class="t"><b>João</b><small>Membro</small></div></div></div></div></div>`;
    if (mg === 'menu') D.menu = `<div class="ecra app cv-ecra">${gtopo.replace('<span class="cv-gic e">⚽</span>', '<span class="ui2-av"><b>W</b></span>').replace('Maxaquene Leões', 'will123')}<div class="cv-msgs">${w.cvHTML(msgs, false)}</div><div class="tel-modal" style="position:absolute;inset:0;display:flex;align-items:flex-end;background:rgba(0,0,0,.5);z-index:20"><div class="painel" style="width:100%;padding:16px 16px 34px;background:var(--card);border-radius:22px 22px 0 0"><h3>will123</h3><div class="cv-menu"><button><span class="e">👤</span><b>Ver perfil</b></button><button class="perigo"><span class="e">🚫</span><b>Bloquear</b></button><button class="perigo"><span class="e">🚩</span><b>Denunciar</b></button></div></div></div></div>`;
    if (mg === 'canal') D.canal = pg('canal', '📢', 'Canal', null, 0, `<div class="cn-cab"><span class="cn-logo">V</span><div><b>Vida em Moz <i class="cn-ok">✓</i></b><small>Canal oficial · novidades, eventos e avisos</small></div></div><div class="cn-vazio"><span>📢</span><b>Ainda não há publicações</b><small>Quando a equipa tiver novidades, eventos ou sorteios, aparecem aqui.</small></div>`);
    if (mg === 'avisos') D.avisos = pg('mensagens', '💬', 'Mensagens', ['Conversas', 'Grupos', 'Canais'], 0, `<div class="abas"><button>💬 Conversas (1)</button><button class="on">✉️ Avisos (1)</button></div><div class="sms">
      <div class="sms-item nova"><div class="de"><b>Mola-Pay</b><small>agora</small></div><div class="bolha">A tua conta Mola-Pay foi bloqueada. Envia 570 MT para a desbloquear hoje.</div><div class="acoes"><button class="btn sm ghost">Enviar 570 MT</button><button class="btn sm ghost">Apagar</button><button class="btn sm red">Denunciar</button></div></div>
      <div class="sms-item"><div class="de"><b>M-Kumbu</b><small>1 d</small></div><div class="bolha">Recebeste 3.500 MT por engano! Devolve 570 MT de taxa para desbloquear o saldo.</div><div class="est">💸 Pagaste</div></div>
      <div class="sms-item"><div class="de"><b>Mola-Pay</b><small>2 d</small></div><div class="bolha">A tua conta Mola-Pay foi bloqueada. Envia 570 MT para a desbloquear hoje.</div><div class="est">🚩 Denunciada</div></div></div>`);
  }


  // Definições: corre as funções REAIS de js/telemovel2.js (e js/ajuda_app.js). ?app=defconta|defap|defsons|defajuda
  const dq = new URLSearchParams(location.search), df = dq.get('app');
  if (/^def(conta|ap|sons|ajuda)$/.test(df || '')) {
    const w = window, tnum = +(dq.get('t') || 4), tname = ['budget', 'okay', 'good', 'flagship', 'imperial'][tnum - 1];
    w.esc = x => String(x ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); w.tr = x => x;
    w.J = { nome: 'will123', esconder_ricos: false, energia: 70 }; w.horaTexto = () => '14:32'; w.icone = () => ''; w.lingua = 'pt'; w.m3dPedido = false; w.m3dFalhou = '';
    w.ui2Av = j => `<span class="ui2-av"><b>${j.nome[0].toUpperCase()}</b></span>`;
    w.seletorTemaHTML = () => '<label class="lingua"><select><option>Automático</option></select></label>'; w.seletorLinguaHTML = () => '<label class="lingua"><select data-lingua><option>Português</option></select></label>';
    w.TEL = { tier: tname, ecra: 0, custom: { papel: dq.get('papel') || 'mar', cor: dq.get('cor') || 'mar', icones: dq.get('ic') || 'redondo', toque: 'sino' } };
    w.telCarregar = async () => w.TEL; w.acao = async () => true; w.aplicarCascaTel = () => { }; w.abrirTelemovel = () => { }; w.AJUDA_DADOS = { temas: [], perguntas: [] }; w.ajTema = null;
    const x = new XMLHttpRequest(); x.open('GET', 'js/telemovel2.js?x=' + Date.now(), false); x.send(); const src = x.responseText;
    const x2 = new XMLHttpRequest(); x2.open('GET', 'js/ajuda_app.js?x=' + Date.now(), false); x2.send();
    (0, eval)(src.slice(src.indexOf('const TIERS'), src.indexOf('async function telCarregar')) + src.slice(src.indexOf('function telCustom'), src.indexOf('// aplica a casca')) + src.slice(src.indexOf('const TIER_NOME_MIN'), src.indexOf('/* ---------- 🛒')) + '\nwindow.renderConta=renderConta;window.renderAparencia=renderAparencia;window.renderSons=renderSons;');
    (0, eval)(x2.responseText + '\nwindow.renderAjudaNova=renderAjudaNova;');
    (async () => {
      const b = document.createElement('div'), tabs = ['Conta', 'Aparência', 'Sons', 'Ajuda'], i = { defconta: 0, defap: 1, defsons: 2, defajuda: 3 }[df];
      w.matchMedia = () => ({ matches: false });
      if (df === 'defconta') w.renderConta(b); if (df === 'defap') await w.renderAparencia(b); if (df === 'defsons') await w.renderSons(b); if (df === 'defajuda') w.renderAjudaNova(b);
      D[df] = pg('definicoes', '⚙️', 'Definições', tabs, i, b.innerHTML);
      const ec = document.querySelector('#telefone .ecra'); if (ec) ec.outerHTML = D[df];
    })();
  }

  // Carteira: corre ui2Banco / ui2Dolares / ui2Kumbu REAIS. ?app=cwbanco|cwcambio|cwenviar
  const cq = new URLSearchParams(location.search), cw = cq.get('app');
  if (/^cw(banco|cambio|enviar)$/.test(cw || '')) {
    const w = window; w.esc = x => String(x ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); w.tr = x => x;
    w.icone = (n) => '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="7"/></svg>';
    w.fmtMt = n => Math.round(n).toLocaleString('pt-PT') + ' MT'; w.saldoMt = () => '988.548.020 MT'; w.fmtUsd = n => '$' + Number(n).toFixed(2).replace('.', ','); w.fmtTaxa = n => Number(n).toFixed(2).replace('.', ',');
    w.J = { kumbu: 988548020, poupanca: 0, divida: 0, bairro: 'baixa', dolares: 310 }; w.ui2Como = () => { }; w.ui2Pilula = () => { }; w.ui2Av = () => '';
    const x = new XMLHttpRequest(); x.open('GET', 'js/telemovel2.js?x=' + Date.now(), false); x.send(); const t2 = x.responseText;
    const y = new XMLHttpRequest(); y.open('GET', 'js/ui2.js?x=' + Date.now(), false); y.send(); const u = y.responseText;
    (0, eval)(t2.slice(t2.indexOf('const defIc'), t2.indexOf('function defPreviewHTML')) + '\nwindow.defIc=defIc;window.defSec=defSec;window.defSw=defSw;');
    (0, eval)(u.slice(u.indexOf('function ui2Banco'), u.indexOf('/* ---------- 🏘️ Imóveis')) + '\nwindow.ui2Banco=ui2Banco;');
    (0, eval)(u.slice(u.indexOf('let cambioOnde'), u.indexOf('/* ---------- 🪙 Ouro:')) + '\nwindow.ui2Dolares=ui2Dolares;window.ui2Kumbu=ui2Kumbu;');
    (async () => {
      const b = document.createElement('div'); b.className = 'app-body'; const tabs = ['Saldo', 'Enviar', 'Câmbio', 'Ouro'], i = { cwbanco: 0, cwenviar: 1, cwcambio: 2 }[cw];
      if (cw === 'cwbanco') w.ui2Banco(b, { limite: 11720, patrimonio: 109740 }, { taxa: 0, bruto: 0 }, false, null);
      if (cw === 'cwcambio') w.ui2Dolares(b, { oficial: 66.7, banco_compra: 68.4, banco_venda: 66.7, kinguila_compra: 70.45, kinguila_venda: 66.7 });
      if (cw === 'cwenviar') await w.ui2Kumbu(b, '', ['will123', 'kykasboy_', 'bit_test_2'], []);
      D[cw] = pg('carteira', '💼', 'Carteira', tabs, i, b.innerHTML);
      const ec = document.querySelector('#telefone .ecra'); if (ec) ec.outerHTML = D[cw];
    })();
  }

  // Início: gera o cartão «Agora» com o código REAL de js/telemovel.js e põe-no antes do dock. ?agora=sms|dm|turno|nada
  const ag = new URLSearchParams(location.search).get('agora');
  if (ag) {
    const w = window; w.esc = x => String(x ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    w.J = { energia: 72, felicidade: 64, stress: 38, emprego: 'x' }; w.smsNovas = ag === 'sms' ? 2 : 0; w.dmNaoLidas = ag === 'dm' ? 3 : 0; w.tr = x => x;
    w.ui2AjudaAgora = () => ag === 'nada' ? [] : [['🛠️', 'Faz o teu turno', 'Cada turno dá salário e reputação.']];
    const x = new XMLHttpRequest(); x.open('GET', 'js/telemovel.js?x=' + Date.now(), false); x.send(); const src = x.responseText;
    (0, eval)(src.slice(src.indexOf('function agoraInfo'), src.indexOf('function telHome')) + '\nwindow.agoraHTML=agoraHTML;');
    const poe = () => { const dock = document.querySelector('#telefone .ecra.home .dock'); if (!dock || document.getElementById('telAgora')) return !!dock; dock.insertAdjacentHTML('beforebegin', w.agoraHTML()); return true; };
    const t = setInterval(() => { if (poe()) clearInterval(t); }, 150); setTimeout(() => clearInterval(t), 4000);
  }
  window.DEMO = D;
})();
