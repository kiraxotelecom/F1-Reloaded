# F1 Reloaded - driver v2: closed-face race helmet, built procedurally (separate object, own UVs).
# Objects: 'Helmet' (shell, material 'Helmet' with livery mask, 'HelmetLining' interior/rubber),
#          'Helmet_Visor' (dark visor, child of Helmet). Origin = centre of the head cavity, +Y = back, -Y = front.
import bpy, bmesh, math
from mathutils import Vector, Matrix

W, L, H = 0.262, 0.300, 0.282          # outer width (x), length (y), height (z)
BOTTOM = -0.120                          # neck opening height (relative to centre)
SEG_U, SEG_V = 96, 48
# visor opening (degrees): azimuth from the front, elevation from the equator
V_AZ, V_EL0, V_EL1 = 74, -9, 15


def _sp(c, p):
    return math.copysign(abs(c) ** p, c)


def _smooth(t):
    t = min(1, max(0, t)); return t * t * (3 - 2 * t)


def shell_point(az, el, scale=1.0):
    """Race-helmet surface: az 0 = front (-Y), el in degrees from the equator."""
    a, e = math.radians(az), math.radians(el)
    ca, sa, ce, se = math.cos(a), math.sin(a), math.cos(e), math.sin(e)
    front = _smooth((ca - 0.15) / 0.6)           # 1 at the face, 0 at the sides/back
    chin = _smooth((-el - 4) / 30) * front       # lower face -> chin bar
    x = _sp(sa, 0.85) * _sp(ce, 0.9) * W / 2 * (1 - 0.13 * chin)
    y = -_sp(ca, 0.9) * _sp(ce, 0.9) * L / 2
    z = se * H / 2
    if y > 0:                                     # longer, fuller back
        y *= 1.07
    if e < 0:
        z *= 1.12
        y -= 0.034 * chin                         # chin bar forward
        z -= 0.010 * chin
    y += 0.010 * front * _smooth((el + 5) / 20) * _smooth((40 - el) / 20)   # flatter face
    return Vector((x, y, z + 0.018)) * scale


def el_min(az):
    """Bottom edge: low at the chin, higher at the jaw hinge, lower again at the nape."""
    ca = math.cos(math.radians(az))
    return -58 + 11 * (1 - ca * ca) - 5 * max(0, -ca)


def build():
    for n in ('Helmet', 'Helmet_Visor'):
        if n in bpy.data.objects:
            bpy.data.objects.remove(bpy.data.objects[n])
    b = bmesh.new(); uvl = b.loops.layers.uv.new('UVMap')
    rows = []
    lo = -62
    azs = [-180 + 360 * i / SEG_U for i in range(SEG_U)]
    ELS = [[el_min(az) + (89.0 - el_min(az)) * j / SEG_V for az in azs] for j in range(SEG_V + 1)]
    L_AZ = b.verts.layers.float.new('az'); L_EL = b.verts.layers.float.new('el')
    for j in range(SEG_V + 1):
        row = []
        for i, az in enumerate(azs):
            v = b.verts.new(shell_point(az, ELS[j][i])); v[L_AZ] = az; v[L_EL] = ELS[j][i]; row.append(v)
        rows.append(row)
    top = b.verts.new(shell_point(0, 90)); top[L_EL] = 90.0

    def in_visor(az, el):
        # slot with rounded ends: narrower at its outer ends
        k = _smooth((abs(az) - (V_AZ - 18)) / 18)
        return abs(az) < V_AZ and V_EL0 + 4 * k < el < V_EL1 - 3 * k

    faces = []
    for j in range(SEG_V):
        for i in range(SEG_U):
            i2 = (i + 1) % SEG_U
            az = (azs[i] + (azs[i2] if i2 else 180)) / 2
            el = (ELS[j][i] + ELS[j + 1][i]) / 2
            if in_visor(az, el):
                continue
            f = b.faces.new((rows[j][i], rows[j][i2], rows[j + 1][i2], rows[j + 1][i]))
            faces.append((f, i, j))
    for i in range(SEG_U):
        b.faces.new((rows[-1][i], rows[-1][(i + 1) % SEG_U], top))
    # thickness: extrude boundaries (neck + visor opening) inward to form a 7 mm rim, then an inner shell
    b.normal_update()
    bound = [e for e in b.edges if e.is_boundary]
    r = bmesh.ops.extrude_edge_only(b, edges=bound)
    nv = [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]
    for v in nv:
        n = v.co - Vector((0, 0, 0.018)); n.normalize()
        v.co -= n * 0.008
    for f in [g for g in r['geom'] if isinstance(g, bmesh.types.BMFace)]:
        f.material_index = 1
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    # UVs straight from the shell parameters: u = (az+180)/360, v = 0.04 + 0.92*(el-lo)/(90-lo).
    # Rim/lining faces (material 1) get a tiny strip at the bottom of the map.
    for f in b.faces:
        if f.material_index == 1:
            for lp in f.loops:
                lp[uvl].uv = (0.5, 0.012)
            continue
        azf = [lp.vert[L_AZ] for lp in f.loops if lp.vert is not top]
        for lp in f.loops:
            az = lp.vert[L_AZ] if lp.vert is not top else sum(azf) / len(azf)
            lp[uvl].uv = ((az + 180) / 360, 0.04 + 0.92 * (lp.vert[L_EL] - lo) / (90 - lo))
    # fix the seam at the back (az wraps at +-180)
    for f in b.faces:
        us = [lp[uvl].uv.x for lp in f.loops]
        if max(us) - min(us) > 0.5:
            for lp in f.loops:
                if lp[uvl].uv.x < 0.5:
                    lp[uvl].uv.x += 1.0
    me = bpy.data.meshes.new('Helmet')
    for mn in ('Helmet', 'HelmetLining'):          # slots first, or face indices clamp to 0
        me.materials.append(bpy.data.materials.get(mn) or bpy.data.materials.new(mn))
    b.to_mesh(me); b.free()
    o = bpy.data.objects.new('Helmet', me); bpy.context.scene.collection.objects.link(o)
    for p in me.polygons:
        p.use_smooth = True
    # rear gurney fin + top intake as small extra pieces
    add_details(o)
    # visor
    vb = bmesh.new(); vuv = vb.loops.layers.uv.new('UVMap')
    va = [-V_AZ - 4 + (2 * V_AZ + 8) * i / 48 for i in range(49)]
    ve = [V_EL0 - 3 + (V_EL1 - V_EL0 + 7) * j / 10 for j in range(11)]
    grid = [[vb.verts.new(shell_point(a, e, 1.012) + Vector((0, -0.002, 0))) for a in va] for e in ve]
    for j in range(10):
        for i in range(48):
            a_mid = (va[i] + va[i + 1]) / 2; e_mid = (ve[j] + ve[j + 1]) / 2
            k = _smooth((abs(a_mid) - (V_AZ - 14)) / 18)
            if not (V_EL0 - 3 + 7 * k < e_mid < V_EL1 + 4 - 7 * k):
                continue
            f = vb.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
            for lp, (ii, jj) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                lp[vuv].uv = (ii / 48, jj / 10)
    bmesh.ops.solidify(vb, geom=vb.faces[:], thickness=0.003)
    vm = bpy.data.meshes.new('Helmet_Visor'); vb.to_mesh(vm); vb.free()
    for p in vm.polygons:
        p.use_smooth = True
    vo = bpy.data.objects.new('Helmet_Visor', vm); bpy.context.scene.collection.objects.link(vo)
    vo.parent = o
    return o, vo


def add_details(o):
    b = bmesh.new(); b.from_mesh(o.data)
    b.to_mesh(o.data); b.free()


helmet, visor = build()
print('helmet tris', sum(len(p.vertices) - 2 for p in helmet.data.polygons), 'visor', len(visor.data.polygons))
