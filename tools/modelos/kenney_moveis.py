"""Converte móveis do «Furniture Kit» de Kenney (CC0, https://kenney.nl/assets/furniture-kit) para o formato do jogo (modelos/moveis/<id>.glb).
Uso: python3 tools/modelos/kenney_moveis.py <pasta-com-os-.glb-do-kit> [id1,id2,...]     (pip install trimesh numpy)
Convenções do motor (js/glb.js / js/mundo3d.js): Y para cima, pegada centrada em x/z, base em y=0, a TRASEIRA do móvel em +Z (no kit de Kenney a frente é +Z → rodamos 180° em Y);
o material chamado «cor» é o que o jogador pinta. A pegada (w×d quadrados) vem da tabela `moveis` da base de dados.
Licença do kit: CC0 (domínio público) — créditos em CREDITOS.md. Os originais feitos à mão (tools/blender/moveis.py) ficam no histórico do git."""
import sys, os, numpy as np, trimesh
from trimesh.visual.material import PBRMaterial

# id do jogo: (ficheiro Kenney, material pintável pelo jogador, w, d, altura máxima em «metros», [outros ficheiros a juntar])
MAPA = {
  # ── substituem modelos feitos à mão (melhores: cabine de duche com vidro, banheira com torneira, lavatório de pé, candeeiro, planta) ──
  'lavatorio':       ('bathroomSink', None, 1, 1, 1.0),
  'chuveiro':        ('shower', None, 1, 1, 2.1),
  'banheira':        ('bathtub', None, 1, 2, 0.6),
  'candeeiro':       ('lampRoundFloor', 'lamp', 1, 1, 1.7),
  'planta':          ('pottedPlant', 'plant', 1, 1, 1.15),
  # ── móveis NOVOS do catálogo (ver supabase/migrations/20261218_moveis_kenney.sql) ──
  'cama_beliche':        ('bedBunk', 'carpet', 1, 2, 1.7),
  'mesa_cabeceira':      ('cabinetBedDrawerTable', 'wood', 1, 1, 0.6),
  'cadeira_moderna':     ('chairModernCushion', 'carpet', 1, 1, 1.05),
  'banco_bar':           ('stoolBar', 'carpet', 1, 1, 1.0),
  'mesa_redonda':        ('tableRound', 'wood', 2, 2, 0.85),
  'frigorifico_grande':  ('kitchenFridgeLarge', None, 1, 1, 1.9),
  'fogao_eletrico':      ('kitchenStoveElectric', None, 1, 1, 1.0),
  'balcao_pia':          ('kitchenSink', None, 2, 1, 1.0),
  'sofa_canto':          ('loungeSofaCorner', 'carpet', 2, 2, 0.95),
  'sofa_design':         ('loungeDesignSofa', 'carpet', 2, 1, 0.9),
  'poltrona_relax':      ('loungeChairRelax', 'carpet', 1, 1, 0.95),
  'mesa_centro':         ('tableCoffee', 'wood', 2, 1, 0.5),
  'mesa_vidro':          ('tableCoffeeGlass', None, 2, 1, 0.5),
  'mesa_lateral':        ('sideTable', 'wood', 1, 1, 0.65),
  'estante_aberta':      ('bookcaseOpen', 'wood', 1, 1, 1.9),
  'movel_tv':            ('cabinetTelevision', 'wood', 2, 1, 0.8),
  'tv_antiga':           ('televisionVintage', None, 1, 1, 0.9),
  'radio':               ('radio', None, 1, 1, 0.35),
  'candeeiro_mesa':      ('lampRoundTable', None, 1, 1, 0.5),
  'candeeiro_quadrado':  ('lampSquareFloor', None, 1, 1, 1.6),
  'planta_pequena':      ('plantSmall1', None, 1, 1, 0.55),
  'tapete_redondo':      ('rugRound', 'carpet', 2, 2, 0.03),
  'secretaria_canto':    ('deskCorner', 'wood', 2, 2, 0.9),
  'cadeira_secretaria':  ('chairDesk', 'carpet', 1, 1, 1.1),
  'sanita_quadrada':     ('toiletSquare', None, 1, 1, 0.8),
  'lavatorio_quadrado':  ('bathroomSinkSquare', None, 1, 1, 1.0),
  'chuveiro_redondo':    ('showerRound', None, 1, 1, 2.1),
}

def converte(pasta, id_):
    f, cor, w, d, hmax = MAPA[id_]
    cena = trimesh.load(os.path.join(pasta, f + '.glb'), force='scene')
    partes = []   # (nome do material, malha já com as transformações dos nós)
    for m in cena.dump():
        mat = getattr(m.visual, 'material', None)
        partes.append((getattr(mat, 'name', None) or 'cinza', m, getattr(mat, 'baseColorFactor', None), getattr(mat, 'roughnessFactor', 0.85), getattr(mat, 'metallicFactor', 0.0)))
    todos = np.vstack([m.vertices for _, m, *_ in partes]); lo, hi = todos.min(0), todos.max(0); tam = hi - lo
    sx, sz = w * 0.96 / tam[0], d * 0.96 / tam[2]                        # encher a pegada
    sy = min(1.15 * min(sx, sz), hmax / tam[1])                          # mas sem ficar esticado: a altura manda
    sx, sz = min(sx, 1.6 * sy), min(sz, 1.6 * sy)
    cx, cz = (lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2
    saida = trimesh.Scene()
    for nome, m, cf, rug, met in partes:
        v = m.vertices.copy(); v[:, 0] = (v[:, 0] - cx) * sx; v[:, 1] = (v[:, 1] - lo[1]) * sy; v[:, 2] = (v[:, 2] - cz) * sz
        v[:, 0] *= -1; v[:, 2] *= -1                                     # roda 180° em Y: a frente passa de +Z para -Z (traseira em +Z)
        mm = trimesh.Trimesh(v, m.faces, process=False); mm.unmerge_vertices()   # sombreado plano (faces com normais próprias), como no kit original
        _ = mm.vertex_normals;         # x e z trocam de sinal juntos (rotação de 180° em Y): a orientação das faces mantém-se
        base = [int(round(c)) for c in (cf if cf is not None else [200, 200, 200, 255])]
        nm = 'cor' if (cor and nome == cor) else nome
        mm.visual = trimesh.visual.TextureVisuals(material=PBRMaterial(name=nm, baseColorFactor=base, roughnessFactor=float(rug if rug is not None else .85), metallicFactor=float(met or 0)))
        saida.add_geometry(mm, node_name=f'{nm}_{len(saida.geometry)}')
    return saida

if __name__ == '__main__':
    pasta = sys.argv[1]; ids = sys.argv[2].split(',') if len(sys.argv) > 2 else list(MAPA)
    dest = os.path.join(os.path.dirname(__file__), '..', '..', sys.argv[3] if len(sys.argv) > 3 else 'modelos/moveis'); os.makedirs(dest, exist_ok=True)
    for i in ids:
        out = os.path.join(dest, i + '.glb'); converte(pasta, i).export(out); print(i, os.path.getsize(out), 'bytes')
