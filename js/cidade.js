/* ============================================================
   Vida em Moz — os bairros
   Mapa 33x33: estradas em 9-10, 20-21, 31-32; quarteirões 3x3.
   Cada quarteirão tem 2 lotes: lado 0 (frente para baixo, porta +y)
   e lado 1 (à direita, porta +x). Lote n = quarteirão*2 + lado.
   ============================================================ */
const MAPA = 33, ESTRADAS = [9, 20, 31], ORIG = [0, 11, 22], ESTRADAS_BASE = ESTRADAS;
// FILA 0dm-1 (dono, 5 nov): bairros maiores — cada bairro pode ter mais quarteirões (grade: 4 → 4×4 em vez de 3×3).
// Os quarteirões 0–8 ficam onde sempre estiveram; os novos juntam-se à direita e em baixo (lotes 18+).
function gradeDe(id) {
  const n = BAIRROS_MAPA[id]?.grade || 3, orig = Array.from({ length: n }, (_, i) => i * 11);
  return { n, W: n * 11, ORIG: orig, ESTR: orig.map(o => o + 9) };
}
function blocoDe(q, n = 3) {
  if (q < 9) return [q % 3, Math.floor(q / 3)];
  const extra = [];
  for (let qi = 0; qi < n; qi++) for (let qj = 0; qj < n; qj++) if (qi >= 3 || qj >= 3) extra.push([qi, qj]);
  extra.sort((a, b) => (a[1] >= 3) - (b[1] >= 3) || a[1] - b[1] || a[0] - b[0]);   // primeiro a coluna nova (de cima para baixo), depois a linha nova
  return extra[q - 9] || [0, 0];
}
const CH = { relva: 0, terra: 1, areia: 2, mar: 3, asfalto: 4, passeio: 5, praca: 6, terraEstrada: 7 };
const COR_CHAO = ['#6f9b4a', '#b4683f', '#e9d39c', '#2b84ad', '#4b4c52', '#bdb5a8', '#d3c7b2', '#9c5a36'];

// básicos + 3 extras que rodam todos os dias (cada bairro calha numa combinação diferente)
const COMIDA_RODA = ['amendoim_torr', 'caju_assado', 'banana_frita', 'sumo_caju', 'sumo_manga', 'batata_doce', 'mucapata', 'madondo', 'nhemba', 'pao_bife', 'xima', 'pirao'];
const DIA_COMIDA = Math.floor(Date.now() / 864e5);
const CANTINA = ['prego_pao', 'cerveja_2m', 'xima', 'matapa', 'refrigerante', 'cafe', ...[0, 3, 6, 9].map(k => COMIDA_RODA[(DIA_COMIDA + k) % COMIDA_RODA.length])];
// bares: cerveja 2M, refrigerante, vinho, amendoim e caju para petiscar
const BAR = ['cerveja_2m', 'vinho_verde', 'refrigerante', 'cafe', 'sumo_manga', 'amendoim_torr', 'caju_assado'];
// quarteirões candidatos a outdoor, por ordem; cada bairro fica com até OUTDOORS_POR_BAIRRO (lugares A–E)
const OUTDOOR_QUARTEIROES = [[1, 1], [2, 0], [0, 2], [2, 2], [1, 0], [0, 1], [2, 1], [1, 2], [0, 0]];
const OUTDOORS_POR_BAIRRO = 5;

// Lote 9 (quarteirão central, lado direito) é sempre a paragem.
const BAIRROS_MAPA = {
  cadeia: {
    chao: CH.terra, estradaFora: CH.terraEstrada, decor: { arvore: 0.01 },
    lotes: [
      { s: 0, nome: 'Refeitório', emoji: '🥣', w: 5, d: 4, h: 22, cor: '#9aa3ab', telhado: 'zinco', acao: [{ t: 'cadeia', o: 'comer' }] },
      { s: 1, nome: 'Oficina', emoji: '🔨', w: 3, d: 5, h: 24, cor: '#7f8a93', telhado: 'zinco', acao: [{ t: 'cadeia', o: 'trabalhar' }] },
      { s: 2, nome: 'Pátio', emoji: '🏀', w: 5, d: 4, h: 4, cor: '#a9a39a', telhado: 'plano', acao: [{ t: 'cadeia', o: 'treinar' }, { t: 'cadeia', o: 'cartas' }] },
      { s: 4, nome: 'Secretaria', emoji: '📋', w: 4, d: 4, h: 30, cor: '#d8d0c0', telhado: 'plano', acao: [{ t: 'cadeia', o: 'fianca' }, { t: 'cadeia', o: 'precaria' }, { t: 'info', txt: 'Advogados, visitas e fianças. Tudo com muito carimbo.' }] },
      { s: 6, nome: 'Pavilhão A', emoji: '⛓️', w: 5, d: 3, h: 34, cor: '#8a8a8a', telhado: 'plano', acao: [{ t: 'info', txt: 'Celas cheias. Cada um conta a sua história — e todos são inocentes.' }] },
      { s: 13, nome: 'Pavilhão B', emoji: '⛓️', w: 3, d: 4, h: 34, cor: '#8a8a8a', telhado: 'plano', acao: [{ t: 'info', txt: 'Dorme-se mal, mas dorme-se.' }] },
      { s: 12, nome: 'Torre de vigia', emoji: '🗼', w: 2, d: 2, h: 60, cor: '#6a6a6a', telhado: 'plano', acao: [{ t: 'info', txt: 'Nem penses em fugir.' }] },
    ]
  },
  // ── Maputo (Vida em Moz) ──────────────────────────────────────────────────
  polana_canico: {
    chao: CH.terra, estradaFora: CH.terraEstrada, decor: { casinha: 0.12, palmeira: 0.03, arvore: 0.02, carro: 0.02 }, telhadoCasinha: 'zinco',
    lotes: [
      { s: 0, nome: 'Mercado de Polana Caniço', emoji: '🧺', w: 5, d: 4, h: 18, cor: '#f07c2a', telhado: 'zinco', toldo: '#2f8f5b', acao: [{ t: 'lazer', id: 'mercado' }, { t: 'comida', ids: CANTINA }, { t: 'emprego', id: 'vendedor_mercado' }] },
      { s: 1, nome: 'Terminal de Chapas', emoji: '🚐', w: 3, d: 4, h: 22, cor: '#3d7cc9', telhado: 'zinco', acao: [{ t: 'emprego', id: 'motorista_chapa' }, { t: 'emprego', id: 'cobrador_chapa' }] },
      { s: 2, nome: 'Quintal', emoji: '🛖', w: 4, d: 4, h: 24, cor: '#d9cbb0', telhado: 'zinco', acao: [{ t: 'casa', id: 'quarto_polana_canico' }, { t: 'casa', id: 'quintal_polana' }] },
      { s: 3, nome: 'Campo de Futebol', emoji: '⚽', w: 4, d: 3, h: 5, cor: '#4f9a3c', telhado: 'plano', acao: [{ t: 'grupos', tipo: 'clube' }] },
      { s: 4, nome: 'Igreja', emoji: '⛪', w: 4, d: 4, h: 46, cor: '#f2efe8', telhado: 'telha', acao: [{ t: 'grupos', tipo: 'igreja' }] },
      { s: 5, nome: 'Centro de Saúde', emoji: '🏥', w: 3, d: 4, h: 30, cor: '#f2f2f2', telhado: 'plano', toldo: '#2f8f5b', acao: [{ t: 'saude', txt: 'Centro de saúde público e farmácia.' }] },
      { s: 6, nome: 'Obra', emoji: '🧱', w: 4, d: 3, h: 16, cor: '#a9a39a', telhado: 'plano', acao: [{ t: 'biscato' }] },
      { s: 8, nome: 'Esquina da Noite', emoji: '🕶️', w: 3, d: 3, h: 18, cor: '#4a4040', telhado: 'zinco', acao: [{ t: 'crime', tipos: ['carteira', 'burla'] }] },
      { s: 15, nome: 'Barraca do Zé', emoji: '🍺', w: 3, d: 3, h: 22, cor: '#2f8f5b', telhado: 'zinco', toldo: '#f5b81c', acao: [{ t: 'comida', ids: [...BAR, 'pao_bife'] }] },
    ]
  },
  maxaquene: {
    chao: CH.terra, estradaFora: CH.terraEstrada, decor: { casinha: 0.10, palmeira: 0.03, arvore: 0.03, carro: 0.02 }, telhadoCasinha: 'zinco',
    lotes: [
      { s: 0, nome: 'Mercado do Maxaquene', emoji: '🧺', w: 5, d: 4, h: 18, cor: '#f07c2a', telhado: 'zinco', toldo: '#2f8f5b', acao: [{ t: 'lazer', id: 'mercado' }, { t: 'comida', ids: CANTINA }] },
      { s: 1, nome: 'Paragem dos Chapas', emoji: '🚐', w: 3, d: 4, h: 22, cor: '#3d7cc9', telhado: 'zinco', acao: [{ t: 'emprego', id: 'motorista_chapa' }, { t: 'emprego', id: 'cobrador_chapa' }] },
      { s: 2, nome: 'Casas de Madeira e Zinco', emoji: '🛖', w: 4, d: 4, h: 24, cor: '#c9b89a', telhado: 'zinco', acao: [{ t: 'casa', id: 'barraca_maxaquene' }, { t: 'casa', id: 'casa_bloco_maxaquene' }] },
      { s: 4, nome: 'Igreja Assembleias de Deus', emoji: '⛪', w: 4, d: 4, h: 46, cor: '#f2efe8', telhado: 'telha', acao: [{ t: 'grupos', tipo: 'igreja' }] },
      { s: 5, nome: 'Farmácia Maxaquene', emoji: '💊', w: 3, d: 4, h: 28, cor: '#d4efd4', telhado: 'plano', toldo: '#2f8f5b', acao: [{ t: 'saude', txt: 'Farmácia e pequeno consultório.' }] },
      { s: 6, nome: 'Cantina da Fatima', emoji: '🍲', w: 4, d: 3, h: 24, cor: '#e8c547', telhado: 'zinco', toldo: '#e0313f', acao: [{ t: 'comida', ids: CANTINA }, { t: 'lazer', id: 'bola' }] },
      { s: 8, nome: 'Beco Escuro', emoji: '🕶️', w: 3, d: 3, h: 18, cor: '#4a4040', telhado: 'zinco', acao: [{ t: 'crime', tipos: ['carteira', 'burla'] }] },
    ]
  },
  baixa: {
    chao: CH.praca, estradaFora: CH.asfalto, decor: { predio: 0.06, arvore: 0.05, palmeira: 0.03, carro: 0.05 },
    lotes: [
      { s: 0, nome: 'Estação de Caminhos de Ferro', emoji: '🚂', w: 5, d: 4, h: 44, cor: '#c0392b', telhado: 'telha', acao: [{ t: 'info', txt: 'Arquitetura colonial, comboios para Gaza e Inhambane.' }, { t: 'estacao' }] },
      { s: 1, nome: 'Banco Comercial', emoji: '🏦', w: 3, d: 4, h: 60, cor: '#1d3c5e', telhado: 'plano', antena: true, acao: [{ t: 'banco' }, { t: 'emprego', id: 'funcionario_pub' }] },
      { s: 2, nome: 'Mercado Central', emoji: '🏪', w: 5, d: 4, h: 28, cor: '#e8c547', telhado: 'zinco', toldo: '#2f8f5b', acao: [{ t: 'lazer', id: 'mercado' }, { t: 'comida', ids: CANTINA }, { t: 'emprego', id: 'vendedor_mercado' }] },
      { s: 3, nome: 'Praça dos Trabalhadores', emoji: '🏛️', w: 4, d: 3, h: 5, cor: '#6f9b4a', telhado: 'plano', acao: [{ t: 'info', txt: 'O coração histórico de Maputo. Palmeiras e bons ventos.' }, { t: 'grupos', tipo: 'associacao' }] },
      { s: 4, nome: 'Ministério das Obras', emoji: '🏢', w: 4, d: 4, h: 70, cor: '#e8dcc0', telhado: 'plano', toldo: '#c0392b', acao: [{ t: 'governo' }, { t: 'emprego', id: 'funcionario_pub' }] },
      { s: 5, nome: 'Hospital Central', emoji: '🏥', w: 4, d: 5, h: 50, cor: '#f2f2f2', telhado: 'plano', toldo: '#e0313f', acao: [{ t: 'saude', txt: 'O maior hospital público de Moçambique.' }, { t: 'emprego', id: 'medico' }, { t: 'emprego', id: 'enfermeiro' }] },
      { s: 6, nome: 'Pastelaria Rosa', emoji: '☕', w: 3, d: 3, h: 24, cor: '#f2c6a0', telhado: 'plano', toldo: '#e86aa6', acao: [{ t: 'comida', ids: CANTINA }] },
      { s: 10, nome: 'ISCAM — Contabilidade e Auditoria', emoji: '🎓', w: 5, d: 4, h: 48, cor: '#e9dcc4', telhado: 'plano', toldo: '#8a1c2b', v: 'colonial', acao: [{ t: 'univ', id: 'isaf' }] },
      { s: 8, nome: 'Tribunal Judicial', emoji: '⚖️', w: 4, d: 4, h: 46, cor: '#d8d0c0', telhado: 'plano', acao: [{ t: 'info', txt: 'Onde se decide quem tem razão — e quem paga.' }, { t: 'governo' }, { t: 'emprego', id: 'advogado' }] },
      { s: 7, nome: 'Prédio de Apartamentos', emoji: '🏢', w: 4, d: 4, h: 56, cor: '#e8dcc0', telhado: 'plano', toldo: '#8a1c2b', acao: [{ t: 'casa', id: 'apartamento_baixa' }] },
    ]
  },
  sommerschield: {
    chao: CH.relva, estradaFora: CH.asfalto, decor: { predio: 0.04, arvore: 0.07, palmeira: 0.05, carro: 0.06 },
    lotes: [
      { s: 0, nome: 'Restaurante Polana', emoji: '🍽️', w: 4, d: 3, h: 28, cor: '#1f1f1f', telhado: 'plano', toldo: '#d4af37', acao: [{ t: 'comida', ids: ['massala', 'galinha_caril', 'frango_grelhado', ...CANTINA] }] },
      { s: 1, nome: 'Embaixada', emoji: '🏛️', w: 3, d: 4, h: 44, cor: '#e8dcc0', telhado: 'plano', toldo: '#c0392b', acao: [{ t: 'info', txt: 'Bandeiras internacionais, seguranças na porta e limusines.' }] },
      { s: 2, nome: 'Condomínio Sommerschield', emoji: '🏡', w: 5, d: 4, h: 34, cor: '#f5f1e8', telhado: 'telha', acao: [{ t: 'casa', id: 'vivenda_sommerschield' }, { t: 'casa', id: 'flat_sommerschield' }, { t: 'emprego', id: 'seguranca' }] },
      { s: 3, nome: 'Ginásio', emoji: '🏋️', w: 3, d: 4, h: 36, cor: '#1f1f1f', telhado: 'plano', toldo: '#e0313f', acao: [{ t: 'treino', onde: 'ginasio' }] },
      { s: 4, nome: 'Boutique Luxo', emoji: '👗', w: 4, d: 4, h: 34, cor: '#1f1f1f', telhado: 'plano', toldo: '#d4af37', acao: [{ t: 'itens', cats: ['moda', 'telemovel'] }, { t: 'moda' }] },
      { s: 7, nome: 'Stand Automóvel', emoji: '🚘', w: 5, d: 4, h: 30, cor: '#eef1f5', telhado: 'plano', toldo: '#1f2e44', v: 'vidro', acao: [{ t: 'itens', cats: ['veiculo'] }] },
      { s: 6, nome: 'Spa Zen Sommerschield', emoji: '🧘', w: 4, d: 4, h: 30, cor: '#e8efe6', telhado: 'plano', toldo: '#2f8f5b', acao: [{ t: 'zen' }] },
      { s: 5, nome: 'Clínica Privada', emoji: '🩺', w: 3, d: 5, h: 40, cor: '#f5f8fa', telhado: 'plano', toldo: '#2c6fb0', acao: [{ t: 'saude', txt: 'Clínica privada: rápida, cara e discreta.' }, { t: 'emprego', id: 'medico' }] },
      { s: 10, nome: 'ISCTEM — Ciências e Tecnologia', emoji: '🎓', w: 4, d: 4, h: 44, cor: '#1d3c5e', telhado: 'plano', antena: true, v: 'vidro', acao: [{ t: 'univ', id: 'isptec' }] },
    ]
  },
  bairro_central: {
    chao: CH.praca, estradaFora: CH.asfalto, decor: { predio: 0.05, arvore: 0.06, palmeira: 0.03, carro: 0.04 },
    lotes: [
      { s: 0, nome: 'Hotel Polana', emoji: '🏨', w: 5, d: 4, h: 80, cor: '#f5f1e8', telhado: 'plano', antena: true, acao: [{ t: 'comida', ids: CANTINA }, { t: 'emprego', id: 'rececionista' }] },
      { s: 1, nome: 'Escritórios', emoji: '🏢', w: 3, d: 4, h: 70, cor: '#e8eef5', telhado: 'plano', antena: true, acao: [{ t: 'emprego', id: 'funcionario_pub' }] },
      { s: 2, nome: 'Supermercado Shoprite', emoji: '🛒', w: 5, d: 4, h: 24, cor: '#e0313f', telhado: 'plano', toldo: '#f5b81c', acao: [{ t: 'comida', ids: CANTINA }, { t: 'lazer', id: 'mercado' }] },
      { s: 3, nome: 'Jardim Municipal', emoji: '🌳', w: 4, d: 3, h: 5, cor: '#4f9a3c', telhado: 'plano', acao: [{ t: 'info', txt: 'Palcos de concertos, famílias ao domingo e vendedores ambulantes.' }, { t: 'lazer', id: 'parque' }] },
      { s: 4, nome: 'Ministério da Educação', emoji: '🏛️', w: 4, d: 4, h: 60, cor: '#e8dcc0', telhado: 'plano', toldo: '#c0392b', acao: [{ t: 'governo' }, { t: 'emprego', id: 'professor' }] },
      { s: 5, nome: 'Escola Secundária', emoji: '📚', w: 3, d: 4, h: 32, cor: '#f2f2f2', telhado: 'plano', toldo: '#2c6fb0', acao: [{ t: 'univ', id: 'uem' }, { t: 'emprego', id: 'professor' }] },
      { s: 6, nome: 'Restaurante Típico', emoji: '🍲', w: 4, d: 3, h: 26, cor: '#c47a2c', telhado: 'telha', toldo: '#e0313f', acao: [{ t: 'comida', ids: CANTINA }] },
      { s: 7, nome: 'Vivendas do Bairro Central', emoji: '🏡', w: 5, d: 4, h: 36, cor: '#f5f1e8', telhado: 'telha', acao: [{ t: 'casa', id: 'vivenda_central' }, { t: 'casa', id: 'penthouse_marginal' }] },
    ]
  },
  costa_do_sol: {
    chao: CH.areia, estradaFora: CH.asfalto, decor: { palmeira: 0.08, arvore: 0.02, carro: 0.03 }, praia: true,
    lotes: [
      { s: 0, nome: 'Restaurante da Costa do Sol', emoji: '🦐', w: 5, d: 4, h: 28, cor: '#f5b81c', telhado: 'zinco', toldo: '#e0313f', acao: [{ t: 'comida', ids: ['caril_camarao', 'galinha_caril', ...CANTINA] }, { t: 'emprego', id: 'cozinheiro' }] },
      { s: 1, nome: 'Bar da Costa', emoji: '🍺', w: 3, d: 4, h: 22, cor: '#2f8f5b', telhado: 'zinco', toldo: '#f5b81c', acao: [{ t: 'comida', ids: [...BAR, 'amendoim_torr'] }, { t: 'lazer', id: 'praia' }] },
      { s: 2, nome: 'Casas de Praia', emoji: '🏠', w: 5, d: 4, h: 26, cor: '#d8d0c0', telhado: 'telha', acao: [{ t: 'casa', id: 'casa_praia_costa_do_sol' }, { t: 'casa', id: 'vivenda_vip_costa_do_sol' }] },
      { s: 4, nome: 'Hotel Cardoso', emoji: '🏨', w: 4, d: 4, h: 70, cor: '#f2efe8', telhado: 'plano', antena: true, acao: [{ t: 'comida', ids: CANTINA }, { t: 'emprego', id: 'rececionista' }] },
      { s: 5, nome: 'Desportos Aquáticos', emoji: '🤿', w: 3, d: 3, h: 12, cor: '#8fc4e8', telhado: 'zinco', toldo: '#2c6fb0', acao: [{ t: 'lazer', id: 'praia' }] },
      { s: 6, nome: 'Mercado de Peixe', emoji: '🐟', w: 4, d: 3, h: 16, cor: '#c0d8f0', telhado: 'zinco', toldo: '#3d7cc9', acao: [{ t: 'comida', ids: CANTINA }, { t: 'emprego', id: 'vendedor_mercado' }] },
    ]
  },
  magoanine: {
    chao: CH.terra, estradaFora: CH.terraEstrada, decor: { casinha: 0.10, palmeira: 0.04, arvore: 0.04, carro: 0.02 }, telhadoCasinha: 'zinco',
    lotes: [
      { s: 0, nome: 'Machamba Comunitária', emoji: '🌿', w: 5, d: 4, h: 10, cor: '#6f9b4a', telhado: 'plano', acao: [{ t: 'lavras' }] },
      { s: 1, nome: 'Terminal de Chapas', emoji: '🚐', w: 3, d: 4, h: 22, cor: '#3d7cc9', telhado: 'zinco', acao: [{ t: 'emprego', id: 'motorista_chapa' }] },
      { s: 2, nome: 'Casas de Bloco', emoji: '🏠', w: 4, d: 4, h: 24, cor: '#d8d0c0', telhado: 'zinco', acao: [{ t: 'casa', id: 'casa_magoanine' }] },
      { s: 4, nome: 'Igreja Universal', emoji: '⛪', w: 4, d: 4, h: 44, cor: '#f2efe8', telhado: 'telha', acao: [{ t: 'grupos', tipo: 'igreja' }] },
      { s: 5, nome: 'Centro de Saúde', emoji: '🏥', w: 3, d: 4, h: 30, cor: '#f2f2f2', telhado: 'plano', toldo: '#2f8f5b', acao: [{ t: 'saude', txt: 'Centro de saúde básico.' }, { t: 'emprego', id: 'enfermeiro' }] },
      { s: 6, nome: 'Mercado Local', emoji: '🧺', w: 4, d: 3, h: 18, cor: '#f07c2a', telhado: 'zinco', toldo: '#2f8f5b', acao: [{ t: 'comida', ids: CANTINA }, { t: 'lazer', id: 'mercado' }] },
      { s: 8, nome: 'Obra', emoji: '🧱', w: 3, d: 3, h: 16, cor: '#a9a39a', telhado: 'plano', acao: [{ t: 'biscato' }] },
      { s: 3, nome: 'Feira dos Animais', emoji: '🐐', w: 5, d: 4, h: 12, cor: '#b98a4e', telhado: 'zinco', toldo: '#c0392b', acao: [{ t: 'info', txt: 'Galinhas, gatos, cães, papagaios e até um cavalo branco. Aqui regateia-se e leva-se para casa.' }, { t: 'itens', cats: ['animal'] }] },
    ]
  },
  alto_mae: {
    chao: CH.praca, estradaFora: CH.asfalto, decor: { predio: 0.04, arvore: 0.05, palmeira: 0.03, carro: 0.04 },
    lotes: [
      { s: 0, nome: 'Escola Primária', emoji: '📚', w: 4, d: 3, h: 28, cor: '#f2f2f2', telhado: 'plano', toldo: '#2c6fb0', acao: [{ t: 'emprego', id: 'professor' }] },
      { s: 1, nome: 'Clínica do Alto Maé', emoji: '🩺', w: 3, d: 4, h: 36, cor: '#d4efd4', telhado: 'plano', toldo: '#2f8f5b', acao: [{ t: 'saude', txt: 'Clínica de bairro, especialistas e urgência.' }, { t: 'emprego', id: 'enfermeiro' }] },
      { s: 2, nome: 'Supermercado', emoji: '🛒', w: 4, d: 4, h: 22, cor: '#e0313f', telhado: 'plano', toldo: '#f5b81c', acao: [{ t: 'comida', ids: CANTINA }, { t: 'lazer', id: 'mercado' }] },
      { s: 3, nome: 'Campo Desportivo', emoji: '⚽', w: 4, d: 3, h: 5, cor: '#4f9a3c', telhado: 'plano', acao: [{ t: 'grupos', tipo: 'clube' }] },
      { s: 4, nome: 'Prédios do Governo', emoji: '🏢', w: 4, d: 4, h: 60, cor: '#e8eef5', telhado: 'plano', antena: true, acao: [{ t: 'emprego', id: 'funcionario_pub' }] },
      { s: 6, nome: 'Restaurante Chinês', emoji: '🍜', w: 3, d: 3, h: 24, cor: '#c0392b', telhado: 'plano', toldo: '#d4af37', acao: [{ t: 'comida', ids: CANTINA }] },
      { s: 8, nome: 'Escritório de Advocacia', emoji: '⚖️', w: 4, d: 3, h: 40, cor: '#1d3c5e', telhado: 'plano', acao: [{ t: 'emprego', id: 'advogado' }] },
      { s: 5, nome: 'Prédios do Alto Maé', emoji: '🏢', w: 4, d: 4, h: 44, cor: '#d8d0c0', telhado: 'plano', toldo: '#2c6fb0', acao: [{ t: 'casa', id: 'apart_alto_mae' }, { t: 'casa', id: 'quarto_alto_mae' }] },
    ]
  },
  catembe: {
    chao: CH.areia, estradaFora: CH.asfalto, decor: { palmeira: 0.07, arvore: 0.04, casinha: 0.06, carro: 0.02 }, telhadoCasinha: 'zinco', praia: true,
    lotes: [
      { s: 0, nome: 'Terminal do Ferry', emoji: '⛴️', w: 4, d: 4, h: 20, cor: '#3d7cc9', telhado: 'zinco', acao: [{ t: 'info', txt: 'De 20 em 20 minutos, o ferry para Maputo cidade.' }, { t: 'estacao' }] },
      { s: 1, nome: 'Peixaria da Catembe', emoji: '🐟', w: 4, d: 3, h: 18, cor: '#c0d8f0', telhado: 'zinco', toldo: '#3d7cc9', acao: [{ t: 'comida', ids: CANTINA }, { t: 'emprego', id: 'vendedor_mercado' }] },
      { s: 2, nome: 'Casas de Pescador', emoji: '🛖', w: 4, d: 4, h: 22, cor: '#c9b89a', telhado: 'zinco', acao: [{ t: 'casa', id: 'casa_catembe' }] },
      { s: 4, nome: 'Bar Vista Baía', emoji: '🍺', w: 4, d: 3, h: 20, cor: '#2f8f5b', telhado: 'zinco', toldo: '#f5b81c', acao: [{ t: 'comida', ids: [...BAR, 'amendoim_torr'] }, { t: 'lazer', id: 'praia' }] },
      { s: 5, nome: 'Centro de Saúde', emoji: '🏥', w: 3, d: 4, h: 28, cor: '#f2f2f2', telhado: 'plano', toldo: '#2f8f5b', acao: [{ t: 'saude', txt: 'O único centro de saúde da Catembe.' }] },
    ]
  },
  mussequene: {
    chao: CH.terra, estradaFora: CH.terraEstrada, decor: { casinha: 0.13, palmeira: 0.03, arvore: 0.02, carro: 0.02 }, telhadoCasinha: 'zinco',
    lotes: [
      { s: 0, nome: 'Mercado do Mussequene', emoji: '🧺', w: 5, d: 4, h: 18, cor: '#f07c2a', telhado: 'zinco', toldo: '#2f8f5b', acao: [{ t: 'lazer', id: 'mercado' }, { t: 'comida', ids: CANTINA }, { t: 'emprego', id: 'vendedor_mercado' }] },
      { s: 1, nome: 'Terminal de Chapas', emoji: '🚐', w: 3, d: 4, h: 22, cor: '#3d7cc9', telhado: 'zinco', acao: [{ t: 'emprego', id: 'cobrador_chapa' }] },
      { s: 2, nome: 'Quintal Comunitário', emoji: '🛖', w: 4, d: 4, h: 24, cor: '#d9cbb0', telhado: 'zinco', acao: [{ t: 'casa', id: 'casa_mussequene' }] },
      { s: 3, nome: 'Campo de Terra', emoji: '⚽', w: 4, d: 3, h: 5, cor: '#4f9a3c', telhado: 'plano', acao: [{ t: 'grupos', tipo: 'clube' }] },
      { s: 4, nome: 'Igreja Zion', emoji: '⛪', w: 4, d: 4, h: 46, cor: '#f2efe8', telhado: 'telha', acao: [{ t: 'grupos', tipo: 'igreja' }] },
      { s: 5, nome: 'Posto de Saúde', emoji: '🏥', w: 3, d: 3, h: 24, cor: '#f2f2f2', telhado: 'plano', toldo: '#2f8f5b', acao: [{ t: 'saude', txt: 'Posto básico de saúde.' }] },
      { s: 6, nome: 'Obra', emoji: '🧱', w: 4, d: 3, h: 16, cor: '#a9a39a', telhado: 'plano', acao: [{ t: 'biscato' }] },
      { s: 8, nome: 'Esquina da Noite', emoji: '🕶️', w: 3, d: 3, h: 18, cor: '#4a4040', telhado: 'zinco', acao: [{ t: 'crime', tipos: ['carteira', 'burla'] }] },
    ]
  }
};
// 7 nov (dono): «make it every boutique in the game … prices and quality vary per city, different clothes everywhere replaced each week».
// Cada bairro/cidade ganha a sua loja de roupa (primeiro só no site de teste). A coleção da semana de cada sítio vem do servidor.
const MODA_NIVEL = a => ['sommerschield', 'bairro_central', 'costa_do_sol'].includes(a) ? 'rica' : ['polana_canico', 'maxaquene', 'magoanine', 'mussequene'].includes(a) ? 'popular' : 'media';
(function lojasDeRoupa() {   // 9 nov (dono 08:44): «add the boutique from the test site to the live game now» — agora em todos
  const LOJA = { popular: { nome: 'Loja de roupa do bairro', emoji: '👕', cor: '#e0a96d', toldo: '#2a62c9', telhado: 'zinco' },
    media: { nome: 'Boutique', emoji: '👗', cor: '#f3e6d8', toldo: '#7a1f3d', telhado: 'plano' },
    rica: { nome: 'Boutique de luxo', emoji: '💎', cor: '#1f1f1f', toldo: '#d4af37', telhado: 'plano' } };
  for (const [bid, b] of Object.entries(BAIRROS_MAPA)) {
    if (bid === 'cadeia' || !b.lotes) continue;
    const ja = b.lotes.find(l => /Boutique/.test(l.nome)) || (bid === 'sommerschield' && b.lotes.find(l => (l.acao || []).some(a => a.t === 'moda_loja')));
    if (ja) { if (!ja.acao.some(a => a.t === 'moda_loja')) ja.acao.unshift({ t: 'moda_loja', teste: true }); continue; }
    const n = b.grade || 3, usados = new Set(b.lotes.map(l => l.s));
    let s = -1;
    for (let k = 0; k < n * n * 2; k++) if (k !== 9 && !usados.has(k) && !(b.praia && Math.floor(k / 2) % 3 === 0)) { s = k; break; }
    if (s < 0) continue;
    const L = LOJA[MODA_NIVEL(bid)];
    b.lotes.push({ s, nome: L.nome, emoji: L.emoji, w: 3, d: 3, h: 26, cor: L.cor, telhado: L.telhado, toldo: L.toldo, acao: [{ t: 'moda_loja', teste: true }, { t: 'moda' }] });
  }
})();
// 8 nov 18:08 (dono, FILA 0ex): «in cafes in other cities, please add coffee as well» — um café (com café) em cada cidade fora de Maputo, para espalhar os jogadores
(function cafesNasCidades() {
  const NOMES = { benguela: 'Café da Marginal', huambo: 'Café do Planalto', lubango: 'Café da Huíla', namibe: 'Café do Deserto', malanje: 'Café das Quedas', cabinda: 'Café do Maiombe' };
  for (const [bid, nome] of Object.entries(NOMES)) {
    const b = BAIRROS_MAPA[bid]; if (!b?.lotes || b.lotes.some(l => /caf[eé]/i.test(l.nome))) continue;
    const n = b.grade || 3, usados = new Set(b.lotes.map(l => l.s));
    let s = -1;
    for (let k = 0; k < n * n * 2; k++) if (k !== 9 && !usados.has(k) && !(b.praia && Math.floor(k / 2) % 3 === 0)) { s = k; break; }
    if (s < 0) continue;
    b.lotes.push({ s, nome, emoji: '☕', w: 3, d: 3, h: 24, cor: '#c8a27a', telhado: 'plano', toldo: '#2f8f5b', acao: [{ t: 'comida', ids: CANTINA }] });
  }
})();

// 28 nov (dono): «adicionando universidades nas regiões específicas» — cada universidade fica no seu bairro (UNIVS em jogo.js)
(function universidadesPorRegiao() {
  const U = [
    ['alto_mae', 'Universidade Eduardo Mondlane', 'uem', '#e9dcc4', '#8a1c2b', 'colonial'],
    ['bairro_central', 'Universidade Politécnica', 'uor', '#d8e2ec', '#2c6fb0', 'vidro'],
    ['maxaquene', 'Universidade Pedagógica', 'upe', '#f0e2b8', '#2f8f5b', 'colonial'],
    ['costa_do_sol', 'Universidade São Tomás', 'ustm', '#f6f1e6', '#7a1f3d', 'colonial'],
  ];
  for (const [bid, nome, uid, cor, toldo, v] of U) {
    const b = BAIRROS_MAPA[bid]; if (!b?.lotes || b.lotes.some(l => (l.acao || []).some(a => a.t === 'univ' && a.id === uid))) continue;
    const n = b.grade || 3, usados = new Set(b.lotes.map(l => l.s));
    let sl = -1;
    for (let k = 0; k < n * n * 2; k += 2) if (k !== 9 && !usados.has(k) && !(b.praia && Math.floor(k / 2) % 3 === 0)) { sl = k; break; }
    if (sl < 0) continue;
    b.lotes.push({ s: sl, nome, emoji: '🎓', w: 5, d: 4, h: 48, cor, telhado: 'plano', toldo, v, acao: [{ t: 'univ', id: uid }] });
  }
})();

// 1 dez (dono): «um sítio para arranjar e comprar telemóveis» — lojas e oficinas espalhadas pelos bairros (os preços e a reparação vivem no servidor: tel_comprar / tel_reparar)
(function lojasDeTelemoveis() {
  const L = [
    ['baixa', 'Tecno Maputo — Telemóveis', '📱', '#2c6fb0', '#f5b81c', 'vidro'],
    ['maxaquene', 'Oficina de Telemóveis do Ismael', '🔧', '#f07c2a', '#2f8f5b', ''],
    ['bairro_central', 'Centro Tech', '📲', '#e8eef5', '#1d3c5e', 'vidro'],
    ['costa_do_sol', 'Reparações Express Costa', '🛠️', '#8fc4e8', '#2c6fb0', ''],
  ];
  for (const [bid, nome, emoji, cor, toldo, v] of L) {
    const b = BAIRROS_MAPA[bid]; if (!b?.lotes || b.lotes.some(l => (l.acao || []).some(a => a.t === 'telemoveis'))) continue;
    const n = b.grade || 3, usados = new Set(b.lotes.map(l => l.s));
    let sl = -1;
    for (let k = 1; k < n * n * 2; k += 2) if (k !== 9 && !usados.has(k) && !(b.praia && Math.floor(k / 2) % 3 === 0)) { sl = k; break; }
    if (sl < 0) for (let k = 0; k < n * n * 2; k += 2) if (k !== 9 && !usados.has(k) && !(b.praia && Math.floor(k / 2) % 3 === 0)) { sl = k; break; }
    if (sl < 0) continue;
    b.lotes.push({ s: sl, nome, emoji, w: 4, d: 3, h: 26, cor, telhado: 'plano', toldo, v, acao: [{ t: 'telemoveis' }, { t: 'info', txt: 'Ecrã partido? Aqui arranjam-se e vendem-se telemóveis de todos os preços.' }] });
  }
})();

// 28 nov (dono): «prédios interativos … mais descentralizados» — em vez de todos nos primeiros quarteirões, cada bairro espalha os seus
// lotes por todos os quarteirões (sempre igual para todos os jogadores: a ordem vem do id do bairro). Mantém o lado (0 = frente, 1 = direita).
function espalharLotes(spec, id, n) {
  const lotes = spec.lotes || []; if (id === 'cadeia' || n < 2 || !lotes.length) return lotes;
  const r = rng([...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 11));
  const qs = []; for (let q = 0; q < n * n; q++) if (!(spec.praia && blocoDe(q, n)[0] === 0)) qs.push(q);
  for (let i = qs.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [qs[i], qs[j]] = [qs[j], qs[i]]; }
  const grupos = new Map(); for (const l of lotes) { const q = Math.floor(l.s / 2); (grupos.get(q) || grupos.set(q, []).get(q)).push(l); }
  const usados = new Set([9]), novo = new Map(); let i = 0;
  const ordem = [...grupos.entries()].sort((a, b) => Math.min(...a[1].map(l => l.s)) - Math.min(...b[1].map(l => l.s)));
  for (const [, ls] of ordem) {
    let q2 = -1;
    for (const q of qs) if (ls.every(l => !usados.has(q * 2 + (l.s % 2)))) { q2 = q; break; }
    for (const l of ls) {
      let s2 = q2 >= 0 ? q2 * 2 + (l.s % 2) : l.s;
      if (usados.has(s2)) for (let k = 0; k < n * n * 2; k++) if (!usados.has(k) && k % 2 === l.s % 2 && !(spec.praia && blocoDe(Math.floor(k / 2), n)[0] === 0)) { s2 = k; break; }
      usados.add(s2); novo.set(l, s2);
    }
    if (q2 >= 0) qs.splice(qs.indexOf(q2), 1);
  }
  return lotes.map(l => ({ ...l, s: novo.get(l) ?? l.s }));
}

/* ---------- 🍲 menus (Vida em Moz): as comidas e bebidas moçambicanas espalhadas pelo jogo ----------
   Cada sítio vende só o que faz sentido lá (cantina, restaurante, bar, café, mercado, praia, paragem); os menus são curtos,
   mudam de bairro para bairro e rodam todos os dias. Os pratos especiais de cada bairro ficam sempre.
   Álcool: o servidor só vende a quem confirmou 18+. */
const POOL_COMIDA = {
  rua: ['banana_frita', 'amendoim_torr', 'caju_assado', 'batata_doce', 'pao_bife', 'prego_pao', 'paõzinho', 'madondo', 'nhemba', 'sumo_caju', 'sumo_manga'],
  casa: ['xima', 'mucapata', 'pirao', 'matapa', 'galinha_caril', 'frango_grelhado', 'dobrada', 'sopa_peixe', 'caril_camarao', 'caranguejo', 'massala', 'nhemba', 'madondo', 'batata_doce'],
  sumo: ['sumo_caju', 'sumo_manga', 'refrigerante', 'cafe'],
  alcool: ['cerveja_2m', 'vinho_verde'],
  cafe: ['cafe', 'paõzinho', 'pao_bife', 'banana_frita', 'amendoim_torr'],
  petisco: ['amendoim_torr', 'caju_assado', 'banana_frita', 'batata_doce', 'pao_bife'],
  praia: ['caranguejo', 'lagostim', 'caril_camarao', 'pirao', 'banana_frita', 'amendoim_torr', 'sumo_manga'],
  fino: ['lagostim', 'massala', 'caranguejo', 'caril_camarao', 'galinha_caril', 'frango_grelhado', 'dobrada', 'vinho_verde'],
};
// sabores da terra de Maputo (entram primeiro nos menus desses bairros)
const TERRA_COMIDA = {
  polana_canico: ['matapa', 'xima', 'nhemba'], maxaquene: ['mucapata', 'pirao', 'madondo'],
  magoanine: ['xima', 'batata_doce', 'nhemba'], alto_mae: ['sopa_peixe', 'pirao', 'frango_grelhado'],
  baixa: ['prego_pao', 'pao_bife', 'cafe'], sommerschield: ['lagostim', 'massala', 'vinho_verde'],
  bairro_central: ['galinha_caril', 'caranguejo', 'caril_camarao'], costa_do_sol: ['lagostim', 'caranguejo', 'pirao'],
  catembe: ['pirao', 'sopa_peixe', 'caranguejo'], mussequene: ['xima', 'matapa', 'amendoim_torr'],
};
const MENU_FORMA = {   // [lista, quantos]
  cantina: [['terra', 1], ['casa', 4], ['rua', 1], ['sumo', 2], ['alcool', 1]],
  restaurante: [['terra', 1], ['fino', 3], ['casa', 2], ['sumo', 1], ['alcool', 2]],
  bar: [['alcool', 4], ['sumo', 1], ['petisco', 3]],
  cafe: [['quente', 2], ['cafe', 4], ['sumo', 1]],
  mercado: [['terra', 1], ['rua', 5], ['sumo', 2]],
  praia: [['coco', 1], ['terra', 1], ['praia', 2], ['sumo', 2], ['alcool', 2]],
  paragem: [['rua', 4], ['sumo', 1]],
};
const _todasDoPool = new Set(Object.values(POOL_COMIDA).flat());
function hashTexto(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
function menuDe(tipo, bairroId, chave = '', fixos = []) {
  let sm = (hashTexto(bairroId + '|' + tipo + '|' + chave) + DIA_COMIDA * 7919) >>> 0 || 1;   // gerador próprio (este ficheiro também corre sozinho nos testes)
  const r = () => (sm = (Math.imul(sm, 1664525) + 1013904223) >>> 0) / 4294967296, out = [...fixos];
  const tira = (lista, n) => { const l = lista.filter(x => !out.includes(x)); for (let k = 0; k < n && l.length; k++) out.push(l.splice(Math.floor(r() * l.length), 1)[0]); };
  for (const [nome, n] of MENU_FORMA[tipo] || MENU_FORMA.cantina) {
    if (nome === 'terra') tira(TERRA_COMIDA[bairroId] || [], n);
    else if (nome === 'quente') out.push(...['cafe', 'sumo_caju'].filter(x => !out.includes(x)).slice(0, n));
    else if (nome === 'coco') { if (!out.includes('sumo_manga')) out.push('sumo_manga'); }
    else tira(POOL_COMIDA[nome] || [], n);
  }
  return out.slice(0, 10);
}
function tipoSitioComida(nome = '', emoji = '') {
  if (/praia|coco/i.test(nome) || emoji === '🏖️') return 'praia';
  if (/caf[eé]|pastelaria|padaria/i.test(nome) || emoji === '☕') return 'cafe';
  if (/bar\b|bar |cantinho|kizomba|discoteca|kota|largo|boate|lounge/i.test(nome) || ['🍺', '🍹', '💃'].includes(emoji)) return 'bar';
  if (/mercado|feira|zunga|praça/i.test(nome) || emoji === '🧺') return 'mercado';
  if (/restaurante|jantar|marisq|grelh/i.test(nome)) return 'restaurante';
  return 'cantina';
}
// LL14 · horários reais (hora de Maputo): discotecas das 21h às 5h, bares das 17h às 3h (o servidor confere a discoteca)
const HORARIOS = { discoteca: [21, 5], bar: [17, 3] };
function horarioLugar(spec) {
  if (!spec) return null;
  const acao = spec.acao || [];
  const tipo = acao.some(a => a.t === 'lazer' && ['kizomba', 'discoteca'].includes(a.id)) ? 'discoteca'
    : acao.some(a => a.t === 'comida') && tipoSitioComida(spec.nome, spec.emoji) === 'bar' ? 'bar' : null;
  if (!tipo) return null;
  const [abre, fecha] = HORARIOS[tipo], h = horaMaputo();
  return { tipo, abre, fecha, aberto: h >= abre || h < fecha };
}
// troca as listas antigas (CANTINA/BAR, iguais em todo o lado) por menus próprios de cada sítio; os especiais ficam
const MENU_PARAGEM = {};
(function menusComida() {
  const genericas = new Set([...CANTINA, ...BAR, ...COMIDA_RODA, ..._todasDoPool]), todos = [];
  for (const [bid, b] of Object.entries(BAIRROS_MAPA)) {
    const sitios = [...(b.lotes || []).map(l => [l, 'L' + l.s]), ...(b.barraca ? [[b.barraca, 'praia']] : [])];
    for (const [l, chave] of sitios) for (const a of l.acao || []) {
      if (a.t !== 'comida') continue;
      const especiais = a.ids.filter(id => !genericas.has(id)), tipo = tipoSitioComida(l.nome, l.emoji);
      a.ids = menuDe(tipo, bid, chave, especiais); todos.push({ tipo, ids: a.ids, n: especiais.length });
    }
    MENU_PARAGEM[bid] = menuDe('paragem', bid, 'paragem'); todos.push({ tipo: 'paragem', ids: MENU_PARAGEM[bid], n: 0 });
  }
  // garantia: todas as comidas e bebidas estão à venda em algum sítio, todos os dias (num sítio do tipo certo)
  const ONDE = { rua: ['paragem', 'mercado', 'cafe'], cafe: ['cafe', 'mercado', 'paragem'], casa: ['cantina', 'restaurante'], fino: ['restaurante', 'cantina'],
    sumo: ['cantina', 'mercado', 'praia', 'cafe'], alcool: ['bar', 'praia', 'cantina', 'restaurante'], petisco: ['bar', 'paragem'], praia: ['praia', 'cantina'] };
  const conta = new Map(); todos.forEach(m => m.ids.forEach(i => conta.set(i, (conta.get(i) || 0) + 1)));
  let k = DIA_COMIDA;
  for (const [pool, ids] of Object.entries(POOL_COMIDA)) for (const id of ids) {
    if (conta.get(id)) continue;
    const alvos = todos.filter(m => (ONDE[pool] || []).includes(m.tipo)); if (!alvos.length) continue;
    for (let t = 0; t < alvos.length; t++) {
      const m = alvos[(k + t) % alvos.length];
      if (m.ids.length < 10) { m.ids.push(id); break; }
      const j = m.ids.findIndex((x, ii) => ii >= m.n && conta.get(x) > 1);     // troca uma que também se vende noutro sítio
      if (j >= 0) { conta.set(m.ids[j], conta.get(m.ids[j]) - 1); m.ids[j] = id; break; }
    }
    k++; conta.set(id, 1);
  }
})();

function loteRect(s, w, d, n = 3) {
  const q = Math.floor(s / 2), lado = s % 2, [qi, qj] = blocoDe(q, n), bx = qi * 11, by = qj * 11;
  if (lado === 0) { w = Math.min(w, 4); d = Math.min(d, 4); return { x: bx + 1, y: by + 8 - d, w, d, porta: 'y', px: bx + 1 + Math.floor(w / 2), py: by + 8 }; }   // 29 nov: 1 quadrado de passeio à volta de cada quarteirão
  w = Math.min(w, 3); d = Math.min(d, 5); return { x: bx + 8 - w, y: by + 1, w, d, porta: 'x', px: bx + 8, py: by + 1 + Math.floor(d / 2) };
}

function gerarBairro(id) {
  const spec0 = BAIRROS_MAPA[id];
  const G = gradeDe(id), NQ = G.n, ORIG = G.ORIG, ESTRADAS = G.ESTR;
  const spec = { ...spec0, lotes: espalharLotes(spec0, id, NQ) };
  const W = G.W, H = G.W, N = W * H;
  const chao = new Uint8Array(N).fill(spec.chao), bloq = new Uint8Array(N), ocupado = new Uint8Array(N);
  const r = rng([...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
  const objetos = [], portas = new Map(), estradas = [];
  const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < W && y < H) chao[y * W + x] = v; };

  // estradas e passeios
  ESTRADAS.forEach((e, i) => {
    const tipo = i === NQ - 1 ? spec.estradaFora : CH.asfalto;
    for (let k = 0; k < W; k++) { set(k, e, tipo); set(k, e + 1, tipo); set(e, k, tipo); set(e + 1, k, tipo); }
    estradas.push({ eixo: 'h', p: e, tipo }, { eixo: 'v', p: e, tipo });
  });
  for (let qi = 0; qi < NQ; qi++) for (let qj = 0; qj < NQ; qj++) {
    const bx = ORIG[qi], by = ORIG[qj];
    for (let k = 0; k < 9; k++) { set(bx + 8, by + k, CH.passeio); set(bx + k, by + 8, CH.passeio); set(bx, by + k, CH.passeio); set(bx + k, by, CH.passeio); }
  }
  // Ilha: praia e mar na coluna da esquerda
  if (spec.praia) {
    for (let y = 0; y < H; y++) for (let x = 0; x < 9; x++) { set(x, y, x < 4 ? CH.mar : CH.areia); }
    for (let y = 0; y < H; y++) for (let x = 0; x < 4; x++) bloq[y * W + x] = 1;
  }

  const marca = (x, y, w, d) => { for (let i = x; i < x + w; i++) for (let j = y; j < y + d; j++) { bloq[j * W + i] = 1; ocupado[j * W + i] = 1; } };

  // paragem (lote 9) — igual em todos os bairros
  const P = loteRect(9, 2, 2);
  const specParagem = { nome: 'Paragem de chapas', emoji: '🚐', acao: [{ t: 'paragem' }, { t: 'comida', zunga: true, ids: MENU_PARAGEM[id] || menuDe('paragem', id, 'paragem') }] };
  objetos.push({ kind: 'paragem', x: P.x, y: P.y, w: 2, d: 2, h: 34, spec: specParagem, porta: [P.px, P.py] });
  marca(P.x, P.y, 2, 2);
  objetos.push({ kind: 'carro', x: P.px + 1, y: P.y, w: 1, d: 2, h: 26, cor: '#f2f2f2', tipo: 'candongueiro', rot: 0, spec: specParagem, porta: [P.px, P.py] }); marca(P.px + 1, P.y, 1, 2);   // a chapa pára na faixa junto ao passeio da paragem (o trânsito não usa essa faixa)
  portas.set(P.px + ',' + P.py, objetos[0]);

  // edifícios
  spec.lotes.forEach(l => {
    if (spec.praia && Math.floor(l.s / 2) % 3 === 0) return;
    const R = loteRect(l.s, l.w, l.d, NQ);
    const v = l.v || (/Banco|Escrit|Hotel|Embaixada|Minist[eé]rio da Educa|Clínica|Shoprite|Supermercado|Hospital|Boutique|Condom[ií]nio|Advocacia/i.test(l.nome) ? 'vidro' : /Esta[cç][aã]o|Tribunal|Mercado Central|Igreja|Pra[cç]a|Governo|Escola|Minist[eé]rio das Obras/i.test(l.nome) ? 'colonial' : '');
    const o = { kind: 'edificio', x: R.x, y: R.y, w: R.w, d: R.d, h: l.h, spec: l, porta: [R.px, R.py], b: { ...l, v, x: R.x, y: R.y, w: R.w, d: R.d, porta: R.porta } };
    objetos.push(o); marca(R.x, R.y, R.w, R.d); portas.set(R.px + ',' + R.py, o);
  });

  // praia: barracas
  if (spec.praia) {
    [[5, 3], [6, 8], [5, 14], [6, 24], [5, 28]].forEach(([x, y], i) => {
      const o = { kind: 'barraca', x, y, w: 1, d: 1, h: 34, cor: ['#e0313f', '#f5b81c', '#2c6fb0', '#2f8f5b', '#e86aa6'][i], spec: spec.barraca || { nome: 'Praia de Maputo', emoji: '🏖️', acao: [{ t: 'lazer', id: 'praia' }, { t: 'treino', onde: 'correr' }, { t: 'comida', ids: ['cerveja_2m'] }] }, porta: [x + 1, y] };
      objetos.push(o); marca(x, y, 1, 1); portas.set((x + 1) + ',' + y, o);
    });
  }

  // 📣 outdoors: canto de baixo à direita de dois quarteirões (os lotes nunca chegam lá)
  let nOut = 0;
  if (id !== 'cadeia') OUTDOOR_QUARTEIROES.forEach(([qi, qj]) => {
    if (nOut >= OUTDOORS_POR_BAIRRO || (spec.praia && qi === 0)) return;
    const x = ORIG[qi] + 6, y = ORIG[qj] + 7;
    if (ocupado[y * W + x] || ocupado[y * W + x + 1]) return;
    const slot = id + '-' + 'ABCDE'[nOut++];
    objetos.push({ kind: 'outdoor', x, y, w: 2, d: 1, h: 78, slot, spec: { nome: 'Outdoor', emoji: '📣', acao: [{ t: 'outdoor', slot }] }, porta: [x, y + 1] });
    marca(x, y, 2, 1);
  });

  // decoração dentro dos quarteirões
  const d = spec.decor;
  for (let qi = 0; qi < NQ; qi++) for (let qj = 0; qj < NQ; qj++) {
    const bx = ORIG[qi], by = ORIG[qj];
    if (spec.praia && qi === 0) {
      for (let y = by; y < by + 9; y++) if (r() < 0.25) { const x = 7 + (r() < 0.5 ? 0 : 1); if (!ocupado[y * W + x] && chao[y * W + x] === CH.areia) { objetos.push({ kind: 'palmeira', x, y, w: 1, d: 1, h: 70 }); marca(x, y, 1, 1); } }
      continue;
    }
    for (let y = by + 1; y < by + 8; y++) for (let x = bx + 1; x < bx + 8; x++) {
      if (ocupado[y * W + x]) continue;
      const v = r();
      let acc = 0;
      const faceDaPorta = (x0, y0, w0, d0) => (bx + 8 - (x0 + w0) <= by + 8 - (y0 + d0) ? 'x' : 'y');   // a porta olha para o passeio mais próximo
      const livre = (w, h) => { for (let i = x; i < x + w; i++) for (let j = y; j < y + h; j++) if (i >= bx + 8 || j >= by + 8 || ocupado[j * W + i]) return false; return true; };
      if (d.casinha && v < (acc += d.casinha) && livre(2, 2)) {
        const cores = ['#e8d9b8', '#d9a066', '#f2e3c2', '#c9d6c2', '#e0b6a8', '#b8cfe0', '#f3e1a0'];
        const cc = { x, y, w: 2, d: 2, h: 22, cor: cores[Math.floor(r() * cores.length)], telhado: spec.telhadoCasinha || 'zinco', porta: faceDaPorta(x, y, 2, 2) };
        if (cc.telhado === 'zinco' && cc.cor === '#f2e3c2') cc.cor = '#efe4c4';
        objetos.push({ kind: 'casinha', x, y, w: 2, d: 2, h: 20 + Math.floor(r() * 8), b: cc });
        objetos[objetos.length - 1].h = objetos[objetos.length - 1].b.h; marca(x, y, 2, 2); continue;
      }
      if (d.predio && v < (acc += d.predio) && livre(3, 3)) {
        const cores = ['#e9a3b4', '#f3d36b', '#9ccf9a', '#8fc4e8', '#f0b27a', '#c5a3e0'];
        const hp = 70 + Math.floor(r() * 90);   // 28 nov: prédios de alturas e fachadas diferentes
        objetos.push({ kind: 'casinha', x, y, w: 3, d: 3, h: hp, b: { x, y, w: 3, d: 3, h: hp, cor: cores[Math.floor(r() * cores.length)], telhado: 'plano', porta: faceDaPorta(x, y, 3, 3), v: r() < 0.3 ? 'vidro' : r() < 0.4 ? 'colonial' : '', ta: r() < 0.35, an: r() < 0.25 } }); marca(x, y, 3, 3); continue;
      }
      if (d.torre && v < (acc += d.torre) && livre(2, 2)) {
        objetos.push({ kind: 'casinha', x, y, w: 2, d: 2, h: 90 + Math.floor(r() * 60), b: { x, y, w: 2, d: 2, h: 100, cor: ['#5a7d94', '#7d8b99', '#3f5f73', '#a0b4c0'][Math.floor(r() * 4)], telhado: 'plano', porta: faceDaPorta(x, y, 2, 2), antena: r() < 0.5 } });
        objetos[objetos.length - 1].b.h = objetos[objetos.length - 1].h; marca(x, y, 2, 2); continue;
      }
      if (d.palmeira && v < (acc += d.palmeira)) { objetos.push({ kind: 'palmeira', x, y, w: 1, d: 1, h: 70 }); marca(x, y, 1, 1); continue; }
      if (d.arvore && v < (acc += d.arvore)) { objetos.push({ kind: 'arvore', x, y, w: 1, d: 1, h: 56, cor: ['#4f8f3a', '#3f7d33', '#5f9e45'][Math.floor(r() * 3)] }); marca(x, y, 1, 1); continue; }
      if (d.baobab && v < (acc += d.baobab)) { objetos.push({ kind: 'baobab', x, y, w: 1, d: 1, h: 60 }); marca(x, y, 1, 1); continue; }
      if (d.carro && v < (acc += d.carro * 0.3) && livre(1, 2)) { objetos.push({ kind: 'carro', x, y, w: 1, d: 2, h: 22, cor: ['#c0392b', '#2c6fb0', '#eeeeee', '#222222', '#7f8c8d', '#f5b81c'][Math.floor(r() * 6)], rot: 0 }); marca(x, y, 1, 2); continue; }
    }
  }
  // FILA 0dn-9: campas no cemitério (decoração, por cima do relvado; não bloqueiam)
  for (const l of spec.lotes || []) if (l.campas) {
    const R = loteRect(l.s, l.w, l.d, NQ);
    for (let yy = R.y + 1; yy < R.y + R.d; yy += 1) for (let xx = R.x + (yy % 2); xx < R.x + R.w; xx += 2) objetos.push({ kind: 'campa', x: xx, y: yy, w: 0.4, d: 0.2, h: 14, z0: l.h, cor: ['#c9ccd1', '#b9bdc4', '#d8d4cb'][(xx + yy) % 3] });
  }
  // candeeiros nos passeios (não bloqueiam)
  for (let qi = 0; qi < NQ; qi++) for (let qj = 0; qj < NQ; qj++) {
    const bx = ORIG[qi], by = ORIG[qj];
    [[bx + 8, by + 1], [bx + 8, by + 6], [bx + 2, by + 8], [bx + 6, by + 8]].forEach(([x, y]) => {
      if (spec.praia && qi === 0) return;
      if (portas.has(x + ',' + y) || portas.has((x + 1) + ',' + y) || portas.has(x + ',' + (y + 1))) return;
      objetos.push({ kind: 'candeeiro', x, y, w: 0.2, d: 0.2, h: 50, ox: 0.4 });
    });
  }
  return { tipo: 'bairro', id, W, H, chao, bloq, objetos, portas, estradas, estr: ESTRADAS, spawn: [P.px, P.py + 1], paragem: [P.px, P.py] };
}

/* ---------- desenho do chão (feito uma vez para uma imagem) ---------- */
function desenhaChaoBairro(ctx, cena) {
  const { W, H, chao } = cena, r = rng(99), ESTRADAS = cena.estr || ESTRADAS_BASE;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = chao[y * W + x];
    let cor = COR_CHAO[c];
    const v = (r() - 0.5) * 0.06;
    losango(ctx, x, y, 1, 1, shade(cor, v), 0, c === CH.passeio || c === CH.praca ? 'rgba(0,0,0,.06)' : null);
    if (c === CH.relva && r() < 0.25) { const [px, py] = iso(x + r(), y + r()); ctx.fillStyle = shade(cor, -0.18); ctx.fillRect(px, py - 3, 1.5, 3); ctx.fillRect(px + 3, py - 2, 1.5, 2); }
    if ((c === CH.terra || c === CH.terraEstrada) && r() < 0.3) { const [px, py] = iso(x + r(), y + r()); ctx.fillStyle = shade(cor, -0.2); ctx.beginPath(); ctx.ellipse(px, py, 2, 1, 0, 0, 7); ctx.fill(); }
    if (c === CH.mar) { const [px, py] = iso(x + 0.3 + r() * 0.4, y + 0.3 + r() * 0.4); ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px - 6, py); ctx.quadraticCurveTo(px, py - 3, px + 6, py); ctx.stroke(); }
    if (c === CH.areia && x === 4) { const A = iso(4, y), B = iso(4, y + 1); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); }
  }
  // marcas na estrada (só asfalto)
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  cena.estradas.forEach(e => {
    if (e.tipo !== CH.asfalto) return;
    for (let k = 0; k < W; k += 1) {
      if (ESTRADAS.some(p => k >= p && k <= p + 1)) continue;
      if (e.eixo === 'h') { if (cena.chao[(e.p) * W + k] !== CH.asfalto) continue; const a = iso(k + 0.2, e.p + 1), b = iso(k + 0.7, e.p + 1); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
      else { if (cena.chao[k * W + e.p] !== CH.asfalto) continue; const a = iso(e.p + 1, k + 0.2), b = iso(e.p + 1, k + 0.7); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    }
  });
  // passadeiras junto aos cruzamentos
  ESTRADAS.forEach(px => ESTRADAS.forEach(py => {
    for (let i = 0; i < 2; i++) for (let s = 0; s < 4; s++) {
      if (cena.chao[(py + i) * W + Math.min(W - 1, px + 2)] === CH.asfalto) { const a = iso(px + 2 + s * 0.22, py + i + 0.1), b = iso(px + 2 + s * 0.22, py + i + 0.9); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    }
  }));
}

/* ---------- interior da casa ---------- */
const CHAOS = {
  cimento: ['#b9b4ac', '#aea9a1'], madeira: ['#b07a46', '#a06c3b'], mosaico: ['#e8e4dc', '#d0ccc4'],
  xadrez: ['#f2f2f2', '#2a2a2a'], tijoleira: ['#c8704a', '#b8623e'], alcatifa: ['#7a4b8c', '#70437f'],
  marmore: ['#f1eeea', '#dcd8d2'], madeira_escura: ['#5a3a22', '#4e311d'], ardosia: ['#58606a', '#4d555e'], azulejo_azul: ['#cfe3f2', '#2c6fb0'], bambu: ['#d6bf85', '#c9b076'],
  relva: ['#5b9a45', '#548f3f'], pedra: ['#c9c2b4', '#bbb4a6'], areia: ['#e6d3a3', '#dcc896'], terra: ['#a8764a', '#9c6c42'], borracha: ['#3a3d42', '#34373b']
};
const CHAOS_INT = ['cimento', 'madeira', 'mosaico', 'xadrez', 'tijoleira', 'alcatifa', 'marmore', 'madeira_escura', 'ardosia', 'azulejo_azul', 'bambu'];
const CHAOS_EXT = ['relva', 'pedra', 'areia', 'terra', 'cimento'];
const CORES_PAREDE = ['#e9dcc4', '#f5f1e8', '#f3d36b', '#e9a3b4', '#9ccf9a', '#8fc4e8', '#f0b27a', '#c5a3e0', '#e0313f', '#2a3b55', '#16a3a3', '#5a3a22'];


// ── ambiente de cada casa (CEO 2026-12-18): o interior tem de combinar com a zona da cidade. As casas de Polana Caniço e Maxaquene têm cimento queimado,
// reboco desbotado e muito desgaste; as de Sommerschield e Costa do Sol, mármore, madeira e paredes limpas. O jogador manda: só se usa isto enquanto
// ele não escolheu a cor da parede / o piso (os valores por defeito da conta são #efe6d2 e #cdb89a).
//   nivel 1 (barraca) … 5 (luxo) · desgaste 0..1 (sujidade, fendas, manchas) · parede = cor por defeito · chao = piso de base · salas = piso por divisão
const AMBIENTE = {
  quarto_polana_canico:    { nivel: 1, desgaste: 0.95, parede: '#cdc2a8', chao: 'cimento', salas: { 'Casa de banho': 'cimento' } },
  barraca_maxaquene:       { nivel: 1, desgaste: 1,    parede: '#c7b898', chao: 'cimento', salas: { 'Casa de banho': 'cimento' } },
  quarto_alto_mae:         { nivel: 1, desgaste: 0.75, parede: '#d6cdb8', chao: 'cimento', salas: { 'Casa de banho': 'cimento' } },
  quintal_polana:          { nivel: 1, desgaste: 0.9,  parede: '#d4c6a3', chao: 'cimento', salas: { 'Casa de banho': 'cimento', Cozinha: 'cimento' } },
  casa_magoanine:          { nivel: 2, desgaste: 0.75, parede: '#d3cdb0', chao: 'cimento', salas: { 'Casa de banho': 'cimento' } },
  casa_bloco_maxaquene:    { nivel: 2, desgaste: 0.8,  parede: '#c5bca7', chao: 'cimento', salas: { 'Casa de banho': 'cimento' } },
  casa_mussequene:         { nivel: 2, desgaste: 0.65, parede: '#dfd0a6', chao: 'tijoleira', salas: { 'Casa de banho': 'cimento' } },
  apart_alto_mae:          { nivel: 2, desgaste: 0.5,  parede: '#e2dac8', chao: 'mosaico', salas: {} },
  casa_catembe:            { nivel: 3, praia: true, desgaste: 0.4,  parede: '#e6dcc0', chao: 'tijoleira', salas: { Quarto: 'bambu', Suite: 'bambu' } },
  apartamento_baixa:       { nivel: 3, desgaste: 0.25, parede: '#eee8da', chao: 'mosaico', salas: { Quarto: 'madeira' } },
  casa_praia_costa_do_sol: { nivel: 4, praia: true, desgaste: 0.12, parede: '#f3ead8', chao: 'bambu', salas: { Quarto: 'madeira', Suite: 'madeira' } },
  vivenda_central:         { nivel: 4, desgaste: 0.08, parede: '#f1ece2', chao: 'marmore', salas: { Quarto: 'madeira', Suite: 'madeira', 'Escritório': 'madeira_escura' } },
  flat_sommerschield:      { nivel: 4, desgaste: 0.05, parede: '#f1ede4', chao: 'madeira', salas: { 'Casa de banho': 'marmore' } },
  vivenda_sommerschield:   { nivel: 5, desgaste: 0,    parede: '#f4f0e8', chao: 'marmore', salas: { Quarto: 'madeira', Suite: 'madeira', 'Sala de jantar': 'madeira', 'Escritório': 'madeira_escura', 'Casa de banho': 'marmore' } },
  vivenda_vip_costa_do_sol:{ nivel: 5, praia: true, desgaste: 0,    parede: '#f7f3ea', chao: 'marmore', salas: { Suite: 'madeira_escura', Quarto: 'madeira', 'Casa de banho': 'marmore' } },
  penthouse_marginal:      { nivel: 5, desgaste: 0,    parede: '#eceff1', chao: 'marmore', salas: { Quarto: 'madeira_escura', Suite: 'madeira_escura', 'Casa de banho': 'ardosia' } },
};

// ── plantas das casas ─────────────────────────────────────────────────────────
// Cada casa tem o seu plano (preço/zona mandam): pequenas = quarto + casa de banho + sala; vivendas = hall, quartos, cozinha, sala,
// garagem, 1.º andar, ginásio; luxo = quintal com piscina. O lote (largura × fundo) vem da base de dados; bh = profundidade do edifício
// (o que sobra é quintal). Linha da frente (y 0..2) = F, linha de trás = R, parede entre as duas em y = fd.
// Segmento de parede {a,b,p}: p = quadrados abertos (portas). A porta da rua fica em (W-2, 0).
// Bandas (linhas de divisões) de cima para baixo: B(h, ...nomes). A última banda ocupa o que sobrar.
// REGRA (CEO 2026-12-17): NENHUMA casa tem corredor; as divisões ligam-se pela sala (ou pelo patamar). Não voltar a usar B(1,'Corredor') sem o CEO dizer.
// escalões de casas por preço/conforto (coluna casas.escalao): 1 barraca/quarto … 5 luxo
const ESC_CASA = ['', 'Humilde', 'Simples', 'Confortável', 'Superior', 'Luxo'];
const B = (h, ...r) => ({ h, r });
const PLANOS = {
  // ESCALA (CEO 2026-12-16): 1 quadrado = 1 m e o jogador ocupa 1 quadrado; as casas eram ~3× maiores do que o jogador pede.
  // Referência: plantas do The Sims (quarto 4×4, casa de banho 3×3, cozinha 4×4, sala 5×4). Mobília = 1×1, 2×1, 2×2, 3×1… (ver nota Housing Scale & Grid).
  // escalão 1: quarto/barraca com o essencial
  quarto_polana_canico:   { bh: 4, apt: true, B: [B(0, 'Quarto', 'Casa de banho')] },
  barraca_maxaquene:      { bh: 4, apt: true, esp: true, B: [B(0, 'Quarto', 'Casa de banho')] },
  quarto_alto_mae:        { bh: 4, apt: true, B: [B(0, 'Quarto', 'Sala e cozinha')] },
  // T1 aprovado (protótipo 2026-12-16): sala e quarto dentro; cozinha a carvão e retrete no quintal (cozExt/retrete)
  quintal_polana:         { bh: 10, yq: 3, B: [B(4, 'Sala'), B(0, 'Quarto')], ext: 'terra', arv: 1, cozExt: true, retrete: true },
  casa_magoanine:         { bh: 10, yq: 3, B: [B(5, 'Sala', 'Cozinha'), B(0, 'Quarto', 'Casa de banho', 'Quarto')], ext: 'terra', arv: 2 },
  casa_bloco_maxaquene:   { bh: 10, yq: 3, esp: true, B: [B(4, 'Quarto', 'Sala e cozinha'), B(0, 'Casa de banho', 'Quarto')], ext: 'terra', arv: 2 },
  casa_mussequene:        { bh: 10, yq: 4, esp: true, B: [B(4, 'Sala', 'Cozinha', 'Lavandaria'), B(0, 'Quarto', 'Casa de banho', 'Quarto')], ext: 'relva', arv: 3 },
  casa_catembe:           { bh: 10, yq: 3, B: [B(4, 'Cozinha', 'Sala', 'Despensa'), B(0, 'Quarto', 'Casa de banho', 'Suite')], ext: 'areia', arv: 3 },
  apart_alto_mae:         { bh: 11, apt: true, B: [B(5, 'Sala e cozinha'), B(0, 'Quarto', 'Casa de banho', 'Quarto')] },
  apartamento_baixa:      { bh: 10, apt: true, esp: true, B: [B(5, 'Sala e cozinha'), B(0, 'Quarto', 'Casa de banho', 'Quarto')] },
  casa_praia_costa_do_sol:{ bh: 14, yq: 5, esp: true, B: [B(5, 'Sala de estar', 'Sala', 'Cozinha'), B(0, 'Suite', 'Casa de banho', 'Quarto')], ext: 'areia', piscina: true, arv: 3 },
  vivenda_central:        { bh: 12, yq: 4, gar: 3, andares: 2,
                            B: [B(5, 'Sala', 'Sala de jantar', 'Hall'), B(0, 'Cozinha', 'Casa de banho', 'Escritório')],
                            B1: [B(5, 'Suite', 'Casa de banho', 'Patamar'), B(0, 'Quarto', 'Casa de banho', 'Quarto')], ext: 'relva', arv: 3 },
  vivenda_sommerschield:  { bh: 14, yq: 5, gar: 4, andares: 2,
                            B: [B(6, 'Sala', 'Sala de jantar', 'Hall'), B(0, 'Cozinha', 'Escritório', 'Casa de banho')],
                            B1: [B(6, 'Suite', 'Casa de banho', 'Patamar'), B(0, 'Quarto', 'Ginásio', 'Quarto')], ext: 'relva', piscina: true, arv: 4 },
  vivenda_vip_costa_do_sol:{ bh: 15, yq: 5, gar: 4, andares: 2,
                            B: [B(6, 'Sala', 'Sala de jantar', 'Hall'), B(0, 'Cozinha', 'Ginásio', 'Casa de banho')],
                            B1: [B(6, 'Suite', 'Closet', 'Casa de banho', 'Suite', 'Patamar'), B(0, 'Quarto', 'Biblioteca', 'Sala de estar')], ext: 'relva', piscina: true, arv: 4 },
  penthouse_marginal:     { bh: 12, andares: 2, nobackyard: true,
                            B: [B(5, 'Cozinha', 'Sala', 'Hall'), B(0, 'Ginásio', 'Casa de banho', 'Escritório')],
                            B1: [B(5, 'Suite', 'Casa de banho', 'Patamar'), B(0, 'Quarto', 'Sala de estar', 'Quarto')] },
  // flat refeito (o T3 com 5 divisões pequenas foi recusado): sala e cozinha abertas + suite, casa de banho e quarto
  flat_sommerschield:     { bh: 13, apt: true, esp: true, B: [B(6, 'Sala e cozinha'), B(0, 'Suite', 'Casa de banho', 'Quarto')] },
};
// medidas mínimas (quadrados), à escala do jogador e da mobília: quarto 4×4 (cama 2×2 + roupeiro + corredor), casa de banho 3×3, sala 5×4 (sofá 3×1 + TV 2×1)
const SALA_MIN = { 'Casa de banho': 3, Hall: 3, Patamar: 4, Cozinha: 4, Quarto: 4, Suite: 5, Sala: 5, 'Sala e cozinha': 5, 'Sala de estar': 5, 'Ginásio': 5, 'Escritório': 4, Corredor: 1, Despensa: 2, Closet: 2, Lavandaria: 2, 'Sala de jantar': 4, Biblioteca: 4 };
const SALA_PESO = { 'Casa de banho': 0, Hall: 0, Patamar: 0, Cozinha: 0.7, Quarto: 1, Suite: 1.3, Sala: 2, 'Sala e cozinha': 2, 'Sala de estar': 1.4, 'Ginásio': 1.2, 'Escritório': 0.8, Corredor: 1, Despensa: 0.2, Closet: 0.3, Lavandaria: 0.3, 'Sala de jantar': 1.3, Biblioteca: 1 };
const SALA_CHAO = { 'Casa de banho': 'mosaico', Cozinha: 'tijoleira', 'Ginásio': 'borracha', Garagem: 'cimento', Hall: 'mosaico', Patamar: 'mosaico', Corredor: 'mosaico', Despensa: 'tijoleira', Lavandaria: 'tijoleira', Closet: 'alcatifa', Biblioteca: 'madeira_escura' };
const AFIN = new Set(['Sala|Cozinha', 'Sala|Sala de jantar', 'Sala de jantar|Cozinha', 'Cozinha|Despensa', 'Cozinha|Lavandaria', 'Suite|Casa de banho', 'Suite|Closet', 'Closet|Casa de banho', 'Quarto|Casa de banho', 'Sala|Hall', 'Sala de estar|Sala de jantar', 'Sala|Sala de estar', 'Biblioteca|Escritório', 'Sala e cozinha|Casa de banho', 'Ginásio|Casa de banho', 'Escritório|Casa de banho']);
const afim = (a, b) => AFIN.has(a + '|' + b) || AFIN.has(b + '|' + a);
const NAO_PASSAGEM = /^(Casa de banho|Closet|Despensa|Lavandaria)$/;

// reparte as divisões [x0..x1] com paredes entre elas; devolve [{n, x0, x1}] ou null se não cabe. rnd (opcional) varia as larguras por casa.
function filaDeSalas(x0, x1, nomes, wHall, rnd, apertado) {
  const larg = x1 - x0 + 1 - (nomes.length - 1);
  const min = nomes.map(n => (n === 'Hall' || n === 'Patamar') ? wHall : n === 'Casa de banho' && apertado ? 2 : SALA_MIN[n] || 3);
  let sobra = larg - min.reduce((a, b) => a + b, 0);
  if (sobra < 0) return null;
  const peso = nomes.map(n => { const p = (n === 'Hall' || n === 'Patamar') ? 0 : SALA_PESO[n] ?? 1; return p && rnd ? p * (0.6 + rnd() * 0.9) : p; });
  if (!peso.some(p => p > 0)) peso[peso.length - 1] = 1;
  const pt = peso.reduce((a, b) => a + b, 0) || 1;
  const w = min.slice(); let dado = 0;
  peso.forEach((p, i) => { const e = Math.floor(sobra * p / pt); w[i] += e; dado += e; });
  for (let i = 0; dado < sobra; i = (i + 1) % w.length) if (peso[i] > 0) { w[i]++; dado++; }
  const out = []; let x = x0;
  nomes.forEach((n, i) => { out.push({ n, x0: x, x1: x + w[i] - 1 }); x += w[i] + 1; });
  return out;
}

function plantaDeCasa(casa) {
  const W = casa.largura, H = casa.fundo, id = casa.id, P = PLANOS[id];
  const vazia = { andares: 1, paredes: [[]], portas: [[]], salas: [[]], zonas: [], escada: null, hSup: H, ext: null };
  if (!P || W < 6 || H < 4) {
    if (W >= 6 && H >= 4 && !P) return plantaGenerica(casa);
    return vazia;
  }
  const seg = (a, b, p) => ({ a, b, p: p || [] });
  const semente = [...id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
  // o lote manda: o que sobra em fundo para além do quintal base reparte-se (metade para o edifício, metade para o jardim); a largura extra vai para as divisões
  const semQuintal = P.apt || P.nobackyard, extra = Math.max(0, H - P.bh - (P.yq || 0));
  const andares = P.andares || 1, bh = semQuintal ? H : Math.min(H, P.bh + Math.ceil(extra / 2)), temQuintal = H > bh && !P.nobackyard;
  const yb = temQuintal ? bh - 1 : null;              // parede de trás (porta do quintal)
  const yTop = temQuintal ? bh - 2 : bh - 1;
  const wHall = andares > 1 ? 4 : 3;
  const g = P.gar || 0;                               // garagem: colunas 0..g-1, parede em x = g
  const xa = g ? g + 1 : 0;
  const par = [[], []], portas = [[], []], sal = [[], []], zonas = [];
  const rects = [[], []];
  const salaPos = (r) => ({ x: Math.floor((r.x0 + r.x1) / 2), y: Math.floor((r.y0 + r.y1) / 2), n: r.n });
  let escada = null;

  const andar = (A, bandas, x0, comGaragem, comTras) => {
    const rnd = rng(semente + A * 977);
    // 1) salas de cada banda
    let y = 0; const bs = [];
    bandas.forEach((b0, i) => {
      const b = P.esp && andares === 1 ? { ...b0, r: [...b0.r].reverse() } : b0;   // esp: planta espelhada (mesmas divisões, ordem trocada) para as casas não parecerem todas iguais
      const ult = i === bandas.length - 1, y1 = ult ? yTop : y + b.h - 1;
      const f = filaDeSalas(x0, W - 1, b.r, wHall, rnd) || filaDeSalas(x0, W - 1, b.r, wHall, rnd, true);
      if (!f) { console.warn('[plantas] não cabe', id, b.r); bs.push({ y0: y, y1, corr: false, salas: [] }); }
      else bs.push({ y0: y, y1, corr: b.r.length === 1 && b.r[0] === 'Corredor', salas: f.map(r => ({ ...r, y0: y, y1 })) });
      y = y1 + 2;
    });
    const abrir = (x, yy, dir, ext) => { portas[A].push({ x, y: yy, dir, ext: !!ext }); };   // ext = dá para o exterior (só essas têm porta desenhada)
    // 2) escada no hall/patamar (último da primeira banda)
    const hall = bs[0].salas[bs[0].salas.length - 1];
    if (andares > 1 && hall && (hall.n === 'Hall' || hall.n === 'Patamar')) escada = [hall.x0, bs[0].y1 - 1, 2, 2];
    const sobEscada = x => escada && x >= escada[0] && x < escada[0] + 2;
    // 3) paredes verticais entre salas da mesma banda (primeira banda sem corredor ao lado: encadeia tudo; as restantes só as afinidades)
    const encadeia = !bs[1]?.corr;
    bs.forEach((b, i) => {
      for (let k = 0; k < b.salas.length - 1; k++) {
        const a = b.salas[k], c = b.salas[k + 1], cx = a.x1 + 1;
        const porta = !b.corr && ((i === 0 && encadeia && !(NAO_PASSAGEM.test(a.n) && NAO_PASSAGEM.test(c.n))) || afim(a.n, c.n));
        const py = b.y0 + ((b.y1 - b.y0) >> 1);   // porta a meio da parede (nunca no canto: CEO 2026-12-17)
        par[A].push(seg([cx, b.y0], [cx, b.y1], porta ? [[cx, py]] : []));
        if (porta) abrir(cx, py, 'v');
      }
    });
    // 4) paredes horizontais entre bandas; cada sala liga-se ao corredor (ou à banda anterior)
    const alvo = i => i === 0 ? (bs[1]?.corr ? 1 : -1) : bs[i - 1].corr ? i - 1 : bs[i + 1]?.corr ? i + 1 : i - 1;
    const abertos = bs.map(() => []);                  // abertos[i] = portas da parede por baixo da banda i
    bs.forEach((b, i) => {
      const t = alvo(i); if (t < 0 || b.corr && t > i && false) return;
      const w = t < i ? t : i, yw = bs[w].y1 + 1;
      for (const r of b.salas) {
        const cx = (r.x0 + r.x1) / 2, cand = [];
        for (let x = r.x0; x <= r.x1; x++) if (!(w === 0 && sobEscada(x))) {
          const alv = bs[t].salas.find(s => x >= s.x0 && x <= s.x1);
          if (alv) cand.push({ x, c: Math.abs(x - cx) + (x <= r.x0 || x >= r.x1 ? 50 : 0) + (NAO_PASSAGEM.test(alv.n) ? 100 : 0) + (w === 0 && escada && x >= escada[0] - 1 && x <= escada[0] + 2 ? 4 : 0) });
        }
        if (!cand.length) continue;
        cand.sort((p, q) => p.c - q.c);
        abertos[w].push([cand[0].x, yw]); abrir(cand[0].x, yw, 'h');
      }
    });
    for (let i = 0; i < bs.length - 1; i++) par[A].push(seg([x0, bs[i].y1 + 1], [W - 1, bs[i].y1 + 1], abertos[i]));
    // 5) garagem
    if (comGaragem) {
      const gb = bs.find(b => b.corr) || bs[1] || bs[0], gy = gb.y0 + ((gb.y1 - gb.y0) >> 1);   // a meio da parede, não no canto
      par[A].push(seg([g, 0], [g, yTop], [[g, gy]])); abrir(g, gy, 'v');
      rects[A].push({ n: 'Garagem', x0: 0, x1: g - 1, y0: 0, y1: yTop });
    }
    // 6) parede de trás com porta para o quintal
    const ult = bs[bs.length - 1];
    if (comTras) {
      const ab = [];
      // CEO 2026-12-17: todas as divisões do fundo (menos casas de banho e garagem) dão para o quintal; a porta fica a meio da divisão, nunca no canto
      for (const r of ult.salas) if (!/^Casa de banho|^Garagem|^Corredor/.test(r.n)) {
        const larg = r.x1 - r.x0 + 1, duplo = /^Sala/.test(r.n) && r.n !== 'Sala de estar' && larg >= 5;   // sala grande: porta dupla
        let cx = Math.floor((r.x0 + r.x1) / 2); if (larg >= 3) cx = Math.max(r.x0 + 1, Math.min(r.x1 - 1 - (duplo ? 1 : 0), cx));
        ab.push([cx, yb]); if (duplo) ab.push([cx + 1, yb]);
      }
      par[A].push(seg([0, yb], [W - 1, yb], ab)); ab.forEach(([x, yy]) => abrir(x, yy, 'h', true));
    }
    bs.forEach(b => b.salas.forEach(r => rects[A].push(r)));
  };
  andar(0, P.B, xa, !!g, temQuintal);
  const escada0 = escada;
  if (andares > 1) andar(1, P.B1, 0, false, false);
  // CEO 2026-12-17: os dois andares têm de ter a MESMA pegada (senão sobram paredes junto à piscina e abrem-se vãos): com quintal, o 1.º andar
  // ganha também a linha da parede de trás (yb), tal como o rés-do-chão, e fica com a mesma profundidade
  if (andares > 1 && temQuintal) par[1].push(seg([0, yb], [W - 1, yb], []));
  escada = escada0 || escada;
  const naEscada = (x, y) => escada && x >= escada[0] && x < escada[0] + 2 && y >= escada[1] && y < escada[1] + 2;
  for (let A = 0; A < andares; A++) {
    const cont = {};
    for (const r of rects[A]) { const sp = salaPos(r); if (naEscada(sp.x, sp.y)) { sp.x = r.x1; sp.y = r.y0; } sal[A].push(sp); cont[r.n] = (cont[r.n] || 0) + 1; zonas.push({ andar: A, x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1, chao: SALA_CHAO[r.n] || null, nome: r.n, k: A + '-' + r.n + '-' + cont[r.n] }); }
  }
  // quintal, piscina, árvores
  let ext = null;
  if (temQuintal) {
    const y0 = bh, y1 = H - 1, cr = P.ext || 'relva';
    ext = { y0, chao: cr, arvores: [], garagem: g ? { x0: 0, y0: 0, x1: g - 1, y1: yTop, vagas: g >= 6 ? 3 : 2 } : null };
    zonas.push({ andar: 0, x0: 0, y0, x1: W - 1, y1, chao: cr, nome: 'Quintal', k: '0-Quintal-1', ext: true });
    if (P.piscina) {
      const pw = Math.min(Math.max(7, Math.floor(W / 3)), W - 6), pd = Math.min(y1 - y0 > 7 ? 5 : 4, y1 - y0 - 1), px = 2, py = y0 + 1;
      ext.piscina = { x: px, y: py, w: pw, d: pd };
      zonas.push({ andar: 0, x0: px - 1, y0: py - 1, x1: px + pw, y1: py + pd, chao: 'pedra', nome: 'Deck', k: '0-Deck-1', ext: true, fixo: true });
    }
    // cozinha exterior (sem paredes, chão de cimento) e retrete com banho (cabine de 2×2 com porta): casas humildes
    if ((P.cozExt || P.retrete) && y1 - y0 >= 2 && W >= 8) {
      const ya = y0, yb2 = y0 + 1;
      if (P.cozExt) { zonas.push({ andar: 0, x0: 0, y0: ya, x1: 3, y1: yb2, chao: 'cimento', nome: 'Cozinha exterior', k: '0-CozExt-1', ext: true, fixo: true }); sal[0].push({ x: 1, y: ya, n: 'Cozinha exterior' }); }
      if (P.retrete) {
        par[0].push(seg([W - 4, ya], [W - 4, yb2], [[W - 4, yb2]])); portas[0].push({ x: W - 4, y: yb2, dir: 'v', ext: true });
        zonas.push({ andar: 0, x0: W - 3, y0: ya, x1: W - 2, y1: yb2, chao: 'cimento', nome: 'Retrete', k: '0-Retrete-1', ext: true, fixo: true }); sal[0].push({ x: W - 3, y: ya, n: 'Retrete' });
      }
    }
    const cant = [[W - 1, y1], [W - 1, y0 + 1], [0, y1], [W - 3, y1], [Math.floor(W / 2), y1], [1, y0], [W - 1, Math.floor((y0 + y1) / 2)]];
    for (const [ax, ay] of cant) { if (ext.arvores.length >= (P.arv || 0)) break; if (ext.piscina && ax >= ext.piscina.x - 1 && ax <= ext.piscina.x + ext.piscina.w && ay >= ext.piscina.y - 1 && ay <= ext.piscina.y + ext.piscina.d) continue; ext.arvores.push([ax, ay]); }
  } else if (g) ext = { y0: H, chao: 'cimento', arvores: [], garagem: { x0: 0, y0: 0, x1: g - 1, y1: yTop, vagas: 2 } };
  return { andares, paredes: par, portas, salas: sal, zonas, escada, hSup: temQuintal ? bh : yTop + 1, ext, bh };
}
// casas sem plano próprio (futuras): casa de banho no canto, quarto e sala
function plantaGenerica(casa) {
  const W = casa.largura, H = casa.fundo, S = (a, b, p) => ({ a, b, p: p || [] });
  const par = [S([2, 0], [2, 1], [[2, 1]]), S([0, 2], [2, 2])], sal = [{ x: 1, y: 1, n: 'Casa de banho' }];
  if (W >= 8) { const xw = W - 4; par.push(S([xw, 0], [xw, H - 1], [[xw, Math.floor(H / 2)]])); sal.push({ x: 1, y: H - 2, n: 'Quarto' }, { x: W - 3, y: 3, n: 'Sala e cozinha' }); }
  return { andares: 1, paredes: [par], portas: [[]], salas: [sal], zonas: [], escada: null, hSup: H, ext: null };
}
// paredes interiores (planta da casa): devolve os quadrados ocupados por paredes num andar
function tilesParede(planta, andar) {
  const out = [];
  for (const s of planta?.paredes?.[andar] || []) {
    const [x1, y1] = s.a, [x2, y2] = s.b;
    for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y++)
      if (!(s.p || []).some(([px, py]) => px === x && py === y)) out.push([x, y, y1 === y2 && x1 !== x2 ? 'h' : x1 === x2 && y1 !== y2 ? 'v' : 'p']);
  }
  return out;
}
function gerarCasa(casa, mobilia, moveis, dono, andar = 0, semOutro = false) {
  const planta = casa.planta || (casa.planta = plantaDeCasa(casa)), andares = planta?.andares || 1;
  andar = Math.min(andar, andares - 1);
  const W = casa.largura, H = andar ? planta.hSup : casa.fundo, bloq = new Uint8Array(W * H);
  const objetos = [], ocupado = new Set();
  const dirs = new Map();
  const comMovel = new Set(); mobilia.filter(m => m.x != null && (m.andar || 0) === andar).forEach(m => { const mv = moveis.find(v => v.id === m.movel); if (!mv) return; const ww = m.rot % 2 ? mv.d : mv.w, dd = m.rot % 2 ? mv.w : mv.d; for (let i = m.x; i < m.x + ww; i++) for (let j = m.y; j < m.y + dd; j++) comMovel.add(i + ',' + j); });
  for (const [x, y, dr] of tilesParede(planta, andar)) { const k = x + ',' + y; if (comMovel.has(k)) continue; dirs.set(k, (dirs.get(k) || '') + dr); }
  // cruzamentos em T: uma parede que acaba contra outra deixava um vão de meio quadrado (cada peça fica no meio do quadrado). 'arms' diz de que lados
  // (n = -y, s = +y, w = -x, e = +x) a peça tem de crescer meio quadrado para tocar na parede vizinha
  const temD = (x, y, c) => (dirs.get(x + ',' + y) || '').includes(c);
  for (const [k, dr] of dirs) {
    const [x, y] = k.split(',').map(Number); if (x >= W || y >= H) continue;
    let arms = '';
    if (!dr.includes('v')) { if (temD(x, y - 1, 'v')) arms += 'n'; if (temD(x, y + 1, 'v')) arms += 's'; }
    if (!dr.includes('h')) { if (temD(x - 1, y, 'h')) arms += 'w'; if (temD(x + 1, y, 'h')) arms += 'e'; }
    bloq[y * W + x] = 1; ocupado.add(k); objetos.push({ kind: 'parede', x, y, w: 1, d: 1, h: 34, dir: dr, arms, fach: !!(planta?.ext && planta.ext.y0 < casa.fundo && y === planta.ext.y0 - 1) });   // fach: a parede de trás é fachada (cor e altura das paredes exteriores)
  }
  // CEO 2026-12-17: dentro de casa não há portas (as divisões comunicam por aberturas); só as que dão para o exterior têm porta
  for (const pt of (planta?.portas?.[andar] || []).filter(q => q.ext)) objetos.push({ kind: 'porta', x: pt.x, y: pt.y, w: 1, d: 1, dir: pt.dir });
  const ext = andar ? null : planta?.ext;
  if (ext) {
    const tomar = (x0, y0, w, d) => { for (let x = x0; x < x0 + w; x++) for (let y = y0; y < y0 + d; y++) if (x >= 0 && y >= 0 && x < W && y < H) { bloq[y * W + x] = 1; ocupado.add(x + ',' + y); } };
    if (ext.piscina) { const pi = ext.piscina; tomar(pi.x, pi.y, pi.w, pi.d); objetos.push({ kind: 'piscina', x: pi.x, y: pi.y, w: pi.w, d: pi.d, h: 0 }); }
    for (const [ax, ay] of ext.arvores || []) { if (ay >= H || bloq[ay * W + ax]) continue; tomar(ax, ay, 1, 1); objetos.push({ kind: 'arvore', x: ax, y: ay, w: 1, d: 1, h: 60, deco: true }); }
    if (ext.y0 < H && ext.chao !== 'cimento') { for (let x = 0; x < W; x++) objetos.push({ kind: 'cerca', x, y: H - 1, w: 1, d: 1, dir: 'h' }); for (let y = ext.y0; y < H - 1; y++) objetos.push({ kind: 'cerca', x: W - 1, y, w: 1, d: 1, dir: 'v' }); }
  }
  if (planta?.escada) {
    const [ex, ey, ew, ed] = planta.escada;
    for (let x = ex; x < ex + ew; x++) for (let y = ey; y < ey + ed; y++) { bloq[y * W + x] = 1; ocupado.add(x + ',' + y); }
    objetos.push({ kind: 'escada', x: ex, y: ey, w: ew, d: ed, h: 44, andar, andares });
  }
  // PORTA DA RUA (CEO 2026-12-17: nada de portas nos cantos): na parede da frente, afastada dos cantos, das divisórias e do portão da garagem
  let saidaX = W - 2;
  if (!andar) {
    const gx = planta?.ext?.garagem ? planta.ext.garagem.x1 + 2 : 1, livre = x => x >= 0 && x < W && !bloq[x] && !bloq[W + x];   // linhas 0 e 1 livres
    const alvo = Math.round(W * 0.68); let m0 = null;
    for (let x = Math.max(2, gx + 1); x < W - 2; x++) if (livre(x - 1) && livre(x) && livre(x + 1)) { const d = Math.abs(x - alvo); if (!m0 || d < m0.d) m0 = { x, d }; }
    if (m0) saidaX = m0.x;
  }
  mobilia.filter(m => m.x != null && (m.andar || 0) === andar).forEach(m => {
    const mv = moveis.find(v => v.id === m.movel); if (!mv) return;
    const w = m.rot % 2 ? mv.d : mv.w, d = m.rot % 2 ? mv.w : mv.d;
    objetos.push({ kind: 'movel', x: m.x, y: m.y, w, d, h: alturaMovel(mv.tipo), mv, mb: m, pisavel: mv.pisavel });
    if (!mv.pisavel) for (let i = m.x; i < m.x + w; i++) for (let j = m.y; j < m.y + d; j++) if (i < W && j < H) bloq[j * W + i] = 1;
  });
  const amb = AMBIENTE[casa.id], semParede = !dono.parede || dono.parede === '#efe6d2', semChao = !dono.chao || dono.chao === '#cdb89a';   // por defeito (a conta ainda não escolheu) vale o ambiente da casa
  const resultado = { tipo: 'casa', id: 'casa:' + dono.id, dono, casa, W, H, bloq, objetos, portas: new Map(), spawn: [saidaX, 0], saida: andar ? null : [saidaX, 0], parede: semParede ? (amb?.parede || '#e9dcc4') : dono.parede, chao: semChao ? (amb?.chao || 'cimento') : dono.chao, ambiente: amb || null, andar, andares, ocupado, salas: planta?.salas?.[andar] || [], zonas: (planta?.zonas || []).filter(z => z.andar === andar).map(z => z.ext || !amb?.salas?.[z.nome] ? z : { ...z, chao: amb.salas[z.nome] }), ext, parede_ext: dono.parede_ext || null, chao_ext: dono.chao_ext || null, cor_div: dono.cor_div || null, chaos_salas: dono.chaos_salas || null };
  // casas de dois andares: os dois andares existem ao mesmo tempo (CEO 2026-12-17: "as in the Sims"). outroAndar = o outro piso, já gerado com a mesma mobília:
  // o mundo 3D desenha os dois empilhados e sobe-se/desce-se pela escada sem mudar de ecrã.
  if (andares > 1 && !semOutro) { const o2 = gerarCasa(casa, mobilia, moveis, dono, andar ? 0 : 1, true); resultado.outroAndar = o2; o2.outroAndar = resultado; }
  return resultado;
}
function alturaMovel(tipo) { return ({ cama: 26, sofa: 26, tv: 40, som: 30, mesa: 20, cadeira: 26, fogao: 24, frigorifico: 52, chuveiro: 60, banheira: 22, jacuzzi: 20, balcao: 24, expositor: 30, passadeira: 22, halteres: 20, multibanco: 44, sanita: 30, lavatorio: 30, microondas: 26, bancada: 22, maquina: 30, estante: 52, ventoinha: 50, ac: 44, planta: 26, palmeira: 40, candeeiro: 46, tapete: 1, quadro: 38 })[tipo] || 20; }

function desenhaChaoCasa(ctx, cena) {
  const { W, H } = cena, [c1, c2] = CHAOS[cena.chao] || CHAOS.cimento;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let cor = cena.chao === 'madeira' ? (y % 2 ? c1 : c2) : cena.chao === 'alcatifa' ? c1 : ((x + y) % 2 ? c1 : c2);
    losango(ctx, x, y, 1, 1, cor, 0, 'rgba(0,0,0,.08)');
  }
  // paredes do fundo (desenhadas na vista: são sempre as de trás, rode a casa como rodar)
  const WH = 74, p = cena.parede, W0 = W, H0 = H;
  { const W = VR % 2 ? H0 : W0, H = VR % 2 ? W0 : H0;
  poly(ctx, [isoV(0, 0), isoV(W, 0), isoV(W, 0, WH), isoV(0, 0, WH)], shade(p, -0.05));
  poly(ctx, [isoV(0, 0), isoV(0, H), isoV(0, H, WH), isoV(0, 0, WH)], shade(p, -0.2));
  // rodapé
  poly(ctx, [isoV(0, 0), isoV(W, 0), isoV(W, 0, 5), isoV(0, 0, 5)], shade(p, -0.35));
  poly(ctx, [isoV(0, 0), isoV(0, H), isoV(0, H, 5), isoV(0, 0, 5)], shade(p, -0.45));
  // topo das paredes
  poly(ctx, [isoV(0, 0, WH), isoV(W, 0, WH), isoV(W, -0.25, WH), isoV(-0.25, -0.25, WH), isoV(-0.25, H, WH), isoV(0, H, WH)], shade(p, -0.5));
  // janela na parede da esquerda
  const jy = Math.floor(H / 2) - 0.5;
  poly(ctx, [isoV(0, jy, 28), isoV(0, jy + 1.4, 28), isoV(0, jy + 1.4, 58), isoV(0, jy, 58)], '#8fd0f0');
  poly(ctx, [isoV(0, jy + 0.68, 28), isoV(0, jy + 0.72, 28), isoV(0, jy + 0.72, 58), isoV(0, jy + 0.68, 58)], '#fff');
  }
  // nomes das divisões, pintados no chão
  // 0r (play-test): numa plaquinha escura com letras brancas, para se ler em qualquer chão (tijoleira, madeira…)
  ctx.font = '800 11px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const s of cena.salas || []) { const [lx, ly] = iso(s.x + 0.5, s.y + 0.5), txt = (typeof tr === 'function' ? tr(s.n) : s.n).toUpperCase(), w = ctx.measureText(txt).width + 12;
    ctx.fillStyle = 'rgba(20,16,12,.55)'; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(lx - w / 2, ly - 8, w, 16, 8); else ctx.rect(lx - w / 2, ly - 8, w, 16); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.93)'; ctx.fillText(txt, lx, ly + 0.5); }
  ctx.textBaseline = 'alphabetic';
  if (cena.andar) { // no 1.º andar não há porta para a rua: há outra janela
    const jx = Math.floor((VR % 2 ? H : W) / 2) - 0.5;
    poly(ctx, [isoV(jx, 0, 28), isoV(jx + 1.4, 0, 28), isoV(jx + 1.4, 0, 58), isoV(jx, 0, 58)], '#8fd0f0');
    return;
  }
  if (VR) return;   // a porta da rua só se desenha na vista normal (sai-se com o botão Sair)
  // porta (parede de trás, em x = W-2)
  const dx = cena?.saida ? cena.saida[0] : W - 2;
  poly(ctx, [iso(dx + 0.1, 0), iso(dx + 0.9, 0), iso(dx + 0.9, 0, 52), iso(dx + 0.1, 0, 52)], '#5a3a22');
  poly(ctx, [iso(dx + 0.15, 0, 2), iso(dx + 0.85, 0, 2), iso(dx + 0.85, 0, 48), iso(dx + 0.15, 0, 48)], '#7a5232');
  const [kx, ky] = iso(dx + 0.75, 0, 26); ctx.fillStyle = '#f5b81c'; ctx.beginPath(); ctx.arc(kx, ky, 2, 0, 7); ctx.fill();
  // tapete de entrada
  losango(ctx, dx + 0.1, 0.05, 0.8, 0.6, '#6b4b25');
}
