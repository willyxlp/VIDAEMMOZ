/* Adereços da cidade com modelo real (pack «Cartoon City Free» da ithappy studios, convertido por tools/modelos/ithappy_cidade.py):
   palmeira, carros, carrinha, candeeiro, arbustos, caixotes do lixo e abrigo de paragem em modelos/cidade/<id>.glb, com um só atlas (modelos/atlas/ithappy_cidade.webp).
   Os modelos são carregados uma vez no arranque do mundo 3D (precarregarCidade); depois cidadeProp(T, id) devolve uma cópia síncrona, já em Z para cima.
   Se um modelo falhar ou ainda não tiver chegado, devolve null e o jogo usa o desenho procedural de sempre. */
import { carregarGLB, MODELOS_V } from './glb.js?v=579000e';

const IDS = ['cc_palmeira', 'cc_carro_06', 'cc_carro_13', 'cc_carro_16', 'cc_carro_19', 'cc_carrinha', 'cc_candeeiro',
  'cc_arbusto_06', 'cc_arbusto_07', 'cc_sebe', 'cc_caixote_06', 'cc_caixote_08', 'cc_lixo_02', 'cc_abrigo'];
const PRONTOS = new Map();

/** Carrega todos os modelos da cidade; nunca rejeita (o que falhar fica de fora). */
export function precarregarCidade(T) {
  return Promise.all(IDS.map(id => carregarGLB(T, 'modelos/cidade/' + id + '.glb?v=' + MODELOS_V).then(g => {
    const z = new T.Group(); z.rotation.x = Math.PI / 2; z.add(g);   // glTF é Y para cima; a cena é Z para cima
    z.updateMatrixWorld(true); PRONTOS.set(id, z);
  }).catch(e => console.warn('[cidade3d]', id, e && e.message))));
}
export const temCidadeProp = id => PRONTOS.has(id);
// grupo externo sem rotação: fundir() anula a transformação do nó raiz, e a rotação Y→Z tem de ficar dentro
export function cidadeProp(T, id) { const p = PRONTOS.get(id); if (!p) return null; const o = new T.Group(); o.add(p.clone(true)); return o; }

/** Troca a palmeira procedural pela real e regista os carros novos em MODELOS (citadino fica como reserva). */
export function instalarCidade(T, MODELOS) {
  if (PRONTOS.has('cc_palmeira') && MODELOS.palmeira) { const antiga = MODELOS.palmeira.criar; MODELOS.palmeira.criar = t => cidadeProp(t, 'cc_palmeira') || antiga(t); }
  for (const id of ['cc_carro_06', 'cc_carro_13', 'cc_carro_16', 'cc_carro_19', 'cc_carrinha']) {
    if (PRONTOS.has(id)) MODELOS[id] = { criar: t => cidadeProp(t, id) || MODELOS.citadino.criar(t), comp: 1.9 };
  }
}
