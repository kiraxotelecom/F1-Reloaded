# F1 Reloaded - driver v2: race-suit construction details (run inside Blender on the rest-pose 'Suit').
# Adds: collar (extruded neck), wrist/ankle cuffs (extruded rims), belt band, zip flap, shoulder epaulettes.
# Parts are tagged in the 'Part' face attribute: 0 suit, 1 collar, 2 cuff, 3 belt, 4 zip, 5 epaulette, 6 buckle
import bpy, bmesh, mathutils
from mathutils import Vector

s = bpy.data.objects['Suit']
me = s.data
b = bmesh.new(); b.from_mesh(me)
b.verts.ensure_lookup_table(); b.normal_update()
part = b.faces.layers.int.get('Part') or b.faces.layers.int.new('Part')
dl = b.verts.layers.deform.active

# 0) loosen seat/thighs (race suits are not skin-tight) and cut a clean, tilted neckline
gi = {g.name: g.index for g in s.vertex_groups}
W = [gi[n] for n in ['pelvis', 'thigh_l', 'thigh_r', 'spine_01'] if n in gi]
sel = [v for v in b.verts if sum(v[dl].get(i, 0) for i in W) > 0.3 and 0.6 < v.co.z < 1.2 and not v.is_boundary]
for _ in range(6):
    bmesh.ops.smooth_vert(b, verts=sel, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
b.normal_update()
for v in sel:
    v.co += v.normal * 0.003
band = [v for v in b.verts if 1.1 < v.co.z < 1.3 and not v.is_boundary]
for _ in range(8):
    bmesh.ops.smooth_vert(b, verts=band, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=False)
NECK_P = Vector((0, -0.05, 1.525)); NECK_N = Vector((0, -0.33, 1)).normalized()   # front lower, back higher
near = [f for f in b.faces if f.calc_center_median().z > 1.42]
geom = list({e for f in near for e in f.edges}) + list({v for f in near for v in f.verts}) + near
bmesh.ops.bisect_plane(b, geom=geom, plane_co=NECK_P, plane_no=NECK_N, clear_outer=True)
b.normal_update()


def boundary_loops():
    edges = [e for e in b.edges if e.is_boundary]
    seen = set(); loops = []
    for e in edges:
        if e in seen:
            continue
        loop = []; stack = [e]
        while stack:
            x = stack.pop()
            if x in seen:
                continue
            seen.add(x); loop.append(x)
            for v in x.verts:
                for e2 in v.link_edges:
                    if e2.is_boundary and e2 not in seen:
                        stack.append(e2)
        loops.append(loop)
    return loops


def extrude_rim(loop, offset_fn, tag):
    r = bmesh.ops.extrude_edge_only(b, edges=loop)
    nv = [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]
    nf = [g for g in r['geom'] if isinstance(g, bmesh.types.BMFace)]
    c = sum((v.co for v in nv), Vector()) / len(nv)
    for v in nv:
        v.co = offset_fn(v.co, c)
    for f in nf:
        f[part] = tag
    ne = [g for g in r['geom'] if isinstance(g, bmesh.types.BMEdge) and all(v in nv for v in g.verts)]
    return ne, nv, nf


for loop in boundary_loops():
    vs = {v for e in loop for v in e.verts}
    c = sum((v.co for v in vs), Vector()) / len(vs)
    if c.z > 1.4:   # neck -> mandarin collar: 36 mm tall with a flat (plane-parallel) top, tapered, inner lip
        def up(co, c):
            h = (co - NECK_P).dot(NECK_N)
            p = co + NECK_N * (0.036 - h)
            return Vector((c.x + (p.x - c.x) * 0.93, c.y + (p.y - c.y) * 0.93, p.z))
        e1, v1, f1 = extrude_rim(loop, up, 1)
        e2, v2, f2 = extrude_rim(e1, lambda co, c: Vector((c.x + (co.x - c.x) * 0.9, c.y + (co.y - c.y) * 0.9, co.z - 0.004)), 1)
        extrude_rim(e2, lambda co, c: Vector((co.x, co.y, co.z - 0.02)), 1)
    elif c.z > 0.5:  # wrist: sleeve end sits under the glove gauntlet -> just an inner lip for thickness
        extrude_rim(loop, lambda co, c: c + (co - c) * 0.9, 0)
    else:            # ankle hem: down 12 mm then inner lip
        e1, v1, f1 = extrude_rim(loop, lambda co, c: Vector((c.x + (co.x - c.x) * 1.02, c.y + (co.y - c.y) * 1.02, co.z - 0.012)), 2)
        extrude_rim(e1, lambda co, c: Vector((c.x + (co.x - c.x) * 0.9, c.y + (co.y - c.y) * 0.9, co.z + 0.01)), 2)

b.normal_update()


def shell(pred, thick, tag, inflate=0.0):
    """Duplicate faces matching pred(face) as a raised shell (top offset by thick, with side walls)."""
    faces = [f for f in b.faces if f[part] == 0 and pred(f)]
    if not faces:
        return
    r = bmesh.ops.duplicate(b, geom=faces)
    nf = [g for g in r['geom'] if isinstance(g, bmesh.types.BMFace)]
    nv = list({v for f in nf for v in f.verts})
    b.normal_update()
    nrm = {v: v.normal.copy() for v in nv}
    for v in nv:
        v.co += nrm[v] * inflate
    bound = [e for e in {e for f in nf for e in f.edges} if sum(1 for lf in e.link_faces if lf in nf) == 1]
    ex = bmesh.ops.extrude_edge_only(b, edges=bound)
    for v in nv:
        v.co += nrm[v] * thick
    for f in nf + [g for g in ex['geom'] if isinstance(g, bmesh.types.BMFace)]:
        f[part] = tag


def fc(f):
    return f.calc_center_median()


def cut(pred_face, co, no):
    geom = [f for f in b.faces if f[part] == 0 and pred_face(f)]
    geom = list({e for f in geom for e in f.edges}) + list({v for f in geom for v in f.verts}) + geom
    bmesh.ops.bisect_plane(b, geom=geom, plane_co=Vector(co), plane_no=Vector(no))
    b.normal_update()


# clean straight edges for the belt, zip and epaulettes
for zc in (1.005, 1.055):
    cut(lambda f: 0.95 < fc(f).z < 1.11, (0, 0, zc), (0, 0, 1))
for xc in (-0.014, 0.014):
    cut(lambda f: 1.03 < fc(f).z < 1.53 and f.normal.y < -0.3, (xc, 0, 0), (1, 0, 0))
for yc in (-0.057, -0.013):
    cut(lambda f: fc(f).z > 1.36 and 0.03 < abs(fc(f).x) < 0.21 and f.normal.z > 0.3, (0, yc, 0), (0, 1, 0))
for xc in (-0.19, -0.045, 0.045, 0.19):
    cut(lambda f: fc(f).z > 1.36 and 0.02 < abs(fc(f).x) < 0.22 and f.normal.z > 0.3, (xc, 0, 0), (1, 0, 0))


# belt: band around the waist
shell(lambda f: 1.005 < fc(f).z < 1.055 and abs(fc(f).x) < 0.2, 0.004, 3, 0.002)
b.normal_update()
# zip flap: centre front from belt to collar
shell(lambda f: 1.06 < fc(f).z < 1.50 and abs(fc(f).x) < 0.014 and f.normal.y < -0.5, 0.003, 4, 0.0)
# epaulettes: strap along the top of each shoulder
shell(lambda f: fc(f).z > 1.40 and 0.045 < abs(fc(f).x) < 0.19 and f.normal.z > 0.45 and -0.057 < fc(f).y < -0.013, 0.004, 5, 0.0)
b.normal_update()
# belt buckle: small box at the front of the belt
bf = [f for f in b.faces if f[part] == 3 and abs(fc(f).x) < 0.04 and f.normal.y < -0.6]
if bf:
    zc = sum(fc(f).z for f in bf) / len(bf); yc = min(fc(f).y for f in bf)
    r = bmesh.ops.create_cube(b, size=1.0)
    for v in r['verts']:
        v.co = Vector((v.co.x * 0.075, yc - 0.006 + v.co.y * 0.01, zc + v.co.z * 0.042))
    pel = s.vertex_groups['pelvis'].index
    for v in r['verts']:
        v[dl][pel] = 1.0
    for f in {f for v in r['verts'] for f in v.link_faces}:
        f[part] = 6

b.to_mesh(me); b.free(); me.update()
print('suit details:', len(me.polygons), 'faces')
