"""Normalise an F1 car model and split it into game nodes. Run with Blender 4.5 in background:

  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/blender_split.py -- in.glb out.glb

Output (glTF, nose +Z, wheels on the ground, 5.4 m long, centred):
  body, wheel_FL, wheel_FR, wheel_RL, wheel_RR (origin at the hub), wing_front, wing_rear
Wheels are found by material name (tyre/hub/disc...), falling back to wheel-shaped loose parts.
Wings are loose parts ahead of the front axle (low) and behind the rear axle (high).
"""
import bpy, bmesh, sys, re, math
from mathutils import Vector, Matrix

args = sys.argv[sys.argv.index('--') + 1:]
SRC, DST = args[0], args[1]
LENGTH = 5.4
WHEEL_MAT = re.compile(r'(tread|tyre|tire|sidewall|slick|wheel|\bhub\b|\brim|disc|rubber)', re.I)
NOT_WHEEL = re.compile(r'(steer|sw_|_sw\b|_sw_)', re.I)

bpy.ops.wm.read_factory_settings(use_empty=True)
ext = SRC.lower().rsplit('.', 1)[-1]
bpy.ops.import_scene.gltf(filepath=SRC)

# ---- flatten: clear parents keeping transforms, drop non-meshes, join everything ----
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in bpy.context.scene.objects: o.select_set(False)
for o in meshes:
    mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
for o in list(bpy.context.scene.objects):
    if o.type != 'MESH': bpy.data.objects.remove(o, do_unlink=True)
for o in meshes:
    if o.data.users > 1: o.data = o.data.copy()
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.make_single_user(object=True, obdata=True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bpy.ops.object.join()
car = bpy.context.view_layer.objects.active
car.name = 'body'
me = car.data

# ---- orientation: length along -Y (glTF +Z), nose = the end with the lower top (rear wing is tall) ----
def bbox(vs):
    xs, ys, zs = zip(*vs); return Vector((min(xs), min(ys), min(zs))), Vector((max(xs), max(ys), max(zs)))
co = [v.co.copy() for v in me.vertices]
lo, hi = bbox(co)
size = hi - lo
R = Matrix.Identity(4)
if size.x > size.y:   # length along X -> rotate onto Y
    R = Matrix.Rotation(math.radians(90), 4, 'Z')
me.transform(R); co = [v.co.copy() for v in me.vertices]; lo, hi = bbox(co)
L = hi.y - lo.y
front_top = max((c.z for c in co if c.y < lo.y + 0.15 * L), default=0)
back_top = max((c.z for c in co if c.y > hi.y - 0.15 * L), default=0)
if front_top > back_top:  # the tall end (rear wing) must be +Y, so the nose is -Y
    me.transform(Matrix.Rotation(math.radians(180), 4, 'Z'))
co = [v.co.copy() for v in me.vertices]; lo, hi = bbox(co)
s = LENGTH / (hi.y - lo.y)
me.transform(Matrix.Scale(s, 4))
co = [v.co.copy() for v in me.vertices]; lo, hi = bbox(co)
me.transform(Matrix.Translation(Vector((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z))))
me.update()
print(f'normalised: scale {s:.3f}, front_top {front_top:.2f} back_top {back_top:.2f}')

# ---- helpers ----
def only(*objs):
    for o in bpy.context.scene.objects: o.select_set(False)
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

def islands(obj):
    """connected face groups (fast, bmesh): [(face indices, centre, lo, hi, tri count)]"""
    bm = bmesh.new(); bm.from_mesh(obj.data); bm.faces.ensure_lookup_table(); bm.verts.ensure_lookup_table()
    parent = list(range(len(bm.verts)))
    def find(i):
        while parent[i] != i: parent[i] = parent[parent[i]]; i = parent[i]
        return i
    for e in bm.edges:
        a, b = find(e.verts[0].index), find(e.verts[1].index)
        if a != b: parent[a] = b
    groups = {}
    for f in bm.faces: groups.setdefault(find(f.verts[0].index), []).append(f.index)
    out = []
    for faces in groups.values():
        pts = [v.co for i in faces for v in bm.faces[i].verts]
        lo, hi = bbox(pts); out.append((faces, (lo + hi) / 2, lo, hi, sum(len(bm.faces[i].verts) - 2 for i in faces)))
    bm.free(); return out

def separate_faces(obj, faces, name):
    if not faces: return None
    only(obj)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_mode(type='FACE'); bpy.ops.mesh.select_all(action='DESELECT')
    bpy.ops.object.mode_set(mode='OBJECT')
    sel = set(faces)
    for p in obj.data.polygons: p.select = p.index in sel
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
    new = [o for o in bpy.context.selected_objects if o != obj]
    if not new: return None
    new[0].name = name; new[0].data.name = name
    only(new[0]); bpy.ops.object.origin_set(type='ORIGIN_GEOMETRY', center='BOUNDS')
    return new[0]

# ---- wheels: faces with wheel materials, then grouped around the 4 biggest tyre islands ----
mats = car.data.materials
wheel_faces = [p.index for p in me.polygons
               if p.material_index < len(mats) and mats[p.material_index]
               and WHEEL_MAT.search(mats[p.material_index].name) and not NOT_WHEEL.search(mats[p.material_index].name)]
print('wheel faces by material:', len(wheel_faces))
src = car
if len(wheel_faces) >= 200:
    src = separate_faces(car, wheel_faces, 'wheels')
isl = islands(src)
cand = [i for i in isl if 0.3 < (i[3] - i[2]).z < 0.9 and 0.3 < (i[3] - i[2]).y < 1.0 and abs(i[1].x) > 0.35]
cand.sort(key=lambda i: -((i[3] - i[2]).y * (i[3] - i[2]).z))
centres = []
for i in cand:                      # 4 distinct wheel centres
    if all((i[1] - c).length > 0.5 for c in centres): centres.append(i[1])
    if len(centres) == 4: break
print('wheel centres:', [[round(v, 2) for v in c] for c in centres])
if len(centres) == 4:
    ys = sorted(c.y for c in centres); mid_y = (ys[1] + ys[2]) / 2
    name = lambda c: 'wheel_' + ('F' if c.y < mid_y else 'R') + ('L' if c.x > 0 else 'R')
    for k in range(4):
        c = centres[k]
        faces = [f for i in islands(src) if (i[1] - c).length < 0.42 for f in i[0]]
        separate_faces(src, faces, name(c))
if src is not car:                  # wheel-material faces that aren't wheels (brake ducts, etc.) go back
    if len(src.data.polygons): only(car, src); bpy.context.view_layer.objects.active = car; bpy.ops.object.join()
    else: bpy.data.objects.remove(src, do_unlink=True)
wobs = {k: bpy.data.objects.get('wheel_' + k) for k in ('FL', 'FR', 'RL', 'RR')}
wobs = {k: o for k, o in wobs.items() if o}
print('wheels:', {k: [round(v, 2) for v in o.location] for k, o in wobs.items()})
front_y = sum(wobs[k].location.y for k in ('FL', 'FR') if k in wobs) / max(1, sum(k in wobs for k in ('FL', 'FR'))) if wobs else -1.8
rear_y = sum(wobs[k].location.y for k in ('RL', 'RR') if k in wobs) / max(1, sum(k in wobs for k in ('RL', 'RR'))) if wobs else 1.8

# ---- wings: islands ahead of the front axle (low) / behind the rear axle (high) ----
car = bpy.data.objects['body']
separate_faces(car, [f for i in islands(car) if i[1].y < front_y - 0.3 and i[1].z < 0.45 for f in i[0]], 'wing_front')
separate_faces(car, [f for i in islands(car) if i[1].y > rear_y + 0.05 and i[1].z > 0.55 for f in i[0]], 'wing_rear')
for n in ('wing_front', 'wing_rear'): print(n, 'ok' if n in bpy.data.objects else 'MISSING')

for o in bpy.context.scene.objects:
    if o.type == 'MESH':
        print('NODE', o.name, len(o.data.polygons), 'faces', [round(v, 2) for v in o.location])
bpy.ops.export_scene.gltf(filepath=DST, export_format='GLB', export_yup=True, export_apply=False,
                          export_texcoords=True, export_normals=True, export_materials='EXPORT', export_image_format='AUTO')
print('EXPORTED', DST)
