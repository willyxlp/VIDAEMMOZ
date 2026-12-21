/* Personagens reais dos NPCs: modelos com esqueleto e animações (ithappy studios, ver modelos/CREDITOS.md).
   Cada NPC escolhe uma das duas personagens; a pele e o cabelo são tingidos com o tom do NPC (cores nos vértices, sem textura).
   Tudo opcional: se o GLB não carregar, o NPC fica com o boneco procedural de sempre. */
import { MODELOS_V } from './glb.js?v=579000e';

const FICHEIROS = ['npc_a', 'npc_b'];
const ALTURA = 1.34;   // altura do boneco procedural, em casas do mapa (as personagens do pack têm ~1,8 m)
const CACHE = new Map();
let _carregador = null;

async function ferramentas() {
  if (!_carregador) {
    const [g, s] = await Promise.all([import('./vendor/three/addons/GLTFLoader.js'), import('./vendor/three/addons/SkeletonUtils.js')]);
    _carregador = { GLTFLoader: g.GLTFLoader, clone: s.clone };
  }
  return _carregador;
}
const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

/** Cria o modelo do NPC. cores = { pele, cabelo (null = sem cabelo), camisa, calca } em '#rrggbb'; id decide a personagem. */
export async function npcReal(T, id, cores) {
  const { GLTFLoader, clone } = await ferramentas();
  const f = FICHEIROS[hash(id) % FICHEIROS.length];
  if (!CACHE.has(f)) CACHE.set(f, fetch('modelos/personagens/' + f + '.glb?v=' + MODELOS_V).then(r => { if (!r.ok) throw new Error('GLB ' + r.status); return r.arrayBuffer(); })
    .then(b => new GLTFLoader().parseAsync(b, '')));
  const gltf = await CACHE.get(f);
  const corpo = clone(gltf.scene);
  corpo.traverse(m => {
    if (!m.isMesh) return;
    m.geometry.userData.compartilhado = true;
    m.material = m.material.clone(); m.material.roughness = 0.85; m.material.metalness = 0; m.material.vertexColors = true;
    const nome = m.material.name;
    if (nome === 'pele' && cores.pele) m.material.color.set(cores.pele);
    if (nome === 'camisa' && cores.camisa) m.material.color.set(cores.camisa);
    if (nome === 'calca' && cores.calca) m.material.color.set(cores.calca);
    if (nome === 'cabelo') { if (cores.cabelo) m.material.color.set(cores.cabelo); else m.visible = false; }
    m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false;
  });
  // glTF é Y para cima e olha para +Z; a cena do jogo é Z para cima, com «para a frente» = +Y
  corpo.updateMatrixWorld(true);
  const caixa = new T.Box3().setFromObject(corpo), alt = caixa.max.y - caixa.min.y || 1.8;
  const dentro = new T.Group(); dentro.rotation.x = Math.PI / 2; dentro.add(corpo);
  const obj = new T.Group(); obj.scale.setScalar(ALTURA / alt); obj.add(dentro);
  obj.rotation.z = Math.PI; // o modelo olha para +Z (glTF); após Y→Z-up olharia para -Y, e a pessoa do jogo olha para +Y
  const mixer = new T.AnimationMixer(corpo), clip = re => gltf.animations.find(a => re.test(a.name));
  const acao = { parado: clip(/^idle$/i), andar: clip(/walk/i), correr: clip(/run/i) };
  for (const k in acao) acao[k] = acao[k] ? mixer.clipAction(acao[k]) : null;
  let atual = null;
  const pôr = k => {
    const n = acao[k] || acao.parado; if (!n || n === atual) return;
    n.reset().fadeIn(0.2).play(); if (atual) atual.fadeOut(0.2); atual = n;
  };
  pôr('parado'); mixer.update(Math.random() * 2);   // cada NPC começa num ponto diferente do ciclo
  return { obj, atualizar(dt, tipo) { pôr(tipo); mixer.update(dt); } };
}
