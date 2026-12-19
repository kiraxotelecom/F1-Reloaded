# F1 Reloaded - driver v2: gloves and boots, derived from the MPFB body (rest pose) so they skin like the body.
# Each gets its own UVs (smart project) and a livery mask (R panel, G piping, B trim) like the suit.
import bpy, bmesh, numpy as np, math, os
from mathutils import Vector

OUTD = os.path.expanduser("~/Desktop/Games/F1-Reloaded/assets/drivers/src/textures/")
RES = 1024
body = bpy.data.objects['Driver.body']
arma = bpy.data.objects['Driver']


def mixed_copy(name):
    o = body.copy(); o.data = body.data.copy(); o.name = name
    bpy.context.scene.collection.objects.link(o)
    o.shape_key_add(name='MIX', from_mix=True)
    co = [v.co.copy() for v in o.data.shape_keys.key_blocks['MIX'].data]
    o.shape_key_clear()
    for i, v in enumerate(o.data.vertices):
        v.co = co[i]
    for m in list(o.modifiers):
        if m.type != 'ARMATURE':
            o.modifiers.remove(m)
    for a in [a for a in o.data.color_attributes]:
        o.data.color_attributes.remove(a)
    o.data.materials.clear()
    return o


def keep(o, pred):
    gi = {g.name: g.index for g in o.vertex_groups}
    b = bmesh.new(); b.from_mesh(o.data); dl = b.verts.layers.deform.active
    bodyg = gi['body']
    kill = [v for v in b.verts if v[dl].get(bodyg, 0) < 0.5 or not pred(v, v[dl], gi)]
    bmesh.ops.delete(b, geom=kill, context='VERTS')
    b.to_mesh(o.data); b.free()


def wsum(d, gi, names):
    return sum(d.get(gi[n], 0) for n in names if n in gi)


HAND = ('hand_', 'index_', 'middle_', 'ring_', 'pinky_', 'thumb_')


def gloves():
    o = mixed_copy('Gloves')

    def pred(v, d, gi):
        hids = {i for n, i in gi.items() if n.startswith(HAND)}
        hw = sum(w for g, w in d.items() if g in hids)
        if hw > 0.25:
            return True
        side = 'l' if v.co.x > 0 else 'r'
        hb = arma.data.bones['hand_' + side].head_local
        return (v.co - hb).length < 0.095 and wsum(d, gi, ['lowerarm_' + side]) > 0.3
    keep(o, pred)
    b = bmesh.new(); b.from_mesh(o.data); b.normal_update()
    for v in b.verts:
        side = 'l' if v.co.x > 0 else 'r'
        hb = arma.data.bones['hand_' + side]
        ax = (hb.tail_local - hb.head_local).normalized()
        along = (v.co - hb.head_local).dot(ax)          # >0 into the hand, <0 up the forearm
        gaunt = min(1.0, max(0.0, (0.035 - along) / 0.025))
        v.co += v.normal * (0.0016 + 0.0135 * gaunt)
    # close the gauntlet opening with a rolled rim
    edges = [e for e in b.edges if e.is_boundary]
    r = bmesh.ops.extrude_edge_only(b, edges=edges)
    nv = [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]
    for v in nv:
        side = 'l' if v.co.x > 0 else 'r'
        hb = arma.data.bones['hand_' + side]; ax = (hb.tail_local - hb.head_local).normalized()
        v.co += -v.normal * 0.004 + ax * 0.004
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(o.data); b.free()
    return o


def boots():
    o = mixed_copy('Boots')

    def pred(v, d, gi):
        return wsum(d, gi, ['foot_l', 'foot_r', 'ball_l', 'ball_r']) > 0.15 or v.co.z < 0.17
    keep(o, pred)
    b = bmesh.new(); b.from_mesh(o.data); b.normal_update()
    # smooth toes away (a boot is a shoe, not a foot), inflate, flatten the sole
    toes = [v for v in b.verts if v.co.z < 0.06]
    for _ in range(10):
        bmesh.ops.smooth_vert(b, verts=toes, factor=0.6, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    b.normal_update()
    for v in b.verts:
        v.co += v.normal * (0.006 if v.co.z < 0.17 else 0.004)
        if v.co.z < 0.012:
            v.co.z = 0.012
    edges = [e for e in b.edges if e.is_boundary]
    r = bmesh.ops.extrude_edge_only(b, edges=edges)
    for v in [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]:
        v.co += -v.normal * 0.004; v.co.z -= 0.01
    # sole: extrude the flat bottom down to the ground
    bot = [f for f in b.faces if f.calc_center_median().z < 0.0135 and f.normal.z < -0.5]
    if bot:
        ex = bmesh.ops.extrude_face_region(b, geom=bot)
        for v in [g for g in ex['geom'] if isinstance(g, bmesh.types.BMVert)]:
            v.co.z = 0.0
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(o.data); b.free()
    return o


def smart_uv(o):
    for x in bpy.context.selected_objects:
        x.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(55), island_margin=0.01)
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.shade_smooth()


for n in ('Gloves',):
    if n in bpy.data.objects:
        bpy.data.objects.remove(bpy.data.objects[n])
G = gloves()
for o in (G,):
    smart_uv(o)
print('gloves', len(G.data.polygons))
