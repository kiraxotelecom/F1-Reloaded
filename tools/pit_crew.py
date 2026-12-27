# Pit crew for F1 Reloaded: one skinned figure (driver_v3 suit, gloves, boots + helmet_v3; and an engineer head with cap and
# headset from the v2 driver) in two levels of detail, for the instanced crew in src/pitcrew.js, and one suit texture per team.
#   blender -b -P tools/pit_crew.py -- geo <out dir>                         crew_v4.bin + crew_skin.webp
#   blender -b -P tools/pit_crew.py -- suit <atlas dir> <out dir> <team>..   crew_<team>.webp (panels + logos in the suit's own UVs)
# Game space: +x = facing, +y up, +z = figure's right, feet on y = 0. crew_v4.bin: uint32 header length, JSON header, buffers.
import bpy, sys, math, json, struct, os
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
A = sys.argv[sys.argv.index('--') + 1:]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); DRV = ROOT + '/assets/drivers/'; V3 = DRV + 'v3/'
def G(x, y, z): return Vector((x, -z, y))

def imp(f):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f); return [o for o in bpy.data.objects if o not in before]
def sel(o):
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True)

SIDE = ('clavicle', 'upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot')
BONES = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head'] + [f'{b}_{s}' for s in 'lr' for b in SIDE]
def merged(n):
    if n in BONES: return n
    for s in 'lr':
        if n.endswith('_' + s): return ('foot_' if n.startswith('ball') else 'hand_') + s
    return 'pelvis'

def figure(src, curl=0.75):
    """driver in his rest pose facing +x, fingers curled; meshes evaluated to the world, plus the bones' rest joints"""
    new = imp(src); arm = [o for o in new if o.type == 'ARMATURE'][0]; arm.animation_data_clear()
    for o in new:
        if o.type == 'MESH' and o.data.shape_keys: sel(o); o.shape_key_clear()
    arm.rotation_mode = 'XYZ'; arm.location = (0, 0, 0); arm.rotation_euler = (0, 0, math.radians(90)); arm.scale = (1, 1, 1)
    sel(arm); bpy.ops.object.mode_set(mode='POSE')
    P = arm.pose.bones
    for pb in P: pb.matrix_basis = Matrix.Identity(4)
    for s in 'lr':
        for f in ('index', 'middle', 'ring', 'pinky'):
            for j, a in (('01', 45), ('02', 60), ('03', 40)):
                pb = P[f'{f}_{j}_{s}']; pb.rotation_mode = 'XYZ'; pb.rotation_euler = (math.radians(a * curl), 0, 0)
        for j, a in (('01', 15), ('02', 25), ('03', 25)):
            pb = P[f'thumb_{j}_{s}']; pb.rotation_mode = 'XYZ'; pb.rotation_euler = (math.radians(a * curl), 0, 0)
    bpy.context.view_layer.update(); W = arm.matrix_world
    J = {b: ((W @ P[b].head).copy(), (W @ P[b].tail).copy()) for b in BONES}
    for s in 'lr': J['ball_' + s] = ((W @ P['ball_' + s].head).copy(), (W @ P['ball_' + s].tail).copy())
    sock = [o for o in new if o.name.startswith('Socket_HelmetHead')]; sock = sock[0].matrix_world.copy() if sock else None
    bpy.ops.object.mode_set(mode='OBJECT')
    out = {}
    for o in [o for o in new if o.type == 'MESH']:
        sel(o)
        for m in list(o.modifiers):
            if m.type == 'ARMATURE': bpy.ops.object.modifier_apply(modifier=m.name)
        mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw; sel(o)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); out[o.name.split('.')[0]] = o
    return out, J, sock

def dup(o, name):
    c = o.copy(); c.data = o.data.copy(); c.name = name; bpy.context.scene.collection.objects.link(c); return c
def reduce(o, tris):
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n <= tris: return o
    sel(o); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / n; m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d'); return o
def rigid(o, bone):
    o.vertex_groups.clear(); g = o.vertex_groups.new(name=bone); g.add(range(len(o.data.vertices)), 1, 'REPLACE'); return o

def arrays(parts, zoff):
    """[(object, part number)] -> pos, nrm, uv, joints, weights, part, index"""
    pos, nrm, uvs, jn, wt, pt, idx = [], [], [], [], [], [], []
    for o, part in parts:
        me = o.data; me.calc_loop_triangles(); uvl = me.uv_layers.active; names = [g.name for g in o.vertex_groups]; cache = {}
        vw = []
        for v in me.vertices:
            w = {}
            for g in v.groups:
                if g.weight > 0: b = BONES.index(merged(names[g.group])); w[b] = w.get(b, 0) + g.weight
            q = sorted(w.items(), key=lambda t: -t[1])[:4] or [(0, 1.0)]; s = sum(x[1] for x in q); q = [(b, x / s) for b, x in q] + [(0, 0.0)] * (4 - len(q)); vw.append(q)
        cn = me.corner_normals
        for t in me.loop_triangles:
            for li in t.loops:
                vi = me.loops[li].vertex_index; n = cn[li].vector; uv = uvl.data[li].uv if uvl else (0, 0)
                k = (vi, round(uv[0], 5), round(uv[1], 5), round(n[0], 2), round(n[1], 2), round(n[2], 2)); i = cache.get(k)
                if i is None:
                    i = cache[k] = len(pos); c = me.vertices[vi].co; pos.append((c.x, c.z - zoff, -c.y)); nrm.append((n[0], n[2], -n[1]))
                    uvs.append((uv[0], 1 - uv[1])); jn.append([a for a, _ in vw[vi]]); wt.append([round(b * 255) for _, b in vw[vi]]); pt.append(part)
                idx.append(i)
    return dict(pos=np.array(pos, 'f4'), nrm=np.round(np.array(nrm) * 127).astype('i1'), uv=np.array(uvs, 'f4'), joint=np.array(jn, 'u1'),
                weight=np.array(wt, 'u1'), part=np.array(pt, 'u1'), index=np.array(idx, 'u2'))

# part numbers: 0 suit, 1 gloves, 2 boots, 3 helmet shell, 4 visor, 5 helmet lining / neck, 6 skin, 7 cap, 8 headset (black), 9 bare hands
def geo(out):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    F, J, sock = figure(V3 + 'driver_v3.glb'); suit, gl, bt = F['DRV_Suit'], F['DRV_Gloves'], F['DRV_Boots']; head = F['DRV_Head']; cap = F['DRV_Cap']; eyes = F['DRV_Eyes']; brow = F['DRV_Eyebrows']
    import bmesh
    # the model comes with its vertices split along every seam: joined again, or making it lighter tears it open there
    for o in (suit, gl, bt, head, cap, eyes, brow):
        bm = bmesh.new(); bm.from_mesh(o.data)
        if o is eyes: bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index == 1], context='FACES')
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5); bm.to_mesh(o.data); bm.free(); o.data.shade_smooth()
    # a knitted cuff over the open end of each sleeve
    cf = []; CUT = []
    for sd, S_ in ((1, 'l'), (-1, 'r')):
        bm = bmesh.new(); bm.from_mesh(suit.data); lp = [v.co.copy() for v in bm.verts if v.is_boundary and v.co.y * sd > .47 and v.co.z > 1.05]; bm.free()
        if not lp: S_, sd = S_, -sd; continue
        c0 = sum(lp, Vector()) / len(lp); bone = min(('l', 'r'), key=lambda q: (J['hand_' + q][0] - c0).length); ax = (J['hand_' + bone][0] - J['lowerarm_' + bone][0]).normalized()
        R0 = [((p - c0) - ax * (p - c0).dot(ax)).length for p in lp]; r = sorted(R0)[int(len(R0) * .8)] + .0015
        U0 = ax.orthogonal().normalized(); V0 = ax.cross(U0); vs = []; fs = []; nseg = 28
        # it follows the shape of the sleeve
        def rad(a):
            d = U0 * math.cos(a) + V0 * math.sin(a); best = [((p - c0) - ax * (p - c0).dot(ax)) for p in lp]; k = max(best, key=lambda q: q.normalized().dot(d)); return k.length + .002
        rr = [rad(2 * math.pi * i / nseg) for i in range(nseg)]; rr = [(rr[i - 1] + rr[i] * 2 + rr[(i + 1) % nseg]) / 4 for i in range(nseg)]
        prof = [(-.034, .002), (-.031, .0065), (.012, .0035), (.016, -.001), (.014, -.006)]
        for t, k in prof:
            for i in range(nseg): a_ = 2 * math.pi * i / nseg; vs.append(c0 + ax * t + (U0 * math.cos(a_) + V0 * math.sin(a_)) * (rr[i] + k))
        for j in range(len(prof) - 1):
            for i in range(nseg): fs.append((j * nseg + i, j * nseg + (i + 1) % nseg, (j + 1) * nseg + (i + 1) % nseg, (j + 1) * nseg + i))
        me = bpy.data.meshes.new('cuff'); me.from_pydata([tuple(v) for v in vs], [], fs); me.uv_layers.new(); me.shade_smooth(); o = bpy.data.objects.new('cuff_' + bone, me); bpy.context.scene.collection.objects.link(o)
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); f0 = max(bm.faces, key=lambda f: 1); q = sum(((f.calc_center_median() - c0) - ax * (f.calc_center_median() - c0).dot(ax)).dot(f.normal) for f in bm.faces)
        if q < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.to_mesh(me); bm.free(); rigid(o, 'lowerarm_' + bone); cf.append(o); CUT.append((c0.copy(), ax.copy(), sum(rr) / nseg)); print('cuff', bone, round(r, 4))
    # bare hands: the wide end of the driver's glove goes, the wrist slims into the cuff
    hand = dup(gl, 'hand'); bm = bmesh.new(); bm.from_mesh(hand.data); gone = []
    for v in bm.verts:
        c0, ax, r = min(CUT, key=lambda q: (q[0] - v.co).length); d = v.co - c0; t = d.dot(ax)
        if t < -.004: gone.append(v); continue
        if t < .062: k = max(0, t) / .062; k = k * k * (3 - 2 * k); p = d - ax * t; R_ = p.length; lim = r * (.74 + .6 * k); v.co = c0 + ax * t + p * (min(1, lim / max(R_, 1e-6)) * (1 - k) + k)
    bmesh.ops.delete(bm, geom=gone, context='VERTS'); bm.to_mesh(hand.data); bm.free()
    # the scalp stays inside the cap
    hc_ = J['head'][0] + Vector((.012, 0, .06))
    for v in head.data.vertices:
        k = max(0, min(1, (v.co.z - J['head'][0].z - .062) / .035)); k = k * k * (3 - 2 * k); d = v.co - hc_; v.co = hc_ + Vector((d.x * (1 - .085 * k), d.y * (1 - .085 * k), d.z * (1 - .12 * k)))
    ev = [v.co.copy() for v in eyes.data.vertices]; EYE = [max(v.x for v in ev), sum(v.z for v in ev) / len(ev), sum(abs(v.y) for v in ev) / len(ev)]
    helm = [o for o in imp(V3 + 'helmet_v3.glb') if o.type == 'MESH']; bpy.context.view_layer.update()
    for o in helm:
        o.parent = None; o.matrix_world = sock.copy(); sel(o); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    shell = [o for o in helm if 'Visor' not in o.name][0]; vis = [o for o in helm if 'Visor' in o.name][0]
    zoff = min(v.co.z for v in bt.data.vertices)
    # neck and lower face under the helmet: a short balaclava tube
    nk0, nk1 = J['neck_01'][0], J['head'][0]
    bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.062, depth=0.2, location=(nk0 + nk1) / 2 + Vector((0.0, 0, 0.02))); neck = bpy.context.active_object; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); rigid(neck, 'neck_01'); neck.data.shade_smooth()
    # headset: band over the cap, ear cups, microphone arm
    hc = [head.matrix_world @ v.co for v in head.data.vertices]; hx = J['head'][0]
    top = max(c.z for c in hc); ear = hx.z + 0.085; wid = max(abs(c.y - hx.y) for c in hc if abs(c.z - ear) < 0.03); ex = hx.x + 0.012
    hs = []
    for s in (-1, 1):
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.036, depth=0.034, location=(ex, hx.y + s * (wid + 0.012), ear), rotation=(math.pi / 2, 0, 0)); hs.append(bpy.context.active_object)
    bpy.ops.mesh.primitive_torus_add(major_segments=48, minor_segments=8, major_radius=1, minor_radius=0.1, location=(ex - 0.004, hx.y, ear), rotation=(math.pi / 2, 0, math.pi / 2)); band = bpy.context.active_object
    for v in band.data.vertices: v.co = Vector((v.co.x * (wid + 0.014), v.co.y * (top - ear + 0.014), v.co.z * 0.14))
    bm = bmesh.new(); bm.from_mesh(band.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if (band.matrix_world @ v.co).z < ear], context='VERTS'); bm.to_mesh(band.data); bm.free(); hs.append(band)
    p0 = Vector((ex + 0.01, hx.y - wid - 0.02, ear - 0.03)); p1 = Vector((hx.x + 0.115, hx.y - 0.035, ear - 0.072)); d = p1 - p0
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.0045, depth=d.length, location=(p0 + p1) / 2); a = bpy.context.active_object; a.rotation_mode = 'QUATERNION'; a.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d); hs.append(a)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=0.013, location=p1); hs.append(bpy.context.active_object)
    bpy.ops.object.select_all(action='DESELECT')
    for o in hs: o.select_set(True)
    bpy.context.view_layer.objects.active = hs[0]; bpy.ops.object.join(); hs = hs[0]; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); rigid(hs, 'head')
    # wrap-round safety glasses
    ey = [v.co for v in F['DRV_Eyes'].data.vertices]; ez = sum(c.z for c in ey) / len(ey); fx = max(c.x for c in ey) + .010; hw_ = max(abs(c.y - hx.y) for c in ey) + .030; V = []; n = 16
    for i in range(n + 1):
        a = -1.25 + 2.5 * i / n
        for dz, k in ((-.021 + .008 * (1 - abs(a)), .0), (.0, .004), (.021, .0)): V.append((fx - .062 * (1 - math.cos(a)) * 1.1 + k, hx.y + math.sin(a) * hw_ / math.sin(1.25), ez + dz))
    me = bpy.data.meshes.new('glasses'); me.from_pydata(V, [], [(i * 3 + j, (i + 1) * 3 + j, (i + 1) * 3 + j + 1, i * 3 + j + 1) for i in range(n) for j in range(2)]); me.uv_layers.new(); me.shade_smooth(); gls = bpy.data.objects.new('glasses', me); bpy.context.scene.collection.objects.link(gls); rigid(gls, 'head')
    for o in (shell, vis): rigid(o, 'head')
    rigid(cap, 'head'); rigid(eyes, 'head'); rigid(brow, 'head')
    levels = {}
    T = {'crew0': [(suit, 0, 4600), (gl, 1, 2600), (bt, 2, 1000), (shell, 3, 1500), (vis, 4, 420), (neck, 5, 60)],
         'crew1': [(suit, 0, 900), (gl, 1, 130), (bt, 2, 150), (shell, 3, 200), (vis, 4, 60)],
         'eng0': [(suit, 0, 7000), (hand, 9, 4200), (bt, 2, 1200), *[(o, 12, 999) for o in cf], (head, 6, 9200), (eyes, 10, 700), (brow, 11, 200), (cap, 7, 2600), (hs, 8, 1400), (gls, 4, 99)],
         'eng1': [(suit, 0, 850), (hand, 9, 130), (bt, 2, 150), (head, 6, 420), (cap, 7, 120), (hs, 8, 90), (gls, 4, 99)]}
    for name, L in T.items():
        ps = [(reduce(dup(o, f'{name}_{p}_{i}'), n), p) for i, (o, p, n) in enumerate(L)]; a = arrays(ps, zoff)
        levels[name] = a; print(name, 'tris', len(a['index']) // 3, 'verts', len(a['pos']))
    head_ = {'eye': [round(EYE[0], 4), round(EYE[1] - zoff, 4), round(EYE[2], 4)], 'bones': BONES, 'joints': {b: [[round(h.x, 4), round(h.z - zoff, 4), round(-h.y, 4)], [round(t.x, 4), round(t.z - zoff, 4), round(-t.y, 4)]] for b, (h, t) in J.items()}, 'levels': {}}
    blob = b''
    for n, a in levels.items():
        r = {}
        for k, v in a.items():
            blob += b'\0' * (-len(blob) % 4); r[k] = [len(blob), v.size, v.dtype.str[1:]]; blob += v.tobytes()
        head_['levels'][n] = r
    h = json.dumps(head_, separators=(',', ':')).encode(); h += b' ' * (-(len(h) + 4) % 4)
    open(out + '/crew_v4.bin', 'wb').write(struct.pack('<I', len(h)) + h + blob); print('crew_v4.bin', (len(h) + len(blob)) // 1024, 'KB')

def px(f, cs='sRGB'):
    im = bpy.data.images.load(f); im.colorspace_settings.name = 'Non-Color'; w, h = im.size; a = np.empty(w * h * 4, 'f4'); im.pixels.foreach_get(a); return a.reshape(h, w, 4)[::-1]   # top row first
lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 0) ** (1 / 2.4) - 0.055)
hexl = lambda s: lin(np.array([int(s[i:i + 2], 16) / 255 for i in (1, 3, 5)]))

def suits(atl, out, teams, N=1024):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    F, J, _ = figure(V3 + 'driver_v3.glb', 0); me = F['DRV_Suit'].data; me.calc_loop_triangles(); uv = me.uv_layers.active.data
    # rasterise the suit's UVs: world point of every texel
    P = np.full((N, N, 3), np.nan)
    for t in me.loop_triangles:
        c = np.array([me.vertices[me.loops[l].vertex_index].co for l in t.loops]); q = np.array([(uv[l].uv[0] * N, (1 - uv[l].uv[1]) * N) for l in t.loops])
        x0, y0 = np.floor(q.min(0) - 1).astype(int); x1, y1 = np.ceil(q.max(0) + 1).astype(int); x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, N), min(y1, N)
        if x1 <= x0 or y1 <= y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); a, b, d = q; den = (b[1] - d[1]) * (a[0] - d[0]) + (d[0] - b[0]) * (a[1] - d[1])
        if abs(den) < 1e-9: continue
        l0 = ((b[1] - d[1]) * (X - d[0]) + (d[0] - b[0]) * (Y - d[1])) / den; l1 = ((d[1] - a[1]) * (X - d[0]) + (a[0] - d[0]) * (Y - d[1])) / den; l2 = 1 - l0 - l1
        m = (l0 >= -.02) & (l1 >= -.02) & (l2 >= -.02); ys, xs = np.nonzero(m)
        P[ys + y0, xs + x0] = l0[m][:, None] * c[0] + l1[m][:, None] * c[1] + l2[m][:, None] * c[2]
    print('texels', int(np.isfinite(P[..., 0]).sum()))
    ys, xs = np.nonzero(np.isfinite(P[..., 0]))
    for tm in teams:
        K = json.load(open(f'{atl}/{tm}.json')); mask = px(f'{V3}suit_{K["suit"]}.png'); s = mask.shape[0] // N
        mask = mask[:N * s, :N * s, :3].reshape(N, s, N, s, 3).mean((1, 3)); c = [hexl(h) for h in K['c']]; C = np.broadcast_to(c[0], (N, N, 3)).copy()
        for i in range(3): C += (c[i + 1] - C) * mask[..., i:i + 1]
        at = px(f'{atl}/{tm}.png'); H, Wd = at.shape[:2]
        if K['slots']:
            for o in list(bpy.data.objects): bpy.data.objects.remove(o)
            D = figure(f'{V3}decals_{K["slots"]}.glb', 0)[0]['DRV_Decals'].data
        else: D = figure(V3 + 'driver_v3.glb', 0)[0]['DRV_Decals'].data
        D.calc_loop_triangles(); tri = list(D.loop_triangles); vs = [v.co.copy() for v in D.vertices]; du = D.uv_layers.active.data
        T = [tuple(t.vertices) for t in tri]; tuv = np.array([[du[l].uv[:] for l in t.loops] for t in tri]); tvp = np.array([[vs[i][:] for i in t] for t in T]); bvh = BVHTree.FromPolygons(vs, T)
        n = 0
        for y, x in zip(ys, xs):
            p, nr, fi, dist = bvh.find_nearest(Vector(P[y, x]), 0.035)
            if fi is None: continue
            a, b, d = tvp[fi]; v0, v1, v2 = b - a, d - a, np.array(p) - a; d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1; den = d00 * d11 - d01 * d01
            if den < 1e-14: continue
            v = (d11 * d20 - d01 * d21) / den; w = (d00 * d21 - d01 * d20) / den; u = 1 - v - w
            # past the edge of a patch: nearest point is on its border
            if dist > 0.002 and abs((Vector(P[y, x]) - p).normalized().dot(nr)) < 0.9: continue
            q = u * tuv[fi][0] + v * tuv[fi][1] + w * tuv[fi][2]; ax = q[0] * Wd; ay = (1 - q[1]) * H; ix, iy = int(ax), int(ay); r = 1
            pt = at[max(iy - r, 0):iy + r + 1, max(ix - r, 0):ix + r + 1]; al = pt[..., 3:4]; sa = al.sum()
            if sa < 0.05: continue
            col = (lin(pt[..., :3]) * al).sum((0, 1)) / sa; al = sa / (pt.shape[0] * pt.shape[1]); C[y, x] += (col - C[y, x]) * al; n += 1
        # bleed over the seams
        ok = np.isfinite(P[..., 0]); O = np.where(ok[..., None], C, 0); M = ok.astype(float)
        for _ in range(6):
            S = sum(np.roll(O * M[..., None], d, (0, 1)) for d in ((0, 1), (0, -1), (1, 0), (-1, 0))); Q = sum(np.roll(M, d, (0, 1)) for d in ((0, 1), (0, -1), (1, 0), (-1, 0))); f = (M == 0) & (Q > 0); O[f] = S[f] / Q[f][:, None]; M[f] = 1
        O = np.where(M[..., None] > 0, O, c[0]); im = bpy.data.images.new(tm, N, N); im.colorspace_settings.name = 'Non-Color'
        im.pixels.foreach_set(np.concatenate([srgb(np.clip(O, 0, 1)), np.ones((N, N, 1))], 2)[::-1].astype('f4').ravel())
        sc = bpy.context.scene; sc.view_settings.view_transform = 'Raw' if 'Raw' in [i.identifier for i in sc.view_settings.bl_rna.properties['view_transform'].enum_items] else sc.view_settings.view_transform
        im.filepath_raw = f'{out}/crew_{tm}.webp'; im.file_format = 'WEBP'; im.save(quality=88); print(tm, 'logo texels', n, os.path.getsize(im.filepath_raw) // 1024, 'KB', flush=True)
