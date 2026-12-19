# F1 Reloaded - driver v2: unwrap the Suit into pattern panels and bake helper maps for suit_livery.py.
# Panels: torso / each arm / each leg, split front-back (arms top-under), plus one island set per detail part.
import bpy, bmesh, numpy as np, collections

SCR = bpy.app.driver_namespace.get('scratch', '/private/tmp/claude-502/s/749852929523/scratchpad/')
RES = bpy.app.driver_namespace.get('suit_res', 2048)
s = bpy.data.objects['Suit']
arma = bpy.data.objects['Driver']
bone_names = {bb.name for bb in arma.data.bones}


def unwrap():
    gi = {g.name: g.index for g in s.vertex_groups}; ig = {v: k for k, v in gi.items()}
    bi = {gi[n] for n in gi if n in bone_names}
    b = bmesh.new(); b.from_mesh(s.data); b.normal_update()
    dl = b.verts.layers.deform.active
    part = b.faces.layers.int.get('Part')

    def region(bone):
        if bone[-2:] in ('_l', '_r'):
            sd = bone[-1]
            if bone.startswith(('upperarm', 'lowerarm', 'hand')):
                return 'arm_' + sd
            if bone.startswith(('thigh', 'calf', 'foot', 'ball')):
                return 'leg_' + sd
        return 'torso'

    def vreg(v):
        d = v[dl]; best = max(((w, g) for g, w in d.items() if g in bi), default=(0, None))
        return region(ig[best[1]]) if best[1] is not None else 'torso'

    VR = {v.index: vreg(v) for v in b.verts}
    key = {}
    for f in b.faces:
        rs = [VR[v.index] for v in f.verts]; r = max(set(rs), key=rs.count)
        n = f.normal; p = f[part] if part else 0
        if p in (1, 3):      # collar, belt: front/back halves
            half = 'F' if n.y < 0 or f.calc_center_median().y < -0.06 else 'B'
        elif r == 'torso' or r.startswith('leg'):
            half = 'F' if n.y < 0 else 'B'
        else:
            half = 'T' if n.z >= -0.15 else 'U'
        key[f.index] = (r, half, p)
    for e in b.edges:
        fs = e.link_faces
        e.seam = len(fs) == 2 and key[fs[0].index] != key[fs[1].index]
    b.to_mesh(s.data); b.free()
    bpy.context.view_layer.objects.active = s
    for o in bpy.context.selected_objects:
        o.select_set(False)
    s.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=0.004)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, margin=0.003)
    bpy.ops.object.mode_set(mode='OBJECT')


def bake(name, build):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 1
    img = bpy.data.images.get(name) or bpy.data.images.new(name, RES, RES, float_buffer=True)
    if tuple(img.size) != (RES, RES):
        img.scale(RES, RES)
    m = bpy.data.materials.new('TMP_' + name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); e = nt.nodes.new('ShaderNodeEmission')
    nt.links.new(build(nt), e.inputs[0]); nt.links.new(e.outputs[0], o.inputs[0])
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; nt.nodes.active = t
    mats = [x for x in s.data.materials]
    s.data.materials.clear(); s.data.materials.append(m)
    for x in bpy.context.selected_objects:
        x.select_set(False)
    s.select_set(True); bpy.context.view_layer.objects.active = s
    sc.render.bake.margin = 16
    bpy.ops.object.bake(type='EMIT')
    s.data.materials.clear()
    for x in mats:
        s.data.materials.append(x)
    bpy.data.materials.remove(m)
    return np.array(img.pixels[:], np.float32).reshape(RES, RES, 4)


def geo(kind):
    def f(nt):
        g = nt.nodes.new('ShaderNodeNewGeometry')
        ma = nt.nodes.new('ShaderNodeVectorMath'); ma.operation = 'MULTIPLY_ADD'
        nt.links.new(g.outputs[kind], ma.inputs[0])
        ma.inputs[1].default_value = (0.5, 0.5, 0.5); ma.inputs[2].default_value = (0.5, 0.5, 0.5)
        return ma.outputs[0]
    return f


def attr(name):
    def f(nt):
        a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = name
        return a.outputs['Color']
    return f


def region_attr():
    gi = {g.name: g.index for g in s.vertex_groups}
    A = [gi[n] for n in gi if n.startswith(('upperarm', 'lowerarm', 'hand'))]
    L = [gi[n] for n in gi if n.startswith(('thigh', 'calf', 'foot', 'ball'))]
    ca = s.data.color_attributes.get('Region')
    if ca:
        s.data.color_attributes.remove(ca)
    ca = s.data.color_attributes.new('Region', 'FLOAT_COLOR', 'POINT')
    for v in s.data.vertices:
        d = {g.group: g.weight for g in v.groups}
        a = min(1, sum(d.get(i, 0) for i in A)); l = min(1, sum(d.get(i, 0) for i in L))
        ca.data[v.index].color = (a, l, 0, 1)
    # Part (face int) -> float face attribute readable by the shader
    if not s.data.attributes.get('PartF'):
        s.data.attributes.new('PartF', 'FLOAT', 'FACE')
    vals = [0] * len(s.data.polygons)
    if s.data.attributes.get('Part'):   # re-fetch: creating attributes invalidates older references
        s.data.attributes['Part'].data.foreach_get('value', vals)
    s.data.attributes['PartF'].data.foreach_set('value', [v / 10.0 for v in vals])


unwrap()
region_attr()
P = bake('Suit_Pos', geo('Position'))[..., :3] * 2 - 1
N = bake('Suit_Nrm', geo('Normal'))[..., :3] * 2 - 1
R = bake('Suit_Region', attr('Region'))[..., :3]
PT = bake('Suit_Part', attr('PartF'))[..., 0] * 10
np.save(SCR + 'suitP.npy', P); np.save(SCR + 'suitN.npy', N); np.save(SCR + 'suitReg.npy', R); np.save(SCR + 'suitPart.npy', PT)
print('suit maps baked', collections.Counter(np.round(PT[::16, ::16]).astype(int).ravel().tolist()))
