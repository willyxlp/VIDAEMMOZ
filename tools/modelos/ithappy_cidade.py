"""Converte adereços do pack «Cartoon City Free» da ithappy studios (GLB) para o formato do jogo (modelos/cidade/<id>.glb).
Uso: python3 tools/modelos/ithappy_cidade.py <pasta-Separate_assets_glb> [id1,id2,...]     (pip install trimesh numpy pygltflib pillow)
Todos usam UM atlas de textura (Textures1.png, 1024²) → modelos/atlas/ithappy_cidade.webp; cada material leva extras {"atlas": ...} (ver js/glb.js).
Convenções do motor: Y para cima, 180° em Y (como os móveis). Carros: caixa 1×2 como em modelos3d.js (centro em x=0.5, y=1, frente para +y da cena);
árvores, arbustos, caixotes e candeeiro: origem na base. Candeeiro: braço para +x da cena. Vidros e luzes ficam opacos (um só material).
Licença: Free Asset Usage Policy da ithappy studios — só se publicam estes ficheiros convertidos, nunca os ZIP/GLB originais. Créditos em modelos/CREDITOS.md."""
import sys, os, numpy as np, trimesh
from PIL import Image
from pygltflib import GLTF2
from trimesh.visual.material import PBRMaterial
from trimesh.visual import TextureVisuals

ATLAS = 'modelos/atlas/ithappy_cidade.webp'
# id do jogo: (ficheiro, tipo, medida-alvo em unidades do jogo, opções)
#   carro: comprimento · palmeira/arbusto/caixote: altura · candeeiro: altura do poste · abrigo: largura
MAPA = {
  'cc_carro_06': ('Car_06', 'carro', 1.62),
  'cc_carro_13': ('Car_13', 'carro', 1.95),
  'cc_carro_16': ('Car_16', 'carro', 1.9),
  'cc_carro_19': ('Car_19', 'carro', 1.6),
  'cc_carrinha': ('Van', 'carro', 2.15),
  'cc_palmeira': ('Palm_03', 'base', 2.7),
  'cc_arbusto_06': ('Bush_06', 'base', 0.62),
  'cc_arbusto_07': ('Bush_07', 'base', 0.62),
  'cc_sebe': ('Bush_10', 'base', 0.4),
  'cc_candeeiro': ('Spotlight_01', 'candeeiro', 1.9),
  'cc_caixote_06': ('Trash_Can_06', 'base', 0.42),
  'cc_caixote_08': ('Trash_Can_08', 'base', 0.42),
  'cc_lixo_02': ('Trash_02', 'base', 0.3),
  'cc_abrigo': ('Bus_Stop_02', 'abrigo', 2.0),
}

def carrega(path):
    cena = trimesh.load(path, force='scene')
    V, N, U, F, off = [], [], [], [], 0
    for m in cena.dump():
        V.append(m.vertices); N.append(m.vertex_normals); U.append(m.visual.uv); F.append(m.faces + off); off += len(m.vertices)
    return np.vstack(V), np.vstack(N), np.vstack(U), np.vstack(F)

def converte(pasta, id_):
    f, tipo, alvo = MAPA[id_]
    V, N, U, F = carrega(os.path.join(pasta, f + '.glb'))
    lo, hi = V.min(0), V.max(0); tam = hi - lo
    if tipo == 'carro': s = alvo / tam[2]
    elif tipo == 'abrigo': s = alvo / tam[0]
    else: s = alvo / tam[1]
    baixos = V[V[:, 1] < lo[1] + 0.04 * tam[1]]
    if tipo == 'carro': cx, cz = (lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2
    elif tipo in ('base', 'candeeiro'): cx, cz = baixos[:, 0].mean(), baixos[:, 2].mean()
    else: cx, cz = (lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2
    P = (V - np.array([cx, lo[1], cz])) * s
    Nn = N.copy()
    # 180° em Y: (x,y,z) → (-x,y,-z)
    P[:, 0] *= -1; P[:, 2] *= -1; Nn[:, 0] *= -1; Nn[:, 2] *= -1
    if tipo == 'candeeiro':   # braço (que estava em +z do pack, agora em -z) passa a +x da cena: rodar +90° em Y → (x,z) → (z,-x)
        P = np.stack([-P[:, 2], P[:, 1], P[:, 0]], axis=1)
        Nn = np.stack([-Nn[:, 2], Nn[:, 1], Nn[:, 0]], axis=1)
    if tipo == 'carro':        # caixa 1×2: centro em x=0.5, y=1 da cena (cena y = −Z do glTF)
        P[:, 0] += 0.5; P[:, 2] -= 1.0
    Nn /= np.maximum(np.linalg.norm(Nn, axis=1, keepdims=True), 1e-9)
    mesh = trimesh.Trimesh(P, F, vertex_normals=Nn, process=False)
    mesh.visual = TextureVisuals(uv=U, material=PBRMaterial(name='atlas', baseColorFactor=[255, 255, 255, 255], roughnessFactor=0.7, metallicFactor=0.0))
    return trimesh.Scene([mesh]), len(F)

def sem_imagem(path):
    g = GLTF2().load_binary(path)
    g.images, g.textures, g.samplers = [], [], []
    for m in g.materials:
        m.pbrMetallicRoughness.baseColorTexture = None
        m.extras = {'atlas': ATLAS}
    g.save_binary(path)

if __name__ == '__main__':
    pasta = sys.argv[1]
    ids = sys.argv[2].split(',') if len(sys.argv) > 2 else list(MAPA)
    os.makedirs('modelos/cidade', exist_ok=True)
    atlas_png = os.path.join(pasta, 'Textures1.png')
    if not os.path.exists(ATLAS):
        Image.open(atlas_png).convert('RGB').save(ATLAS, quality=88, method=6)
    for i in ids:
        cena, nt = converte(pasta, i)
        out = f'modelos/cidade/{i}.glb'
        cena.export(out); sem_imagem(out)
        print(f'{i:16s} {nt:5d} tri {os.path.getsize(out) // 1024:4d} KB')
