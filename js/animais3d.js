/* Animais de estimação com modelo real (pack «Animals Free» da ithappy studios, convertido: modelos/animais/<id>.glb + atlas partilhado em modelos/atlas/).
   Têm esqueleto e animações idle/walk/run, por isso usam o GLTFLoader (vendor/three/addons) em vez do carregador simples de glb.js.
   animalReal(T, tipo) → Promise<{ obj, atualizar(dt, andando) }> ou rejeita (o jogo fica com o desenho procedural de modelos3d.js → animal3d). */
import { atlasTextura, MODELOS_V } from './glb.js?v=c0343f0';

// tipo no jogo → [ficheiro, escala, giro em Y (para a frente do modelo apontar para +Y da cena), x ao lado da personagem, atlas]
const ANIMAIS = {
  cao:           ['cao', 0.68, Math.PI, -0.45, 'modelos/atlas/ithappy_animais.webp'],
  gato:          ['gato', 1.0, Math.PI, -0.4, 'modelos/atlas/ithappy_animais.webp'],
  galinhas:      ['galinha', 1.05, Math.PI, -0.4, 'modelos/atlas/ithappy_animais.webp'],
  cavalo_branco: ['cavalo', 0.62, Math.PI, -0.85, 'modelos/atlas/ithappy_animais_branco.webp'],
};
const CACHE = new Map();
let _carregador = null;

async function ferramentas() {
  if (!_carregador) {
    const [g, s] = await Promise.all([import('./vendor/three/addons/GLTFLoader.js'), import('./vendor/three/addons/SkeletonUtils.js')]);
    _carregador = { GLTFLoader: g.GLTFLoader, clone: s.clone };
  }
  return _carregador;
}
export const temAnimalReal = tipo => !!ANIMAIS[tipo];

export async function animalReal(T, tipo) {
  const def = ANIMAIS[tipo]; if (!def) throw new Error('sem modelo real: ' + tipo);
  const [ficheiro, escala, giro, lado, atlas] = def, { GLTFLoader, clone } = await ferramentas();
  if (!CACHE.has(ficheiro)) CACHE.set(ficheiro, fetch('modelos/animais/' + ficheiro + '.glb?v=' + MODELOS_V).then(r => { if (!r.ok) throw new Error('GLB ' + r.status); return r.arrayBuffer(); })
    .then(b => new GLTFLoader().parseAsync(b, '')));
  const gltf = await CACHE.get(ficheiro);
  const corpo = clone(gltf.scene), tex = atlasTextura(T, atlas); tex.userData.compartilhada = true;
  corpo.traverse(m => {
    if (!m.isMesh) return;
    m.geometry.userData.compartilhado = true;   // a geometria é a mesma em todos os clones: deitarFora() não a pode libertar
    m.material = m.material.clone(); m.material.map = tex; m.material.roughness = 0.85; m.material.metalness = 0;
    m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false;   // a caixa do esqueleto não acompanha a animação
  });
  // glTF é Y para cima; a cena do jogo é Z para cima, com «para a frente» = +Y
  const frente = new T.Group(); frente.rotation.y = giro; frente.add(corpo);
  const dentro = new T.Group(); dentro.rotation.x = Math.PI / 2; dentro.add(frente);
  const obj = new T.Group(); obj.scale.setScalar(escala); obj.position.set(lado, 0.06, 0); obj.add(dentro);
  const mixer = new T.AnimationMixer(corpo), clip = re => gltf.animations.find(a => re.test(a.name));
  const acao = { idle: clip(/idle/i), walk: clip(/walk/i), run: clip(/run/i) };
  for (const k in acao) acao[k] = acao[k] ? mixer.clipAction(acao[k]) : null;
  let atual = null;
  const pôr = k => {
    const n = acao[k] || acao.idle; if (!n || n === atual) return;
    n.reset().fadeIn(0.25).play(); if (atual) atual.fadeOut(0.25); atual = n;
  };
  pôr('idle'); mixer.update(Math.random() * 2);   // cada animal começa num ponto diferente do ciclo
  return { obj, atualizar(dt, andando) { pôr(andando ? 'walk' : 'idle'); mixer.update(dt); } };
}
