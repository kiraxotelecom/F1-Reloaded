"""Build a track's physics data (centreline, widths, heights) from a 3D circuit model's own road mesh.

  Blender -b --factory-startup --python tools/model_track.py -- <model.glb> <track id> <road object[,more]> [debug.png]

The road object's texture runs across the road (u = 0 left edge, 1 right edge) and along it (v), so every
cross-section row has a left and a right edge vertex with the same v. Their midpoint is the road centre.
Rows are chained into one lap (start = the row nearest the old data's start line, heading = its direction),
resampled to ~5 m, and written to src/track/data/<id>.json in game coordinates (x = X, z = -Y, y = Z - z0),
which is exactly where three.js puts the unmodified glTF, so the model needs no transform (only y offset).
"""
import bpy, sys, os, json, math, numpy as np
from collections import defaultdict

args = sys.argv[sys.argv.index('--') + 1:]
MODEL, TID, ROADS = args[0], args[1], args[2].split(',')
DEBUG = args[3] if len(args) > 3 else None
HIDDEN = {'suzuka': {'282_94'}}.get(TID, set())   # materials the game hides (MODEL_TWEAKS visible:false): not ground
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
JPATH = os.path.join(ROOT, 'src', 'track', 'data', TID + '.json')

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=MODEL)

# ---- rows: (centre xyz, width) from left/right edge vertices sharing a v value ----
rows = []
for name in ROADS:
    ro = bpy.data.objects[name]; me = ro.data; uvl = me.uv_layers.active.data; mw = ro.matrix_world
    # connected pieces of the road mesh (strips)
    par = list(range(len(me.vertices)))
    def fd(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    for e in me.edges:
        x, y = fd(e.vertices[0]), fd(e.vertices[1])
        if x != y: par[x] = y
    base = len(rows) * 0 + hash(name) % 100000 * 100000
    left, right = defaultdict(set), defaultdict(set)
    for li, loop in enumerate(me.loops):
        u, v = uvl[li].uv
        if u < 0.05: left[round(v, 3)].add(loop.vertex_index)
        elif u > 0.95: right[round(v, 3)].add(loop.vertex_index)
    for v, ls in left.items():
        if v not in right: continue
        for vi in ls:
            pL = mw @ me.vertices[vi].co
            pR = min((mw @ me.vertices[j].co for j in right[v]), key=lambda q: (q - pL).length)
            w = (pR - pL).length
            if 6 < w < 30: rows.append(((pL.x + pR.x) / 2, (pL.y + pR.y) / 2, (pL.z + pR.z) / 2, w, base + fd(vi), v))
R = np.array(rows); print('rows', len(R), 'width median', round(float(np.median(R[:, 3])), 1))

# ---- chain rows into a loop (any start), bridging straight gaps (e.g. a main straight built as another mesh) ----
J = json.load(open(JPATH))
def chain(start, h):
    used = np.zeros(len(R), bool); used[start] = True; order = [start]; pos = R[start, :3]; travelled = 0.0
    while True:
        d = R[:, :3] - pos; dist = np.linalg.norm(d[:, :2], axis=1); ahead = d[:, :2] @ h
        cur = order[-1]
        # 1) next row of the same strip (mesh order), going the way we're heading
        same = (~used) & (R[:, 4] == R[cur, 4]) & (dist > 0.3) & (dist < 60) & (ahead > 0.2 * dist)
        if same.any():
            dv = np.abs(R[:, 5] - R[cur, 5]); k = int(np.argmin(np.where(same, dv * 1000 + dist, np.inf)))
            nh = d[k, :2] / dist[k]; h = h * 0.3 + nh * 0.7; h /= np.linalg.norm(h)
            travelled += dist[k]; pos = R[k, :3]; order.append(k); used[k] = True
            used |= (R[:, 4] == R[cur, 4]) & (np.abs(R[:, 5] - R[cur, 5]) < 1e-4)
            if travelled > 1500 and np.linalg.norm(R[start, :2] - pos[:2]) < 40: break
            continue
        lat = np.abs(d[:, 0] * h[1] - d[:, 1] * h[0])
        ok = (~used) & (dist > 0.3) & (dist < 80) & (ahead > 0.85 * dist) & (np.abs(d[:, 2]) < 2 + 0.08 * dist)
        if not ok.any():  # tight chicane: allow a sharper turn over a short distance
            ok = (~used) & (dist > 0.3) & (dist < 35) & (ahead > 0.25 * dist) & (np.abs(d[:, 2]) < 2.5)
        if not ok.any():  # gap: look far ahead in a narrow cone (straights)
            ok = (~used) & (dist < 500) & (ahead > 0.985 * dist) & (lat < 12) & (np.abs(d[:, 2]) < 3 + 0.05 * dist)
            if travelled > 1000: ok |= (np.arange(len(R)) == start) & (dist < 500) & (ahead > 0.9 * dist)
        if not ok.any(): break
        wavg = np.mean(R[order[-12:], 3])  # prefer rows as wide as the road so far (pit lanes / access roads are narrower)
        k = int(np.argmin(np.where(ok, dist + 5 * lat + 4 * np.abs(R[:, 3] - wavg), np.inf)))
        if k == start: break
        nh = d[k, :2] / dist[k]; h = h * 0.5 + nh * 0.5; h /= np.linalg.norm(h)
        travelled += dist[k]; pos = R[k, :3]; order.append(k); used[k] = True
        used |= (np.linalg.norm(R[:, :2] - pos[:2], axis=1) < 2.5) & (np.abs(R[:, 2] - pos[2]) < 2.5)
        if travelled > 1500 and np.linalg.norm(R[start, :2] - pos[:2]) < 40: break
    return order, travelled, float(np.linalg.norm(R[start, :2] - pos[:2]))
# seed on a long, straight-ish part: a row whose neighbours line up
seed = int(np.argmax(R[:, 3] > 0))
nb = np.argsort(np.linalg.norm(R[:, :2] - R[seed, :2], axis=1))[1:6]; h0 = R[nb[-1], :2] - R[seed, :2]; h0 /= np.linalg.norm(h0)
order, travelled, gap = chain(seed, h0)
print(f'chained {len(order)} rows over {travelled:.0f} m; closing gap {gap:.1f} m (survey lap {J.get("length")} m)')
if DEBUG:  # scatter plot: all rows grey, chain red, start blue
    S = 2048; lo = R[:, :2].min(0) - 20; hi = R[:, :2].max(0) + 20
    if os.environ.get('ZOOM'): zx, zy, zr = map(float, os.environ['ZOOM'].split(',')); lo = np.array([zx - zr, zy - zr]); hi = np.array([zx + zr, zy + zr])
    sc = (S - 1) / (hi - lo).max(); print("PLOT lo", lo.round(1).tolist(), "hi", hi.round(1).tolist(), "sc", round(float(sc), 4))
    img = np.zeros((S, S, 4), np.float32); img[..., 3] = 1
    def dot(p, c, r=2):
        x, y = int((p[0] - lo[0]) * sc), int((hi[1] - p[1]) * sc)
        if r <= x < S - r and r <= y < S - r: img[y - r:y + r + 1, x - r:x + r + 1] = c
    for p in R: dot(p, (0.35, 0.35, 0.35, 1), 1)
    for k in order: dot(R[k], (1, 0.1, 0.1, 1), 2)
    dot(R[seed], (0.2, 0.5, 1, 1), 6)
    im = bpy.data.images.new('dbg', S, S); im.pixels[:] = img[::-1].ravel(); im.filepath_raw = DEBUG; im.file_format = 'PNG'; im.save()
    if os.environ.get('PLOT_ONLY'): sys.exit(0)

if travelled < 0.7 * J.get('length', 5000) or gap > 500:
    print('NOT CLOSED - data not written'); sys.exit(1)
# start/finish: middle of the longest gap between consecutive rows (the main straight) unless START="x,y" is given
C = R[order]
segl = np.linalg.norm(np.roll(C[:, :2], -1, 0) - C[:, :2], axis=1)
if os.environ.get('START'):
    sx, sy = map(float, os.environ['START'].split(',')); k0 = int(np.argmin(np.linalg.norm(C[:, :2] - [sx, sy], axis=1)))
    C = np.roll(C, -k0, 0)
else:
    g = int(np.argmax(segl)); mid = (C[g] + C[(g + 1) % len(C)]) / 2
    C = np.concatenate([[mid], np.roll(C, -(g + 1), 0)])
    print(f'start/finish in the middle of a {segl[g]:.0f} m straight')
# direction: first corner must turn the same way as in the surveyed data (game coords: z = -Y)
def turn_sum(pts, metres=900):
    d = np.diff(pts, axis=0); a = np.arctan2(d[:, 1], d[:, 0]); da = (np.diff(a) + np.pi) % (2 * np.pi) - np.pi
    cl = np.cumsum(np.linalg.norm(d, axis=1))[1:]; return float(da[cl < metres].sum())
game = np.stack([C[:, 0], -C[:, 1]], 1); ref = np.array(J['pts'])
if np.sign(turn_sum(game)) != np.sign(turn_sum(ref)):
    C = np.concatenate([C[:1], C[1:][::-1]]); print('reversed direction to match the real lap')
# ---- resample to ~5 m, smooth, write ----
P = C[:, :2]; seg = np.linalg.norm(np.roll(P, -1, 0) - P, axis=1); cum = np.concatenate([[0], np.cumsum(seg)])
L = cum[-1]; N = int(round(L / 5)); ss = np.arange(N) * L / N
idx = np.clip(np.searchsorted(cum, ss, side='right') - 1, 0, len(P) - 1); t = (ss - cum[idx]) / np.maximum(seg[idx], 1e-6)
nxt = (idx + 1) % len(P)
Q = C[idx] + (C[nxt] - C[idx]) * t[:, None]
for _ in range(2): Q[:, :3] = (np.roll(Q[:, :3], 1, 0) + 2 * Q[:, :3] + np.roll(Q[:, :3], -1, 0)) / 4
W = Q[:, 3].copy()
for _ in range(6): W = (np.roll(W, 1) + 2 * W + np.roll(W, -1)) / 4
z0 = float(Q[:, 2].min())

# ---- ground profile across the road every sample: height, surface, barriers ----
# surface from each material's average texture colour: a asphalt/tarmac, k kerb, g grass, s gravel/sand, w wall
def mat_kind():
    kinds = {}
    for m in bpy.data.materials:
        col = None
        if m.use_nodes:
            for nd in m.node_tree.nodes:
                if nd.type == 'TEX_IMAGE' and nd.image and nd.image.size[0] > 0:
                    im = nd.image; px_ = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(px_)
                    col = px_.reshape(-1, 4)[::7, :3].mean(0); break
            if col is None:
                bs = m.node_tree.nodes.get('Principled BSDF')
                if bs: col = np.array(bs.inputs['Base Color'].default_value[:3])
        if col is None: kinds[m.name] = 'a'; continue
        r, g, b = col; mx, mn = max(col), min(col); sat = (mx - mn) / (mx + 1e-6)
        hue = 0 if mx == mn else (60 * ((g - b) / (mx - mn)) % 360 if mx == r else 60 * ((b - r) / (mx - mn) + 2) if mx == g else 60 * ((r - g) / (mx - mn) + 4))
        if sat < 0.13: k = 'a'
        elif 60 <= hue <= 170 and sat > 0.18: k = 'g'
        elif 20 <= hue < 60 and mx > 0.35: k = 's'
        else: k = 'k'
        kinds[m.name] = k
    return kinds
KIND = mat_kind()
dg = bpy.context.evaluated_depsgraph_get(); scn = bpy.context.scene
OFF0, STEP_L, NL = -40.0, 2.0, 41
def see_through(m):
    if m is None: return False
    if getattr(m, 'blend_method', 'OPAQUE') == 'BLEND': return True
    if m.use_nodes:
        bs = m.node_tree.nodes.get('Principled BSDF')
        if bs and bs.inputs['Alpha'].is_linked: return True
    return False
def hits(x, y, ztop):
    out = []; z = ztop
    for _ in range(8):
        ok, loc, nrm, fi, ob, mat = scn.ray_cast(dg, (x, y, z), (0, 0, -1))
        if not ok: break
        mat_ = ob.data.materials[ob.data.polygons[fi].material_index] if ob.type == 'MESH' and ob.data.materials else None
        # ground only: skip see-through cards (fences, fabric, foliage, grass blades) and steep faces
        if mat_ is not None and mat_.name in HIDDEN: pass
        elif nrm.z > 0.42 and not (see_through(mat_) and KIND.get(mat_.name if mat_ else '', 'a') == 'g'):   # kerbs may be see-through too: keep them
            out.append((loc.z, KIND.get(mat_.name if mat_ else '', 'a'), ob.name in ROADS))
        z = loc.z - 0.005   # small step: the haze layer lies only 1-4 cm above the asphalt
    return out
def right_vecs(Q):
    d = np.roll(Q[:, :2], -1, 0) - Q[:, :2]; l = np.linalg.norm(d, axis=1, keepdims=True); l[l == 0] = 1; d /= l
    return np.stack([d[:, 1], -d[:, 0]], 1)                 # right of travel in model space
def scan(Q):
    """heights + surface letters across the track; 'r' = the model's road mesh (asphalt)"""
    N = len(Q); RV = right_vecs(Q); H = np.zeros((N, NL), np.float32); TY = np.full((N, NL), 'g')
    for i in range(N):
        rx, ry = RV[i]; c = NL // 2; zc = Q[i, 2]
        for side in (1, -1):
            prev, wall = zc, False
            for k in range(0 if side == 1 else 1, c + 1):
                cell = c + side * k; off = side * k * STEP_L
                if wall: H[i, cell] = prev; TY[i, cell] = 'w'; continue
                hs = [h for h in hits(Q[i, 0] + rx * off, Q[i, 1] + ry * off, zc + 12) if prev - 8 < h[0] < prev + 3.5]
                if not hs: H[i, cell] = prev; TY[i, cell] = 'g'; continue
                z, kind, road = max(hs, key=lambda h: h[0])
                under = [h for h in hs if z - 0.35 <= h[0] <= z and (h[2] or h[1] in 'ak')]   # road just under a grass skin
                if under and kind not in 'ak' and not road: z, kind, road = max(under, key=lambda h: h[0])
                if k > 2 and not road and ((z - prev > 0.45 and kind not in 'gs') or z - prev > 1.2): wall = True; H[i, cell] = prev; TY[i, cell] = 'w'; continue   # step onto a barrier-type surface, or steeper than a bank (>1.2 m per 2 m) = wall; grass/sand banks are followed
                H[i, cell] = z; TY[i, cell] = 'r' if road else kind; prev = z
    return H, TY
H, TY = scan(Q)
# second pass: move the centreline to the middle of the road surface (road mesh + kerbs) where it drifted
# (e.g. a straight bridged across a gap in the road mesh), then scan again
c = NL // 2; shift = np.zeros(N); RV = right_vecs(Q)
# only where the road mesh had no rows (bridged gaps); elsewhere the row midpoints are already exact
from mathutils import kdtree as _kd
_t = _kd.KDTree(len(R))
for _k in range(len(R)): _t.insert((R[_k, 0], R[_k, 1], 0), _k)
_t.balance()
far = np.array([_t.find((Q[i, 0], Q[i, 1], 0))[2] > 2.5 for i in range(N)], float)
for _ in range(4): far = np.maximum(far, np.maximum(np.roll(far, 1), np.roll(far, -1)))   # widen a little
for i in range(N):
    if not far[i]: continue
    row = TY[i]; best = None
    for k0 in range(NL):
        if row[k0] not in 'rak': continue                         # in gaps the asphalt is often another mesh: plain asphalt counts
        if k0 > 0 and row[k0 - 1] in 'rak': continue
        k1 = k0
        while k1 + 1 < NL and row[k1 + 1] in 'rak': k1 += 1
        if (np.isin(row[k0:k1 + 1], ['r', 'a'])).sum() < 3: continue   # needs real asphalt, not just a kerb
        mid = (k0 + k1) / 2; dist = 0 if k0 <= c <= k1 else min(abs(k0 - c), abs(k1 - c))
        if best is None or dist < best[0]: best = (dist, mid)
    if best and best[0] <= 2: shift[i] = float(np.clip((best[1] - c) * STEP_L, -6, 6))   # nearby run only: never jump to the pit lane
for _ in range(10): shift = (np.roll(shift, 1) + 2 * shift + np.roll(shift, -1)) / 4
print('recentre applies to %d of %d samples (no road rows nearby)' % (int(far.sum()), N))
print('recentred: mean |shift| %.2f m, max %.1f m' % (np.abs(shift).mean(), np.abs(shift).max()))
Q[:, 0] += RV[:, 0] * shift; Q[:, 1] += RV[:, 1] * shift
H, TY = scan(Q)
TY[TY == 'r'] = 'a'
# columns run from left (-40 m) to right (+40 m) of travel; model right == game right (x = X, z = -Y)
prof = {'off0': OFF0, 'step': STEP_L, 'n': NL, 'hu': 100, 'h': [int(round((v - z0) * 100)) for v in H.ravel()], 't': ''.join(TY.ravel())}
kinds = {k: int((TY == k).sum()) for k in 'akgsw'}; print('profile cells', kinds)

# ---- solid barriers: vertical, opaque faces standing at ground level near the road -> 2D collision lines ----
from mathutils import kdtree
kd = kdtree.KDTree(N)
for i in range(N): kd.insert((Q[i, 0], Q[i, 1], 0), i)
kd.balance()
segs = set(); rej = {'flat': 0, 'alpha': 0, 'short': 0, 'far': 0, 'height': 0, 'tiny': 0}
for ob in bpy.context.scene.objects:
    if ob.type != 'MESH' or ob.name in ROADS: continue
    me = ob.data; mw = ob.matrix_world; mats = me.materials; nm = mw.to_3x3()
    for poly in me.polygons:
        n = (nm @ poly.normal).normalized()
        if abs(n.z) > 0.35: rej['flat'] += 1; continue
        m = mats[poly.material_index] if mats and poly.material_index < len(mats) else None
        if see_through(m): rej['alpha'] += 1; continue
        vs = [mw @ me.vertices[v].co for v in poly.vertices]
        zmin, zmax = min(v.z for v in vs), max(v.z for v in vs)
        if zmax - zmin < 0.35: rej['short'] += 1; continue
        c = sum(vs, vs[0] * 0) / len(vs)
        co, idx, dist = kd.find((c.x, c.y, 0))
        if dist > 45: rej['far'] += 1; continue
        zr = Q[idx, 2]
        if not (zr - 4 < zmin < zr + 1.6): rej['height'] += 1; continue          # standing on the ground, not overhead (bridges, gantries)
        low = sorted(vs, key=lambda v: v.z)[:2]
        a0, a1 = low
        if (a0.xy - a1.xy).length < 0.2: rej['tiny'] += 1; continue
        q = lambda v: (round(v.x * 4) / 4, round(-v.y * 4) / 4)   # game coords (x, z = -Y), 25 cm grid
        p0, p1 = q(a0), q(a1)
        if p0 != p1: segs.add((min(p0, p1), max(p0, p1), round(zmin, 1), round(zmax, 1)))   # + base/top height (only walls at the car's level block it)
walls = [v for (p0, p1, zb, zt) in segs for v in (p0[0], p0[1], p1[0], p1[1], round(zb - z0, 1), round(zt - z0, 1))]
print('barrier segments', len(segs), 'rejected', rej)
J.update({'pts': [[round(float(x), 2), round(float(-y), 2)] for x, y in Q[:, :2]],
          'wl': [round(float(w / 2), 2) for w in W], 'wr': [round(float(w / 2), 2) for w in W],
          'elev': [round(float(z - z0), 2) for z in Q[:, 2]], 'length': round(float(L)), 'step': round(float(L / N), 3),
          'measured': True, 'prof': prof, 'walls': walls, 'model': {'file': TID + '.glb', 'y': round(-z0, 3), 'source': os.path.basename(MODEL), 'road': ROADS}})
json.dump(J, open(JPATH, 'w'), separators=(',', ':'))
print(f'WROTE {JPATH}: {N} pts, lap {L:.0f} m, width median {np.median(W):.1f} m, height range {Q[:, 2].max() - z0:.1f} m')
