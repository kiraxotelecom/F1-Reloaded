# Pit crew figures for F1 Reloaded, built from the v2 driver (assets/drivers/driver_v2.glb, MPFB game_engine skeleton)
# and helmet_v2.glb: one baked, static mesh per pose (no skinning in the game), helmet on, face / hair / cap / decals
# removed, decimated. Poses (figure faces game +x, feet on y = 0, pelvis over x = z = 0):
#   stand  - waiting by the garage, arms at the sides
#   gun    - wheel-gun man, down on the right knee, both hands forward on the gun at wheel-nut height
#   jack   - front / rear jack man, crouched and leaning in, hands low on the jack handle
#   carry  - tyre carrier, standing, a tyre held in front at the waist
#   lolly  - release man, right arm up holding the board
# Materials: Suit / Gloves / Boots / Helmet / Visor (the game tints suit and helmet in team colours).
# Game space (three.js): +x = facing, +y = up, +z = figure's right.  Blender: +x facing, +z up, -y = right.
# blender -b -P tools/pose_pit_crew.py -- <driver_v2.glb> <helmet_v2.glb> <out.glb> [preview.png]
import bpy, sys, math
from mathutils import Vector, Matrix

a = sys.argv[sys.argv.index('--') + 1:]
SRC, HELMET, OUT = a[0], a[1], a[2]
PREV = a[3] if len(a) > 3 else None

def G(x, y, z):                    # game -> blender (point or direction)
    return Vector((x, -z, y))

# pose: pelvis (game pos), torso lean forward (deg), legs {bone: game dir}, hand targets (game, l / r), finger curl
POSES = {
    'stand': dict(pelvis=(0, 0.97, 0), lean=4, legs=None, hands={'l': (0.06, 0.80, -0.24), 'r': (0.06, 0.80, 0.24)}, curl=0.35),
    'gun':   dict(pelvis=(0, 0.53, 0), lean=28,
                  legs={'thigh_l': (1, 0.04, -0.1), 'calf_l': (0.12, -1, 0), 'foot_l': (1, -0.05, 0),
                        'thigh_r': (-0.05, -1, 0.1), 'calf_r': (-1, 0.03, 0.02), 'foot_r': (-0.55, -0.8, 0)},
                  hands={'l': (0.50, 0.36, -0.07), 'r': (0.46, 0.40, 0.08)}, curl=1.0),
    'jack':  dict(pelvis=(0, 0.72, 0), lean=40,
                  legs={'thigh_l': (0.45, -0.89, -0.12), 'calf_l': (-0.28, -0.96, 0), 'foot_l': (1, -0.1, 0),
                        'thigh_r': (0.25, -0.96, 0.12), 'calf_r': (-0.35, -0.94, 0), 'foot_r': (1, -0.1, 0)},
                  hands={'l': (0.60, 0.30, -0.14), 'r': (0.60, 0.30, 0.14)}, curl=1.0),
    'carry': dict(pelvis=(0, 0.97, 0), lean=-4, legs=None, hands={'l': (0.36, 1.00, -0.21), 'r': (0.36, 1.00, 0.21)}, curl=0.9),
    'lolly': dict(pelvis=(0, 0.97, 0), lean=0, legs=None, hands={'l': (0.08, 0.80, -0.24), 'r': (0.34, 1.62, 0.26)}, curl=1.0),
}

def build(name, P_):
    """import a fresh driver + helmet, pose, bake; returns the joined baked object and its hand positions (game)"""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=SRC)
    new = [o for o in bpy.data.objects if o not in before]
    arm = [o for o in new if o.type == 'ARMATURE'][0]
    keep = []
    for o in list(new):
        if o.type == 'MESH' and not o.name.startswith(('DRV_Suit', 'DRV_Gloves', 'DRV_Boots')):
            bpy.data.objects.remove(o)
        else: keep.append(o)
    new = keep
    arm.animation_data_clear()
    for o in new:
        if o.type == 'MESH' and o.data.shape_keys: o.shape_key_clear()
    arm.rotation_mode = 'XYZ'; arm.location = (0, 0, 0); arm.rotation_euler = (0, 0, math.radians(90)); arm.scale = (1, 1, 1)
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = arm; arm.select_set(True)
    bpy.ops.object.mode_set(mode='POSE')
    for pb in arm.pose.bones: pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()
    W = arm.matrix_world; Wi = W.inverted(); R3 = Wi.to_3x3(); P = arm.pose.bones

    def aim(bn, d_world, head_world=None):
        pb = P[bn]; rest = arm.data.bones[bn].matrix_local
        d = (R3 @ d_world).normalized(); ry = (rest.to_3x3() @ Vector((0, 1, 0))).normalized()
        q = ry.rotation_difference(d) @ rest.to_quaternion()
        head = (Wi @ head_world) if head_world is not None else pb.head.copy()
        pb.matrix = Matrix.Translation(head) @ q.to_matrix().to_4x4(); bpy.context.view_layer.update()
    wh = lambda n: W @ P[n].head
    wt = lambda n: W @ P[n].tail

    r = math.radians(P_['lean']); torso = G(math.sin(r), math.cos(r), 0)
    aim('pelvis', torso, G(*P_['pelvis']))
    for n in ('spine_01', 'spine_02', 'spine_03'): aim(n, torso)
    aim('neck_01', G(math.sin(r * 0.5), 1, 0)); aim('head', G(0.25 if P_['lean'] > 15 else 0.04, 1, 0))
    if P_['legs']:
        for bn, d in P_['legs'].items(): aim(bn, G(*d))
    else:   # straight legs, feet a little apart
        for s, sd in (('l', -1), ('r', 1)):
            aim('thigh_' + s, G(0.0, -1, 0.06 * sd)); aim('calf_' + s, G(0.0, -1, 0.0)); aim('foot_' + s, G(1, -0.25, 0.04 * sd))
    for s, sd in (('l', -1), ('r', 1)):
        aim('clavicle_' + s, G(0.1, 0.05, sd))
        wrist = G(*P_['hands'][s]); S = wh('upperarm_' + s)
        L1 = (wt('upperarm_' + s) - S).length; L2 = (wt('lowerarm_' + s) - wh('lowerarm_' + s)).length
        D = wrist - S; dd = min(D.length, L1 + L2 - 1e-3); u = D.normalized()
        pole = G(-0.4, -0.6, 0.6 * sd); pole = (pole - u * pole.dot(u)).normalized()
        x = (L1 * L1 - L2 * L2 + dd * dd) / (2 * dd); h = math.sqrt(max(0.0, L1 * L1 - x * x)); E = S + u * x + pole * h
        aim('upperarm_' + s, E - S); aim('lowerarm_' + s, wrist - E)
        aim('hand_' + s, (wrist - E).normalized())
        k = P_['curl']
        for f in ('index', 'middle', 'ring', 'pinky'):
            for j, ang in (('01', 45), ('02', 60), ('03', 40)):
                pb = P[f'{f}_{j}_{s}']; pb.rotation_mode = 'XYZ'; pb.rotation_euler = (math.radians(ang * k), 0, 0)
        for j, ang in (('01', 15), ('02', 25), ('03', 25)):
            pb = P[f'thumb_{j}_{s}']; pb.rotation_mode = 'XYZ'; pb.rotation_euler = (math.radians(ang * k), 0, 0)
    bpy.context.view_layer.update()
    hands = {s: (W @ P['hand_' + s].head).copy() for s in ('l', 'r')}
    bpy.ops.object.mode_set(mode='OBJECT')
    sock = [o for o in new if o.name.startswith('Socket_HelmetHead')][0]
    hb = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=HELMET)
    helm = [o for o in bpy.data.objects if o not in hb and o.type == 'MESH']
    bpy.context.view_layer.update()
    for o in helm:
        o.parent = None; o.matrix_world = sock.matrix_world.copy()
    meshes = [o for o in new if o.type == 'MESH']
    for o in meshes:
        bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True)
        for m in list(o.modifiers):
            if m.type == 'ARMATURE': bpy.ops.object.modifier_apply(modifier=m.name)
        mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
        ratio = {'DRV_Suit': 0.34, 'DRV_Gloves': 0.3, 'DRV_Boots': 0.45}.get(o.name.split('.')[0], 0.5)
        dm = o.modifiers.new('d', 'DECIMATE'); dm.ratio = ratio; bpy.ops.object.modifier_apply(modifier='d')
    for o in helm:
        bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        if len(o.data.polygons) > 3000:
            dm = o.modifiers.new('d', 'DECIMATE'); dm.ratio = 3000 / len(o.data.polygons); bpy.ops.object.modifier_apply(modifier='d')
    for o in [o for o in new if o.type != 'MESH']: bpy.data.objects.remove(o)
    parts = meshes + helm
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join(); ob = parts[0]; ob.name = 'crew_' + name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    # feet on the floor; pelvis over the origin
    zmin = min(v.co.z for v in ob.data.vertices); pv = G(*P_['pelvis'])
    off = Vector((-pv.x, -pv.y, -zmin))
    for v in ob.data.vertices: v.co += off
    hands = {s: p + off for s, p in hands.items()}
    print('[pose]', name, 'faces', len(ob.data.polygons), 'hands (game x,y,z)',
          {s: (round(p.x, 3), round(p.z, 3), round(-p.y, 3)) for s, p in hands.items()})
    return ob

bpy.ops.wm.read_factory_settings(use_empty=True)
obs = [build(n, p) for n, p in POSES.items()]
for m in bpy.data.materials:
    m.name = {'M_Suit': 'Suit', 'M_Gloves': 'Gloves', 'M_Boots': 'Boots', 'M_Helmet': 'Helmet', 'M_HelmetVisor': 'Visor'}.get(m.name.split('.')[0], m.name)
bpy.ops.object.select_all(action='DESELECT')
for o in obs: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_image_format='JPEG', export_jpeg_quality=85)

if PREV:   # side view (from each figure's right) and a front three-quarter view, figures in a row 1.6 m apart
    sc = bpy.context.scene
    for i, o in enumerate(obs): o.location.x = 1.6 * i
    for e in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):
        try: sc.render.engine = e; break
        except TypeError: pass
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.8, 0.85, 0.9, 1)
    sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (0.6, 0.3, 0.8); sc.collection.objects.link(sun)
    fl = bpy.data.meshes.new('floor'); fl.from_pydata([(-2, -3, 0), (9, -3, 0), (9, 3, 0), (-2, 3, 0)], [], [(0, 1, 2, 3)])
    sc.collection.objects.link(bpy.data.objects.new('floor', fl))
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = 1600, 500
    cx = 1.6 * (len(obs) - 1) / 2
    for i, (loc, ortho) in enumerate([((cx, -8, 0.9), True), ((cx + 5, 6, 1.6), False)]):
        cam.location = Vector(loc); cam.data.type = 'ORTHO' if ortho else 'PERSP'; cam.data.ortho_scale = 8.4; cam.data.lens = 28
        cam.rotation_euler = (Vector((cx, 0, 0.9)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = PREV.replace('.png', f'_{i}.png'); bpy.ops.render.render(write_still=True)
