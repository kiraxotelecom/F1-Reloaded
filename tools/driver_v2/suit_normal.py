# F1 Reloaded - driver v2: bake the suit's tangent-space normal map (quilted stitch channels, fabric weave,
# folds at elbows/knees/waist/crotch) and its ORM map (AO, roughness, metal) from procedural shading.
import bpy, numpy as np, os

RES = bpy.app.driver_namespace.get('suit_res', 2048)
OUTD = os.path.expanduser("~/Desktop/Games/F1-Reloaded/assets/drivers/src/textures/")
s = bpy.data.objects['Suit']
arma = bpy.data.objects['Driver']
sc = bpy.context.scene; sc.render.engine = 'CYCLES'


def joint(name):
    return arma.matrix_world @ arma.data.bones[name].head_local


def build_bump_material():
    m = bpy.data.materials.new('TMP_suitbump'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    N, L = nt.nodes, nt.links
    out = N.new('ShaderNodeOutputMaterial'); bs = N.new('ShaderNodeBsdfPrincipled'); L.new(bs.outputs[0], out.inputs[0])
    geo = N.new('ShaderNodeNewGeometry')
    pos = geo.outputs['Position']
    # quilt: horizontal wavy channels every ~32 mm (stitched lines are grooves)
    wave = N.new('ShaderNodeTexWave'); wave.wave_type = 'BANDS'; wave.bands_direction = 'Z'
    wave.wave_profile = 'SIN'; wave.inputs['Scale'].default_value = 31.0 / 1.0
    wave.inputs['Distortion'].default_value = 2.0; wave.inputs['Detail'].default_value = 1.0
    wave.inputs['Detail Scale'].default_value = 0.6
    L.new(pos, wave.inputs['Vector'])
    # sharpen bands into stitch grooves
    pw = N.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 0.25
    L.new(wave.outputs['Fac'], pw.inputs[0])
    # fabric weave
    weave = N.new('ShaderNodeTexNoise'); weave.inputs['Scale'].default_value = 900; weave.inputs['Detail'].default_value = 2
    L.new(pos, weave.inputs['Vector'])
    # folds: stretched noise, strong near joints
    sq = N.new('ShaderNodeVectorMath'); sq.operation = 'MULTIPLY'; sq.inputs[1].default_value = (9.0, 9.0, 38.0)
    L.new(pos, sq.inputs[0])
    fold = N.new('ShaderNodeTexNoise'); fold.inputs['Scale'].default_value = 1.0; fold.inputs['Detail'].default_value = 3
    fold.inputs['Distortion'].default_value = 0.6
    L.new(sq.outputs[0], fold.inputs['Vector'])
    jm = None
    for jn, rad in (('lowerarm_l', 0.09), ('lowerarm_r', 0.09), ('calf_l', 0.11), ('calf_r', 0.11),
                    ('thigh_l', 0.12), ('thigh_r', 0.12), ('spine_01', 0.13)):
        d = N.new('ShaderNodeVectorMath'); d.operation = 'DISTANCE'; d.inputs[1].default_value = joint(jn)
        L.new(pos, d.inputs[0])
        mr = N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = rad; mr.inputs['From Max'].default_value = 0.0
        L.new(d.outputs['Value'], mr.inputs['Value'])
        if jm is None:
            jm = mr.outputs[0]
        else:
            mx = N.new('ShaderNodeMath'); mx.operation = 'MAXIMUM'; L.new(jm, mx.inputs[0]); L.new(mr.outputs[0], mx.inputs[1]); jm = mx.outputs[0]
    fm = N.new('ShaderNodeMath'); fm.operation = 'MULTIPLY_ADD'
    L.new(jm, fm.inputs[0]); fm.inputs[1].default_value = 0.8; fm.inputs[2].default_value = 0.2
    fs = N.new('ShaderNodeMath'); fs.operation = 'MULTIPLY'; L.new(fold.outputs['Fac'], fs.inputs[0]); L.new(fm.outputs[0], fs.inputs[1])
    # only the main suit body gets quilting (PartF == 0)
    pa = N.new('ShaderNodeAttribute'); pa.attribute_name = 'PartF'
    isb = N.new('ShaderNodeMath'); isb.operation = 'LESS_THAN'; isb.inputs[1].default_value = 0.05
    L.new(pa.outputs['Fac'], isb.inputs[0])
    q = N.new('ShaderNodeMath'); q.operation = 'MULTIPLY'; L.new(pw.outputs[0], q.inputs[0]); L.new(isb.outputs[0], q.inputs[1])
    b1 = N.new('ShaderNodeBump'); b1.inputs['Strength'].default_value = 0.35; b1.inputs['Distance'].default_value = 0.0015
    L.new(q.outputs[0], b1.inputs['Height'])
    b2 = N.new('ShaderNodeBump'); b2.inputs['Strength'].default_value = 0.55; b2.inputs['Distance'].default_value = 0.006
    L.new(fs.outputs[0], b2.inputs['Height']); L.new(b1.outputs['Normal'], b2.inputs['Normal'])
    b3 = N.new('ShaderNodeBump'); b3.inputs['Strength'].default_value = 0.08; b3.inputs['Distance'].default_value = 0.0003
    L.new(weave.outputs['Fac'], b3.inputs['Height']); L.new(b2.outputs['Normal'], b3.inputs['Normal'])
    L.new(b3.outputs['Normal'], bs.inputs['Normal'])
    return m


def bake_to(name, btype, mat, colorspace='Non-Color', samples=1, **kw):
    img = bpy.data.images.get(name) or bpy.data.images.new(name, RES, RES)
    if tuple(img.size) != (RES, RES):
        img.scale(RES, RES)
    img.colorspace_settings.name = colorspace
    t = mat.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; mat.node_tree.nodes.active = t
    mats = list(s.data.materials); s.data.materials.clear(); s.data.materials.append(mat)
    for x in bpy.context.selected_objects:
        x.select_set(False)
    s.select_set(True); bpy.context.view_layer.objects.active = s
    sc.cycles.samples = samples; sc.render.bake.margin = 16
    bpy.ops.object.bake(type=btype, **kw)
    s.data.materials.clear()
    for x in mats:
        s.data.materials.append(x)
    return img


m = build_bump_material()
nimg = bake_to('Suit_Normal', 'NORMAL', m, normal_space='TANGENT')
nimg.filepath_raw = OUTD + 'suit_normal.png'; nimg.file_format = 'PNG'; nimg.save()
ao = bake_to('Suit_AO', 'AO', m, samples=48)
bpy.data.materials.remove(m)
a = np.array(ao.pixels[:], np.float32).reshape(RES, RES, 4)[..., 0]
SCR = bpy.app.driver_namespace.get('scratch', '/private/tmp/claude-502/s/749852929523/scratchpad/')
PT = np.round(np.load(SCR + 'suitPart.npy')).astype(int)
rough = np.full_like(a, 0.82); rough[PT == 3] = 0.6; rough[PT == 6] = 0.35; rough[PT == 2] = 0.9
metal = np.zeros_like(a); metal[PT == 6] = 0.6
orm = np.stack([0.35 + 0.65 * a, rough, metal, np.ones_like(a)], -1).astype(np.float32)
oi = bpy.data.images.get('Suit_ORM') or bpy.data.images.new('Suit_ORM', RES, RES)
oi.colorspace_settings.name = 'Non-Color'
oi.pixels.foreach_set(orm.ravel()); oi.filepath_raw = OUTD + 'suit_orm.png'; oi.file_format = 'PNG'; oi.save()
print('suit normal + orm baked')
