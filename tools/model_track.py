"""Build a track's physics data (centreline, widths, heights) from a 3D circuit model's own road mesh.

  Blender -b --factory-startup --python tools/model_track.py -- <model.glb> <track id> [<road object[,more]> | -] [debug.png]
(road objects, centre mode and ignored materials default to tools/model_tracks.json)

The road object's texture runs across the road (u = 0 left edge, 1 right edge) and along it (v), so every
cross-section row has a left and a right edge vertex with the same v. Their midpoint is the road centre.
Rows are chained into one lap (start = the row nearest the old data's start line, heading = its direction),
resampled to ~5 m, and written to src/track/data/<id>.json in game coordinates (x = X, z = -Y, y = Z - z0),
which is exactly where three.js puts the unmodified glTF, so the model needs no transform (only y offset).
"""
import bpy, sys, os, json, math, numpy as np
from collections import defaultdict

args = sys.argv[sys.argv.index('--') + 1:]
MODEL, TID = args[0], args[1]
DEBUG = args[3] if len(args) > 3 else None
ROADS = args[2].split(',') if len(args) > 2 and args[2] != '-' else None
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
JPATH = os.path.join(ROOT, 'src', 'track', 'data', TID + '.json')
# per-track settings (tools/model_tracks.json): materials the ground scan ignores = scan_ignore (haze, rubber decals a few
# mm over the asphalt whose colour reads as kerb/grass) + everything model_prep.mjs drops from the game model
CFG = json.load(open(os.path.join(ROOT, 'tools', 'model_tracks.json'))).get(TID, {})
HIDDEN = set(CFG.get('scan_ignore', [])) | set(CFG.get('prep', {}).get('drop', []))
if CFG.get('centre') == 'mesh': os.environ.setdefault('CENTRE', 'mesh')

ROADS = ROADS or CFG['roads']
# road entries: object names, or 'mat:<material>' for models that are one big mesh (COTA)
ROAD_MATS = {r[4:] for r in ROADS if r.startswith('mat:')}; ROAD_OBJS = {r for r in ROADS if not r.startswith('mat:')}
def is_road(ob, mat): return ob.name in ROAD_OBJS or (mat is not None and mat.name in ROAD_MATS)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=MODEL)

if CFG.get('scale'):   # model built at the wrong size (model_tracks.json 'scale'): scale the whole scene about the origin
    import mathutils as _mu
    for _ob in bpy.context.scene.objects:
        if _ob.parent is None: _ob.matrix_world = _mu.Matrix.Scale(CFG['scale'], 4) @ _ob.matrix_world
    bpy.context.view_layer.update()

# ---- rows: (centre xyz, width) from left/right edge vertices sharing a v value ----
rows = []
for name in [r for r in ROADS if r in bpy.data.objects]:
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
R = np.array(rows) if rows else np.zeros((0, 6)); print('rows', len(R))
J = json.load(open(JPATH))

# ---- CENTRE=mesh: for models whose road UVs tile (no left/right edge rows). Rasterise the road mesh from above,
# fit the surveyed centreline (old data: real shape, start line at index 0) onto it, then move every sample to the
# middle of the road across it. ----
def mesh_centreline():
    G = 0.5; meshes = []; ZMAX = CFG.get('road_max_z', 1e9)
    for ro in bpy.context.scene.objects:
        if ro.type != 'MESH': continue
        me = ro.data; mats = me.materials
        sel = [p for p in me.polygons if is_road(ro, mats[p.material_index] if mats and p.material_index < len(mats) else None)]
        if not sel: continue
        mw = ro.matrix_world; V = np.array([tuple(mw @ v.co) for v in me.vertices], np.float64)
        T = [(p.vertices[0], p.vertices[k], p.vertices[k + 1]) for p in sel for k in range(1, len(p.vertices) - 1)]
        meshes.append((V, T))
    allV = np.concatenate([v for v, _ in meshes]); lo = allV[:, :2].min(0) - 50; hi = allV[:, :2].max(0) + 50; lo0 = lo.copy()
    nx, ny = (np.ceil((hi - lo) / G)).astype(int)
    Z = np.full((ny, nx), np.nan, np.float32); Zlo = np.full((ny, nx), np.nan, np.float32)   # top and bottom road layer
    for V, T in meshes:
        for a, b, c in T:
            P = V[[a, b, c]]; x0, y0 = np.floor((P[:, :2].min(0) - lo) / G).astype(int); x1, y1 = np.ceil((P[:, :2].max(0) - lo) / G).astype(int)
            if x1 - x0 > 2000 or y1 - y0 > 2000: continue
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); px = lo[0] + (gx + 0.5) * G; py = lo[1] + (gy + 0.5) * G
            (ax, ay, az), (bx, by, bz), (cx, cy, cz) = P
            nrm_ = np.cross(P[1] - P[0], P[2] - P[0]); ln_ = np.linalg.norm(nrm_)
            if ln_ < 1e-9 or abs(nrm_[2]) / ln_ < 0.94: continue   # steeper than 20°: banked oval / walls, not an F1 road
            if P[:, 2].max() > ZMAX: continue                           # model_tracks.json road_max_z: e.g. a bridge deck in a road object
            d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
            if abs(d) < 1e-9: continue
            l1 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / d; l2 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / d; l3 = 1 - l1 - l2
            m = (l1 >= -1e-6) & (l2 >= -1e-6) & (l3 >= -1e-6) & (gx < nx) & (gy < ny) & (gx >= 0) & (gy >= 0)
            if not m.any(): continue
            zz = (l1 * az + l2 * bz + l3 * cz)[m]; yy, xx = gy[m], gx[m]; cur = Z[yy, xx]
            Z[yy, xx] = np.where(np.isnan(cur) | (zz > cur), zz, cur); cl = Zlo[yy, xx]; Zlo[yy, xx] = np.where(np.isnan(cl) | (zz < cl), zz, cl)
    occ = ~np.isnan(Z); print('road raster %.1f ha' % (occ.sum() * G * G / 1e4))
    def on(px, py):
        ix = np.floor((px - lo[0]) / G).astype(int); iy = np.floor((py - lo[1]) / G).astype(int)
        ok = (ix >= 0) & (iy >= 0) & (ix < nx) & (iy < ny); r = np.zeros(px.shape, bool); r[ok] = occ[iy[ok], ix[ok]]; return r
    ref = np.array(J['pts'], np.float64); ref[:, 1] *= -1                   # game (x, z) -> model (X, Y)
    rc = ref - ref.mean(0)
    # coarse search: mirror, scale, rotation, translation; score = share of points on the road (2 m cells)
    C2 = 2.0; ox, oy = (np.ceil((hi - lo) / C2)).astype(int)
    occ2 = np.zeros((oy + 1, ox + 1), bool); iy, ix = np.nonzero(occ); occ2[(iy * G / C2).astype(int), (ix * G / C2).astype(int)] = True
    oc = np.array([ix.mean(), iy.mean()]) * G + lo
    # FIT_RANGE: shift search (m) around the road's centroid; FIT_ROT='a,b': rotations to try (deg); both from model_tracks.json 'fit'
    FIT = CFG.get('fit', {}); TR = int(os.environ.get('FIT_RANGE', FIT.get('range', 160))); TS = 8 if TR <= 200 else 16
    ROT = [int(v) for v in str(os.environ.get('FIT_ROT', FIT.get('rot', '0,358'))).split(',')]
    MIRS = (1, -1) if not (os.environ.get('NO_MIRROR') or FIT.get('no_mirror')) else (1,)
    if TS > 8:   # coarse steps: widen the road so a sample between steps still lands on it
        for _ in range(int(TS / 2 / C2)):
            o = occ2.copy(); o[1:] |= occ2[:-1]; o[:-1] |= occ2[1:]; o[:, 1:] |= occ2[:, :-1]; o[:, :-1] |= occ2[:, 1:]; occ2 = o
    sub = rc[::4]; best = (-1,)
    for mir in MIRS:
        for sc in (0.96, 0.98, 1.0, 1.02, 1.04):
            for deg in range(ROT[0], ROT[1] + 1, 2):
                a = math.radians(deg); ca, sa = math.cos(a), math.sin(a)
                q = np.stack([(sub[:, 0] * mir) * ca - sub[:, 1] * sa, (sub[:, 0] * mir) * sa + sub[:, 1] * ca], 1) * sc + oc
                for dx in range(-TR, TR + 1, TS):
                    qx = ((q[:, 0] + dx - lo[0]) / C2).astype(int); okx = (qx >= 0) & (qx <= ox)
                    for dy in range(-TR, TR + 1, TS):
                        qy = ((q[:, 1] + dy - lo[1]) / C2).astype(int); ok = okx & (qy >= 0) & (qy <= oy)
                        s = int(occ2[qy[ok], qx[ok]].sum())
                        if s > best[0]: best = (s, mir, sc, deg, dx, dy)
    s, mir, sc, deg, dx, dy = best; print('coarse fit', round(s / len(sub), 3), 'mirror', mir, 'scale', sc, 'rot', deg, 'shift', dx, dy)
    if mir < 0: print('WARNING: the model is mirrored relative to the survey')
    a = math.radians(deg); ca, sa = math.cos(a), math.sin(a)
    Q = np.stack([(rc[:, 0] * mir) * ca - rc[:, 1] * sa, (rc[:, 0] * mir) * sa + rc[:, 1] * ca], 1) * sc + oc + [dx, dy]
    def resample(Q, step=5.0):
        seg = np.linalg.norm(np.roll(Q, -1, 0) - Q, axis=1); cum = np.concatenate([[0], np.cumsum(seg)]); L = cum[-1]; N = int(round(L / step)); ss = np.arange(N) * L / N
        idx = np.clip(np.searchsorted(cum, ss, side='right') - 1, 0, len(Q) - 1); t = (ss - cum[idx]) / np.maximum(seg[idx], 1e-6)
        return Q[idx] + (Q[(idx + 1) % len(Q)] - Q[idx]) * t[:, None]
    offs = np.arange(-40, 40.01, 0.25); c0 = len(offs) // 2
    def runs(Q, reach=8):
        d = np.roll(Q, -1, 0) - np.roll(Q, 1, 0); d /= np.linalg.norm(d, axis=1, keepdims=True); n = np.stack([d[:, 1], -d[:, 0]], 1)
        M = on(Q[:, :1] + n[:, :1] * offs, Q[:, 1:] + n[:, 1:] * offs); mid = np.zeros(len(Q)); wid = np.zeros(len(Q)); hit = np.zeros(len(Q), bool)
        for i in range(len(Q)):
            m = M[i]
            if not m.any(): continue
            k = c0
            if not m[c0]:
                cand = np.nonzero(m)[0]; k = cand[np.argmin(np.abs(cand - c0))]
                if abs(k - c0) * 0.25 > reach: continue
            k0 = k1 = k
            while k0 > 0 and (m[k0 - 1] or (k0 > 1 and m[k0 - 2])): k0 -= 1      # 1-cell holes bridged
            while k1 < len(offs) - 1 and (m[k1 + 1] or (k1 < len(offs) - 2 and m[k1 + 2])): k1 += 1
            mid[i] = (offs[k0] + offs[k1]) / 2; wid[i] = offs[k1] - offs[k0] + 0.25; hit[i] = True
        return n, mid, wid, hit
    WMAX = float(os.environ.get('WMAX', 22))
    for it in range(8):
        Q = resample(Q, 5.0); n, mid, wid, hit = runs(Q, 30 if it < 2 else 8)
        ok = hit & (wid > 6) & (wid < WMAX)          # wider = run-off / pit lane joined on: no correspondence there
        tgt = Q + n * mid[:, None]
        A, B = Q[ok], tgt[ok]; ma, mb = A.mean(0), B.mean(0); H = (A - ma).T @ (B - mb); U, S_, Vt = np.linalg.svd(H)
        Rm = (U @ Vt).T
        if np.linalg.det(Rm) < 0: Vt[-1] *= -1; Rm = (U @ Vt).T
        s_ = S_.sum() / ((A - ma) ** 2).sum(); Q = (Q - ma) @ Rm.T * s_ + mb
        print('fit iter', it, 'on-road', round(ok.mean(), 3), 'mean |mid| %.2f' % np.abs(mid[ok]).mean(), 'scale %.4f' % s_)
    # local re-centring: per-sample lateral shift to the road middle (smoothed; interpolated where the width is unclear)
    for it in range(4):
        n, mid, wid, hit = runs(Q); ok = hit & (wid > 6) & (wid < WMAX)
        idx = np.arange(len(Q)); sh = np.interp(idx, idx[ok], np.clip(mid[ok], -6, 6), period=len(Q))
        for _ in range(3): sh = (np.roll(sh, 1) + 2 * sh + np.roll(sh, -1)) / 4
        Q = Q + n * sh[:, None]
        Q = (np.roll(Q, 1, 0) + 2 * Q + np.roll(Q, -1, 0)) / 4
        Q = resample(Q, 5.0)
    # snake: where the model's layout differs from the survey (e.g. an older chicane), walk off-road samples onto the
    # nearest road (up to 25 m across) in small steps, smoothing as they go, until the whole lap lies on the road
    for it in range(60):
        n, mid, wid, hit = runs(Q, 25); good = hit & (wid > 6) & (wid < WMAX)
        off = ~on(Q[:, 0], Q[:, 1])            # only samples off the road move (on-road ones may sit under a crossing road)
        if not off.any(): break
        sh = np.where(good & off, np.clip(mid, -2, 2), 0.0)
        for _ in range(2): sh = (np.roll(sh, 1) + 2 * sh + np.roll(sh, -1)) / 4
        Q = Q + n * sh[:, None]; Q = (np.roll(Q, 1, 0) + 2 * Q + np.roll(Q, -1, 0)) / 4; Q = resample(Q, 5.0)
    print('snake: %d iterations, %d samples still off the road' % (it + 1, int((~on(Q[:, 0], Q[:, 1])).sum())))
    for it in range(3):   # centre again where the snake moved things
        n, mid, wid, hit = runs(Q); ok = hit & (wid > 6) & (wid < WMAX)
        idx = np.arange(len(Q)); sh = np.interp(idx, idx[ok], np.clip(mid[ok], -3, 3), period=len(Q))
        for _ in range(3): sh = (np.roll(sh, 1) + 2 * sh + np.roll(sh, -1)) / 4
        Q = resample(Q + n * sh[:, None], 5.0)
    # where the road is too wide to tell its middle (grid + pit lane side by side), straighten the line instead of
    # leaving the wiggles of the reference: unclear samples relax toward their neighbours
    n, mid, wid, hit = runs(Q); unclear = ~(hit & (wid > 6) & (wid < WMAX))
    dq = np.roll(Q, -5, 0) - np.roll(Q, 5, 0); hd = np.arctan2(dq[:, 1], dq[:, 0]); bend = np.abs((np.roll(hd, -5) - np.roll(hd, 5) + np.pi) % (2 * np.pi) - np.pi)
    unclear &= bend < math.radians(12)   # straights only: wide paved run-off in a corner must not be cut across
    soft = unclear | np.roll(unclear, 1) | np.roll(unclear, -1) | np.roll(unclear, 2) | np.roll(unclear, -2)
    for _ in range(80): Q = np.where(soft[:, None], (np.roll(Q, 1, 0) + np.roll(Q, -1, 0)) / 2, Q)
    Q = resample(Q, 5.0)
    n, mid, wid, hit = runs(Q); ok = hit & (wid > 6) & (wid < WMAX); idx = np.arange(len(Q))
    print('final: on road %.3f, mean |mid| %.2f m, max |mid| %.1f, width median %.1f, unclear samples %d' % (ok.mean(), np.abs(mid[ok]).mean(), np.abs(mid[ok]).max(), np.median(wid[ok]), (~ok).sum()))
    W = np.interp(idx, idx[ok], wid[ok], period=len(Q)); W = np.minimum(W, 18)
    # height along the lap: where roads cross (Monza's oval over the GP track) take the layer that continues from the
    # previous sample, starting where there is only one layer
    ix = ((Q[:, 0] - lo[0]) / G).astype(int); iy = ((Q[:, 1] - lo[1]) / G).astype(int); zt = np.full(len(Q), np.nan); zb = zt.copy()
    for i in range(len(Q)):
        w1 = Z[max(0, iy[i] - 4):iy[i] + 5, max(0, ix[i] - 4):ix[i] + 5]; w2 = Zlo[max(0, iy[i] - 4):iy[i] + 5, max(0, ix[i] - 4):ix[i] + 5]
        if np.isfinite(w1).any(): zt[i] = np.nanmedian(w1); zb[i] = np.nanmedian(w2)
    good = np.isfinite(zt); zt = np.interp(idx, idx[good], zt[good], period=len(Q)); zb = np.interp(idx, idx[good], zb[good], period=len(Q))
    single = np.abs(zt - zb) < 0.5; k0 = int(np.argmax(single)); zz = zt.copy(); prev = zt[k0]; crossed = 0
    for j in range(len(Q)):
        i = (k0 + j) % len(Q)
        zz[i] = zt[i] if abs(zt[i] - prev) <= abs(zb[i] - prev) else zb[i]; crossed += zz[i] != zt[i]; prev = zz[i]
    print('samples on the lower of two road layers (under a bridge):', int(crossed))
    # a crossing road with no road mesh under it (only the deck above is road): heights far off the running median
    # (±150 m) along the lap are bridges; interpolate under them
    med = np.array([np.median(np.take(zz, range(i - 30, i + 31), mode='wrap')) for i in range(len(Q))])
    # only stretches that start/end with a jump (> 1.2 m between 5 m samples: a deck edge, not a hill) count
    high = (zz - med) > 1.5; jump = np.abs(zz - np.roll(zz, 1)) > 1.2; bad = np.zeros(len(Q), bool); Nq = len(Q); i = 0
    while i < Nq:
        if high[i] and not high[i - 1]:
            j = i
            while high[(j + 1) % Nq] and j - i < Nq: j += 1
            if jump[i] or jump[(j + 1) % Nq]:
                for k in range(i, j + 1): bad[k % Nq] = True
            i = j + 1
        else: i += 1
    good = ~bad
    print('height spikes removed (bridges over the lap):', int((~good).sum()))
    global BRIDGE_XY; BRIDGE_XY = Q[~good].copy()
    zz = np.interp(idx, idx[good], zz[good], period=len(Q))
    if DEBUG:
        if os.environ.get('ZOOM'): zx, zy, zr = map(float, os.environ['ZOOM'].split(',')); lo = np.array([zx - zr, zy - zr]); hi = np.array([zx + zr, zy + zr])
        S = 2048; sc_ = (S - 1) / (hi - lo).max(); img = np.zeros((S, S, 4), np.float32); img[..., 3] = 1
        yy, xx = np.nonzero(occ); gx_, gy_ = lo0[0] + xx * G, lo0[1] + yy * G; px = ((gx_ - lo[0]) * sc_).astype(int); py = ((hi[1] - gy_) * sc_).astype(int)
        k = (px >= 0) & (px < S) & (py >= 0) & (py < S); img[py[k], px[k]] = (0.4, 0.4, 0.4, 1)
        for i, p in enumerate(Q):
            x, y = int((p[0] - lo[0]) * sc_), int((hi[1] - p[1]) * sc_)
            if 2 <= x < S - 2 and 2 <= y < S - 2: img[y - 1:y + 2, x - 1:x + 2] = (1, 0.1, 0.1, 1) if ok[i] else (1, 1, 0, 1)
        x, y = int((Q[0, 0] - lo[0]) * sc_), int((hi[1] - Q[0, 1]) * sc_); img[max(0, y - 6):y + 7, max(0, x - 6):x + 7] = (0.2, 0.5, 1, 1)
        im = bpy.data.images.new('dbg', S, S); im.pixels[:] = img[::-1].ravel(); im.filepath_raw = DEBUG; im.file_format = 'PNG'; im.save()
        if os.environ.get('PLOT_ONLY'): sys.exit(0)
    return np.column_stack([Q, zz, W])

MESH_MODE = os.environ.get('CENTRE') == 'mesh'
BRIDGE_XY = np.zeros((0, 2))
if MESH_MODE: C_mesh = mesh_centreline()

if MESH_MODE:
    C = C_mesh
else:
    # ---- chain rows into a loop (any start), bridging straight gaps (e.g. a main straight built as another mesh) ----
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
BANKS = 'g' if CFG.get('street') else 'gs'   # street circuits: no gravel banks, a beige step is a concrete block
# material names say more than texture colours where the model has them (game-style models: kerb_new, sand, GRASS...)
NAME_KIND = [('groove', None), ('tree', 'g'), ('bush', 'g'), ('hedge', 'g'), ('kerb', 'k'), ('curb', 'k'), ('rumble', 'k'), ('sausage', 'k'), ('asph', 'a'), ('gravel', 's'), ('grv', 's'), ('sand', 's'),
             ('grass', 'g'), ('carpet', 'g'), ('turf', 'g'), ('tarmac', 'a'), ('road', 'a'), ('line', 'a'), ('pit', 'a')]
for _m in KIND:
    for key, k in NAME_KIND:
        if key in _m.lower():
            if k: KIND[_m] = k
            break; print("KINDS", sorted(KIND.items()))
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
            out.append((loc.z, KIND.get(mat_.name if mat_ else '', 'a'), is_road(ob, mat_)))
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
                if k > 2 and not road and ((z - prev > 0.45 and kind not in BANKS) or z - prev > 1.2 or (CFG.get('drops_are_walls') and prev - z > 1.2)): wall = True; H[i, cell] = prev; TY[i, cell] = 'w'; continue   # step onto a barrier-type surface, or steeper than a bank (>1.2 m per 2 m) = wall; grass/sand banks are followed
                H[i, cell] = z; TY[i, cell] = 'r' if road else kind; prev = z
    return H, TY
H, TY = scan(Q)
# second pass: move the centreline to the middle of the road surface (road mesh + kerbs) where it drifted
# (e.g. a straight bridged across a gap in the road mesh), then scan again
c = NL // 2; shift = np.zeros(N); RV = right_vecs(Q)
# only where the road mesh had no rows (bridged gaps); elsewhere the row midpoints are already exact
from mathutils import kdtree as _kd
_t = _kd.KDTree(max(1, len(R)))
for _k in range(len(R)): _t.insert((R[_k, 0], R[_k, 1], 0), _k)
_t.balance()
far = np.zeros(N) if MESH_MODE else np.array([_t.find((Q[i, 0], Q[i, 1], 0))[2] > 2.5 for i in range(N)], float)   # mesh mode: already centred on the road mesh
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
if far.any(): H, TY = scan(Q)
TY[TY == 'r'] = 'a'
# lone spikes (posts, signs, marker boards standing in the grass): a cell far above its neighbours across and along
nsp = 0
for i in range(N):
    for k in range(1, NL - 1):
        if TY[i, k] == 'w': continue
        a, b = H[i, k - 1], H[i, k + 1]; p_, q_ = H[(i - 1) % N, k], H[(i + 1) % N, k]
        if H[i, k] - max(a, b) > 0.25 and H[i, k] - max(p_, q_) > 0.25: H[i, k] = (a + b) / 2; nsp += 1
print('lone spikes flattened:', nsp)
# under a bridge with no road mesh (Monza's GP track under the oval): flat asphalt at the centreline height, as wide as
# the road either side (MODEL_PAVE in track.js draws the road there)
if MESH_MODE and len(BRIDGE_XY):
    from mathutils import kdtree as _kd2
    _tb = _kd2.KDTree(len(BRIDGE_XY))
    for _k, (bx, by) in enumerate(BRIDGE_XY): _tb.insert((bx, by, 0), _k)
    _tb.balance(); nb = 0
    for i in range(N):
        if _tb.find((Q[i, 0], Q[i, 1], 0))[2] > 6: continue
        hw = 6.0; nb += 1
        for k in range(NL):
            if abs(OFF0 + k * STEP_L) <= hw: H[i, k] = Q[i, 2]; TY[i, k] = 'a'
    print('flattened %d samples under bridges' % nb)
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
        if m is not None and m.name in HIDDEN: rej['alpha'] += 1; continue      # not in the game model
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
if MESH_MODE and len(BRIDGE_XY):   # banks/abutments standing across the road under a bridge are not walls (the road runs through)
    RVb = right_vecs(Q); before = len(segs); keep = set()
    for sg in segs:
        mx, my = (sg[0][0] + sg[1][0]) / 2, -(sg[0][1] + sg[1][1]) / 2
        if _tb.find((mx, my, 0))[2] < 12:
            co, i, dd = kd.find((mx, my, 0)); lat = (mx - Q[i, 0]) * RVb[i, 0] + (my - Q[i, 1]) * RVb[i, 1]
            if abs(lat) < 6.5: continue
        keep.add(sg)
    segs = keep; print('walls dropped under bridges:', before - len(segs))
walls = [v for (p0, p1, zb, zt) in segs for v in (p0[0], p0[1], p1[0], p1[1], round(zb - z0, 1), round(zt - z0, 1))]
print('barrier segments', len(segs), 'rejected', rej)
J.update({'pts': [[round(float(x), 2), round(float(-y), 2)] for x, y in Q[:, :2]],
          'wl': [round(float(w / 2), 2) for w in W], 'wr': [round(float(w / 2), 2) for w in W],
          'elev': [round(float(z - z0), 2) for z in Q[:, 2]], 'length': round(float(L)), 'step': round(float(L / N), 3),
          'measured': True, 'prof': prof, 'walls': walls, 'model': {'file': TID + '.glb', 'y': round(-z0, 3), 'source': os.path.basename(MODEL), 'road': ROADS}})
json.dump(J, open(JPATH, 'w'), separators=(',', ':'))
print(f'WROTE {JPATH}: {N} pts, lap {L:.0f} m, width median {np.median(W):.1f} m, height range {Q[:, 2].max() - z0:.1f} m')
