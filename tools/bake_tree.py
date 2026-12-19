# Bake a Poly Haven tree (glTF, millions of leaves) into a game tree for F1 Reloaded (PLAN Phase 4e):
#   <out>/<name>.glb         low-poly 3D tree: decimated trunk + ~250 leaf-cluster cards (normals bent out from the crown)
#   <out>/<name>_leaf.png    2x2 atlas of real leaf clusters cut from the tree (alpha)
#   <out>/<name>_far.png     8-view impostor atlas (azimuth k*45 deg, camera looking at the tree), for distant trees
# Renders use a uniform white sky (albedo x soft occlusion) so the game's own light and sun do the lighting.
# blender -b -P tools/bake_tree.py -- <tree.gltf> <out dir> <name> [preview.png]
import bpy, bmesh, sys, math, random, os
import numpy as np
from mathutils import Vector

a = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT, NAME = a[0], a[1], a[2]
PREV = a[3] if len(a) > 3 else None
random.seed(7)
os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
ob = [o for o in bpy.data.objects if o.type == 'MESH'][0]
bpy.context.view_layer.objects.active = ob
ob.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
me = ob.data
mats = [s.material for s in ob.material_slots]
iL = next(i for i, m in enumerate(mats) if 'lea' in m.name.lower())
iB = next((i for i, m in enumerate(mats) if 'branch' in m.name.lower()), -1)
iT = next(i for i in range(len(mats)) if i not in (iL, iB))

nv = len(me.vertices)
co = np.empty(nv * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
npoly = len(me.polygons)
fc = np.empty(npoly * 3, np.float32); me.polygons.foreach_get('center', fc); fc = fc.reshape(-1, 3)
fm = np.empty(npoly, np.int32); me.polygons.foreach_get('material_index', fm)
z0 = co[:, 2].min(); H = co[:, 2].max() - z0
base = fc[(fm == iT) & (fc[:, 2] < z0 + 0.3)]
cx, cy = (base[:, 0].mean(), base[:, 1].mean()) if len(base) else (co[:, 0].mean(), co[:, 1].mean())
leafC = fc[fm == iL]
R = float(np.percentile(np.hypot(co[:, 0] - cx, co[:, 1] - cy), 99.5))   # crown radius (ignores a few stray twigs)
crown = Vector((cx, cy, float(np.median(leafC[:, 2]))))
print('[tree] H %.2f R %.2f faces %d leaves %d' % (H, R, npoly, len(leafC)))

# ---------- render setup ----------
sc = bpy.context.scene
for eng in ('CYCLES',):
    sc.render.engine = eng
sc.cycles.samples = 48
sc.cycles.use_denoising = True
sc.render.film_transparent = True
sc.view_settings.view_transform = 'Standard'
sc.view_settings.look = 'None'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = 1.0
cam_d = bpy.data.cameras.new('c'); cam_d.type = 'ORTHO'; cam_d.clip_end = 500
cam = bpy.data.objects.new('c', cam_d); sc.collection.objects.link(cam); sc.camera = cam

def look(pos, tgt):
    cam.location = pos
    cam.rotation_euler = (Vector(tgt) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()

def render(path, rx, ry):
    sc.render.resolution_x, sc.render.resolution_y = rx, ry
    sc.render.resolution_percentage = 100
    sc.render.filepath = path
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(path)
    px = np.array(im.pixels[:], np.float32).reshape(ry, rx, 4)
    bpy.data.images.remove(im)
    return px

def save(px, path):
    h, w_ = px.shape[:2]
    im = bpy.data.images.new('o', w_, h, alpha=True)
    im.pixels = px.ravel(); im.filepath_raw = path; im.file_format = 'PNG'; im.save()

def bleed(px, n=6):
    # spread colour into the transparent pixels (no dark fringes when mip-mapped / alpha-tested)
    rgb, al = px[..., :3].copy(), px[..., 3:4]
    m = (al[..., 0] > 0.02).astype(np.float32)
    acc = rgb * m[..., None]
    for _ in range(n):
        s = np.zeros_like(acc); c = np.zeros_like(m)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            s += np.roll(np.roll(acc, dy, 0), dx, 1); c += np.roll(np.roll(m, dy, 0), dx, 1)
        new = (m == 0) & (c > 0)
        acc[new] = s[new] / c[new][:, None]; m = np.maximum(m, new.astype(np.float32))
    # everything still empty gets the mean leaf colour: small mip levels then average to green, not black
    mean = (rgb * al).reshape(-1, 3).sum(0) / max(1e-6, al.sum())
    acc[m == 0] = mean
    out = px.copy(); out[..., :3] = np.where(al > 0.02, rgb, acc); return out

# ---------- far impostor: 8 views ----------
FW = FH = 256
scale = max(H, 2 * R) * 1.04
cam_d.ortho_scale = scale
atlas = np.zeros((FH, FW * 8, 4), np.float32)
for k in range(8):
    th = k * 2 * math.pi / 8
    zc = z0 + scale / 2
    look((cx + 60 * math.cos(th), cy + 60 * math.sin(th), zc), (cx, cy, zc))
    atlas[:, k * FW:(k + 1) * FW] = render(OUT + '/_v%d.png' % k, FW, FH)
save(bleed(atlas), OUT + '/' + NAME + '_far.png')
print('[far] scale %.3f (world height of a frame) base at bottom' % scale)

# ---------- leaf clusters: 4 variants cut from the crown ----------
bm = bmesh.new(); bm.from_mesh(me)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index == iT], context='FACES')
CL = 0.55 * H / 8.5          # cluster radius (tree units)
outer = leafC[np.hypot(leafC[:, 0] - cx, leafC[:, 1] - cy) > R * 0.55]
clus = np.zeros((1024, 1024, 4), np.float32)
ob.hide_render = True
for k in range(4):
    p = Vector(outer[random.randrange(len(outer))])
    b2 = bm.copy()
    bmesh.ops.delete(b2, geom=[f for f in b2.faces if (f.calc_center_median() - p).length > CL], context='FACES')
    m2 = bpy.data.meshes.new('cl'); b2.to_mesh(m2); b2.free()
    for s in ob.material_slots: m2.materials.append(s.material)
    o2 = bpy.data.objects.new('cl', m2); sc.collection.objects.link(o2)
    d = Vector((p.x - cx, p.y - cy, 0.25)).normalized()
    cam_d.ortho_scale = CL * 2.05
    look(p + d * 30, p)
    r_, c_ = divmod(k, 2)
    clus[(1 - r_) * 512:(2 - r_) * 512, c_ * 512:(c_ + 1) * 512] = render(OUT + '/_c%d.png' % k, 512, 512)
    bpy.data.objects.remove(o2)
bm.free()
save(bleed(clus), OUT + '/' + NAME + '_leaf.png')

# ---------- low-poly tree ----------
# trunk: decimated to ~700 faces
bt = bmesh.new(); bt.from_mesh(me)
bmesh.ops.delete(bt, geom=[f for f in bt.faces if f.material_index != iT], context='FACES')
mt = bpy.data.meshes.new('trunk'); bt.to_mesh(mt); bt.free()
trunk = bpy.data.objects.new('trunk', mt); sc.collection.objects.link(trunk)
mt.materials.append(mats[iT])
dec = trunk.modifiers.new('d', 'DECIMATE'); dec.ratio = min(1, 700 / max(1, len(mt.polygons)))
bpy.context.view_layer.objects.active = trunk
bpy.ops.object.select_all(action='DESELECT'); trunk.select_set(True)
bpy.ops.object.modifier_apply(modifier='d')

# leaves: one cluster card pair per occupied voxel of the crown
V = H / 9.0
keys = np.floor((leafC - np.array([cx, cy, z0])) / V).astype(np.int32)
uniq, inv, cnt = np.unique(keys, axis=0, return_inverse=True, return_counts=True)
verts, faces, uvs, nrms = [], [], [], []
for u in range(len(uniq)):
    if cnt[u] < 40: continue
    c = Vector(leafC[inv.ravel() == u].mean(axis=0))
    sz = V * random.uniform(1.55, 1.95)
    cell = random.randrange(4); ur, uc = divmod(cell, 2)
    u0, v0 = uc * 0.5, (1 - ur) * 0.5
    yaw = random.uniform(0, math.pi)
    for q in range(2):
        a_ = yaw + q * math.pi / 2
        tilt = random.uniform(-0.35, 0.35)
        rx = Vector((math.cos(a_), math.sin(a_), 0)) * sz / 2
        up = Vector((-math.sin(a_) * math.sin(tilt), math.cos(a_) * math.sin(tilt), math.cos(tilt))) * sz / 2
        n0 = len(verts)
        for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            pos = c + rx * sx + up * sy
            verts.append(pos)
            uvs.append((u0 + (sx + 1) / 4, v0 + (sy + 1) / 4))
            nrms.append(((pos - crown) * Vector((1, 1, 0.8)) + Vector((0, 0, 0.35 * H / 4))).normalized())
        faces.append((n0, n0 + 1, n0 + 2, n0 + 3))
ml = bpy.data.meshes.new('leaves'); ml.from_pydata([tuple(v) for v in verts], [], faces)
uvl = ml.uv_layers.new(name='UVMap')
for poly in ml.polygons:
    for li in poly.loop_indices:
        uvl.data[li].uv = uvs[ml.loops[li].vertex_index]
ml.normals_split_custom_set_from_vertices([tuple(n) for n in nrms])
lm = bpy.data.materials.new(NAME + '_leaf'); lm.use_nodes = True
pb = next(n for n in lm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
ti = lm.node_tree.nodes.new('ShaderNodeTexImage'); ti.image = bpy.data.images.load(OUT + '/' + NAME + '_leaf.png')
lm.node_tree.links.new(ti.outputs['Color'], pb.inputs['Base Color']); lm.node_tree.links.new(ti.outputs['Alpha'], pb.inputs['Alpha'])
pb.inputs['Roughness'].default_value = 0.85
ml.materials.append(lm)
leaves = bpy.data.objects.new('leaves', ml); sc.collection.objects.link(leaves)
print('[low] trunk %d faces, leaf cards %d' % (len(mt.polygons), len(faces)))

# tree base at the origin, 1 unit = 1 m of the source tree; the game scales each tree to the circuit's own tree sizes
for o in (trunk, leaves):
    for v in o.data.vertices: v.co -= Vector((cx, cy, z0))
# trunk bark: 512 px is plenty at game distances
for n in mats[iT].node_tree.nodes:
    if n.type == 'TEX_IMAGE' and n.image and n.image.size[0] > 512: n.image.scale(512, 512)
bpy.ops.object.select_all(action='DESELECT'); trunk.select_set(True); leaves.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT + '/' + NAME + '.glb', use_selection=True, export_format='GLB',
                          export_image_format='JPEG', export_jpeg_quality=85, export_normals=True, export_tangents=False)
print('[meta] H=%.4f R=%.4f frameScale=%.4f' % (H, R, scale))

if PREV:
    # check render: low-poly tree (left) next to the impostor frame 0 look (right), same light
    trunk.location.y = -R * 1.2; leaves.location.y = -R * 1.2
    ob.hide_render = False; ob.location = (-cx, R * 1.2 - cy, -z0)
    cam_d.ortho_scale = scale * 2.3
    look((60, 0, scale * 0.5), (0, 0, scale * 0.5))
    sc.world.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.7, 0.9, 1)
    sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (0.8, 0.2, 0.6)
    sc.collection.objects.link(sun)
    render(PREV, 900, 700)
