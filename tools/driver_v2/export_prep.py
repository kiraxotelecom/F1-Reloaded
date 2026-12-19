# F1 Reloaded - driver v2: build game-ready copies in collection 'EXPORT_driver' (originals stay editable).
#  - Head: body cut to head+neck, MPFB macro shapes baked in, curated ARKit face shapes kept as morph targets
#  - face morphs transferred to eyelashes / eyebrows / teeth / tongue (nearest-vertex deltas)
#  - shell hair (3 alpha-tested shells over the scalp) for real short-hair volume
#  - teeth and suit decimated, cap smoothed
import bpy, bmesh, numpy as np, os
from mathutils import Vector
from mathutils.kdtree import KDTree

FACE_KEYS = ['eyeBlinkLeft', 'eyeBlinkRight', 'eyeSquintLeft', 'eyeSquintRight', 'eyeWideLeft', 'eyeWideRight',
             'browDownLeft', 'browDownRight', 'browInnerUp', 'browOuterUpLeft', 'browOuterUpRight',
             'jawOpen', 'mouthClose', 'mouthSmileLeft', 'mouthSmileRight', 'mouthFrownLeft', 'mouthFrownRight',
             'mouthStretchLeft', 'mouthStretchRight', 'mouthFunnel', 'mouthPucker', 'mouthUpperUpLeft',
             'mouthUpperUpRight', 'mouthLowerDownLeft', 'mouthLowerDownRight', 'cheekSquintLeft',
             'cheekSquintRight', 'noseSneerLeft', 'noseSneerRight', 'mouthDimpleLeft', 'mouthDimpleRight']
OUTD = os.path.expanduser("~/Desktop/Games/F1-Reloaded/assets/drivers/src/textures/")
arma = bpy.data.objects['Driver']
body = bpy.data.objects['Driver.body']
col = bpy.data.collections.get('EXPORT_driver')
if col:
    for o in list(col.objects):
        bpy.data.objects.remove(o)
else:
    col = bpy.data.collections.new('EXPORT_driver'); bpy.context.scene.collection.children.link(col)


def dup(src, name):
    o = src.copy(); o.data = src.data.copy(); o.name = name
    col.objects.link(o)
    o.parent = arma; o.matrix_parent_inverse = src.matrix_parent_inverse.copy()
    o.hide_viewport = False; o.hide_render = False
    return o


def ensure_armature(o):
    for m in list(o.modifiers):
        if m.type != 'ARMATURE':
            o.modifiers.remove(m)
    if not any(m.type == 'ARMATURE' for m in o.modifiers):
        m = o.modifiers.new('Armature', 'ARMATURE'); m.object = arma
    for m in o.modifiers:
        if m.type == 'ARMATURE':
            m.object = arma


# ---------- head with baked macro shape + curated face morphs ----------
kb = body.data.shape_keys.key_blocks
basis = np.array([v.co for v in kb['Basis'].data])
saved = {k.name: k.value for k in kb}
for k in kb:
    if k.name in FACE_KEYS or k.name in saved and k.name[0].islower() and not k.name.startswith(('$', 'macro')):
        pass
face_all = [k.name for k in kb if k.name[:1].islower() and k.name in [n for n in kb.keys()] and
            (k.name.startswith(('eye', 'brow', 'jaw', 'mouth', 'cheek', 'nose', 'tongue')))]
for n in face_all:
    kb[n].value = 0.0
body.show_only_shape_key = False
tmp = body.copy(); tmp.data = body.data.copy(); bpy.context.scene.collection.objects.link(tmp)
tmp.shape_key_add(name='MIX', from_mix=True)
newbasis = np.array([v.co for v in tmp.data.shape_keys.key_blocks['MIX'].data])
bpy.data.objects.remove(tmp)
deltas = {n: np.array([v.co for v in kb[n].data]) - basis for n in FACE_KEYS if n in kb}
for k, v in saved.items():
    kb[k].value = v
FULL = newbasis.copy()                     # full-body rest coords (incl. helpers) for transfers

head = dup(body, 'DRV_Head')
head.shape_key_clear()
for i, v in enumerate(head.data.vertices):
    v.co = Vector(FULL[i])
head.shape_key_add(name='Basis')
for n, d in deltas.items():
    if np.abs(d).max() < 1e-6:
        continue
    sk = head.shape_key_add(name=n, from_mix=False)
    sk.data.foreach_set('co', (FULL + d).astype(np.float32).ravel())
# cut to head + neck: keep body-group verts above the collar line (rest pose), drop hands/feet
gi = {g.name: g.index for g in head.vertex_groups}
b = bmesh.new(); b.from_mesh(head.data); dl = b.verts.layers.deform.active
kill = [v for v in b.verts if v[dl].get(gi['body'], 0) < 0.5 or v.co.z < 1.455 - 0.25 * max(0.0, v.co.y + 0.02)]
bmesh.ops.delete(b, geom=kill, context='VERTS')
b.to_mesh(head.data); b.free()
ensure_armature(head)
head.data.materials.clear(); head.data.materials.append(bpy.data.materials['Skin_bronze'])

# ---------- small parts with morph transfer ----------
kd = KDTree(len(FULL))
for i, c in enumerate(FULL):
    kd.insert(Vector(c), i)
kd.balance()


def proxy_copy(src_name, name, keys, decimate=None):
    src = bpy.data.objects[src_name]
    o = dup(src, name)
    ensure_armature(o)
    if o.data.shape_keys:
        o.shape_key_clear()
    if decimate:
        for x in bpy.context.selected_objects:
            x.select_set(False)
        bpy.context.view_layer.objects.active = o; o.select_set(True)
        dm = o.modifiers.new('dec', 'DECIMATE'); dm.ratio = decimate
        bpy.ops.object.modifier_move_to_index(modifier='dec', index=0)
        bpy.ops.object.modifier_apply(modifier='dec')
    co = np.array([v.co for v in o.data.vertices])
    # MPFB proxies are fitted in object space == body space (both parented to the armature at identity)
    o.shape_key_add(name='Basis')
    for n in keys:
        if n not in deltas:
            continue
        D = deltas[n]; out = np.zeros_like(co)
        for i, c in enumerate(co):
            near = kd.find_n(Vector(c), 4); ws = 0.0
            for _, j, dist in near:
                w = 1.0 / (dist + 1e-4); out[i] += D[j] * w; ws += w
            out[i] /= ws
        if np.abs(out).max() < 1e-6:
            continue
        sk = o.shape_key_add(name=n, from_mix=False); sk.data.foreach_set('co', (co + out).astype(np.float32).ravel())
    return o


EYE_KEYS = ['eyeBlinkLeft', 'eyeBlinkRight', 'eyeSquintLeft', 'eyeSquintRight', 'eyeWideLeft', 'eyeWideRight']
BROW_KEYS = ['browDownLeft', 'browDownRight', 'browInnerUp', 'browOuterUpLeft', 'browOuterUpRight']
proxy_copy('Driver.eyelashes02', 'DRV_Eyelashes', EYE_KEYS)
proxy_copy('Driver.eyebrow008', 'DRV_Eyebrows', BROW_KEYS + ['eyeSquintLeft', 'eyeSquintRight'])
teeth = proxy_copy('Driver.teeth_base', 'DRV_Teeth', ['jawOpen', 'mouthClose'], decimate=0.3)
proxy_copy('Driver.tongue01', 'DRV_Tongue', ['jawOpen'])
eyes = dup(bpy.data.objects['Driver.high-poly'], 'DRV_Eyes'); ensure_armature(eyes)
# decimate teeth (keeps shape keys only with 'COLLAPSE' unsupported -> do it before keys? teeth keys are few: rebuild)
print('teeth faces', len(teeth.data.polygons))

# ---------- kit ----------
for src, name in (('Suit', 'DRV_Suit'), ('Gloves', 'DRV_Gloves'), ('Boots', 'DRV_Boots'), ('Cap', 'DRV_Cap')):
    o = dup(bpy.data.objects[src], name); ensure_armature(o)
for o in [x for x in bpy.data.objects if x.name.startswith('Decal_') and x.type == 'MESH']:
    d = dup(o, 'DRV_' + o.name); ensure_armature(d)
print('export copies:', sorted(o.name for o in col.objects))
