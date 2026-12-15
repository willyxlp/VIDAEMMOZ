/* ============================================================
   Tia Dina — a mascote do jogo. Vive nas Mensagens como um contacto fixo (não é SMS nem jogador real):
   • Capítulo 1 «Chegada ao bairro»: 5 passos (emprego, 1.º turno, comer, falar, dormir) em manhã/tarde/noite.
     Cada passo só fica feito quando o SERVIDOR confirma o que o jogador fez (guia_estado) e paga uma vez (guia_receber).
   • Conversa em árvore, como nos jogos: escolhes uma pergunta, ela responde e pergunta «tens mais perguntas?».
   • Novidades: cada atualização do jogo pode trazer uma mensagem dela (TIA_NOVIDADES).
   Sem texto livre: só escolhas, por isso não há nada para abusar. Tudo o que é dinheiro vem do servidor
   (supabase/migrations/20261215_tia_dina_capitulo1.sql). Substitui o antigo js/guia.js.
   ============================================================ */

const TIA_CERTO = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#04210f" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';

// Os 5 passos do Capítulo 1 (a ordem e os valores têm de bater com o servidor: premios [20,30,20,30,40], bónus final 60)
const TIA_PASSOS = [
  { fase: 'MANHÃ', ic: 'vagas', cor: '#a98bff', t: 'Arranjar emprego', s: 'Telemóvel › Vagas. Segurança paga 710 MT e não pede estudos.', ir: 'Abrir as Vagas', fala: 'Abre o telemóvel, vai a Vagas e aceita um trabalho. Segurança paga 710 MT por turno e não pede estudos.', feito: 'Já tens trabalho!' },
  { fase: 'MANHÃ', ic: 'relogio', cor: '#a98bff', t: 'Fazer o 1.º turno', s: 'Vai ao posto e toca em Trabalhar.', ir: 'Levar-me ao trabalho', fala: 'Agora vai ao teu posto e toca em Trabalhar. Nos 3 primeiros turnos pagam 80%, é o período experimental.', feito: 'Primeiro turno feito!' },
  { fase: 'TARDE', ic: 'fome', cor: '#4cbf74', t: 'Comer algo barato', s: 'Matapa: 11 MT e enche 30 de barriga.', ir: 'Levar-me a comer', fala: 'Já mereces comer. Matapa a 11 MT enche bem. Mais de 90 de barriga é desperdício.', feito: 'Barriga cheia!' },
  { fase: 'TARDE', ic: 'falar', cor: '#35c2b4', t: 'Falar com o bairro', s: 'Toca em Falar e escreve uma mensagem.', ir: 'Abrir o chat', fala: 'Cumprimenta o bairro: toca em Falar e escreve uma mensagem. Quem tem amigos nunca fica sozinho.', feito: 'O bairro já te conhece!' },
  { fase: 'NOITE', ic: 'casa', cor: '#7aa7ff', t: 'Dormir', s: 'Perfil › Casa › Dormir em casa da família (é grátis).', ir: 'Abrir o Perfil', fala: 'Ao fim do dia, dorme. Ainda não tens casa? Sem problema: no Perfil › Casa dormes em casa da família, de graça, e ganhas +40 de energia.', feito: 'Dormiste bem!' },
];
const TIA_PREMIOS = [20, 30, 20, 30, 40];
// A conversa nunca acaba numa mensagem do jogador: a última é sempre da Tia, e promete avisar das novidades
const TIA_ULTIMA = 'Quando houver mais novidades, mando-te mensagem por aqui. Qualquer dúvida, é só chamar!';   // só para mostrar; quem paga é o servidor

// Temas da conversa: cada pergunta tem a resposta e, se fizer sentido, um atalho «Levar-me lá» (app do telemóvel)
const TIA_TEMAS = [
  { id: 'trabalho', n: 'Trabalho', ic: 'vagas', qs: [
    ['Onde arranjo trabalho?', 'No telemóvel, abre Vagas. Segurança (710 MT por turno, na Baixa) e Empregado de loja (790 MT) não pedem estudos. Vendedor no mercado paga 570 MT em Polana Caniço.', 'vagas', 'Abrir as Vagas'],
    ['Como faço um turno?', 'Vai ao teu posto (as Vagas mostram onde é) e toca em Trabalhar. Cada turno gasta energia e paga o salário.', null],
    ['O que acontece sem energia?', 'Sem energia não podes trabalhar. Dormir devolve +40, e a energia também volta sozinha: 10 por hora, mesmo quando estás fora do jogo (até 12 horas). Um biscate pede pelo menos 15.', null],
    ['Quanto pagam os primeiros turnos?', 'Os 3 primeiros turnos da tua vida pagam 80% (período experimental). Depois recebes 100%.', null],
    ['Porque tenho de esperar entre turnos?', 'Nos empregos formais (os que pedem estudos ou são públicos) há 10 minutos de espera entre turnos, e 3% do salário vai para a segurança social.', null],
    ['O que é um biscate?', 'É trabalho rápido: paga entre 36 e 216 MT, gasta 15 de energia e só podes fazer um por hora.', 'ganhar', 'Ver Ganhar dinheiro'],
    ['Posso subir de cargo?', 'Podes. Faz turnos (4 por cada nível) e mantém o desempenho alto: trabalha com a barriga cheia e sem stress. Depois pede promoção no Perfil.', null],
  ] },
  { id: 'dinheiro', n: 'Dinheiro', ic: 'carteira', qs: [
    ['Estou sem dinheiro', 'Calma, vizinho. Faz um biscate (36 a 216 MT) ou pede aos teus pais: consoante a tua classe dão 70, 350 ou 1.400 MT por dia.', 'ganhar', 'Ver Ganhar dinheiro'],
    ['O que são Mola e Rubi?', 'Mola (MT) é o dinheiro do dia a dia. O Rubi é a moeda especial, para luxos. Podes jogar tudo sem gastar Rubi.', null],
    ['Como ganho mais?', 'Estuda. Segurança paga 710 MT por turno sem estudos. Enfermeiro já paga 2.000, mas pede curso. Médico paga 5.700 e Empresário 8.600.', 'estudo', 'Abrir Estudar'],
    ['Posso pedir crédito?', 'No banco, depois do primeiro dia. Cobram 5% de comissão e tens 7 dias para pagar. Só pedes o que consegues devolver.', null],
    ['E os jogos de sorte?', 'Há lotaria (bilhete de 71 MT, sorteio às 20h), raspadinha (36 MT) e apostas na Liga (mínimo 71 MT, máximo 36.000 MT por dia). Joga só o que podes perder.', null],
  ] },
  { id: 'comida', n: 'Comida e energia', ic: 'fome', qs: [
    ['O que são as barras?', 'Energia para trabalhar, barriga (a fome), humor e saúde. Se a barriga esvazia, a saúde começa a descer.', null],
    ['O que como e quanto custa?', 'Barato e bom: Nhemba 5 MT (+20), Madondo 6 MT (+25), Xima 9 MT (+28) e Matapa 11 MT (+30 de barriga). Come numa cantina ou barraca.', null],
    ['Posso comer com a barriga cheia?', 'Podes, mas acima de 90 é desperdício. O jogo pergunta-te antes de gastares o dinheiro.', null],
    ['E se eu não comer?', 'A barriga desce 3 por hora. Quando chega ao fim, a saúde cai e tudo cansa mais.', null],
    ['Como recupero energia?', 'Dormindo (+40) ou com um café (1 MT, +20). A energia também volta sozinha, 10 por hora.', null],
  ] },
  { id: 'casa', n: 'Casa e dormir', ic: 'casa', qs: [
    ['Onde durmo sem casa?', 'Em casa da família: é grátis e dá +40 de energia. Vai ao Perfil › Casa › Dormir em casa da família.', 'eu', 'Abrir o Perfil'],
    ['Como arrendo ou compro casa?', 'Vai a um prédio ou quintal e carrega em Comprar ou Arrendar. Quanto melhor o bairro, mais cara. Uma pensão custa 180 MT por noite.', null],
    ['Posso decorar a casa?', 'Quando tiveres casa, compra móveis na Loja (entrega em casa) ou mais barato no Mercado Central, e arruma-os lá dentro.', null],
  ] },
  { id: 'gente', n: 'Amigos e amor', ic: 'falar', qs: [
    ['Como arranjo amigos?', 'Toca numa pessoa no mapa e escolhe Conversar. Ir à igreja, ao futebol ou a uma associação do bairro também junta gente.', null],
    ['Posso namorar e casar?', 'Podes. Conversa, ganha confiança e pede em namoro. Para casar, há o alambamento de 7.100 MT.', null],
    ['Como entro num grupo?', 'Em Social há igrejas, equipas e associações. Para participar tens de estar no bairro do grupo; participar tira stress e solidão.', null],
  ] },
  { id: 'viajar', n: 'Viajar', ic: 'carro', qs: [
    ['Como viajo?', 'De chapa, a partir da paragem. O preço e a energia aparecem antes de confirmares, e cobramos exatamente isso.', null],
    ['Para onde posso ir?', 'Para os bairros do mapa: Baixa, Polana Caniço, Maxaquene, Sommerschield, Costa do Sol, Catembe e mais. Cada sítio tem trabalhos, lojas e gente diferentes.', null],
  ] },
  { id: 'estudar', n: 'Estudar', ic: 'capelo', qs: [
    ['Para que serve estudar?', 'Abre empregos melhores. Enfermeiro precisa de estudo 4 e Médico de 7.', 'estudo', 'Abrir Estudar'],
    ['Que cursos há?', 'Cursos curtos: carta de condução, inglês, informática, atendimento, gestão de equipas e técnico. E universidades: UEM (Alto Maé), Politécnica (Bairro Central), Pedagógica (Maxaquene) e São Tomás (Costa do Sol).', 'estudo', 'Abrir Estudar'],
  ] },
  { id: 'risco', n: 'Perigos', ic: 'admin', qs: [
    ['Posso ser roubado?', 'Quem chega novo tem 3 dias de proteção contra crime. Depois, cuidado com o dinheiro que levas contigo. Se fores vítima, tens 3 dias para fazer queixa.', null],
    ['O que acontece se for apanhado?', 'Podes pagar uma gasosa, chamar um advogado ou pedir um defensor oficioso. Na cadeia, a oficina encurta a pena.', null],
  ] },
];

// Novidades (uma por atualização). Para anunciar algo novo, acrescenta uma linha AQUI e faz deploy: a Tia Dina avisa todos.
const TIA_NOVIDADES = [
  { id: '2026-12-15-penaltis', t: 'Penáltis e Desafio de Moda', txt: 'Vizinho, o bairro tem novidades! No campo de futebol já há Penáltis (5 por dia, até 64 MT) e há o Desafio de Moda (até 86 MT).', ir: 'Mostrar-me o campo', app: 'campo' },
];

/* ---------- estado ---------- */
let tiaEst = null;            // guia_estado() do servidor: feitos[], recebidos{}, novo, fim, saltou
let tiaMsgs = [];             // conversa desta sessão: { de:'tia'|'eu', txt } ou { de:'tia', cartao:true }
let tiaOps = [];              // opções do momento: [{ t, f }]
let tiaOcupada = false;       // a Tia está «a escrever»
const tiaUsadas = new Set();   // opções `rep` já usadas nesta conversa
let tiaAlvo = -1;             // passo para onde o jogador pediu «Levar-me lá» (pino no mapa)
let tiaTimer = 0, tiaVer = false;
window.tiaPonto = 0;          // 1 = ponto vermelho nas Mensagens (algo novo da Tia)
window.tiaAtiva = false;      // true enquanto o novato está no Capítulo 1 (outras janelas esperam)

const tiaChave = k => `tia_${k}_${typeof uid !== 'undefined' ? uid : ''}`;
const tiaRecebido = k => !!tiaEst?.recebidos?.[String(k + 1)];
const tiaFeito = k => !!tiaEst?.feitos?.[k];
const tiaFeitos = () => TIA_PASSOS.filter((_, k) => tiaRecebido(k)).length;
const tiaProximo = () => { for (let k = 0; k < 5; k++) if (!tiaRecebido(k)) return k; return 5; };
const tiaNovidadesPorVer = () => { const v = ls.get(tiaChave('vistas')) || []; return TIA_NOVIDADES.filter(n => !v.includes(n.id)); };
const tiaCapituloAtivo = () => !!tiaEst && !!tiaEst.novo && !tiaEst.fim && !tiaEst.saltou;

async function tiaLer() {
  const { data, error } = await sb.rpc('guia_estado');
  if (error || !data) return null;
  tiaEst = data; return data;
}
function tiaAtualizarPonto() {
  tiaEst && (window.tiaAtiva = tiaCapituloAtivo());
  const p = (tiaCapituloAtivo() && !ls.get(tiaChave('abriu'))) || tiaNovidadesPorVer().length ? 1 : 0;
  if (p !== window.tiaPonto) { window.tiaPonto = p; if (typeof atualizarPontoTel === 'function') atualizarPontoTel(); }
}

/* ---------- confirmar os passos no servidor e receber os prémios ---------- */
async function tiaVerificar() {
  if (tiaVer || !J) return; tiaVer = true;
  try {
    const e = await tiaLer(); if (!e) return;
    if (e.novo && !e.saltou && !e.fim) {   // só quem chegou há pouco recebe os prémios do Capítulo 1
      for (let k = 0; k < 5; k++) {
        if (!e.feitos?.[k] || e.recebidos?.[String(k + 1)]) continue;
        const { data, error } = await sb.rpc('guia_receber', { p_passo: k + 1 });
        if (error) continue;
        if (data?.jogador) setJogador(data.jogador);
        if (data?.guia) tiaEst = data.guia;
        toast(`${tr(TIA_PASSOS[k].feito)} +${fmtMt(data?.premio ?? TIA_PREMIOS[k])}`, 'bom', 4200);
        tiaMsgs.push({ de: 'tia', txt: `${tr(TIA_PASSOS[k].feito)} +${fmtMt(data?.premio ?? TIA_PREMIOS[k])}` });
        if (tiaAlvo === k) tiaAlvo = -1;
      }
      if (tiaFeitos() >= 5 && !tiaEst.fim) {
        const { data, error } = await sb.rpc('guia_fim');
        if (!error && data) {
          if (data.jogador) setJogador(data.jogador);
          if (data.guia) tiaEst = data.guia;
          toast(data.msg || tr('Capítulo 1 completo!'), 'bom', 5000);
          tiaMsgs.push({ de: 'tia', txt: tr('Aguentaste o primeiro dia, vizinho! Toma lá o bónus.') }, { de: 'tia', txt: TIA_ULTIMA });
        }
      }
    }
    tiaAtualizarPonto();
    tiaRedesenharSeAberta();
  } finally { tiaVer = false; }
}
function tiaLigarOuvintes() {
  if (tiaLigarOuvintes.feito) return; tiaLigarOuvintes.feito = true;
  document.addEventListener('vb:acao', () => { if (tiaCapituloAtivo()) setTimeout(tiaVerificar, 900); });
  document.addEventListener('submit', e => { if (tiaCapituloAtivo() && /^(fChat|cvForm)$/.test(e.target?.id || '')) setTimeout(tiaVerificar, 1500); }, true);
  clearInterval(tiaTimer); tiaTimer = setInterval(() => { if (tiaCapituloAtivo() && !document.hidden) tiaVerificar(); }, 60000);
}

/* ---------- arranque (chamado pelo jogo ao entrar) ---------- */
async function tiaIniciar() {
  tiaLigarOuvintes();
  const e = await tiaLer(); if (!e) return;
  tiaAtualizarPonto();
  if (tiaCapituloAtivo() && !ls.get(tiaChave('oi'))) {   // primeira vez: a Tia manda mensagem assim que entras
    ls.set(tiaChave('oi'), 1);
    tiaAviso('Ei, vizinho! Chegaste agora ao bairro? Toca aqui, eu ajudo-te.');
  } else if (tiaNovidadesPorVer().length) tiaAviso(tiaNovidadesPorVer()[0].t);
  if (tiaCapituloAtivo()) setTimeout(tiaVerificar, 1500);
}
const tiaRetomar = tiaIniciar;
window.tiaIniciar = tiaIniciar; window.tiaRetomar = tiaRetomar;

// notificação de «nova mensagem da Tia Dina» no topo do ecrã (toca para abrir a conversa)
function tiaAviso(txt) {
  document.getElementById('tiaAviso')?.remove();
  const a = document.createElement('button'); a.id = 'tiaAviso'; a.type = 'button';
  a.innerHTML = `<span class="tia-av">TD</span><span class="tia-av-t"><b>Tia Dina</b><small></small></span>`;
  a.querySelector('small').textContent = tr(txt);
  a.onclick = () => { a.remove(); tiaAbrir(); };
  document.body.appendChild(a);
  setTimeout(() => a.remove(), 14000);
}

/* ---------- Mensagens: a Tia como contacto fixo no topo da lista ---------- */
function tiaLinha(c) {
  const l = c?.querySelector('#cvLista'); if (!l || l.querySelector('.tia-lin')) return;
  const nova = window.tiaPonto === 1;
  const sub = nova ? (tiaNovidadesPorVer()[0]?.t || 'Ei, vizinho! Toca aqui.') : tiaCapituloAtivo() ? `Capítulo 1 · ${tiaFeitos()}/5` : 'Quando houver novidades, aviso-te por aqui.';
  const b = document.createElement('button'); b.type = 'button'; b.className = 'cv-lin tia-lin' + (nova ? ' nova' : '');
  b.innerHTML = `<span class="tia-av grande">TD</span><div class="t"><b>Tia Dina</b><small></small></div><div class="cv-dir">${nova ? '<span class="cv-n">1</span>' : ''}</div>`;
  b.querySelector('small').textContent = tr(sub);
  b.onclick = () => tiaAbrir();
  l.prepend(b);
  const vazio = l.querySelector('.empty'); if (vazio) vazio.textContent = tr('Procura alguém pelo nome acima para mandar uma mensagem.');   // a Tia já é uma conversa
}
window.tiaLinha = tiaLinha;

/* ---------- a conversa ---------- */
async function tiaAbrir() {
  if (!J) return;
  if (!telAberto || telSub !== 'mensagens') await abrirTelemovel('mensagens');
  const v = document.getElementById('telefone'), ecra = v?.querySelector('.ecra'); if (!ecra) return;
  document.getElementById('tiaAviso')?.remove();
  ecra.className = 'ecra app cv-ecra tia-ecra';
  { const hb = v.querySelector('.hbTxt'); if (hb) { hb.textContent = 'Ecrã inicial'; v.querySelector('.homebar')?.setAttribute('aria-label', 'Ecrã inicial'); } }
  ecra.innerHTML = `<div class="cv-topo"><button class="voltar" aria-label="${esc(tr('Voltar'))}">${icone('voltar', 24)}</button><span class="tia-av">TD</span>
      <div class="cv-quem"><b>Tia Dina</b><small>${esc(tr('vizinha · responde logo'))}</small></div></div>
    <div class="cv-msgs" id="tiaMsgs"></div><div class="tia-ops" id="tiaOps"></div>`;
  ecra.querySelector('.voltar').onclick = () => abrirTelemovel('mensagens');
  ls.set(tiaChave('abriu'), 1);
  const ver = tiaNovidadesPorVer(); if (ver.length) ls.set(tiaChave('vistas'), [...(ls.get(tiaChave('vistas')) || []), ...ver.map(n => n.id)]);
  const eraNova = window.tiaPonto === 1;
  await tiaLer(); tiaAtualizarPonto();
  if (!tiaMsgs.length) tiaComeco(eraNova && ver.length ? ver : []);
  else if (ver.length) tiaNovidade(ver);
  else tiaPintar();
  tiaVerificar();
}
const tiaAberta = () => !!document.getElementById('tiaMsgs')?.isConnected;
function tiaRedesenharSeAberta() {
  if (!tiaAberta()) return;
  if (tiaOps.some(o => o.cap)) tiaOps = tiaOpcoesCapitulo();   // o botão «Levar-me lá» segue o passo seguinte
  tiaPintar(true);
}

function tiaPintar(manter) {
  const box = document.getElementById('tiaMsgs'), ops = document.getElementById('tiaOps'); if (!box || !ops) return;
  const fim = !manter || box.scrollHeight - box.scrollTop - box.clientHeight < 90;
  box.innerHTML = tiaMsgs.slice(-40).map(m => m.cartao ? tiaCartaoHTML() : `<div class="cv-b ${m.de === 'eu' ? 'eu' : 'el'} fim"><span class="cv-t">${esc(tr(m.txt))}</span></div>`).join('')
    + (tiaOcupada ? '<div class="cv-b el fim cv-digita"><span class="cv-t cv-pts"><i></i><i></i><i></i></span></div>' : '');
  // opções com `rep`: à segunda vez ficam com «repetir» e só repetem a ação, sem encher a conversa com as mesmas mensagens
  ops.innerHTML = tiaOcupada ? '' : tiaOps.map((o, i) => `<button type="button" class="tia-op" data-i="${i}">${esc(tr(o.t))}${o.rep && tiaUsadas.has(o.t) ? ' · ' + esc(tr('repetir')) : ''}</button>`).join('');
  ops.querySelectorAll('.tia-op').forEach(b => b.onclick = () => {
    const o = tiaOps[+b.dataset.i]; if (!o) return;
    if (o.rep && tiaUsadas.has(o.t)) { o.f(); return; }
    if (o.rep) tiaUsadas.add(o.t);
    tiaMsgs.push({ de: 'eu', txt: o.t }); o.f();
    if (o.sai) { tiaMsgs.push({ de: 'tia', txt: (typeof o.resp === 'function' ? o.resp() : o.resp) || 'Boa! Eu fico por aqui. ' + TIA_ULTIMA }); tiaPintar(); }   // saiu da conversa (mapa/app): a Tia fala por último
  });
  if (fim) box.scrollTop = box.scrollHeight;
}
// a Tia diz uma ou mais mensagens (com os três pontinhos entre elas) e depois mostra as opções
async function tiaDiz(textos, opcoes) {
  tiaOps = []; tiaOcupada = true; tiaPintar();
  for (const t of [].concat(textos)) {
    await new Promise(r => setTimeout(r, 650));
    if (!tiaAberta()) { tiaOcupada = false; return; }
    tiaMsgs.push(typeof t === 'string' ? { de: 'tia', txt: t } : t);
    tiaOcupada = t !== [].concat(textos).slice(-1)[0]; tiaPintar();
  }
  tiaOcupada = false; tiaOps = opcoes; tiaPintar();
}

/* ---------- os nós da conversa ---------- */
function tiaComeco(novidades) {
  if (tiaCapituloAtivo() && tiaFeitos() === 0) {
    return tiaDiz(['Ei, vizinho! Chegaste agora ao bairro? Sou a Tia Dina. Aqui a vida é uma luta, mas eu ajudo-te.', 'Queres que te mostre o primeiro dia?'], [
      { t: 'Mostra-me o primeiro dia', f: tiaCapitulo },
      { t: 'Tenho uma pergunta', f: tiaMenu },
      { t: 'Já sei jogar', f: tiaSaltar },
    ]);
  }
  if (novidades.length) return tiaNovidade(novidades);
  tiaDiz('Olá, vizinho! Diz-me o que precisas.', tiaOpcoesMenu());
}
function tiaOpcoesMenu() {
  const o = [];
  if (tiaCapituloAtivo()) o.push({ t: `O meu primeiro dia (${tiaFeitos()}/5)`, f: tiaCapitulo });
  o.push(...TIA_TEMAS.map(t => ({ t: t.n, f: () => tiaTema(t) })));
  o.push({ t: 'O que há de novo?', f: () => tiaNovidade(TIA_NOVIDADES.slice(0, 1)) });
  return o;
}
function tiaMenu() { tiaDiz('Sobre o que queres falar?', tiaOpcoesMenu()); }
function tiaTema(t) {
  tiaDiz(`${t.n}: o que queres saber?`, [...t.qs.map((q, i) => ({ t: q[0], f: () => tiaResposta(t, i) })), { t: 'Voltar ao início', f: tiaMenu }]);
}
function tiaResposta(t, i) {
  const q = t.qs[i], ops = [];
  if (q[2]) ops.push({ t: q[3] || 'Levar-me lá', f: () => tiaIrApp(q[2]), sai: true, resp: 'Vai lá, vizinho! Quando voltares, eu cá estou. ' + TIA_ULTIMA });
  ops.push({ t: `Mais sobre ${t.n.toLowerCase()}`, f: () => tiaTema(t) }, { t: 'Outro assunto', f: tiaMenu }, { t: 'Era só isto, obrigado', f: tiaAdeus });
  tiaDiz([q[1], 'Tens mais alguma pergunta?'], ops);
}
function tiaAdeus() { tiaDiz(['Quando precisares, é só chamar. Estou sempre aqui no bairro, vizinho.', TIA_ULTIMA], [{ t: 'Voltar ao início', f: tiaMenu }]); }
function tiaNovidade(lista) {
  const n = lista[0];
  tiaDiz([n.txt], [{ t: n.ir, f: () => tiaIrApp(n.app), sai: true, rep: true, resp: () => n.app === 'campo' ? tiaCampoResp() : 'Vai lá ver! ' + TIA_ULTIMA }, { t: 'Voltar ao início', f: tiaMenu }]);
}
async function tiaSaltar() {
  tiaEst = { ...tiaEst, saltou: true }; window.tiaAtiva = false;
  await sb.rpc('guia_saltar');
  tiaDiz(['Então és da casa! Se precisares de mim, estou aqui nas Mensagens.', TIA_ULTIMA], [{ t: 'Tenho uma pergunta', f: tiaMenu }]);
}

/* ---------- Capítulo 1: o cartão com os passos (manhã / tarde / noite) ---------- */
async function tiaCapitulo() {
  await tiaVerificar();
  const k = tiaProximo();
  if (!tiaCapituloAtivo()) {
    return tiaDiz(tiaEst?.fim ? 'O primeiro dia já está feito, vizinho. Estás a safar-te bem!' : 'O Capítulo 1 é para quem acabou de chegar. Mas pergunta o que quiseres!', tiaOpcoesMenu());
  }
  tiaOps = [];
  tiaMsgs.push({ de: 'tia', txt: k >= 5 ? 'Estão todos feitos!' : TIA_PASSOS[k].fala }, { de: 'tia', cartao: true });
  tiaOcupada = false; tiaOps = tiaOpcoesCapitulo(); tiaPintar();
}
function tiaOpcoesCapitulo() {
  const k = tiaProximo(), o = [];
  if (k < 5) o.push({ t: TIA_PASSOS[k].ir, f: () => tiaLevar(k), cap: true, sai: true, resp: 'Vai lá! Eu aviso-te aqui quando o passo estiver feito.' });
  o.push({ t: 'Tenho uma pergunta', f: tiaMenu });
  return o;
}
function tiaCartaoHTML() {
  const atual = tiaProximo();
  let fase = '', h = `<div class="tia-cap"><div class="tia-cap-t"><b>${esc(tr('Capítulo 1 · Chegada ao bairro'))}</b><span>${tiaFeitos()}/5</span></div>
    <div class="tia-barra"><i style="width:${tiaFeitos() * 20}%"></i></div>`;
  TIA_PASSOS.forEach((p, k) => {
    if (p.fase !== fase) { fase = p.fase; h += `<div class="tia-fase">${esc(tr(fase))}</div>`; }
    const feito = tiaRecebido(k) || tiaFeito(k), at = k === atual;
    h += `<div class="tia-passo${feito ? ' feito' : at ? ' atual' : ''}"><i class="tia-bol">${feito ? TIA_CERTO : ''}</i>
      <span class="tia-p-t"><b>${esc(tr(p.t))}</b><small>${esc(tr(p.s))}</small></span><span class="tia-p-k">${feito ? esc(tr('Feito')) : '+' + TIA_PREMIOS[k]}</span></div>`;
  });
  return h + '</div>';
}

/* ---------- O campo de futebol (Penáltis, Desafio de Moda) ---------- */
// campos que existem no jogo: Polana Caniço, Alto Maé e Mussequene. Se não estás num deles, a Tia manda-te à Paragem de Chapas.
const TIA_CAMPOS = ['polana_canico', 'alto_mae', 'mussequene'];
const tiaCampoObj = () => (typeof cena !== 'undefined' && cena?.tipo === 'bairro' && cena.objetos) ? cena.objetos.find(o => /^Campo /.test(o.spec?.nome || '')) || null : null;
const tiaCampoBairro = () => bairro(TIA_CAMPOS.includes(J?.bairro) ? J.bairro : TIA_CAMPOS[0])?.nome || '';
function tiaCampoResp() {
  return (tiaCampoObj() ? 'O campo está aqui mesmo no bairro, vizinho. Segue o pino e toca nele para jogar. '
    : `O campo mais perto fica em ${tiaCampoBairro()}. Vai à Paragem de Chapas, apanha o chapa para lá e encontras o campo. `) + TIA_ULTIMA;
}
function tiaCampoIr() {
  fecharTelemovel?.();
  const o = tiaCampoObj();
  if (o) { tiaAlvo = 'campo'; setTimeout(() => typeof andarAte === 'function' && andarAte(o), 350); }
  else { tiaAlvo = 'paragem'; setTimeout(() => typeof irParaParagem === 'function' && irParaParagem(), 350); }
}

/* ---------- «Levar-me lá» ---------- */
// fecha o telemóvel para se ver o mundo e o pino a saltitar
function tiaLevar(k) {
  tiaAlvo = k;
  if (k === 0) return tiaIrApp('vagas');
  if (k === 4) return tiaIrApp('eu');
  fecharTelemovel?.();
  setTimeout(() => {
    if (k === 3) return document.getElementById('bFalar')?.click();
    const o = k === 1 ? tiaTrabalho() : tiaCantina();
    if (o && typeof tocarObjeto === 'function') tocarObjeto(o);
    else if (k === 1) abrirTelemovel('vagas');
    else toast(tr('Procura uma cantina ou barraca no bairro e toca nela.'), 'info', 5000);
  }, 350);
}
// abre uma app do telemóvel (ou o atalho «procurar»)
function tiaIrApp(app) {
  if (app === 'campo') return tiaCampoIr();
  if (app === 'procurar') { if (typeof abrirTelemovel === 'function') abrirTelemovel('procurar'); return; }
  abrirTelemovel(app);
}
// o sítio do teu trabalho, se for neste bairro
function tiaTrabalho() {
  if (typeof cena === 'undefined' || cena?.tipo !== 'bairro' || !cena.objetos || !J?.emprego) return null;
  return cena.objetos.find(o => o.spec?.acao?.some?.(a => a.t === 'emprego' && a.id === J.emprego)) || null;
}
// a cantina (ou outro sítio de comer) mais perto, no bairro onde estás
function tiaCantina() {
  if (typeof cena === 'undefined' || cena?.tipo !== 'bairro' || !cena.objetos || !eu) return null;
  const todos = cena.objetos.filter(o => o.spec?.acao?.some?.(a => a.t === 'comida'));
  const sitios = todos.filter(o => !o.spec.acao.some(a => a.t === 'paragem')), c = sitios.length ? sitios : todos;   // uma cantina a sério antes da paragem
  if (!c.length) return null;
  return c.sort((a, b) => Math.hypot(a.x - eu.x, a.y - eu.y) - Math.hypot(b.x - eu.x, b.y - eu.y))[0];
}
// 2.5D: um marcador a saltitar por cima do sítio do passo (chamado pelo jogo ao desenhar as etiquetas)
function tiaPino(ecraDe, t) {
  if (tiaAlvo === 'paragem' && tiaCampoObj()) tiaAlvo = 'campo';   // já chegaste a um bairro com campo
  if (tiaAlvo !== 1 && tiaAlvo !== 2 && tiaAlvo !== 'campo' && tiaAlvo !== 'paragem') return;
  if (typeof ctx === 'undefined') return;
  const o = tiaAlvo === 2 ? tiaCantina() : tiaAlvo === 'campo' ? tiaCampoObj() : tiaAlvo === 'paragem' ? (tiaCampoObj() ? null : cena?.objetos?.find(x => x.kind === 'paragem')) : tiaTrabalho(); if (!o) return;
  const [sx, sy] = ecraDe(o.x + o.w / 2, o.y + o.d / 2, (o.h || 30) + 46 + Math.sin(t / 260) * 5);
  if (!isFinite(sx) || !isFinite(sy)) return;
  const txt = tr(tiaAlvo === 2 ? 'Come aqui' : tiaAlvo === 'campo' ? 'Joga aqui' : tiaAlvo === 'paragem' ? 'Chapa para o campo' : 'Trabalha aqui');
  ctx.save();
  ctx.font = '800 13px Figtree, Inter, sans-serif'; const w = ctx.measureText(txt).width + 20;
  ctx.fillStyle = '#2dd4bf'; ctx.strokeStyle = '#06201d'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(sx - w / 2, sy - 52, w, 26, 13) : ctx.rect(sx - w / 2, sy - 52, w, 26); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#06201d'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, sx, sy - 39);
  ctx.beginPath(); ctx.moveTo(sx, sy + 14); ctx.lineTo(sx - 13, sy - 4); ctx.arc(sx, sy - 10, 14, Math.PI * 0.82, Math.PI * 0.18); ctx.closePath();
  ctx.fillStyle = '#2dd4bf'; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(sx, sy - 10, 5.5, 0, Math.PI * 2); ctx.fillStyle = '#06201d'; ctx.fill();
  ctx.restore();
}
window.tiaPino = tiaPino;
