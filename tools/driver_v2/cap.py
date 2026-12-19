# F1 Reloaded - driver v2: team cap fitted to the head (crown from the scalp, curved brim, top button).
# Weighted 100% to the 'head' bone. Material slots: 0 crown (livery mask), 1 brim underside.
import bpy, bmesh, math
from mathutils import Vector

body = bpy.data.objects['Driver.body']
arma = bpy.data.objects['Driver']


def scalp_copy():
    o = body.copy(); o.data = body.data.copy(); o.name = 'Cap'
    bpy.context.scene.collection.objects.link(o)
    o.shape_key_add(name='MIX', from_mix=True)
    co = [v.co.copy() for v in o.data.shape_keys.key_blocks['MIX'].data]
    o.shape_key_clear()
    for i, v in enumerate(o.data.vertices):
        v.co = co[i]
    for m in list(o.modifiers):
        o.modifiers.remove(m)
    o.vertex_groups.clear()
    for a in list(o.data.color_attributes):
        o.data.color_attributes.remove(a)
    o.data.materials.clear()
    o.parent = None
    return o


def edge_z(y):
    # cap rim height: 1.738 at the forehead, sloping to 1.672 at the nape
    t = min(1, max(0, (y + 0.165) / 0.225))
    return 1.738 + (1.672 - 1.738) * t


o = scalp_copy()
gi = body.vertex_groups['body'].index
b = bmesh.new(); b.from_mesh(o.data)
b.verts.ensure_lookup_table()
bodyw = {v.index: any(g.group == gi and g.weight > 0.5 for g in body.data.vertices[v.index].groups) for v in b.verts}
kill = [v for v in b.verts if not bodyw[v.index] or v.co.z < edge_z(v.co.y) - 0.004 or
        (abs(v.co.x) > 0.072 and v.co.z < 1.735 and -0.075 < v.co.y < 0.02)]
bmesh.ops.delete(b, geom=kill, context='VERTS')
# keep the biggest connected piece (drops stray islands)
islands = []; seen = set()
for v in b.verts:
    if v in seen:
        continue
    st = [v]; isl = []
    while st:
        x = st.pop()
        if x in seen:
            continue
        seen.add(x); isl.append(x)
        st += [e.other_vert(x) for e in x.link_edges]
    islands.append(isl)
islands.sort(key=len)
bmesh.ops.delete(b, geom=[v for isl in islands[:-1] for v in isl], context='VERTS')
b.normal_update()
for v in b.verts:
    v.co += v.normal * 0.009
for _ in range(6):
    bmesh.ops.smooth_vert(b, verts=[v for v in b.verts if not v.is_boundary], factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
# straighten rim onto the plane and add a folded band
rim = [v for v in b.verts if v.is_boundary]
for v in rim:
    v.co.z = edge_z(v.co.y) + 0.002
redges = [e for e in b.edges if e.is_boundary]
r = bmesh.ops.extrude_edge_only(b, edges=redges)
for v in [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]:
    c = Vector((0, -0.045, v.co.z))
    d = Vector((v.co.x, v.co.y, 0)) - Vector((c.x, c.y, 0))
    v.co -= d.normalized() * 0.006
    v.co.z += 0.004
for f in b.faces:
    f.material_index = 0
# brim: fan out from the front rim
front = sorted([v for v in rim if v.co.y < -0.10 and abs(v.co.x) < 0.085], key=lambda v: v.co.x)
mat_brim = 1
if len(front) > 3:
    rows = [front]
    for k, dist in enumerate((0.025, 0.05, 0.072)):
        row = []
        for v in front:
            ang = math.atan2(v.co.x, -(v.co.y + 0.045))
            dirv = Vector((math.sin(ang) * 0.55, -math.cos(ang), 0)).normalized()
            p = v.co + dirv * dist
            p.z = v.co.z - (dist ** 2) * 2.2 - 0.002 * k
            p.x *= 1.0 - 0.15 * (dist / 0.072)
            row.append(b.verts.new(p))
        rows.append(row)
    top_faces = []
    for r0, r1 in zip(rows, rows[1:]):
        for i in range(len(r0) - 1):
            top_faces.append(b.faces.new((r0[i], r0[i + 1], r1[i + 1], r1[i])))
    for f in top_faces:
        f.material_index = 0
    # thickness: duplicate downwards as the underside
    dup = bmesh.ops.duplicate(b, geom=top_faces)
    dfaces = [g for g in dup['geom'] if isinstance(g, bmesh.types.BMFace)]
    dverts = {g for g in dup['geom'] if isinstance(g, bmesh.types.BMVert)}
    for v in dverts:
        v.co.z -= 0.004
    bmesh.ops.reverse_faces(b, faces=dfaces)
    for f in dfaces:
        f.material_index = mat_brim
    # side walls of the brim
    vmap = dict(zip([v for f in top_faces for v in f.verts], [v for f in dfaces for v in reversed(f.verts)]))
    outer = rows[-1]
    for i in range(len(outer) - 1):
        a, c = outer[i], outer[i + 1]
        try:
            b.faces.new((c, a, vmap[a], vmap[c])).material_index = 0
        except Exception:
            pass
# button on top
topv = max(b.verts, key=lambda v: v.co.z)
btn = bmesh.ops.create_uvsphere(b, u_segments=10, v_segments=6, radius=0.007)
for v in btn['verts']:
    v.co = Vector((v.co.x, v.co.y, v.co.z * 0.5)) + topv.co + Vector((0, 0, 0.001))
bmesh.ops.recalc_face_normals(b, faces=[f for f in b.faces if f.material_index == 0])
for mn, col in (('Cap', (0.012, 0.016, 0.045, 1)), ('CapUnder', (0.9, 0.2, 0.02, 1))):   # slots first, or indices clamp to 0
    m = bpy.data.materials.get(mn) or bpy.data.materials.new(mn); m.use_nodes = True
    next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = col
    o.data.materials.append(m)
b.to_mesh(o.data); b.free()
vg = o.vertex_groups.new(name='head'); vg.add(list(range(len(o.data.vertices))), 1.0, 'REPLACE')
mod = o.modifiers.new('Armature', 'ARMATURE'); mod.object = arma
o.parent = arma
for x in bpy.context.selected_objects:
    x.select_set(False)
o.select_set(True); bpy.context.view_layer.objects.active = o
bpy.ops.object.shade_smooth()
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.01)
bpy.ops.object.mode_set(mode='OBJECT')
print('cap', len(o.data.polygons))
