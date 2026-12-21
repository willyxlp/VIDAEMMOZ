"""Converte móveis dos packs gratuitos da ithappy studios (Cute Furniture Free, GLB) para o formato do jogo (modelos/moveis/<id>.glb).
Uso: python3 tools/modelos/ithappy_moveis.py <pasta-Separate_Assets_glb> [id1,id2,...]     (pip install trimesh numpy pygltflib pillow)
Diferença para kenney_moveis.py: estes modelos usam UM atlas de textura partilhado. O atlas NÃO vai dentro de cada .glb: fica em modelos/atlas/ithappy_mobilia.webp
e cada material leva extras {"atlas": "<caminho>"} — o carregador (js/glb.js) cria uma textura única e partilha-a por todos os móveis (≈25 KB por móvel em vez de ≈420 KB).
Convenções do motor: Y para cima, pegada centrada em x/z, base em y=0, a TRASEIRA em +Z (nos packs a frente é +Z → rodamos 180° em Y).
Estes móveis NÃO são pintáveis (não têm o material «cor»): a cor vem do atlas.
Licença: Free Asset Usage Policy da ithappy studios (https://ithappystudios.com/free-asset-usage-policy/): uso comercial permitido em «Final Products»,
sem distribuir os ficheiros originais tal como estão — por isso só se publicam estes ficheiros convertidos, nunca os ZIP. Créditos em modelos/CREDITOS.md."""
import sys, os, io, json, numpy as np, trimesh
from PIL import Image
from pygltflib import GLTF2

ATLAS = 'modelos/atlas/ithappy_mobilia.webp'
# id do jogo: (ficheiro, w, d, altura máx. em metros, opções)
MAPA = {
  'frigorifico':        ('Fridge_01', 1, 1, 1.8),
  'sanita':             ('Toilet_03', 1, 1, 0.8),
  'lavatorio':          ('Wash_Basin_07', 1, 1, 1.0),
  'banheira':           ('Bath_03', 1, 2, 2.1),
  'bicicleta_ergo':     ('ExerciseBike_01', 1, 1, 1.3),
  'cadeira_secretaria': ('Chair_PC_04', 1, 1, 1.1),
  'banco_bar':          ('Chair_17', 1, 1, 1.0),
  'cama_simples':       ('Bed_07', 1, 2, 0.95),
  'cama_casal':         ('Bed_02', 2, 2, 1.05),
  'mesa_cabeceira':     ('Nightstand_02', 1, 1, 0.6),
  'mesa_centro':        ('Coffee_Table_03', 2, 1, 0.5),
  'poltrona':           ('Armchair_18', 1, 1, 1.05),
  'poltrona_relax':     ('Armchair_02', 1, 1, 0.95),
  'sofa':               ('Couch_08', 3, 1, 0.95),
  'sofa_design':        ('Couch_11', 2, 1, 0.9),
  'armario':            ('Closet_02', 1, 1, 1.9),
  'estante_aberta':     ('Closet_01', 1, 1, 1.9),
  'secretaria':         ('Work_Table_06', 2, 1, 0.9),
  'mesa_jantar':        ('Kitchen_Table_09', 3, 2, 0.85),
  'candeeiro':          ('Light_05', 1, 1, 1.7),
  'planta':             ('Plants_15', 1, 1, 1.15),
  'planta_pequena':     ('Plants_05', 1, 1, 0.6),
  'balcao_cozinha':     ('Kitchen_D_01', 2, 1, 1.0),
  'quadro':             ('Picture_17', 1, 1, 0.8, 'parede'),   # pendurado: costas encostadas à parede (z≈0.495), centro a 1,35 m
}

def carrega(path):
    cena = trimesh.load(path, force='scene')
    V, N, U, F, off = [], [], [], [], 0
    for m in cena.dump():
        V.append(m.vertices); N.append(m.vertex_normals); U.append(m.visual.uv); F.append(m.faces + off); off += len(m.vertices)
    return np.vstack(V), np.vstack(N), np.vstack(U), np.vstack(F)

def converte(pasta, id_):
    f, w, d, hmax, *extra = MAPA[id_]
    V, N, U, F = carrega(os.path.join(pasta, f + '.glb'))
    lo, hi = V.min(0), V.max(0); tam = hi - lo
    if extra and extra[0] == 'parede':
        s = min(0.8 / tam[0], hmax / tam[1]); sx = sy = sz = s
    else:
        sx, sz = w * 0.96 / tam[0], d * 0.96 / tam[2]
        sy = min(1.15 * min(sx, sz), hmax / tam[1])
        sx, sz = min(sx, 1.6 * sy), min(sz, 1.6 * sy)
    cx, cz = (lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2
    P = V.copy(); P[:, 0] = (P[:, 0] - cx) * sx; P[:, 1] = (P[:, 1] - lo[1]) * sy; P[:, 2] = (P[:, 2] - cz) * sz
    P[:, 0] *= -1; P[:, 2] *= -1                                   # 180° em Y
    Nn = N / np.array([sx, sy, sz]); Nn[:, 0] *= -1; Nn[:, 2] *= -1
    Nn /= np.maximum(np.linalg.norm(Nn, axis=1, keepdims=True), 1e-9)
    if extra and extra[0] == 'parede':
        P[:, 1] += 1.35 - P[:, 1].max() / 2; P[:, 2] += 0.495 - P[:, 2].max()
    mesh = trimesh.Trimesh(P, F, vertex_normals=Nn, process=False)
    from trimesh.visual.material import PBRMaterial
    from trimesh.visual import TextureVisuals
    mesh.visual = TextureVisuals(uv=U, material=PBRMaterial(name='atlas', baseColorFactor=[255, 255, 255, 255], roughnessFactor=0.7, metallicFactor=0.0))
    return trimesh.Scene([mesh])

def sem_imagem(path):
    g = GLTF2().load_binary(path)
    g.images, g.textures, g.samplers = [], [], []
    for m in g.materials:
        m.pbrMetallicRoughness.baseColorTexture = None
        m.extras = {'atlas': ATLAS}
    g.save_binary(path)

if __name__ == '__main__':
    pasta = sys.argv[1]; ids = sys.argv[2].split(',') if len(sys.argv) > 2 else list(MAPA)
    raiz = os.path.join(os.path.dirname(__file__), '..', '..'); dest = os.path.join(raiz, 'modelos/moveis'); os.makedirs(dest, exist_ok=True)
    # atlas partilhado (o mesmo PNG está dentro de todos os ficheiros do pack)
    g0 = GLTF2().load_binary(os.path.join(pasta, MAPA[ids[0]][0] + '.glb')); bv = g0.bufferViews[g0.images[0].bufferView]
    img = Image.open(io.BytesIO(g0.binary_blob()[bv.byteOffset:bv.byteOffset + bv.byteLength])).convert('RGB')
    os.makedirs(os.path.join(raiz, 'modelos/atlas'), exist_ok=True); img.save(os.path.join(raiz, ATLAS), quality=88, method=6)
    for i in ids:
        out = os.path.join(dest, i + '.glb'); converte(pasta, i).export(out); sem_imagem(out); print(i, os.path.getsize(out), 'bytes')
