# CERCO: kit de fachada das casas no jeito do interior do Maranhão (Santa Rita - MA):
# cornija de cal no alto da parede, friso entre andares, cunhal (quina) com base e capitel,
# guarnição em volta da janela com peitoril, veneziana de madeira (folha com palhetas) e
# porta de madeira de duas folhas com almofadas.
# Uso: blender -b --factory-startup -P casas_santarita.py -- saida.glb
#
# Medidas em metros, iguais às do jogo: 1 quadrado = 1,2 m; parede de 4,2 m por andar;
# janela de 0,72 m a 2,46 m (S.JANELA); porta com 2,25 m de vão.
# Eixos (Blender): X ao longo da parede, Z para cima, -Y para FORA da casa.
# No glTF isso vira X ao longo da parede, Y para cima e +Z para fora (o jogo gira a peça para cada fachada).
# O jogo pinta as peças (cal branca, madeira na cor da casa), então aqui só importa a forma.
import bpy, bmesh, sys, math
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = args[0] if args else 'fachada.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)
COL = bpy.context.scene.collection

TM = 1.2              # um quadrado do mapa
ALT = 4.2             # um andar
J0, J1 = 0.72, 2.46   # vão da janela
PORTA = 2.25          # altura do vão da porta


def caixa(bm, x0, x1, y0, y1, z0, z1, bev=0.0):
    """caixa alinhada aos eixos (y0 < y1; -Y é para fora)"""
    vs = [bm.verts.new((x, y, z)) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
    f = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]  # normais para fora
    faces = [bm.faces.new([vs[i] for i in q]) for q in f]
    if bev > 0:
        es = list({e for fc in faces for e in fc.edges})
        bmesh.ops.bevel(bm, geom=es, offset=bev, segments=1, affect='EDGES', profile=0.5)


def objeto(nome, montar):
    bm = bmesh.new()
    montar(bm)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(nome)
    bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = False
    ob = bpy.data.objects.new(nome, me)
    COL.objects.link(ob)
    return ob


# ---- cornija: perfil em degraus (como as de cal das casas antigas), 1 quadrado de comprimento ----
# origem: pé da cornija, rente à face da parede. Altura 0,34 m; sai até 0,16 m para fora.
def cornija(bm):
    h = TM / 2
    caixa(bm, -h, h, -0.05, 0.0, 0.00, 0.08, 0.01)   # filete de baixo
    caixa(bm, -h, h, -0.09, 0.0, 0.08, 0.16, 0.012)  # gola
    caixa(bm, -h, h, -0.12, 0.0, 0.16, 0.24, 0.012)
    caixa(bm, -h, h, -0.16, 0.0, 0.24, 0.34, 0.015)  # aba de cima (pinga a chuva)

# ---- friso entre andares: faixa simples na altura da laje ----
def friso(bm):
    h = TM / 2
    caixa(bm, -h, h, -0.05, 0.0, 0.00, 0.06, 0.008)
    caixa(bm, -h, h, -0.08, 0.0, 0.06, 0.16, 0.012)

# ---- cunhal: pilastra de quina com base e capitel. Centrada na quina (metade fica dentro da parede). ----
def cunhal(altura):
    def m(bm):
        s = 0.17
        caixa(bm, -s - 0.04, s + 0.04, -s - 0.04, s + 0.04, 0.0, 0.42, 0.015)            # base (rodapé)
        caixa(bm, -s, s, -s, s, 0.42, altura - 0.5, 0.01)                                  # fuste
        caixa(bm, -s - 0.03, s + 0.03, -s - 0.03, s + 0.03, altura - 0.5, altura - 0.38, 0.012)  # capitel
        caixa(bm, -s - 0.01, s + 0.01, -s - 0.01, s + 0.01, altura - 0.38, altura - 0.34, 0.006)
    return m

# ---- guarnição da janela: moldura de cal em volta do vão, com peitoril saliente e verga com aba ----
def guarnicao(bm):
    h = TM / 2
    caixa(bm, -h, -h + 0.11, -0.05, 0.0, J0, J1, 0.01)                 # ombreira esquerda
    caixa(bm, h - 0.11, h, -0.05, 0.0, J0, J1, 0.01)                   # ombreira direita
    caixa(bm, -h - 0.04, h + 0.04, -0.06, 0.0, J1, J1 + 0.16, 0.012)   # verga
    caixa(bm, -h - 0.08, h + 0.08, -0.10, 0.0, J1 + 0.16, J1 + 0.22, 0.012)  # aba da verga
    caixa(bm, -h - 0.06, h + 0.06, -0.14, 0.0, J0 - 0.07, J0, 0.012)   # peitoril
    caixa(bm, -h + 0.02, h - 0.02, -0.06, 0.0, J0 - 0.17, J0 - 0.07, 0.008)  # pingadeira

# ---- veneziana: folha de madeira com quadro e palhetas inclinadas ----
# origem: dobradiça, embaixo; a folha vai de x=0 até x=larg, rente à parede (0 a -0.045)
def veneziana(bm):
    larg, alt, esp = TM / 2 - 0.02, J1 - J0, 0.045
    q = 0.06
    caixa(bm, 0, q, -esp, 0, 0, alt, 0.006)                  # montante da dobradiça
    caixa(bm, larg - q, larg, -esp, 0, 0, alt, 0.006)        # montante de fora
    caixa(bm, 0, larg, -esp, 0, 0, q, 0.006)                 # travessa de baixo
    caixa(bm, 0, larg, -esp, 0, alt - q, alt, 0.006)         # travessa de cima
    caixa(bm, 0, larg, -esp, 0, alt / 2 - q / 2, alt / 2 + q / 2, 0.006)  # travessa do meio
    n, ang = 16, math.radians(35)
    for k in range(n):
        meio = alt / 2
        z = q + (k + 0.5) * (alt - 2 * q) / n
        if abs(z - meio) < q * 0.8: continue
        # palheta: lâmina fina inclinada (sobe para dentro)
        v = bmesh.ops.create_cube(bm, size=1.0)['verts']
        for vv in v:
            vv.co.x = q + (vv.co.x + 0.5) * (larg - 2 * q)
            vv.co.y *= 0.012; vv.co.z *= esp * 0.95
        for vv in v:
            y, zz = vv.co.y, vv.co.z
            vv.co.y = y * math.cos(ang) - zz * math.sin(ang) - esp / 2
            vv.co.z = y * math.sin(ang) + zz * math.cos(ang) + z

# ---- folha de porta: madeira com 3 almofadas (painéis em relevo) ----
# origem: dobradiça, embaixo; folha de x=0 a x=larg (meio vão de 1,2 m), rente à parede
def porta(bm):
    larg, alt, esp = TM / 2 - 0.015, PORTA - 0.02, 0.05
    caixa(bm, 0, larg, -esp, 0, 0, alt, 0.008)
    m = 0.09
    alturas = [(0.12, 0.72), (0.84, 1.52), (1.64, alt - 0.12)]
    for z0, z1 in alturas:
        caixa(bm, m, larg - m, -esp - 0.018, -esp + 0.002, z0, z1, 0.02)   # almofada saltada
    caixa(bm, larg - 0.1, larg - 0.06, -esp - 0.05, -esp, 1.0, 1.06, 0.005)  # puxador


objeto('cornija', cornija)
objeto('friso', friso)
objeto('cunhal_1', cunhal(ALT))
objeto('cunhal_2', cunhal(ALT * 2))
objeto('guarnicao', guarnicao)
objeto('veneziana', veneziana)
objeto('porta', porta)

# material neutro (o jogo troca pelo dele)
mat = bpy.data.materials.new('neutro'); mat.diffuse_color = (0.9, 0.9, 0.9, 1)
for ob in COL.objects: ob.data.materials.append(mat)

bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=False, export_apply=True,
                          export_yup=True, export_materials='EXPORT', export_normals=True)
print('KIT OK', [o.name for o in COL.objects], sum(len(o.data.polygons) for o in COL.objects), 'faces')
