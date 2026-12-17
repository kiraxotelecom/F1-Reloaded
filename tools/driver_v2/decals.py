# F1 Reloaded - driver v2: conforming decal patches on the suit (rest pose).
# Each decal = its own mesh 'Decal_<slot>' with UVs filling 0..1 and its own material 'Decal_<slot>',
# skinned with weights copied from the nearest suit vertices. The game swaps a decal's texture per team/driver.
import bpy, bmesh, os
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

TEX = os.path.expanduser("~/Desktop/Games/F1-Reloaded/assets/drivers/src/textures/decals/")
suit = bpy.data.objects['Suit']; arma = bpy.data.objects['Driver']
# slot: (texture, centre (x, z) on the body surface, side 'F' front / 'B' back / ('A', side) arm, width, height)
DECALS = {
    'TeamName':     ('team_name.png',          (0.0, 1.25), 'F', 0.26, 0.13),
    'TeamLogo':     ('team_logo.png',          (0.085, 1.425), 'F', 0.075, 0.075),
    'KiraVault':    ('sponsor_kiravault.png',  (-0.085, 1.425), 'F', 0.062, 0.062),
    'TeamNameBack': ('team_name.png',          (0.0, 1.36), 'B', 0.24, 0.12),
    'Lamara':       ('sponsor_lamara_onsuit.png', ('upperarm_l', 0.45), 'A', 0.09, 0.0625),   # alt: sponsor_lamara.png (white patch)
    'MindStrike':   ('sponsor_mindstrike.png', ('upperarm_r', 0.45), 'A', 0.062, 0.062),
    'MindStrikeText': ('wordmark_mindstrike.png', (0.095, 0.80), 'F', 0.13, 0.0325),
    'KiraVaultText':  ('wordmark_kiravault.png', (0.0, 1.245), 'B', 0.20, 0.05),
}
OFFSET = 0.0018

dg = bpy.context.evaluated_depsgraph_get()
# rest-pose suit surface (armature modifier at rest)
me = suit.data
verts = [suit.matrix_world @ v.co for v in me.vertices]
polys = [p.vertices[:] for p in me.polygons]
bvh = BVHTree.FromPolygons(verts, polys)
kd = KDTree(len(verts))
for i, c in enumerate(verts):
    kd.insert(c, i)
kd.balance()


def frame(where, side):
    """Return (origin, right, up, forward) in world space for the patch plane."""
    if side == 'A':
        bone, t = where
        bb = arma.data.bones[bone]
        h, tl = arma.matrix_world @ bb.head_local, arma.matrix_world @ bb.tail_local
        p = h.lerp(tl, t)
        axis = (tl - h).normalized()
        out = Vector((1 if p.x > 0 else -1, 0, 0))
        out = (out - axis * out.dot(axis)).normalized()
        start = p + out * 0.3
        hit = bvh.ray_cast(start, -out)[0]
        up = -axis if axis.z < 0 else axis
        right = up.cross(out).normalized()
        return hit, right, up.normalized(), out
    x, z = where
    fwd = Vector((0, -1, 0)) if side == 'F' else Vector((0, 1, 0))
    hit = bvh.ray_cast(Vector((x, 0, z)) + fwd * 1.0, -fwd)[0]
    right = Vector((1, 0, 0)) if side == 'F' else Vector((-1, 0, 0))   # viewer's right when facing the patch
    return hit, right, Vector((0, 0, 1)), fwd


def build(slot, tex, where, side, w, h, res=10):
    org, right, up, fwd = frame(where, side)
    if org is None:
        print('miss', slot); return None
    name = 'Decal_' + slot
    if name in bpy.data.objects:
        bpy.data.objects.remove(bpy.data.objects[name])
    m = bpy.data.meshes.new(name); b = bmesh.new()
    uvl = b.loops.layers.uv.new('UVMap')
    grid = []
    for j in range(res + 1):
        row = []
        for i in range(res + 1):
            u, v = i / res, j / res
            p = org + right * ((u - 0.5) * w) + up * ((v - 0.5) * h)
            loc = bvh.ray_cast(p + fwd * 0.15, -fwd)[0]
            if loc is None:
                loc = bvh.find_nearest(p)[0]
            n = bvh.find_nearest(loc)[1]
            row.append((b.verts.new(loc + n * OFFSET), u, v))
        grid.append(row)
    for j in range(res):
        for i in range(res):
            q = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]]
            f = b.faces.new([x[0] for x in q])
            for lp, (_, u, v) in zip(f.loops, q):
                lp[uvl].uv = (u, v)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    for f in b.faces:
        if f.normal.dot(fwd) < 0:
            f.normal_flip()
    b.to_mesh(m); b.free()
    o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o)
    # skin weights from nearest suit vertex
    for g in suit.vertex_groups:
        o.vertex_groups.new(name=g.name)
    for v in m.vertices:
        _, idx, _ = kd.find(v.co)
        for ge in me.vertices[idx].groups:
            o.vertex_groups[suit.vertex_groups[ge.group].name].add([v.index], ge.weight, 'REPLACE')
    mod = o.modifiers.new('Armature', 'ARMATURE'); mod.object = arma
    o.parent = arma
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True; nt = mat.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); bs = nt.nodes.new('ShaderNodeBsdfPrincipled')
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(TEX + tex, check_existing=True)
    nt.links.new(t.outputs['Color'], bs.inputs['Base Color']); nt.links.new(t.outputs['Alpha'], bs.inputs['Alpha'])
    nt.links.new(bs.outputs[0], out.inputs[0])
    bs.inputs['Roughness'].default_value = 0.6
    mat.blend_method = 'HASHED' if hasattr(mat, 'blend_method') else None
    try:
        mat.surface_render_method = 'DITHERED'
    except Exception:
        pass
    m.materials.append(mat)
    for p in m.polygons:
        p.use_smooth = True
    return o


made = [build(k, *v) for k, v in DECALS.items()]
print('decals', [o.name for o in made if o])
