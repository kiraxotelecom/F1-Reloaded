"""Make a reference centreline for a circuit with no surveyed data (Marina Bay): fit a known piece of it (e.g. the
OpenStreetMap pit straight, in metres east/north, in racing order) onto the model's road raster, then walk the road
from there all the way round. Writes src/track/data/<id>.json (pts in game coords, start line at index 0) for
tools/model_track.py (centre: mesh) to refine.

  Blender -b --factory-startup --python tools/trace_ref.py -- <model.glb> <track id> <piece.json> [debug.png]
piece.json (or '-': model_tracks.json 'piece', or its 'seed': [x, y, heading deg] in model coords): {"pts": [[east, north], ...] in racing order, "start": index of the start line in pts}
Road objects come from tools/model_tracks.json.
"""
import bpy, sys, os, json, math, numpy as np
args = sys.argv[sys.argv.index('--') + 1:]
MODEL, TID, PIECE = args[0], args[1], args[2]; DEBUG = args[3] if len(args) > 3 else None
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
CFG = json.load(open(os.path.join(ROOT, 'tools', 'model_tracks.json')))[TID]; ROADS = set(CFG['roads'])
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=MODEL)

if CFG.get('scale'):   # model built at the wrong size (model_tracks.json 'scale'): scale the whole scene about the origin
    import mathutils as _mu
    for _ob in bpy.context.scene.objects:
        if _ob.parent is None: _ob.matrix_world = _mu.Matrix.Scale(CFG['scale'], 4) @ _ob.matrix_world
    bpy.context.view_layer.update()

# road raster (top view, 0.5 m), small holes closed
G = 0.5; tris = []
for ob in bpy.context.scene.objects:
    if ob.type != 'MESH' or ob.name not in ROADS: continue
    mw = ob.matrix_world; V = np.array([tuple(mw @ v.co) for v in ob.data.vertices])
    for p in ob.data.polygons:
        for k in range(1, len(p.vertices) - 1): tris.append(V[[p.vertices[0], p.vertices[k], p.vertices[k + 1]], :2])
T = np.array(tris); lo = T.reshape(-1, 2).min(0) - 50; hi = T.reshape(-1, 2).max(0) + 50; nx, ny = np.ceil((hi - lo) / G).astype(int)
occ = np.zeros((ny, nx), bool)
for P in T:
    x0, y0 = np.floor((P.min(0) - lo) / G).astype(int); x1, y1 = np.ceil((P.max(0) - lo) / G).astype(int)
    gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); px = lo[0] + (gx + .5) * G; py = lo[1] + (gy + .5) * G
    (ax, ay), (bx, by), (cx, cy) = P; d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    if abs(d) < 1e-9: continue
    l1 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / d; l2 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / d
    m = (l1 >= -1e-6) & (l2 >= -1e-6) & (1 - l1 - l2 >= -1e-6); occ[gy[m], gx[m]] = True
for _ in range(2):   # close 1 m holes
    o = occ.copy(); o[1:] |= occ[:-1]; o[:-1] |= occ[1:]; o[:, 1:] |= occ[:, :-1]; o[:, :-1] |= occ[:, 1:]; occ = o
print('road raster %.1f ha' % (occ.sum() * G * G / 1e4))
for ax_, ay_, ar_ in CFG.get('avoid', []):   # [x, y, r]: spurs, links to other circuits, dead ends
    gy_, gx_ = np.ogrid[:ny, :nx]; occ &= (lo[0] + gx_ * G - ax_) ** 2 + (lo[1] + gy_ * G - ay_) ** 2 > ar_ ** 2
visited = np.zeros_like(occ)
def on(px, py, walk=False):
    ix = np.floor((px - lo[0]) / G).astype(int); iy = np.floor((py - lo[1]) / G).astype(int)
    ok = (ix >= 0) & (iy >= 0) & (ix < nx) & (iy < ny); r = np.zeros(np.shape(px), bool); r[ok] = occ[iy[ok], ix[ok]] & ~(visited[iy[ok], ix[ok]] if walk else False); return r
def visit(q, rad=9.0):
    k = int(rad / G); cx_, cy_ = int((q[0] - lo[0]) / G), int((q[1] - lo[1]) / G); visited[max(0, cy_ - k):cy_ + k + 1, max(0, cx_ - k):cx_ + k + 1] = True

if 'route' in CFG:   # hand-drawn route (model coords, racing order, start first): used as is, model_track.py snaps it to the road
    F = None; Qr = np.array(CFG['route'], float); p = Qr[0]; h = Qr[1] - Qr[0]; h /= np.linalg.norm(h)
elif 'seed' in CFG:   # no piece: start point + heading of travel on the start straight, read off a top-view plot
    sx_, sy_, hd = CFG['seed']; F = None; p = np.array([sx_, sy_], float); h = np.array([math.cos(math.radians(hd)), math.sin(math.radians(hd))])
else:
    # fit the piece: mirror, rotation, scale, shift over the whole raster (4 m cells, widened)
    pc = CFG['piece'] if PIECE == '-' else json.load(open(PIECE)); A = np.array(pc['pts'], float)
    seg = np.linalg.norm(np.diff(A, axis=0), axis=1); cum = np.concatenate([[0], np.cumsum(seg)])
    S5 = np.arange(0, cum[-1], 5.0); A5 = np.stack([np.interp(S5, cum, A[:, 0]), np.interp(S5, cum, A[:, 1])], 1); i_start = int(np.argmin(np.abs(S5 - cum[pc['start']])))
    C4 = 4.0; ox, oy = np.ceil((hi - lo) / C4).astype(int) + 1; occ4 = np.zeros((oy, ox), bool); iy, ix = np.nonzero(occ); occ4[(iy * G / C4).astype(int), (ix * G / C4).astype(int)] = True
    for _ in range(2): o = occ4.copy(); o[1:] |= occ4[:-1]; o[:-1] |= occ4[1:]; o[:, 1:] |= occ4[:, :-1]; o[:, :-1] |= occ4[:, 1:]; occ4 = o
    ac = A5 - A5.mean(0); sub = ac[::3]; best = (-1,)
    sx = np.arange(lo[0], hi[0], 12.0); sy = np.arange(lo[1], hi[1], 12.0)
    for mir in (1, -1):
        for sc in (0.97, 1.0, 1.03):
            for deg in range(0, 360, 2):
                a = math.radians(deg); q = np.stack([sub[:, 0] * mir * math.cos(a) - sub[:, 1] * math.sin(a), sub[:, 0] * mir * math.sin(a) + sub[:, 1] * math.cos(a)], 1) * sc
                X = ((q[None, None, :, 0] + sx[:, None, None] - lo[0]) / C4).astype(int); Y = ((q[None, None, :, 1] + sy[None, :, None] - lo[1]) / C4).astype(int)
                ok = (X >= 0) & (X < ox) & (Y >= 0) & (Y < oy); s = np.where(ok, occ4[np.clip(Y, 0, oy - 1), np.clip(X, 0, ox - 1)], False).sum(2)
                k = np.unravel_index(np.argmax(s), s.shape)
                if s[k] > best[0]: best = (int(s[k]), mir, sc, deg, sx[k[0]], sy[k[1]])
    n_, mir, sc, deg, tx, ty = best; print('piece fit %.2f mirror %d scale %.2f rot %d at %.0f,%.0f' % (n_ / len(sub), mir, sc, deg, tx, ty))
    a = math.radians(deg); F = np.stack([ac[:, 0] * mir * math.cos(a) - ac[:, 1] * math.sin(a), ac[:, 0] * mir * math.sin(a) + ac[:, 1] * math.cos(a)], 1) * sc + [tx, ty]

# walk the road from the start line: 5 m steps, the heading turns toward the direction with the longest run of road
# (smallest turn among the best), then the point slides to the road middle across
offs = np.arange(-20, 20.01, 0.5)
def centre(p, h):
    n = np.array([h[1], -h[0]]); m = on(p[0] + n[0] * offs, p[1] + n[1] * offs); c = len(offs) // 2
    if not m[c]:   # off the road: jump to the nearest road across (within 20 m)
        if not m.any(): return p
        k = np.nonzero(m)[0]; k = k[np.argmin(np.abs(k - c))]; return p + n * offs[k]
    k0 = k1 = c
    while k0 > 0 and m[k0 - 1]: k0 -= 1
    while k1 < len(m) - 1 and m[k1 + 1]: k1 += 1
    w = (k1 - k0) * 0.5
    return p + n * np.clip((offs[k0] + offs[k1]) / 2, -1.5, 1.5) if w < 25 else p
if F is not None: p = F[i_start].copy(); h = F[min(i_start + 2, len(F) - 1)] - F[i_start]; h /= np.linalg.norm(h)
p = centre(p, h)
path = [p.copy()]; travelled = 0; vias = [np.array(v, float) for v in CFG.get('via', [])]   # waypoints in order (model coords)
for step in range(0 if 'route' in CFG else 3000):
    while vias and np.linalg.norm(vias[0] - p) < 25: vias.pop(0)
    if vias and np.linalg.norm(vias[0] - p) < 80:   # near a waypoint: of the directions with open road ahead, take the one pointing most toward it
        tw = vias[0] - p; tw /= np.linalg.norm(tw); cands = []
        for dd in range(-90, 91, 3):
            a = math.radians(dd); hh = np.array([h[0] * math.cos(a) - h[1] * math.sin(a), h[0] * math.sin(a) + h[1] * math.cos(a)])
            r = np.arange(1, 13, 1.0)
            if on(p[0] + hh[0] * r, p[1] + hh[1] * r, walk=True).all(): cands.append((math.degrees(math.acos(np.clip(hh @ tw, -1, 1))) + 0.3 * abs(dd), dd, hh))
        if cands and travelled > 10:
            hh = min(cands, key=lambda c: c[0])[2]; h = h * 0.4 + hh * 0.6; h /= np.linalg.norm(h)
            p = centre(p + h * 5, h); path.append(p.copy()); travelled += 5
            if len(path) > 12: visit(path[-5])
            continue
    bestd = None
    for dd in sorted(range(-150, 151, 3), key=abs):   # wide: hairpins turn more than 60 deg per 5 m step
        a = math.radians(dd); hh = np.array([h[0] * math.cos(a) - h[1] * math.sin(a), h[0] * math.sin(a) + h[1] * math.cos(a)])
        r = np.arange(1, 21, 1.0); run = on(p[0] + hh[0] * r, p[1] + hh[1] * r, walk=True); L = int(np.argmin(run)) if not run.all() else 20
        if bestd is None or L > bestd[0] + 2: bestd = (L, hh)
        if L >= 20: break
    if bestd[0] < 6:   # boxed in by the visited mask (tight hairpin): look again on the plain road
        for dd in sorted(range(-150, 151, 3), key=abs):
            a = math.radians(dd); hh = np.array([h[0] * math.cos(a) - h[1] * math.sin(a), h[0] * math.sin(a) + h[1] * math.cos(a)])
            r = np.arange(1, 21, 1.0); run = on(p[0] + hh[0] * r, p[1] + hh[1] * r); L = int(np.argmin(run)) if not run.all() else 20
            if L > bestd[0] + 2 and abs(dd) <= 70: bestd = (L, hh)
    hh = bestd[1]; h = h * 0.4 + hh * 0.6; h /= np.linalg.norm(h)
    p = centre(p + h * 5, h); path.append(p.copy()); travelled += 5
    if len(path) > 12: visit(path[-5])   # never walk back over the path (hairpins), except onto the first metres (lap end)
    if travelled > 1500 and np.linalg.norm(p - path[0]) < 16: break
if 'route' in CFG:
    seg = np.linalg.norm(np.diff(np.vstack([Qr, Qr[:1]]), axis=0), axis=1); cum = np.concatenate([[0], np.cumsum(seg)]); S5 = np.arange(0, cum[-1], 5.0)
    Qc = np.vstack([Qr, Qr[:1]]); path = list(np.stack([np.interp(S5, cum, Qc[:, 0]), np.interp(S5, cum, Qc[:, 1])], 1)) + [None]; travelled = cum[-1]; p = path[0]
Q = np.array(path[:-1])
if 'route' not in CFG and len(Q) > 60: Q = Q[8:-8]   # walked laps come back beside the start on wide straights: drop 40 m each side of the seam so the join is a gentle lane change
print('walked %d m in %d steps, closing gap %.1f m' % (travelled, len(Q), np.linalg.norm(p - path[0])))
for _ in range(3): Q = (np.roll(Q, 1, 0) + 2 * Q + np.roll(Q, -1, 0)) / 4
if DEBUG:
    if os.environ.get('ZOOM'): zx, zy, zr = map(float, os.environ['ZOOM'].split(',')); lo0 = lo; lo = np.array([zx - zr, zy - zr]); hi = np.array([zx + zr, zy + zr])
    else: lo0 = lo
    S = 2048; s_ = (S - 1) / (hi - lo).max(); img = np.zeros((S, S, 4), np.float32); img[..., 3] = 1
    yy, xx = np.nonzero(occ[::2, ::2]); img[np.clip(((hi[1] - lo0[1] - yy * 2 * G) * s_).astype(int), 0, S - 1), np.clip(((lo0[0] - lo[0] + xx * 2 * G) * s_).astype(int), 0, S - 1)] = (.35, .35, .35, 1)
    for P_, c in ((Q, (1, .1, .1, 1)), (F if F is not None else Q[:0], (.2, 1, .2, 1))):
        for q in P_:
            x, y = int((q[0] - lo[0]) * s_), int((hi[1] - q[1]) * s_)
            if 2 <= x < S - 2 and 2 <= y < S - 2: img[y - 1:y + 2, x - 1:x + 2] = c
    x, y = int((Q[0, 0] - lo[0]) * s_), int((hi[1] - Q[0, 1]) * s_); img[y - 6:y + 7, x - 6:x + 7] = (.2, .5, 1, 1)
    im = bpy.data.images.new('d', S, S); im.pixels[:] = img[::-1].ravel(); im.filepath_raw = DEBUG; im.file_format = 'PNG'; im.save()
L = float(np.sum(np.linalg.norm(np.roll(Q, -1, 0) - Q, axis=1)))
out = {'id': TID, 'step': 5.0, 'length': round(L), 'pts': [[round(float(x), 2), round(float(-y), 2)] for x, y in Q],
       'wl': [6.0] * len(Q), 'wr': [6.0] * len(Q), 'elev': [0.0] * len(Q), 'traced': True}
json.dump(out, open(os.path.join(ROOT, 'src', 'track', 'data', TID + '.json'), 'w'), separators=(',', ':'))
print('WROTE reference', TID, len(Q), 'pts', round(L), 'm')
