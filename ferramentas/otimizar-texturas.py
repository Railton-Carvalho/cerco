# Recomprime as texturas JPG pesadas (python ferramentas/otimizar-texturas.py; precisa do Pillow: pip install pillow).
# Os arquivos mantêm o nome (os .gltf e o código continuam apontando para eles). Só regrava quando fica >10% menor,
# então rodar de novo não estraga nada.
#  - texturas da cidade (public/texturas): cor e normal continuam 1024; rugosidade vai para 512
#  - objetos de foto (public/modelos/real): objetos pequenos (hidrante, galão, caixa médica, banco, granada) vão
#    para 512; os grandes (arbustos, pedra, capim, poste) mantêm 1024 na cor e no relevo e o mapa ARM vai para 512
# Cor: qualidade 85 com croma 4:2:0. Normal e ARM/rugosidade: 4:4:4 (cada canal é um dado diferente, não pode borrar).
import os, sys
from PIL import Image

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public')
PEQUENOS = {'fire_hydrant', 'metal_jerrycan', 'medical_box', 'modular_street_seating', 'stick_grenade'}

def regra(caminho):
    p = caminho.replace('\\', '/'); nome = os.path.basename(p)
    if '/texturas/' in p:
        if nome == 'rugosidade.jpg': return 512, 85, 0
        if nome == 'normal.jpg': return 1024, 88, 0
        return 1024, 85, 2
    if '/modelos/real/' in p:
        pasta = p.split('/modelos/real/')[1].split('/')[0]
        lado = 512 if pasta in PEQUENOS else 1024
        if '_arm_' in nome: return 512, 85, 0
        if '_nor_' in nome: return lado, 88, 0
        return lado, 85, 2
    return None

antes = depois = 0
for pasta in ('texturas', os.path.join('modelos', 'real')):
    for raiz, _, arqs in os.walk(os.path.join(RAIZ, pasta)):
        for a in arqs:
            if not a.endswith('.jpg'): continue
            f = os.path.join(raiz, a); r = regra(f)
            if not r: continue
            lado, q, sub = r; tam0 = os.path.getsize(f)
            if tam0 < 60 * 1024: continue  # já está leve
            im = Image.open(f); im.load()
            if im.mode not in ('RGB', 'L'): im = im.convert('RGB')
            if max(im.size) > lado: im = im.resize((lado, lado * im.size[1] // im.size[0]), Image.LANCZOS)
            tmp = f + '.tmp'
            im.save(tmp, 'JPEG', quality=q, subsampling=sub, optimize=True, progressive=False)
            tam1 = os.path.getsize(tmp)
            if tam1 < tam0 * 0.9:
                os.replace(tmp, f); antes += tam0; depois += tam1
                print(f'{os.path.relpath(f, RAIZ):80s} {tam0 // 1024:5d} KB -> {tam1 // 1024:5d} KB  ({im.size[0]}px)')
            else: os.remove(tmp)
print(f'\ntotal regravado: {antes / 1048576:.1f} MB -> {depois / 1048576:.1f} MB')
