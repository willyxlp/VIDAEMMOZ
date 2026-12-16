"""Gera os modelos 3D da mobília do jogo (modelos/moveis/<id>.glb) com o Blender (pacote bpy).
Uso (raiz do repositório):  pip install bpy  →  python3 tools/blender/moveis.py [id1,id2,...]
Convenções (iguais às do motor 3D em js/mundo3d.js):
  · a pegada do móvel é w×d quadrados, centrada na origem: x ∈ [-w/2, w/2], y ∈ [-d/2, d/2]; z é a altura (1 quadrado ≈ 1 m)
  · a TRASEIRA do móvel está em -y (encostos, costas da cama, etc.)
  · o material chamado «cor» é o que o jogador pinta (o jogo troca-lhe a cor); os outros têm cor própria
Cada modelo é uma função que desenha com caixa()/cilindro()/esfera(); arestas boleadas dão o ar de «objeto» e não de «caixote»."""
import bpy, bmesh, math, sys, os

SAIDA = os.path.join(os.path.dirname(__file__), '..', '..', 'modelos', 'moveis')
CORES = {  # nome: (cor, rugosidade, metal)
    'cor': ('#8a5a32', .7, 0), 'madeira': ('#8a5a32', .65, 0), 'madeira_escura': ('#5a3a22', .6, 0), 'tecido': ('#d9d2c3', .95, 0),
    'branco': ('#f1f1ee', .5, 0), 'preto': ('#1b1b1f', .45, 0), 'metal': ('#c2c8cc', .3, .85), 'inox': ('#aeb4b8', .28, .9),
    'ecra': ('#0a121a', .15, 0), 'vidro': ('#a8d8ea', .1, 0), 'terra': ('#7a4b2d', .95, 0), 'folha': ('#2f8f5b', .85, 0),
    'folha_clara': ('#52b36f', .85, 0), 'ceramica': ('#f4f4f2', .2, 0), 'cinza': ('#6d7279', .7, 0), 'vermelho': ('#c0392b', .6, 0),
    'dourado': ('#d9b45a', .25, .8), 'azul': ('#2f6fb0', .8, 0), 'lume': ('#ff7a2d', .5, 0),
}
def hexa(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)) + (1,)
def srgb(c): return tuple(((x + .055) / 1.055) ** 2.4 if x > .04045 else x / 12.92 for x in c[:3]) + (1,)
_mats = {}
def mat(nome, cor=None):
    k = (nome, cor)
    if k in _mats: return _mats[k]
    c, r, m = CORES[nome]; m_ = bpy.data.materials.new(nome); m_.use_nodes = True
    b = m_.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = srgb(hexa(cor or c)); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = m
    _mats[k] = m_; return m_

def limpa():
    bpy.ops.wm.read_factory_settings(use_empty=True); _mats.clear()

def _final(o, m, bevel):
    o.data.materials.append(mat(m) if isinstance(m, str) else m)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2; b.limit_method = 'ANGLE'
        bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='b')
    bpy.ops.object.shade_smooth() if False else None
    return o
def caixa(cx, cy, cz, sx, sy, sz, m='cor', bevel=0.02):
    """caixa com centro (cx,cy,cz) e dimensões sx×sy×sz"""
    bpy.ops.mesh.primitive_cube_add(size=1, location=(cx, cy, cz)); o = bpy.context.object; o.scale = (sx, sy, sz); bpy.ops.object.transform_apply(scale=True)
    return _final(o, m, min(bevel, min(sx, sy, sz) / 2.5))
def cilindro(cx, cy, cz, r, h, m='metal', eixo='z', seg=20, bevel=0.0):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=seg, location=(cx, cy, cz)); o = bpy.context.object
    if eixo == 'x': o.rotation_euler = (0, math.pi / 2, 0)
    if eixo == 'y': o.rotation_euler = (math.pi / 2, 0, 0)
    bpy.ops.object.transform_apply(rotation=True); return _final(o, m, bevel)
def esfera(cx, cy, cz, r, m='folha', sx=1, sy=1, sz=1):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=16, ring_count=10, location=(cx, cy, cz)); o = bpy.context.object; o.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(scale=True); bpy.ops.object.shade_smooth(); return _final(o, m, 0)
def cone(cx, cy, cz, r1, r2, h, m='folha', seg=16):
    bpy.ops.mesh.primitive_cone_add(radius1=r1, radius2=r2, depth=h, vertices=seg, location=(cx, cy, cz)); return _final(bpy.context.object, m, 0)
def pernas(w, d, h, inset=.08, r=.035, m='madeira_escura'):
    for sx in (-1, 1):
        for sy in (-1, 1): cilindro(sx * (w / 2 - inset), sy * (d / 2 - inset), h / 2, r, h, m, seg=10)


# ── peças articuladas ────────────────────────────────────────────────────────────────────────────
# Uma peça que mexe (porta do frigorífico, tampa da sanita…) é desenhada normalmente e depois «fechada» com peca(): junta-se num só objeto
# chamado ANIM_<nome>_<eixo><graus>, com a origem na dobradiça. O jogo lê o nome e roda a peça à volta dessa origem.
# eixo = eixo do Blender em torno do qual roda (z = vertical, x = horizontal); graus com sinal (positivo = sentido anti-horário visto de cima, no eixo z).
_EIXO_GLB = {'x': ('x', 1), 'z': ('y', 1), 'y': ('z', -1)}   # o .glb é Y para cima: z→y, y→-z
def inicio(): return set(bpy.context.scene.objects)
def peca(antes, nome, pivo, eixo, graus):
    novos = [o for o in bpy.context.scene.objects if o not in antes and o.type == 'MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in novos: o.select_set(True)
    bpy.context.view_layer.objects.active = novos[0]
    if len(novos) > 1: bpy.ops.object.join()
    o = bpy.context.object; ex, sinal = _EIXO_GLB[eixo]
    o.name = 'ANIM_%s_%s%d' % (nome, ex, int(round(graus * sinal)))
    bpy.context.scene.cursor.location = pivo; bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    return o

# ───────────────────────────── modelos (w, d = pegada em quadrados) ─────────────────────────────
def cama(w, d, casal):
    pernas(w, d, .22, .08, .04); caixa(0, 0, .3, w - .06, d - .06, .16, 'madeira_escura', .03)       # estrado
    caixa(0, 0, .5, w - .14, d - .16, .26, 'branco', .08)                                              # colchão
    caixa(0, d * .12, .64, w - .2, d * .6, .06, 'cor', .04)                                            # cobertor (pintável)
    caixa(0, -d / 2 + .05, .62, w - .02, .1, .78, 'madeira_escura', .03)                               # cabeceira
    for k in ((-1, 1) if casal else (0,)):
        caixa(k * w * .22, -d / 2 + .35, .7, (w * .4 if casal else w - .3), .3, .1, 'branco', .05)     # almofadas
def cama_simples(w, d): cama(w, d, False)
def cama_casal(w, d): cama(w, d, True)
def mesa(w, d):
    caixa(0, 0, .74, w - .04, d - .04, .06, 'cor', .03); pernas(w, d, .72, .08, .035, 'madeira_escura')
def cadeira(w, d):
    caixa(0, .02, .46, .42, .42, .06, 'cor', .02); caixa(0, -.2, .78, .42, .05, .6, 'cor', .02); pernas(.5, .5, .44, .06, .022, 'madeira_escura')
def armario(w, d):
    W, D, H, e = w - .06, d - .06, 1.9, .035
    caixa(0, -D / 2 + e / 2, H / 2, W, e, H, 'cor', .01)
    for s_ in (-1, 1): caixa(s_ * (W / 2 - e / 2), 0, H / 2, e, D, H, 'cor', .01)
    caixa(0, 0, H - e / 2, W, D, e, 'cor', .01); caixa(0, 0, .08, W - .02, D - .02, e, 'cor', .01); caixa(0, 0, .03, W + .02, D + .02, .06, 'madeira_escura', .01)
    caixa(0, 0, 1.45, W - .06, D - .08, .03, 'cor', .008)                                             # prateleira
    cilindro(0, 0, 1.75, .014, W - .06, 'metal', 'x', 10)                                              # barra de cabides
    cs = ['vermelho', 'azul', 'folha', 'dourado', 'tecido', 'preto']
    for k in range(7): caixa(-W / 2 + .1 + k * .115, 0, 1.4 - (k % 3) * .05, .045, D * .55, .62 - (k % 3) * .1, cs[(k * 2) % 6], .01)   # roupa pendurada
    for z in (.2, .3, .4): caixa(.1, 0, z, W * .55, D * .6, .08, cs[int(z * 10) % 6], .015)           # roupa dobrada
    a = inicio(); caixa(W / 4, D / 2 + .0175, .98, W / 2 - .01, .035, 1.8, 'cor', .01); cilindro(.03, D / 2 + .05, 1.0, .015, .22, 'dourado', 'z', 10)
    peca(a, 'esq', (-W / 2, D / 2 + .0175, .98), 'z', 105)                                            # porta esquerda: dobradiça à esquerda
    a = inicio(); caixa(-W / 4, D / 2 + .0175, .98, W / 2 - .01, .035, 1.8, 'cor', .01); cilindro(-.03, D / 2 + .05, 1.0, .015, .22, 'dourado', 'z', 10)
    peca(a, 'dir', (W / 2, D / 2 + .0175, .98), 'z', -105)                                            # porta direita: dobradiça à direita
def sofa(w, d):
    caixa(0, .04, .26, w - .06, d - .14, .26, 'madeira_escura', .03)
    caixa(0, .06, .46, w - .36, d - .3, .2, 'cor', .08)                                                 # almofada de assento
    caixa(0, -d / 2 + .12, .62, w - .2, .22, .55, 'cor', .08)                                          # encosto
    for s in (-1, 1): caixa(s * (w / 2 - .12), .02, .42, .22, d - .1, .46, 'cor', .08)                 # braços
    for k in range(max(1, int(round(w - .5)) )): pass
    for s in (-1, 1): caixa(s * (w / 2 - .45), -d / 2 + .35, .74, .38, .12, .34, 'tecido', .05)       # almofadas de encosto
def fogao(w, d):
    W, D = w - .06, d - .06
    caixa(0, 0, .45, W, D, .9, 'branco', .03); caixa(0, 0, .92, w - .04, d - .04, .04, 'preto', .01)
    for sx in (-1, 1):
        for sy in (-1, 1): cilindro(sx * .22, sy * .2 + .03, .96, .1, .02, 'metal', 'z', 18)
    caixa(0, D / 2 + .003, .43, W - .16, .012, .5, 'preto', .004)                                     # boca do forno (escura, vê-se quando abre)
    for z in (.3, .45): caixa(0, D / 2 - .1, z, W - .2, D * .6, .012, 'metal', .003)                  # grelhas
    for k in (-1, 0, 1): cilindro(k * .25, D / 2 + .005, .83, .03, .03, 'preto', 'y', 10)
    a = inicio()                                                                                      # porta do forno: cai para a frente
    caixa(0, D / 2 + .02, .43, W - .1, .04, .52, 'branco', .015); caixa(0, D / 2 + .042, .45, W - .26, .006, .3, 'ecra', .002); caixa(0, D / 2 + .06, .66, W - .24, .035, .03, 'inox', .008)
    peca(a, 'forno', (0, D / 2 + .02, .17), 'x', -88)
def frigorifico(w, d):
    W, D, H, e = w - .06, d - .06, 1.8, .04
    caixa(0, 0, .03, W, D, .06, 'cinza', .01)                                                        # rodapé
    caixa(0, -D / 2 + e / 2, .93, W, e, 1.74, 'branco', .02)                                         # costas
    for s_ in (-1, 1): caixa(s_ * (W / 2 - e / 2), 0, .93, e, D, 1.74, 'branco', .02)                # lados
    caixa(0, 0, H - e / 2 + .0, W, D, e, 'branco', .02); caixa(0, 0, .08, W - .02, D - .02, e, 'branco', .01)   # tecto e fundo
    caixa(0, 0, 1.3, W - .06, D - .06, .03, 'branco', .01)                                           # separação congelador / frigorífico
    for z in (.45, .8, 1.15): caixa(0, .02, z, W - .1, D - .12, .015, 'vidro', .004)                 # prateleiras de vidro
    cs = ['vermelho', 'azul', 'folha', 'dourado', 'tecido']
    for k, (x, z, c) in enumerate([(-.28, .475, 0), (-.05, .475, 1), (.2, .475, 4), (-.25, .825, 2), (.1, .825, 3), (.3, .825, 0), (-.2, 1.175, 1), (.15, 1.175, 2)]):
        if k % 3 == 0: cilindro(x, .0, z + .12, .05, .24, cs[c], 'z', 14)                           # garrafa / frasco
        else: caixa(x, .02, z + .08, .15, .18, .15, cs[c], .01)                                      # caixa / pacote
    caixa(0, -.1, 1.45, W - .2, .3, .22, 'azul', .02)                                                # gelo no congelador
    a = inicio(); px = -W / 2                                                                         # porta de baixo (dobradiça à esquerda)
    caixa(0, D / 2 + .025, .68, W, .05, 1.24, 'branco', .02); caixa(W / 2 - .09, D / 2 + .06, .8, .03, .04, .5, 'inox', .01)
    caixa(-.0, D / 2 + .052, .25, W - .12, .005, .02, 'cinza', .002)
    peca(a, 'porta', (px, D / 2 + .025, .68), 'z', 105)
    a = inicio()                                                                                      # porta de cima
    caixa(0, D / 2 + .025, 1.56, W, .05, .46, 'branco', .02); caixa(W / 2 - .09, D / 2 + .06, 1.5, .03, .04, .26, 'inox', .01)
    peca(a, 'gelo', (px, D / 2 + .025, 1.56), 'z', 100)
def estante(w, d):
    caixa(0, -d / 2 + .03, .95, w - .04, .04, 1.9, 'cor', .01)
    for s in (-1, 1): caixa(s * (w / 2 - .03), 0, .95, .04, d - .04, 1.9, 'cor', .01)
    for z in (.05, .5, .95, 1.4, 1.88): caixa(0, 0, z, w - .04, d - .04, .04, 'cor', .008)
    import random; random.seed(int(w * 10))
    cs = ['vermelho', 'azul', 'folha', 'dourado', 'tecido']
    for z in (.57, 1.02, 1.47):
        x = -w / 2 + .12
        while x < w / 2 - .15: lw = random.uniform(.05, .11); caixa(x + lw / 2, 0, z + .16, lw, d * .55, random.uniform(.24, .36), cs[random.randrange(5)], .004); x += lw + .01
def poltrona(w, d):
    caixa(0, .05, .24, w - .06, d - .14, .24, 'madeira_escura', .03); caixa(0, .08, .44, w - .3, d - .3, .2, 'cor', .08); caixa(0, -d / 2 + .1, .6, w - .1, .2, .5, 'cor', .08)
    for s in (-1, 1): caixa(s * (w / 2 - .09), .04, .4, .16, d - .1, .42, 'cor', .07)
def tv(w, d):
    caixa(0, 0, .26, w - .1, d - .1, .52, 'madeira_escura', .03); caixa(0, 0, .55, w - .3, .04, .06, 'preto', .01)
    caixa(0, -.02, .96, w - .26, .06, .8, 'preto', .02); caixa(0, .012, .96, w - .34, .02, .72, 'ecra', .005); caixa(0, 0, .6, .18, .06, .08, 'preto', .01)
def som(w, d):
    caixa(0, 0, .5, w - .2, d - .2, 1.0, 'preto', .04)
    cilindro(0, d / 2 - .09, .74, .17, .03, 'cinza', 'y', 24); cilindro(0, d / 2 - .09, .38, .24, .03, 'cinza', 'y', 24); cilindro(0, d / 2 - .09, .74, .06, .04, 'preto', 'y', 16); cilindro(0, d / 2 - .09, .38, .09, .04, 'preto', 'y', 16)
def tapete(w, d, cor='cor'):
    caixa(0, 0, .015, w - .06, d - .06, .03, cor, .012)
    caixa(0, 0, .033, w - .4, d - .4, .01, 'tecido', .003)
def tapete_azul(w, d): tapete(w, d)
def tapete_vermelho(w, d): tapete(w, d)
def candeeiro(w, d):
    cilindro(0, 0, .03, .15, .06, 'preto', 'z', 20); cilindro(0, 0, .8, .025, 1.55, 'metal', 'z', 10)
    cone(0, 0, 1.6, .22, .14, .3, 'tecido', 20)
def planta(w, d):
    cone(0, 0, .15, .2, .15, .3, 'terra', 16); cilindro(0, 0, .31, .17, .03, 'madeira_escura', 'z', 16)
    import random; random.seed(7)
    for i in range(9):
        a = i / 9 * math.tau; r = random.uniform(.1, .22); esfera(math.cos(a) * r, math.sin(a) * r, .6 + random.uniform(0, .45), random.uniform(.12, .2), 'folha' if i % 2 else 'folha_clara', 1, 1, 1.5)
    esfera(0, 0, .85, .2, 'folha_clara', 1, 1, 1.4)
def quadro(w, d):
    caixa(0, -d / 2 + .03, 1.35, .8, .05, .62, 'madeira_escura', .02); caixa(0, -d / 2 + .06, 1.35, .68, .02, .5, 'azul', .004)
    caixa(.12, -d / 2 + .07, 1.28, .3, .01, .22, 'lume', .003); caixa(-.16, -d / 2 + .07, 1.44, .22, .01, .16, 'folha_clara', .003)
def mesa_jantar(w, d):
    caixa(0, 0, .76, w - .08, d - .08, .06, 'cor', .03); caixa(0, 0, .68, w - .3, d - .3, .08, 'madeira_escura', .02); pernas(w, d, .74, .1, .045, 'madeira_escura')
    for x in (-w / 4, w / 4):
        for s in (-1, 1): caixa(x, s * (d / 2 - .22), .8, .26, .26, .02, 'branco', .008)
def secretaria(w, d):
    caixa(0, 0, .74, w - .04, d - .04, .05, 'cor', .02)
    for s in (-1, 1): caixa(s * (w / 2 - .05), 0, .37, .06, d - .06, .74, 'madeira_escura', .015)
    caixa(w / 2 - .45, 0, .45, .5, d - .1, .6, 'madeira_escura', .02); caixa(-.05, -d / 4, .96, .6, .04, .38, 'preto', .01); caixa(-.05, -d / 4 + .02, .96, .55, .01, .33, 'ecra', .003)
    caixa(-.05, -d / 4, .78, .12, .1, .02, 'preto', .005); caixa(-.1, d / 5, .78, .42, .15, .02, 'cinza', .006)
def balcao_cozinha(w, d):
    W, D = w - .04, d - .04
    caixa(0, 0, .43, W, D - .04, .86, 'madeira_escura', .03); caixa(0, 0, .88, w, d, .05, 'cinza', .015)
    caixa(0, 0, .05, W, D, .1, 'preto', .01)
    for s_ in (-1, 1):
        a = inicio(); caixa(s_ * W / 4, D / 2 - .005, .46, W / 2 - .02, .03, .72, 'cor', .01); cilindro(s_ * .06, D / 2 + .03, .6, .014, .14, 'inox', 'z', 8)
        peca(a, 'p%s' % ('e' if s_ < 0 else 'd'), (s_ * W / 2, D / 2 - .005, .46), 'z', 100 if s_ < 0 else -100)
def sanita(w, d):
    caixa(0, -d / 2 + .15, .55, .42, .22, .5, 'ceramica', .05); caixa(0, .02, .38, .4, .45, .16, 'ceramica', .07); caixa(0, .04, .48, .36, .4, .03, 'branco', .02)
    cilindro(0, -d / 2 + .15, .83, .03, .03, 'inox', 'z', 10)
    caixa(0, .02, .3, .28, .3, .3, 'ceramica', .06)                                                   # pé
    a = inicio(); caixa(0, .24, .01, .34, .38, .025, 'branco', .01)                                   # tampa: sobe a partir do fundo da sanita
    peca(a, 'tampa', (0, .04, .5), 'x', 100)
def lavatorio(w, d):
    caixa(0, -d / 2 + .07, .55, .5, .14, 1.1, 'ceramica', .04) if False else None
    caixa(0, -.05, .8, .58, .42, .12, 'ceramica', .05); caixa(0, -.12, .35, .1, .1, .7, 'ceramica', .02); caixa(0, -d / 2 + .02, 1.35, .5, .03, .6, 'vidro', .004)
    cilindro(0, -.25, .92, .02, .14, 'inox', 'z', 8); caixa(0, -.18, .95, .02, .14, .02, 'inox', .004)
def chuveiro(w, d):
    caixa(0, 0, .03, w - .06, d - .06, .06, 'branco', .02)
    caixa(0, -d / 2 + .03, 1.0, .02, .03, 2.0, 'inox', .004); cilindro(0, -d / 2 + .12, 2.0, .02, .2, 'inox', 'y', 8); cilindro(0, -d / 2 + .25, 2.0, .12, .03, 'inox', 'z', 20)
    caixa(w / 2 - .03, 0, 1.0, .02, d - .1, 2.0, 'vidro', .004); caixa(w / 2 - .03, 0, 2.02, .04, d - .08, .04, 'inox', .005); caixa(w / 2 - .03, 0, .02, .04, d - .08, .04, 'inox', .005)
def banheira(w, d):
    caixa(0, 0, .3, w - .04, d - .04, .6, 'ceramica', .1); caixa(0, 0, .55, w - .26, d - .26, .1, 'vidro', .05)
    cilindro(0, -d / 2 + .08, .7, .02, .22, 'inox', 'z', 8); caixa(0, -d / 2 + .08, .83, .02, .12, .02, 'inox', .004)
def passadeira(w, d):
    caixa(0, .05, .12, w - .1, d - .3, .16, 'preto', .03); caixa(0, .05, .22, w - .26, d - .45, .04, 'cinza', .01)
    for s in (-1, 1): caixa(s * (w / 2 - .08), -d / 2 + .25, .55, .04, .04, .9, 'metal', .008)
    caixa(0, -d / 2 + .25, 1.0, w - .1, .06, .12, 'preto', .02); caixa(0, -d / 2 + .21, 1.0, .3, .012, .08, 'ecra', .003); caixa(0, -d / 2 + .1, .5, w - .2, .08, 1.0, 'preto', .03) if False else None
def halteres(w, d):
    caixa(0, 0, .05, w - .1, d - .1, .1, 'preto', .02) if False else None
    for k in range(4): caixa(-w / 2 + .25 + k * .45, 0, .3, .12, .12, .5, 'preto', .01) if False else None
    caixa(0, 0, .22, w - .06, .28, .44, 'metal', .02)
    for k, (r, h) in enumerate(((.07, .14), (.1, .2), (.13, .26), (.16, .3))):
        cilindro(-w / 2 + .3 + k * .45, 0, .44 + h / 2, .025, h, 'inox', 'z', 10); cilindro(-w / 2 + .3 + k * .45, 0, .44 + h / 2, r, .06, 'preto', 'z', 16)
def bicicleta_ergo(w, d):
    caixa(0, 0, .04, .5, d - .1, .08, 'preto', .02); cilindro(0, d / 2 - .22, .45, .22, .1, 'cinza', 'x', 24); caixa(0, -.05, .5, .08, .08, .9, 'cor', .02)
    caixa(0, -d / 2 + .25, .9, .1, .5, .08, 'preto', .02); caixa(0, d / 2 - .3, 1.05, .28, .06, .06, 'preto', .02); caixa(0, d / 2 - .3, .8, .06, .06, .4, 'inox', .01)
    caixa(0, -d / 2 + .15, .95, .22, .12, .08, 'preto', .02); caixa(0, d / 2 - .3, 1.12, .16, .02, .1, 'ecra', .003)
def tapete_yoga(w, d):
    caixa(0, 0, .02, w - .16, d - .16, .04, 'cor', .015)
def espreguicadeira(w, d):
    caixa(0, .15, .22, w - .2, d * .55, .06, 'metal', .02); pernas(w - .1, d * .55, .22, .06, .025, 'metal')
    caixa(0, .15, .27, w - .24, d * .5, .1, 'cor', .04); c = caixa(0, -d / 2 + .38, .52, w - .24, .75, .1, 'cor', .04); c.rotation_euler = (math.radians(-45), 0, 0)
def churrasqueira(w, d):
    caixa(0, 0, .5, .75, .5, .06, 'preto', .02); cilindro(0, 0, .8, .32, .45, 'preto', 'z', 24); caixa(0, 0, 1.04, .75, .5, .04, 'metal', .01)
    for s in (-1, 1):
        for t in (-1, 1): cilindro(s * .3, t * .2, .24, .03, .5, 'metal', 'z', 8)
    caixa(0, 0, .62, .6, .4, .06, 'lume', .01); caixa(.4, 0, .75, .02, .3, .02, 'madeira_escura', .005)
def mesa_jardim(w, d):
    cilindro(0, 0, .74, w / 2 - .1, .05, 'cor', 'z', 28); cilindro(0, 0, .37, .06, .74, 'metal', 'z', 10); cilindro(0, 0, .02, .34, .04, 'metal', 'z', 20)
    cilindro(0, 0, 1.7, .03, 1.9, 'metal', 'z', 8); cone(0, 0, 2.05, w / 2 + .15, .03, .3, 'vermelho', 24)
def banco_jardim(w, d):
    caixa(0, .04, .42, w - .1, d - .3, .06, 'cor', .02); caixa(0, -d / 2 + .1, .72, w - .1, .06, .45, 'cor', .02)
    for s in (-1, 1): caixa(s * (w / 2 - .1), .0, .22, .06, d - .3, .44, 'metal', .01); caixa(s * (w / 2 - .06), .04, .6, .06, d - .3, .04, 'metal', .01)
def palmeira_vaso(w, d):
    cone(0, 0, .22, .27, .22, .44, 'terra', 18); cilindro(0, 0, .45, .23, .03, 'madeira_escura', 'z', 18)
    cilindro(0, 0, 1.1, .055, 1.3, 'madeira', 'z', 10)
    for i in range(7):
        a = i / 7 * math.tau; f = caixa(math.cos(a) * .35, math.sin(a) * .35, 1.85, .7, .13, .015, 'folha' if i % 2 else 'folha_clara', .004)
        f.rotation_euler = (0, math.radians(-15), a); 

MODELOS = {k: v for k, v in globals().items() if callable(v) and k in (
    'cama_simples cama_casal mesa cadeira armario sofa fogao frigorifico estante poltrona tv som tapete_azul tapete_vermelho candeeiro planta quadro mesa_jantar '
    'secretaria balcao_cozinha sanita lavatorio chuveiro banheira passadeira halteres bicicleta_ergo tapete_yoga espreguicadeira churrasqueira mesa_jardim banco_jardim palmeira_vaso').split()}
# pegada (w, d) de cada móvel, igual à tabela `moveis` do jogo
DIM = {'cama_simples': (1, 2), 'cama_casal': (2, 2), 'mesa': (2, 1), 'cadeira': (1, 1), 'armario': (1, 1), 'sofa': (3, 1), 'fogao': (1, 1), 'frigorifico': (1, 1), 'estante': (2, 1),
       'poltrona': (1, 1), 'tv': (2, 1), 'som': (1, 1), 'tapete_azul': (3, 2), 'tapete_vermelho': (2, 2), 'candeeiro': (1, 1), 'planta': (1, 1), 'quadro': (1, 1), 'mesa_jantar': (3, 2),
       'secretaria': (2, 1), 'balcao_cozinha': (2, 1), 'sanita': (1, 1), 'lavatorio': (1, 1), 'chuveiro': (1, 1), 'banheira': (1, 2), 'passadeira': (1, 2), 'halteres': (2, 1),
       'bicicleta_ergo': (1, 1), 'tapete_yoga': (2, 1), 'espreguicadeira': (1, 2), 'churrasqueira': (1, 1), 'mesa_jardim': (2, 2), 'banco_jardim': (2, 1), 'palmeira_vaso': (1, 1)}

def exporta(id_):
    limpa(); w, d = DIM[id_]; MODELOS[id_](w, d)
    todos = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    fixos = [o for o in todos if not o.name.startswith('ANIM_')]
    bpy.ops.object.select_all(action='DESELECT')
    for o in fixos: o.select_set(True)
    bpy.context.view_layer.objects.active = fixos[0]; bpy.ops.object.join()           # a parte parada = um só nó; cada peça articulada fica o seu nó
    bpy.context.object.name = id_
    for o in bpy.context.scene.objects: o.select_set(o.type == 'MESH')
    os.makedirs(SAIDA, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(SAIDA, id_ + '.glb'), export_format='GLB', use_selection=True, export_apply=True, export_yup=True, export_materials='EXPORT', export_image_format='NONE')
    return sum(len(o.data.vertices) for o in bpy.context.scene.objects if o.type == 'MESH')

if __name__ == '__main__':
    ids = sys.argv[1].split(',') if len(sys.argv) > 1 else list(MODELOS)
    for i in ids: print(i, exporta(i), 'vértices')
