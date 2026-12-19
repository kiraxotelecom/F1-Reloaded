# F1 Reloaded - driver v2: extras on the EXPORT_driver copies (run after export_prep.py, before gltf_materials.py)
#  shell hair, eye cornea split, cap smoothing, suit/teeth/gloves budget trims.
import bpy, bmesh, numpy as np, os
from mathutils import Vector

OUTD = os.path.expanduser("~/Desktop/Games/F1-Reloaded/assets/drivers/src/textures/")
col = bpy.data.collections['EXPORT_driver']
arma = bpy.data.objects['Driver']


def apply_mod(o, kind, **kw):
    for x in bpy.context.selected_objects:
        x.select_set(False)
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    m = o.modifiers.new('tmp', kind)
    for k, v in kw.items():
        setattr(m, k, v)
    bpy.ops.object.modifier_move_to_index(modifier='tmp', index=0)
    bpy.ops.object.modifier_apply(modifier='tmp')


# ---- budget trims ----
apply_mod(bpy.data.objects['DRV_Suit'], 'DECIMATE', ratio=0.72)
apply_mod(bpy.data.objects['DRV_Gloves'], 'DECIMATE', ratio=0.7)
cap = bpy.data.objects['DRV_Cap']
apply_mod(cap, 'SUBSURF', levels=1, render_levels=1)
for p in cap.data.polygons:
    p.use_smooth = True

# ---- shell hair ----
head = bpy.data.objects['DRV_Head']
S = 2048; rng = np.random.default_rng(3)
smi = bpy.data.images.get('ScalpMask') or bpy.data.images.load(OUTD + 'scalp_mask.png', check_existing=True)   # baked hairline mask
sm = np.array(smi.pixels[:], np.float32).reshape(1024, 1024, 4)[..., 0]
sm = np.kron(sm, np.ones((2, 2), np.float32))
alpha = np.zeros((S, S), np.float32)
n = int(S * S * 0.22); ys = rng.integers(0, S, n); xs = rng.integers(0, S, n); val = rng.uniform(0.15, 1.0, n).astype(np.float32)
alpha[ys, xs] = np.maximum(alpha[ys, xs], val)
alpha = np.maximum(alpha, np.roll(alpha, 1, 0) * 0.9) * np.clip(sm * 1.3, 0, 1)
colr = np.ones((S, S, 3), np.float32) * np.float32([0.035, 0.027, 0.022]) * rng.uniform(0.75, 1.25, (S, S, 1)).astype(np.float32)
img = bpy.data.images.get('HairShell') or bpy.data.images.new('HairShell', S, S, alpha=True)
img.pixels.foreach_set(np.concatenate([colr, alpha[..., None]], -1).ravel())
img.filepath_raw = OUTD + 'hair_shell.png'; img.file_format = 'PNG'; img.save()
if 'DRV_HairShells' in bpy.data.objects:
    bpy.data.objects.remove(bpy.data.objects['DRV_HairShells'])
o = head.copy(); o.data = head.data.copy(); o.name = 'DRV_HairShells'; col.objects.link(o)
o.shape_key_clear()
ca = o.data.color_attributes.get('ScalpMask')
vals = np.array([c.color[0] for c in ca.data]) if ca else np.ones(len(o.data.vertices))
b = bmesh.new(); b.from_mesh(o.data); b.verts.ensure_lookup_table()
ML = b.verts.layers.float.new('scalp')
for v in b.verts:
    v[ML] = float(vals[v.index])
bmesh.ops.delete(b, geom=[f for f in b.faces if max(v[ML] for v in f.verts) < 0.05], context='FACES')
b.normal_update()
base = list(b.faces)
mats = []
SHELLS = [(0.0012, 0.3), (0.0024, 0.55), (0.0036, 0.8)]
for i, (off, cut) in enumerate(SHELLS):
    m = bpy.data.materials.get(f'M_HairShell_{i}') or bpy.data.materials.new(f'M_HairShell_{i}')
    m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); t = nt.nodes.new('ShaderNodeTexImage'); t.image = img
    gt = nt.nodes.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = cut
    nt.links.new(t.outputs['Alpha'], gt.inputs[0]); nt.links.new(gt.outputs[0], bs.inputs['Alpha'])
    nt.links.new(t.outputs['Color'], bs.inputs['Base Color']); nt.links.new(bs.outputs[0], out.inputs[0])
    bs.inputs['Roughness'].default_value = 0.55
    m.surface_render_method = 'DITHERED'
    mats.append(m)
o.data.materials.clear()
for m in mats:
    o.data.materials.append(m)
for i, (off, cut) in enumerate(SHELLS):
    base_verts = {v for f in base for v in f.verts}
    r = bmesh.ops.duplicate(b, geom=base)
    for src, dst in r['vert_map'].items():
        if isinstance(src, bmesh.types.BMVert) and src in base_verts:
            dst.co = src.co + src.normal * off * min(1.0, src[ML] * 1.5 + 0.2)
    for f in [g for g in r['geom'] if isinstance(g, bmesh.types.BMFace)]:
        f.material_index = i
bmesh.ops.delete(b, geom=base, context='FACES')
b.to_mesh(o.data); b.free()

# ---- eyes: split the cornea shell (outer, more forward island) into a clear glossy material ----
e = bpy.data.objects['DRV_Eyes']
b = bmesh.new(); b.from_mesh(e.data)
seen = set(); isl = []
for v in b.verts:
    if v in seen:
        continue
    st = [v]; I = []
    while st:
        x = st.pop()
        if x in seen:
            continue
        seen.add(x); I.append(x); st += [ed.other_vert(x) for ed in x.link_edges]
    isl.append(I)
# per eye: the island reaching furthest forward (-Y) is the cornea
corn = set()
for sgn in (1, -1):
    eye_isl = [I for I in isl if I[0].co.x * sgn > 0]
    corn |= set(min(eye_isl, key=lambda I: min(v.co.y for v in I)))
for f in b.faces:
    f.material_index = 1 if all(v in corn for v in f.verts) else 0
mc = bpy.data.materials.get('M_Cornea') or bpy.data.materials.new('M_Cornea'); mc.use_nodes = True
while len(e.data.materials) < 2:          # slots first, or index 1 clamps to 0
    e.data.materials.append(mc)
b.to_mesh(e.data); b.free()
bs = next(n for n in mc.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
bs.inputs['Base Color'].default_value = (1, 1, 1, 1); bs.inputs['Roughness'].default_value = 0.0
bs.inputs['Alpha'].default_value = 0.04; bs.inputs['Specular IOR Level'].default_value = 1.0
mc.surface_render_method = 'BLENDED'
bpy.app.driver_namespace['cornea_mat'] = mc
print('extras done: shells', len(o.data.polygons))
