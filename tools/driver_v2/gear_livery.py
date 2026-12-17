# F1 Reloaded - driver v2: livery masks for gloves, boots (and any other kit object), same channel layout
# as the suit: R panel (secondary), G piping (accent), B trim; base = primary.
import bpy, numpy as np, os

OUTD = os.path.expanduser("~/Desktop/Games/F1-Reloaded/assets/drivers/src/textures/")
arma = bpy.data.objects['Driver']


def bake_geo(obj, res=1024):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 1
    out = []
    for kind in ('Position', 'Normal'):
        img = bpy.data.images.get('TMP_' + kind) or bpy.data.images.new('TMP_' + kind, res, res, float_buffer=True)
        if tuple(img.size) != (res, res):
            img.scale(res, res)
        m = bpy.data.materials.new('TMP_geo'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
        o = nt.nodes.new('ShaderNodeOutputMaterial'); e = nt.nodes.new('ShaderNodeEmission'); g = nt.nodes.new('ShaderNodeNewGeometry')
        ma = nt.nodes.new('ShaderNodeVectorMath'); ma.operation = 'MULTIPLY_ADD'
        ma.inputs[1].default_value = (0.5,) * 3; ma.inputs[2].default_value = (0.5,) * 3
        nt.links.new(g.outputs[kind], ma.inputs[0]); nt.links.new(ma.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], o.inputs[0])
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; nt.nodes.active = t
        mats = list(obj.data.materials); obj.data.materials.clear(); obj.data.materials.append(m)
        for x in bpy.context.selected_objects:
            x.select_set(False)
        obj.select_set(True); bpy.context.view_layer.objects.active = obj
        sc.render.bake.margin = 8
        bpy.ops.object.bake(type='EMIT')
        obj.data.materials.clear()
        for x in mats:
            obj.data.materials.append(x)
        bpy.data.materials.remove(m)
        out.append(np.array(img.pixels[:], np.float32).reshape(res, res, 4)[..., :3] * 2 - 1)
    return out


def band(v, lo, hi, soft):
    return np.clip((v - lo) / soft + 0.5, 0, 1) * np.clip((hi - v) / soft + 0.5, 0, 1)


def glove_rules(P, N):
    x, y, z = P[..., 0], P[..., 1], P[..., 2]
    R = np.zeros_like(x); G = np.zeros_like(x); B = np.zeros_like(x)
    for sd, sg in (('l', 1), ('r', -1)):
        hb = arma.data.bones['hand_' + sd]
        h, t = hb.head_local, hb.tail_local
        ax = (t - h).normalized()
        along = (x - h.x) * ax.x + (y - h.y) * ax.y + (z - h.z) * ax.z
        side = (x * sg > 0.25)
        # gauntlet strap (teal) with orange piping either side
        R += band(along, -0.055, -0.025, 0.002) * side
        G += (band(along, -0.059, -0.055, 0.0015) + band(along, -0.025, -0.021, 0.0015)) * side
        # palm / finger insides: dark grip (trim). Palm faces roughly -x (toward the thigh) in the rest pose.
        palm = (N[..., 0] * sg < -0.45) & (along > 0.0)
        B += palm * side
        # knuckle guard: teal on back of hand
        back = (N[..., 0] * sg > 0.55) & band(along, 0.035, 0.075, 0.003).astype(bool)
        R += back * side
    return np.clip(R, 0, 1), np.clip(G, 0, 1) * (1 - np.clip(R, 0, 1)), np.clip(B, 0, 1)


def boot_rules(P, N):
    x, y, z = P[..., 0], P[..., 1], P[..., 2]
    nx = N[..., 0] * np.where(x >= 0, 1, -1)
    sole = (z < 0.024).astype(np.float32)
    # teal heel/side panel: outer side, back half of the boot
    R = ((nx > 0.35) & (y > -0.07) & (z > 0.03) & (z < 0.11)).astype(np.float32)
    G = band(z, 0.024, 0.031, 0.002)
    return R * (1 - sole), G * (1 - sole), sole


def make_material(obj, name, mask_img, trim=(0.01, 0.012, 0.02, 1), rough=0.55):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    t = nt.nodes.new('ShaderNodeTexImage'); t.name = 'Mask'; t.image = mask_img
    g = nt.nodes.new('ShaderNodeGroup'); g.node_tree = bpy.data.node_groups['LiveryMix']; g.name = 'Livery'
    g.inputs['Trim'].default_value = trim
    nt.links.new(t.outputs[0], g.inputs['Mask']); nt.links.new(g.outputs[0], b.inputs['Base Color'])
    nt.links.new(b.outputs[0], o.inputs[0])
    b.inputs['Roughness'].default_value = rough
    obj.data.materials.clear(); obj.data.materials.append(m)
    for p in obj.data.polygons:
        p.material_index = 0
    return m


def run(obj_name, rules, out_name, mat_name, **kw):
    obj = bpy.data.objects[obj_name]
    P, N = bake_geo(obj)
    R, G, B = rules(P, N)
    a = (P[..., 2] > -0.99).astype(np.float32)
    img = bpy.data.images.get(out_name) or bpy.data.images.new(out_name, P.shape[1], P.shape[0])
    img.colorspace_settings.name = 'Non-Color'
    img.pixels.foreach_set(np.stack([R, G, B, a], -1).astype(np.float32).ravel())
    img.filepath_raw = OUTD + out_name + '.png'; img.file_format = 'PNG'; img.save()
    return make_material(obj, mat_name, img, **kw)


run('Gloves', glove_rules, 'gloves_mask', 'Gloves', trim=(0.05, 0.055, 0.06, 1), rough=0.6)
run('Boots', boot_rules, 'boots_mask', 'Boots', trim=(0.75, 0.76, 0.78, 1), rough=0.45)
print('gear liveries done')
