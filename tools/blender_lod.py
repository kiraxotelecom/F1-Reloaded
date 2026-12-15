"""Make the light AI version of a car from blender_split.py output:
  - LOD1: every node decimated, all materials baked into ONE atlas texture (1 material -> few draw calls)
  - LOD2: everything merged into one ~1.5k-tri node "lod2", same material (distant cars)

  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/blender_lod.py -- split.glb out.glb [tex=1024]
"""
import bpy, sys, os

args = sys.argv[sys.argv.index('--') + 1:]
SRC, DST = args[0], args[1]
TEX = int(args[2]) if len(args) > 2 else 1024
TARGET = {'body': 9000, 'wing_front': 900, 'wing_rear': 700, 'wheel': 450}  # triangles per node
LOD2_TRIS = 1600

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
scene = bpy.context.scene

def only(*objs):
    for o in scene.objects: o.select_set(False)
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)

his = [o for o in scene.objects if o.type == 'MESH']
for o in his:
    if o.parent:  # keep world transform, flatten hierarchy
        mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
for o in list(scene.objects):
    if o.type != 'MESH': bpy.data.objects.remove(o, do_unlink=True)

# ---- atlas image + single baked material ----
img = bpy.data.images.new('atlas', TEX, TEX, alpha=False)
img.generated_color = (0.08, 0.08, 0.09, 1)
mat = bpy.data.materials.new('baked'); mat.use_nodes = True
nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']
tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = img
nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
bsdf.inputs['Roughness'].default_value = 0.45; bsdf.inputs['Metallic'].default_value = 0.15

# ---- low-poly copies ----
los = []
for hi in his:
    name = hi.name; hi.name = name + '_hi'
    lo = hi.copy(); lo.data = hi.data.copy(); lo.name = name; lo.data.name = name
    scene.collection.objects.link(lo)
    key = 'wheel' if name.startswith('wheel') else name
    t = tris(lo); ratio = min(1.0, TARGET.get(key, 800) / max(1, t))
    only(lo)
    m = lo.modifiers.new('dec', 'DECIMATE'); m.ratio = ratio
    bpy.ops.object.modifier_apply(modifier='dec')
    lo.data.materials.clear(); lo.data.materials.append(mat)
    while len(lo.data.uv_layers): lo.data.uv_layers.remove(lo.data.uv_layers[0])
    lo.data.uv_layers.new(name='UVMap')
    los.append((hi, lo)); print(f'{name}: {t} -> {tris(lo)} tris')

# one shared UV atlas for all low-poly nodes
only(*[lo for _, lo in los])
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.004, area_weight=1.0)
bpy.ops.uv.pack_islands(margin=0.004)
bpy.ops.object.mode_set(mode='OBJECT')

# ---- bake base colour from each high-poly node onto its low-poly copy ----
scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.cycles.samples = 1
bk = scene.render.bake
bk.use_selected_to_active = True; bk.cage_extrusion = 0.03; bk.max_ray_distance = 0.12
bk.use_pass_direct = False; bk.use_pass_indirect = False; bk.use_pass_color = True; bk.margin = 4
for n, (hi, lo) in enumerate(los):
    only(lo, hi); bpy.context.view_layer.objects.active = lo
    nt.nodes.active = tex
    bk.use_clear = (n == 0)
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, use_clear=(n == 0), margin=4)
    print('baked', lo.name)
path = os.path.splitext(DST)[0] + '_atlas.png'
img.filepath_raw = path; img.file_format = 'PNG'; img.save()

# ---- LOD2: merged copy of all LOD1 nodes, decimated further ----
copies = []
for _, lo in los:
    c = lo.copy(); c.data = lo.data.copy(); scene.collection.objects.link(c); copies.append(c)
only(*copies); bpy.ops.object.join()
lod2 = bpy.context.view_layer.objects.active; lod2.name = 'lod2'; lod2.data.name = 'lod2'
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
m = lod2.modifiers.new('dec', 'DECIMATE'); m.ratio = min(1.0, LOD2_TRIS / max(1, tris(lod2)))
bpy.ops.object.modifier_apply(modifier='dec')
print('lod2', tris(lod2), 'tris')

for hi, _ in los: bpy.data.objects.remove(hi, do_unlink=True)
bpy.ops.export_scene.gltf(filepath=DST, export_format='GLB', export_yup=True, export_materials='EXPORT', export_image_format='AUTO')
print('EXPORTED', DST)
