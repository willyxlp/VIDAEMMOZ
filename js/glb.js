/* Carregador mínimo de .glb (glTF binário) para os modelos do jogo — fachadas dos escalões de casas (modelos/escalao_N.glb).
   carregarGLB(T, url) → Promise<T.Group> (Y para cima, frente da casa virada para +Z, 1 unidade = 1 m). Com cache. */
/** Versão dos modelos/atlas (o service worker guarda .glb e .webp a vida inteira): mudar quando os ficheiros de modelos/ mudarem sem mudar de nome. */
export const MODELOS_V = 'it2';
const CACHE = new Map();
const ATLAS = new Map();   // um atlas de textura por ficheiro, partilhado por todos os modelos que o usam (packs da ithappy: modelos/atlas/*.webp)
function atlas(T, url) {
  if (!ATLAS.has(url)) {
    const t = new T.TextureLoader().load(url + '?v=' + MODELOS_V); t.flipY = false; t.colorSpace = T.SRGBColorSpace;   // glTF: origem das UV no canto de cima
    t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; ATLAS.set(url, t);   // alguns modelos têm UV fora de 0..1
  }
  return ATLAS.get(url);
}
export const atlasTextura = atlas;
const TAM = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function ler(json, bin, idx) {
  const a = json.accessors[idx], bv = json.bufferViews[a.bufferView], n = a.count * TAM[a.type];
  const off = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const C = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array }[a.componentType];
  return new C(bin.buffer.slice(bin.byteOffset + off, bin.byteOffset + off + n * C.BYTES_PER_ELEMENT));
}
function parse(T, buf) {
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('não é um .glb');
  let p = 12, json = null, bin = null;
  while (p < buf.byteLength) {
    const len = dv.getUint32(p, true), tipo = dv.getUint32(p + 4, true);
    if (tipo === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, p + 8, len)));
    else if (tipo === 0x004E4942) bin = new Uint8Array(buf, p + 8, len);
    p += 8 + len;
  }
  const mats = (json.materials || []).map(m => {
    const pb = m.pbrMetallicRoughness || {}, c = pb.baseColorFactor || [1, 1, 1, 1];
    const mm = new T.MeshStandardMaterial({ color: new T.Color(c[0], c[1], c[2]), roughness: pb.roughnessFactor ?? 0.85, metalness: pb.metallicFactor ?? 0 });
    if (m.extras?.atlas) mm.map = atlas(T, m.extras.atlas);   // material com textura partilhada (UV obrigatórias)
    mm.name = m.name || '';   // o jogo usa o nome «cor» para pintar a mobília com a cor escolhida pelo jogador
    if (c[3] < 1) { mm.transparent = true; mm.opacity = c[3]; }
    return mm;
  });
  const sem = new T.MeshStandardMaterial({ color: '#cccccc', roughness: 0.9 });
  const no = i => {
    const nd = json.nodes[i], g = new T.Group();
    g.name = nd.name || '';   // o jogo procura peças articuladas pelo nome (ANIM_porta_y100…)
    if (nd.matrix) g.applyMatrix4(new T.Matrix4().fromArray(nd.matrix));
    else {
      if (nd.translation) g.position.fromArray(nd.translation);
      if (nd.rotation) g.quaternion.fromArray(nd.rotation);
      if (nd.scale) g.scale.fromArray(nd.scale);
    }
    if (nd.mesh != null) for (const pr of json.meshes[nd.mesh].primitives) {
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(ler(json, bin, pr.attributes.POSITION), 3));
      if (pr.attributes.NORMAL != null) geo.setAttribute('normal', new T.BufferAttribute(ler(json, bin, pr.attributes.NORMAL), 3)); else geo.computeVertexNormals();
      if (pr.attributes.TEXCOORD_0 != null) geo.setAttribute('uv', new T.BufferAttribute(ler(json, bin, pr.attributes.TEXCOORD_0), 2));
      if (pr.indices != null) geo.setIndex(new T.BufferAttribute(ler(json, bin, pr.indices), 1));
      const m = new T.Mesh(geo, mats[pr.material] || sem);
      m.castShadow = true; m.receiveShadow = true; g.add(m);
    }
    (nd.children || []).forEach(c => g.add(no(c)));
    return g;
  };
  const raiz = new T.Group();
  for (const i of json.scenes[json.scene || 0].nodes) raiz.add(no(i));
  return raiz;
}
export function carregarGLB(T, url) {
  if (!CACHE.has(url)) CACHE.set(url, fetch(url).then(r => { if (!r.ok) throw new Error('GLB ' + r.status); return r.arrayBuffer(); }).then(b => parse(T, b)));
  return CACHE.get(url).then(g => g.clone(true));
}
export const fachadaEscalao = (T, escalao) => carregarGLB(T, 'modelos/escalao_' + Math.min(5, Math.max(1, escalao || 1)) + '.glb');

/** Móveis feitos em Blender (tools/blender/moveis.py): modelos/moveis/<id>.glb */
export const movelGLB = (T, id) => carregarGLB(T, 'modelos/moveis/' + id + '.glb?v=' + MODELOS_V);
