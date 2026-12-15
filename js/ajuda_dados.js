/* ============================================================
   Vida em Moz — conteúdo da Ajuda (Telemóvel › Ajuda). Revisto a 2026-12-15 contra o jogo e a base de dados.
   Antes este ficheiro estava vazio e a Ajuda aparecia sem perguntas.
   Como editar: cada pergunta tem  id (único), tema (chave de `temas`), q (pergunta), a (resposta, simples e curta)
   e, se quiseres o botão «Levar-me lá», app: nome da app do telemóvel (ver `abrirTelemovel`).
   REGRA: só escrever números que existam no jogo (preços, prémios, limites). Se mudares o jogo, muda aqui.
   `temas`: chave → [nome do ícone (ver icones.js), título].
   ============================================================ */
const AJUDA_DADOS = {
  temas: {
    comeco: ['estrela', 'Começar'],
    dinheiro: ['grafico', 'Dinheiro'],
    trabalho: ['vagas', 'Trabalho e estudo'],
    comida: ['fome', 'Comida e energia'],
    casa: ['sofa', 'Casa'],
    viagens: ['carro', 'Viagens'],
    social: ['falar', 'Amigos e amor'],
    negocios: ['capelo', 'Negócios e banco'],
    risco: ['admin', 'Crime e polícia'],
    conta: ['gema', 'Rubi e conta']
  },
  perguntas: [
    // ---------- Começar ----------
    { id: 'por-onde-comeco', k: 'comecar inicio novato tutorial primeiro dia jogar', tema: 'comeco', q: 'Por onde começo?', a: 'Segue o guia do novato: come algo barato, arranja um emprego em Vagas, faz o teu primeiro turno, escolhe o teu sonho em Objetivos e diz olá ao bairro. Cada passo dá um prémio em MT.', app: 'objetivos' },
    { id: 'lotaria-da-vida', k: 'lotaria nascer sorte classe rico pobre musseque', tema: 'comeco', q: 'O que é a Lotaria da Vida?', a: 'Ninguém escolhe onde nasce. Ao criar a personagem, a sorte decide: 6 em cada 10 nascem no musseque com 1.400 MT, 3 em 10 na classe média com 11.000 MT e 1 em 10 numa família rica com 110.000 MT. Depois, o resto é tua luta.' },
    { id: 'o-que-sao-as-barras', k: 'barras energia fome barriga humor saude estado', tema: 'comeco', q: 'O que são a energia, a barriga, o humor e a saúde?', a: 'Energia: gastas a trabalhar e a viajar. Barriga: desce cerca de 3 pontos por hora; com a barriga vazia perdes energia e saúde. Humor: sobe com comida boa, amigos e lazer. Saúde: cuida dela comendo, dormindo e evitando riscos.' },
    { id: 'moeda', k: 'mola mt metical dinheiro moeda rubi', tema: 'comeco', q: 'Que dinheiro é este?', a: 'O dinheiro do jogo chama-se Mola e escreve-se MT (metical). Vês a tua carteira no canto do ecrã. O Rubi é a moeda especial, opcional, que se compra em Telemóvel › Rubi.' },
    { id: 'o-que-fazer-agora', k: 'fazer agora perdido ajuda sugestao', tema: 'comeco', q: 'Não sei o que fazer agora', a: 'Abre Ajuda e olha para «O que fazer agora»: o jogo diz-te o mais urgente (comer, descansar, arranjar emprego). Se estiver tudo bem, faz um turno, estuda ou convida alguém para conversar.' },

    // ---------- Dinheiro ----------
    { id: 'como-ganho-mola', k: 'ganhar dinheiro mola rico trabalhar', tema: 'dinheiro', q: 'Como ganho dinheiro?', a: 'Trabalha num emprego (turnos), faz biscates, colhe as tuas lavras ou abre um negócio em Empresas, que fatura todos os dias mesmo quando não jogas. Estudar abre empregos que pagam mais.', app: 'vagas' },
    { id: 'estou-sem-dinheiro', k: 'sem dinheiro pobre falido pais mesada', tema: 'dinheiro', q: 'Estou sem dinheiro, e agora?', a: 'Pede dinheiro aos teus pais (1 vez por dia: 70 MT no musseque, 350 na classe média, 1.400 nas famílias ricas), faz um biscate (36 a 216 MT) ou um turno. Sem dinheiro para viajar, há a boleia grátis.' },
    { id: 'biscates', k: 'biscate biscato trabalho rapido zungar', tema: 'dinheiro', q: 'O que é um biscate?', a: 'Um trabalho rápido nos edifícios que os têm: paga entre 36 e 216 MT, gasta 15 de energia e só podes fazer 1 por hora. Serve para desenrascar quando estás sem dinheiro.' },
    { id: 'enviar-mola', k: 'enviar transferir pagar mola dinheiro amigo', tema: 'dinheiro', q: 'Como envio dinheiro a outro jogador?', a: 'Abre Transferir, escreve o nome da pessoa e o valor. Chega na hora e sem taxas.', app: 'mola' },
    { id: 'impostos', k: 'imposto irps desconto salario seguranca social', tema: 'dinheiro', q: 'Porque me descontam no salário?', a: 'Nos empregos formais (os que pedem estudo 2 ou mais, e os públicos) descontam 3% de segurança social e há imposto (IRPS) por escalões do salário da semana (segunda a domingo): até 3.000 MT não pagas nada, depois 10%, 15% acima de 8.000, 20% acima de 20.000 e 25% acima de 50.000. É retido em cada turno; os biscates e empregos informais não pagam.' },

    // ---------- Trabalho e estudo ----------
    { id: 'arranjar-emprego', k: 'emprego trabalho vaga vagas aceitar', tema: 'trabalho', q: 'Como arranjo emprego?', a: 'Telemóvel › Vagas, escolhe um trabalho para o qual tens o estudo pedido e carrega em Aceitar. Sem estudo já há: Segurança na Baixa (710 MT por turno), Empregado de Loja (790), Motorista de Chapa em Maxaquene (860) ou Vendedor no Mercado em Polana Caniço (570).', app: 'vagas' },
    { id: 'como-funcionam-turnos', k: 'turno turnos trabalhar posto periodo experimental', tema: 'trabalho', q: 'Como funcionam os turnos?', a: 'Vai ao posto do teu trabalho (o bairro está nas Vagas) e carrega em Trabalhar. Cada turno gasta energia. Os 3 primeiros turnos da tua vida pagam 80% (período experimental); depois pagas 100%. Alguns empregos só funcionam em certas horas.', app: 'vagas' },
    { id: 'espera-entre-turnos', k: 'espera pausa turno minutos', tema: 'trabalho', q: 'Porque tenho de esperar entre turnos?', a: 'Nos empregos formais (estudo 2 ou mais, ou públicos) há uma pausa de 10 minutos entre turnos. Nos empregos sem estudo podes repetir logo, se tiveres energia.' },
    { id: 'estudar', k: 'estudar universidade curso escola faculdade diploma', tema: 'trabalho', q: 'Como estudo?', a: 'Telemóvel › Universidade. Há 4 universidades: a Eduardo Mondlane (Alto Maé), a Politécnica (Bairro Central), a Pedagógica (Maxaquene) e a São Tomás (Costa do Sol). Também há cursos curtos: Carta de condução, Inglês, Informática, Atendimento, Gestão de equipas e Curso técnico.', app: 'universidade' },
    { id: 'estudo-empregos', k: 'estudo nivel emprego melhor medico enfermeiro', tema: 'trabalho', q: 'Para que serve estudar?', a: 'O estudo abre empregos melhores. Por exemplo: Enfermeiro/a (estudo 4) paga 2.000 MT por turno, Empresário/a (estudo 5) 8.600 e Médico/a (estudo 7) 5.700. Estudar custa dinheiro e tempo, por isso começa devagar.', app: 'universidade' },
    { id: 'promocao', k: 'promocao aumento salario cargo', tema: 'trabalho', q: 'Como peço uma promoção?', a: 'Faz turnos e mantém o desempenho; depois pede a promoção no Perfil. Cada promoção dá mais 25% de salário.', app: 'eu' },
    { id: 'mudar-emprego', k: 'mudar trocar emprego demitir largar', tema: 'trabalho', q: 'Posso mudar de emprego?', a: 'Sim. Abre Vagas e aceita outro; ou larga o atual. Escolhe sempre o que pagar mais entre os que já podes ter.', app: 'vagas' },

    // ---------- Comida e energia ----------
    { id: 'como-comer', k: 'comer comida fome restaurante barraca cantina', tema: 'comida', q: 'Como como?', a: 'Vai a uma barraca, cantina ou restaurante, toca no balcão e escolhe a comida. Comer enche a barriga e dá humor e energia. Em Polana Caniço tens a Barraca do Zé.' },
    { id: 'comida-barata', k: 'barato comida matapa xima nhemba prato', tema: 'comida', q: 'O que é bom e barato?', a: 'Pratos simples enchem muito por pouco: Feijão Nhemba 5 MT (+20 barriga), Madondo 6 MT (+25), Xima com Galinha 9 MT (+28) e Matapa 11 MT (+30). Pratos caros dão mais humor, mas não enchem mais do que isso.' },
    { id: 'barriga-cheia', k: 'cheio barriga desperdicio comer demais', tema: 'comida', q: 'Posso comer com a barriga cheia?', a: 'A barriga não passa de 100, por isso comer quando já estás cheio desperdiça comida e dinheiro (só ganhas humor e energia). O jogo avisa-te quando passas de 90.' },
    { id: 'recuperar-energia', k: 'energia cansado descansar recuperar cafe dormir', tema: 'comida', q: 'Como recupero energia?', a: 'Dormir na cama da tua casa dá +40 de energia. Sozinha, a energia volta cerca de 10 pontos por hora (até 12 horas) mesmo quando não estás a jogar. Um café (1 MT) dá +20 num aperto.' },
    { id: 'fome-saude', k: 'fome morrer saude vazia nao comer', tema: 'comida', q: 'O que acontece se não comer?', a: 'A barriga desce cerca de 3 pontos por hora, mesmo quando estás fora. Com a barriga vazia perdes energia e a saúde começa a cair. Come antes de trabalhar.' },

    // ---------- Casa ----------
    { id: 'dormir', k: 'dormir cama pensao banco noite sono', tema: 'casa', q: 'Onde durmo?', a: 'Em casa, toca na cama. Longe de casa, carrega em Casa › Dormir aqui: uma pensão custa 180 MT a noite e, sem dinheiro, dormes num banco da paragem.' },
    { id: 'arrendar-comprar', k: 'arrendar alugar comprar casa renda morar apartamento', tema: 'casa', q: 'Como arrendo ou compro casa?', a: 'Abre Imóveis, ou toca num prédio na rua. A renda paga-se sozinha todos os dias. Comprar custa 60 dias de renda, e depois nunca mais pagas renda; as casas que não usas podes arrendar a outros.', app: 'imoveis' },
    { id: 'decorar', k: 'decorar mobilia moveis arrumar', tema: 'casa', q: 'Como decoro a minha casa?', a: 'Vai para casa (botão Casa) e carrega em Decorar. Os móveis que compras ficam no armazém até os colocares.' },
    { id: 'comprar-moveis', k: 'comprar moveis loja sofa cama tv', tema: 'casa', q: 'Onde compro móveis?', a: 'Em Telemóvel › Loja (entrega em casa, um pouco mais caro) ou nas lojas de móveis. Os móveis de luxo estão no Casa & Design, em Sommerschield.', app: 'loja' },
    { id: 'convidar-casa', k: 'convidar casa visita amigo', tema: 'casa', q: 'Como convido alguém para a minha casa?', a: 'Toca na pessoa e escolhe «Convidar para a minha casa». Só dá com amigos, família ou o teu par.' },

    // ---------- Viagens ----------
    { id: 'viajar', k: 'viajar chapa transporte paragem taxi kupapata bairro', tema: 'viagens', q: 'Como viajo para outro bairro?', a: 'Vai à paragem de chapas do teu bairro, escolhe o destino e o transporte. O chapa é o mais barato; a kupapata (mota) custa mais; o táxi custa mais e cansa menos. O preço e o cansaço aparecem antes de confirmares.' },
    { id: 'preco-viagem', k: 'preco viagem gasolina combustivel estrada', tema: 'viagens', q: 'Porque o preço da viagem muda?', a: 'Os transportes a gasolina acompanham o preço do combustível do dia (vês em Governo). Estradas más também cansam mais dentro da mesma província.' },
    { id: 'sem-dinheiro-viajar', k: 'boleia sem dinheiro preso longe', tema: 'viagens', q: 'Estou sem dinheiro e preso noutro bairro', a: 'Quem não tem dinheiro nem para o transporte mais barato pode apanhar boleia: é grátis, mas cansa mais e demora.' },
    { id: 'aviao-barco', k: 'aviao aeroporto ferry catembe barco provincia', tema: 'viagens', q: 'Como vou para outra província ou para Catembe?', a: 'Para outras províncias usa o autocarro ou o avião (aeroporto do Bairro Central). Para Catembe apanha o ferry no cais, na Costa do Sol. Com tempestade os barcos não saem.' },

    // ---------- Amigos e amor ----------
    { id: 'fazer-amigos', k: 'amigo amigos amizade conhecer', tema: 'social', q: 'Como faço amigos?', a: 'Toca noutro jogador e escolhe Conversar, Elogiar ou «Pedir amizade». Em Social também podes procurar pelo nome.', app: 'social' },
    { id: 'mensagens', k: 'mensagem privada conversa chat falar dm', tema: 'social', q: 'Como falo em privado?', a: 'Abre Mensagens, ou toca na pessoa e escolhe Mensagem. No chat do bairro falas com todos os que estão lá.', app: 'mensagens' },
    { id: 'namorar', k: 'namorar namoro namorada namorado paquera encontro sair', tema: 'social', q: 'Como namoro?', a: 'Toca na pessoa e escolhe Namoriscar ou «Convidar para sair». Quando se derem bem, «Pedir em namoro». Só jogadores que confirmaram ter 18 anos ou mais.', app: 'social' },
    { id: 'casar', k: 'casar casamento casa-se noivo noiva alambamento marido mulher esposa', tema: 'social', q: 'Como me caso?', a: 'Quando já namoram, toca no teu par e escolhe «Pedir em casamento». Quem pede paga o alambamento de 7.100 MT.', app: 'social' },
    { id: 'bebe', k: 'bebe filho filha adotar gravida crianca familia', tema: 'social', q: 'Como tenho um bebé?', a: 'Casais: toca no teu par e escolhe «Ter um bebé». Quem tem casa também pode adotar em Família.', app: 'familia' },

    // ---------- Negócios e banco ----------
    { id: 'abrir-negocio', k: 'negocio empresa cantina loja abrir investir', tema: 'negocios', q: 'Como abro um negócio?', a: 'Telemóvel › Empresas. Uma Cantina é o primeiro passo: vende todos os dias, mesmo quando não jogas, e podes crescer para lojas e filiais. Deixa sempre dinheiro na caixa para pagar salários.', app: 'empresas' },
    { id: 'banco', k: 'banco poupar juros guardar deposito', tema: 'negocios', q: 'Para que serve o banco?', a: 'O que está no banco ganha juros e os ladrões não o roubam. Deposita o que não vais gastar logo.', app: 'banco' },
    { id: 'credito', k: 'credito emprestimo divida pedir banco', tema: 'negocios', q: 'Como peço um crédito?', a: 'No Banco, depois do teu 1.º dia de jogo. Há uma comissão de 5% e tens 7 dias para pagar. O limite sobe com a reputação, o estudo, o salário e os imóveis.', app: 'banco' },
    { id: 'empregados', k: 'empregado contratar empregada cozinheiro motorista', tema: 'negocios', q: 'Posso contratar empregados?', a: 'Sim, se tiveres casa: Telemóvel › Empregados. O salário sai sozinho da tua carteira todos os dias; sem dinheiro, vão-se embora.', app: 'empregados' },

    // ---------- Crime e polícia ----------
    { id: 'assaltar', k: 'assaltar roubar ladrao crime', tema: 'risco', q: 'Posso assaltar alguém?', a: 'Sim, mas é arriscado: podes ser apanhado, preso e ficar com cadastro. Só se assalta quem está no mesmo bairro, e os jogadores novos estão protegidos durante os primeiros 3 dias.' },
    { id: 'fui-roubado', k: 'roubado roubo queixa ladrao policia', tema: 'risco', q: 'Fui roubado, o que faço?', a: 'Tens 3 dias para fazer queixa em Justiça. Guarda o dinheiro no banco para os ladrões não o apanharem.', app: 'justica' },
    { id: 'cadeia', k: 'cadeia preso prisao fianca policia', tema: 'risco', q: 'Estou preso, como saio?', a: 'Cumpre a pena ou paga a fiança na secretaria da cadeia. Vê o tempo que falta em Justiça.', app: 'justica' },

    // ---------- Rubi e conta ----------
    { id: 'rubi', k: 'rubi premium gema comprar', tema: 'conta', q: 'O que é o Rubi?', a: 'É a moeda especial do jogo, opcional. Compra-se em Telemóvel › Rubi e serve para extras exclusivos e atalhos. Podes jogar sem gastar Rubi.', app: 'ouro' },
    { id: 'comprei-rubi-nao-chegou', k: 'rubi pagamento comprei nao chegou problema', tema: 'conta', q: 'Comprei Rubi e não apareceu', a: 'Espera um minuto e volta a abrir o jogo. Se continuar sem aparecer, escreve-nos em «Reportar um problema», com a hora da compra.' },
    { id: 'mudar-visual', k: 'visual cabelo roupa aparencia cor', tema: 'conta', q: 'Como mudo o visual?', a: 'Em Perfil › Mudar o visual: cabelo, roupa e cores.', app: 'eu' },
    { id: 'mudar-lingua', k: 'lingua idioma portugues ingles frances', tema: 'conta', q: 'Como mudo a língua?', a: 'Em Perfil › Idioma. Há português, inglês e francês.', app: 'eu' },
    { id: 'contas-por-aparelho', k: 'contas conta varias aparelho dispositivo', tema: 'conta', q: 'Posso ter várias contas?', a: 'Cada aparelho pode ter no máximo 3 contas. Não é permitido jogar sem conta.' },
    { id: 'reportar', k: 'erro bug problema ideia reportar sugestao', tema: 'conta', q: 'Encontrei um erro ou tenho uma ideia', a: 'Em Ajuda, toca em «Reportar um problema» ou escreve a tua pergunta na caixa «Não encontraste a resposta?». Lemos tudo.' }
  ]
};
