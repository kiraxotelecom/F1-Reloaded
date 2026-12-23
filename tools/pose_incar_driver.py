# Seated cockpit driver for F1 Reloaded (PLAN Phase M stage 9), built from the v2 driver (assets/drivers/driver_v2.glb,
# MPFB game_engine skeleton with fingers) and helmet_v2.glb:
#  - pose: hips low, torso reclined, legs forward, arms solved (two-bone IK) to the steering-wheel grips, fingers curled
#  - baked to plain meshes (no skinning in the game); glove_l/r (origin at the wrist: they turn with the wheel) and
#    forearm_l/r (origin at the elbow: the game aims them at the gloves every frame)
#  - materials renamed for the game's tinting (Suit / Gloves / Helmet / Visor); face, hair, cap, boots removed (unseen)
# Game space (three.js): +x = car nose, +y = up, +z = driver's right.  Blender scene: +x nose, +z up, -y = right.
# blender -b -P tools/pose_incar_driver.py -- <driver_v2.glb> <helmet_v2.glb> <out.glb> [preview_car.glb preview.png]
#   4th argument 'decals': write only the posed logo mesh (driver v3 teams with their own logo positions)
import bpy, sys, math
from mathutils import Vector, Matrix

a = sys.argv[sys.argv.index('--') + 1:]
SRC, HELMET, OUT = a[0], a[1], a[2]
ONLY_DECALS = len(a) > 3 and a[3] == 'decals'
PREV_CAR = a[3] if len(a) > 3 and not ONLY_DECALS else None
PREV_PNG = a[4] if len(a) > 4 else None
# gloves: the fists of 'Race Car Driver' by tomkart (CC-BY 4.0, Sketchfab), which have a hole through the grip for the wheel handle
import os
FIST = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'drivers', 'race_car_driver.glb')

# ---- targets (game space) ----
PELVIS = (0.08, 0.10, 0.0)       # hip joint centre: hips forward, low on the floor
RECLINE = 32                       # torso, degrees back from vertical
GRIP = (0.46, 0.665, 0.142)        # left/right grip on the wheel (z = +-)
WRIST_BACK, WRIST_OUT = 0.07, 0.035

def G(x, y, z):                    # game -> blender world
    return Vector((x, -z, y))

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
for n in ['DRV_Cap', 'DRV_HairShells', 'DRV_Eyes', 'DRV_Teeth', 'DRV_Tongue', 'DRV_Eyebrows', 'DRV_Eyelashes', 'DRV_Head', 'DRV_Boots', 'DRV_Decal_CapLogo']:
    o = bpy.data.objects.get(n)
    if o: bpy.data.objects.remove(o)
arm.animation_data_clear()
for o in bpy.data.objects:
    if o.type == 'MESH' and o.data.shape_keys: o.shape_key_clear()
arm.rotation_mode = 'XYZ'; arm.location = (0, 0, 0); arm.rotation_euler = (0, 0, math.radians(90)); arm.scale = (1, 1, 1)   # faces +x
bpy.context.view_layer.update()
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='POSE')
for pb in arm.pose.bones: pb.matrix_basis = Matrix.Identity(4)
bpy.context.view_layer.update()
W = arm.matrix_world; Wi = W.inverted(); R3 = Wi.to_3x3()
P = arm.pose.bones

def aim(name, d_world, head_world=None, roll_ref=None):
    """point bone `name` along d_world (keeping its rest roll as far as possible); optionally move its head"""
    pb = P[name]; rest = arm.data.bones[name].matrix_local
    d = (R3 @ d_world).normalized()
    ry = (rest.to_3x3() @ Vector((0, 1, 0))).normalized()
    q = ry.rotation_difference(d) @ rest.to_quaternion()
    head = (Wi @ head_world) if head_world is not None else pb.head.copy()
    pb.matrix = Matrix.Translation(head) @ q.to_matrix().to_4x4()
    bpy.context.view_layer.update()

def world_head(n): return W @ P[n].head
def world_tail(n): return W @ P[n].tail

r = math.radians(RECLINE)
torso = Vector((-math.sin(r), 0, math.cos(r)))          # leaning back (towards -x)
aim('pelvis', torso, G(*PELVIS))
for n in ['spine_01', 'spine_02', 'spine_03']: aim(n, torso)
aim('neck_01', Vector((-math.sin(math.radians(8)), 0, math.cos(math.radians(8)))))
aim('head', Vector((0.06, 0, 1)))
# legs: thighs forward and a little up, knees slightly bent, toes up
for s in ('l', 'r'):
    side = 1 if s == 'l' else -1   # driver's left = +y in blender (game -z)
    aim('thigh_' + s, Vector((0.95, 0.06 * side, 0.3)))
    aim('calf_' + s, Vector((0.98, 0.0, -0.12)))
    aim('foot_' + s, Vector((0.25, 0, 0.97)))

# arms: analytic two-bone IK from the shoulder to the wrist target, elbows out and down
for s in ('l', 'r'):
    side = 1 if s == 'l' else -1
    grip = G(GRIP[0], GRIP[1], -GRIP[2] * side)          # game z: left is -z
    wrist = grip + Vector((-WRIST_BACK, WRIST_OUT * side, -0.015))
    S = world_head('upperarm_' + s)
    L1 = (world_tail('upperarm_' + s) - S).length; L2 = (world_tail('lowerarm_' + s) - world_head('lowerarm_' + s)).length
    D = wrist - S; d = min(D.length, L1 + L2 - 1e-3); u = D.normalized()
    pole = Vector((-0.15, 0.55 * side, -1.0)); pole = (pole - u * pole.dot(u)).normalized()
    x = (L1 * L1 - L2 * L2 + d * d) / (2 * d); h = math.sqrt(max(0.0, L1 * L1 - x * x))
    E = S + u * x + pole * h
    aim('upperarm_' + s, E - S)
    aim('lowerarm_' + s, wrist - E)
    # hand towards the far side of the grip, palm turned in to the rim
    aim('hand_' + s, (grip + Vector((0.05, -0.02 * side, 0.0))) - world_head('hand_' + s))

# fingers wrap the rim: curl every joint; thumb closes over the front
CURL = {'01': 48, '02': 62, '03': 46}
for s in ('l', 'r'):
    for f in ('index', 'middle', 'ring', 'pinky'):
        for j, ang in CURL.items():
            pb = P[f'{f}_{j}_{s}']; pb.rotation_mode = 'XYZ'; pb.rotation_euler = (math.radians(ang), 0, 0)
    for j, ang in (('01', 18), ('02', 30), ('03', 30)):
        pb = P[f'thumb_{j}_{s}']; pb.rotation_mode = 'XYZ'; pb.rotation_euler = (math.radians(ang), 0, 0)
bpy.context.view_layer.update()
bpy.ops.object.mode_set(mode='OBJECT')

# helmet on the head socket
sock = bpy.data.objects.get('Socket_HelmetHead')
bpy.ops.import_scene.gltf(filepath=HELMET)
helm = [o for o in bpy.context.selected_objects if o.type == 'MESH']
bpy.context.view_layer.update()
for o in helm:
    o.parent = None; o.matrix_world = sock.matrix_world.copy()

# joints the game needs: elbows (forearms pivot there) and wrists (gloves pivot there), in game space
JOINT = {}
for s_ in ('l', 'r'):
    JOINT['shoulder_' + s_] = (W @ P['upperarm_' + s_].head).copy(); JOINT['elbow_' + s_] = (W @ P['lowerarm_' + s_].head).copy(); JOINT['wrist_' + s_] = (W @ P['hand_' + s_].head).copy()

# bake: apply the armature on every skinned mesh; remember which suit vertices are forearm / hand
meshes = [o for o in bpy.data.objects if o.type == 'MESH' and o not in helm]
for o in meshes:
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True)
    if o.name == 'DRV_Suit':
        fore = [g.index for g in o.vertex_groups if g.name.startswith('lowerarm_')]
        hand = [g.index for g in o.vertex_groups if g.name.startswith(('hand_', 'index_', 'middle_', 'ring_', 'pinky_', 'thumb_'))]
        upper = [g.index for g in o.vertex_groups if g.name.startswith('upperarm_')]
        fa, fh, fu = [], [], []
        for v in o.data.vertices:
            wf = sum(g.weight for g in v.groups if g.group in fore); wh = sum(g.weight for g in v.groups if g.group in hand)
            wu = sum(g.weight for g in v.groups if g.group in upper)
            if wh > 0.5: fh.append(v.index)
            elif wf + wh > 0.5: fa.append(v.index)
            elif wu > 0.5: fu.append(v.index)
        for nm, ids in (('X_fa', fa), ('X_fh', fh), ('X_fu', fu)):   # vertex groups survive later separations (indices don't)
            vg = o.vertex_groups.new(name=nm); vg.add(ids, 1.0, 'REPLACE')
    for m in list(o.modifiers):
        if m.type == 'ARMATURE': bpy.ops.object.modifier_apply(modifier=m.name)
    mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
bpy.data.objects.remove(arm)
for o in [o for o in bpy.data.objects if o.type == 'EMPTY']: bpy.data.objects.remove(o)

def split(obj, keep):
    """move the faces whose vertices all pass keep(vertex) into a new object, returned"""
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = obj; obj.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT')
    mw = obj.matrix_world; n = 0
    for p in obj.data.polygons:
        p.select = all(keep(v, mw @ obj.data.vertices[v].co) for v in p.vertices); n += p.select
    if not n: return None
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
    return [o for o in bpy.context.selected_objects if o != obj][0]

def join(objs, name):
    objs = [o for o in objs if o]; bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); objs[0].name = name; return objs[0]

def set_origin(o, p):
    bpy.context.scene.cursor.location = p
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')

suit = bpy.data.objects['DRV_Suit']
decals = bpy.data.objects.get('DRV_Decals')   # driver v3: one atlas mesh; the sleeves move in the game, so their logos are dropped here
if decals:
    import bmesh as _b
    sl = {g.index for g in decals.vertex_groups if g.name.startswith(('lowerarm_', 'hand_', 'upperarm_'))}; bm_ = _b.new(); bm_.from_mesh(decals.data); dl_ = bm_.verts.layers.deform.active
    _b.ops.delete(bm_, geom=[v for v in bm_.verts if sum(w for g, w in v[dl_].items() if g in sl) > 0.5], context='VERTS'); bm_.to_mesh(decals.data); bm_.free()

import bmesh
# measured on the source model (its forward is -y, its left +x): grip-hole centre and wrist-cut centre of each fist
FIST_SRC = {'l': (Vector((0.851, -0.16, 1.296)), Vector((0.894, -0.038, 1.317)), lambda p: p.x > 0.6185),
            'r': (Vector((0.386, -0.16, 1.296)), Vector((0.342, -0.038, 1.317)), lambda p: p.x < 0.6185)}
FIST_MAT = bpy.data.materials.new('Fist'); FIST_MAT.use_nodes = True
_bs = next(n for n in FIST_MAT.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); _bs.inputs['Base Color'].default_value = (0.8, 0.8, 0.8, 1); _bs.inputs['Roughness'].default_value = 0.75
FIST_SIZE = 0.075; FORE_K = {}
def make_fist(s_, sign):
    """one fist: grip hole on the rest handle (the Haas wheel's, as the game expects), wrist end towards this driver's wrist"""
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=FIST)
    new = [o for o in bpy.data.objects if o not in before]; src = next(o for o in new if o.type == 'MESH')
    hole, wrist, side = FIST_SRC[s_]
    bm = bmesh.new(); bm.from_mesh(src.data); bm.transform(src.matrix_world)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not all(side(v.co) and v.co.y < -0.02 and v.co.z > 1.12 for v in f.verts)], context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    A = Matrix(((0, -1, 0), (1, 0, 0), (0, 0, 1)))   # source -> pose axes (forward +x, left +y, up +z)
    tgt_hole = Vector((0.494, 0.126 * sign, 0.657)); tgt_back = JOINT['wrist_' + s_] - tgt_hole
    back = A @ (wrist - hole); Q = back.rotation_difference(tgt_back).to_matrix()
    k = FIST_SIZE / back.length   # hole-to-wrist distance of a real gloved fist
    old = JOINT['wrist_' + s_].copy(); JOINT['wrist_' + s_] = tgt_hole + tgt_back.normalized() * FIST_SIZE
    FORE_K[s_] = (JOINT['wrist_' + s_] - JOINT['elbow_' + s_]).length / (old - JOINT['elbow_' + s_]).length
    for v in bm.verts: v.co = tgt_hole + (Q @ (A @ (v.co - hole))) * k
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('glove_' + s_); bm.to_mesh(me); bm.free()
    for f in me.polygons: f.use_smooth = True   # rounded look (the source is low-poly)
    me.materials.append(FIST_MAT)
    ob = bpy.data.objects.new('glove_' + s_, me); bpy.context.scene.collection.objects.link(ob)
    for o in new: bpy.data.objects.remove(o)
    print('[fist]', s_, 'scale %.2f' % k, 'faces', len(me.polygons))
    return ob
def ing(name):
    def f(v, co, S):
        gi = suit.vertex_groups[name].index
        return co.y * S > 0 and any(g.group == gi for g in suit.data.vertices[v].groups)
    return f
gloves = bpy.data.objects['DRV_Gloves']
for s_, sign in (('l', 1), ('r', -1)):    # driver's left = +y in Blender
    fore = split(suit, lambda v, co, S=sign: ing('X_fa')(v, co, S))
    up = split(suit, lambda v, co, S=sign: ing('X_fu')(v, co, S))
    cuff = split(suit, lambda v, co, S=sign: ing('X_fh')(v, co, S))
    glv = split(gloves, lambda v, co, S=sign: co.y * S > 0) if s_ == 'l' else gloves
    for o in (glv, cuff):
        if o: bpy.data.objects.remove(o)
    g = make_fist(s_, sign); set_origin(g, JOINT['wrist_' + s_])
    f = fore; f.name = 'forearm_' + s_; set_origin(f, JOINT['elbow_' + s_])
    f.scale = (FORE_K[s_],) * 3; bpy.ops.object.select_all(action='DESELECT'); f.select_set(True); bpy.context.view_layer.objects.active = f
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)   # forearm reaches the (closer) fist wrist
    u = up; u.name = 'upperarm_' + s_; set_origin(u, JOINT['shoulder_' + s_])
    for o in (u, f):   # close the cut ends (no hollow sleeve when the arm swings towards the camera)
        bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True)
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.remove_doubles(threshold=0.0015)   # weld the UV-seam splits so each opening is one loop
        bpy.ops.object.mode_set(mode='OBJECT'); n0 = len(o.data.polygons); bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.fill_holes(sides=0)
        bpy.ops.object.mode_set(mode='OBJECT')
        for p in o.data.polygons[n0:]:   # each cap takes one flat colour from the suit, not a slice across the whole pattern
            for uvs in o.data.uv_layers:
                uv0 = uvs.data[p.loop_start].uv.copy()
                for li in p.loop_indices: uvs.data[li].uv = uv0
    print('[arm]', s_, 'elbow', tuple(round(x, 3) for x in JOINT['elbow_' + s_]), 'wrist', tuple(round(x, 3) for x in JOINT['wrist_' + s_]), 'shoulder', tuple(round(x, 3) for x in JOINT['shoulder_' + s_]))
# the rest of the body (suit + decals) is one object
body = [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('DRV_') and o is not decals]
bpy.ops.object.select_all(action='DESELECT')
for o in body: o.select_set(True)
bpy.context.view_layer.objects.active = suit; bpy.ops.object.join(); suit.name = 'driver'
# lighter body (it sits deep in the cockpit)
dec = suit.modifiers.new('d', 'DECIMATE'); dec.ratio = 0.5
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = suit; suit.select_set(True); bpy.ops.object.modifier_apply(modifier='d')
if decals: decals.name = 'decals'; decals.data.name = 'Decals'
# material names the game tints / hides
for m in bpy.data.materials:
    m.name = {'M_Suit': 'Suit', 'M_Gloves': 'Gloves', 'M_Helmet': 'Helmet', 'M_HelmetVisor': 'Visor'}.get(m.name, m.name)
for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('Icosphere')]: bpy.data.objects.remove(o)
for o in helm:
    if o.name in bpy.data.objects: o.name = 'helmet' if 'Visor' not in o.name else 'visor'
hc = sum((bpy.data.objects['helmet'].matrix_world @ Vector(c) for c in bpy.data.objects['helmet'].bound_box), Vector()) / 8
print('[helmet] centre game x %.3f y %.3f  top y %.3f' % (hc.x, hc.z, max((bpy.data.objects['helmet'].matrix_world @ Vector(c)).z for c in bpy.data.objects['helmet'].bound_box)))
tris = sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')
hb = [o.matrix_world @ Vector(c) for o in bpy.data.objects if o.name.startswith('glove_') for c in o.bound_box]
print('[out] objects', [o.name for o in bpy.data.objects], 'faces', tris)
print('[hands] x %.3f..%.3f  y %.3f..%.3f  z %.3f..%.3f' % (min(v.x for v in hb), max(v.x for v in hb), min(v.y for v in hb), max(v.y for v in hb), min(v.z for v in hb), max(v.z for v in hb)))
bpy.ops.object.select_all(action='SELECT')
if ONLY_DECALS: [o.select_set(o is decals) for o in bpy.data.objects]
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_image_format='JPEG', export_jpeg_quality=88)

if PREV_PNG:
    bpy.ops.import_scene.gltf(filepath=PREV_CAR)
    car = [o for o in bpy.context.selected_objects]
    pivot = bpy.data.objects.new('carpivot', None); bpy.context.scene.collection.objects.link(pivot)
    for o in car:   # game cars are glTF nose +z; the game turns them so the nose is +x (turn the whole car about its origin)
        if o.parent is None: o.parent = pivot
    pivot.rotation_euler.z = math.radians(90)
    sc = bpy.context.scene
    for e in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):
        try: sc.render.engine = e; break
        except TypeError: pass
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.8, 0.85, 0.9, 1)
    sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (0.6, 0.3, 0.8); sc.collection.objects.link(sun)
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = 1200, 800
    for i, (pos, tgt, lens) in enumerate([((0.0, -5.0, 1.0), (0.0, 0.0, 0.55), 45), ((-0.10, 0.0, 0.84), (25.0, 0.0, 0.4), 22), ((0.6, -1.2, 1.4), (0.2, 0.0, 0.6), 35), ((0.95, -0.55, 0.85), (0.45, 0.0, 0.6), 30)]):
        cam.location = pos; cam.rotation_euler = (Vector(tgt) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens
        sc.render.filepath = PREV_PNG.replace('.png', f'_{i}.png'); bpy.ops.render.render(write_still=True)
