import bpy, sys, math
from mathutils import Vector
args = sys.argv[sys.argv.index('--')+1:]
out, vista = args[0], args[1]
sc = bpy.context.scene
body = max((o for o in bpy.data.objects if o.type=='MESH' and not o.name.startswith(('colete','capacete','calca','camiseta','tenis','mochila'))), key=lambda o: len(o.data.vertices))
pecas = [o for o in bpy.data.objects if o.name.startswith(('colete','capacete','calca','camiseta','tenis','mochila'))]
grupos = [['camiseta','tenis','calca_jeans','mochila1'],['mochila2','calca_cargo','colete2'],['mochila3','calca_moletom','colete3','capacete3'],['calca_bermuda','capacete1']]
for o in bpy.data.objects:
    if o.type=='MESH' and o not in pecas and o!=body: o.hide_render=True
body.modifiers.clear()
for gi,g in enumerate(grupos):
    dx = (gi-1.5)*0.8
    b = body.copy(); b.data = body.data; sc.collection.objects.link(b); b.location.x = dx; b.parent=None
    for n in g:
        o = bpy.data.objects[n]; o.location.x = dx
body.hide_render=True
for o in pecas:
    if not any(o.name in g for g in grupos): o.hide_render=True
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam
cam.data.type='ORTHO'
if vista=='frente': cam.location=(0,-6,1.0); cam.rotation_euler=(math.radians(90),0,0); cam.data.ortho_scale=3.4
elif vista=='costas': cam.location=(0,6,1.0); cam.rotation_euler=(math.radians(90),0,math.radians(180)); cam.data.ortho_scale=3.4
elif vista=='cabeca': cam.location=(0,-6,1.66); cam.rotation_euler=(math.radians(90),0,0); cam.data.ortho_scale=3.3
else:
    cam.location=(4.5,-4.5,1.3); cam.rotation_euler=(math.radians(85),0,math.radians(45)); cam.data.ortho_scale=3.6
sc.render.engine='BLENDER_WORKBENCH'; sc.display.shading.light='STUDIO'; sc.display.shading.color_type='MATERIAL'
sc.display.shading.show_cavity=True
sc.render.resolution_x=1600; sc.render.resolution_y=900 if vista!='cabeca' else 500
if vista=='cabeca':
    cam.data.ortho_scale=3.3; sc.render.resolution_y=480
sc.render.filepath=out
bpy.ops.render.render(write_still=True)
