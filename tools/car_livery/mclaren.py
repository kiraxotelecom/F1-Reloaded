# F1 Reloaded - McLaren livery on the Cadillac model, painted by position from the MCL40 side and overhead pictures (run maps.py -- cadillac <cache dir> first).
# blender -b -P tools/car_livery/mclaren.py -- cadillac <cache dir> <marks dir> <out dir>   -> mclaren_hi.webp (body), mclaren_lod.webp, mclaren_parts.glb + mclaren_parts.webp
# (parts: rear wing, engine cover fin and barge boards; the base car has them as plain colour or bare carbon, so they get their own texture)
# Car space: nose = -y, his left = +x, up = +z (metres).  Marks: mk_<name>.png, black or coloured on transparent.
import bpy, numpy as np, sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); exec(open(HERE + '/maps.py').read().split('\nhi = tris')[0]); CA = OUT
MK, OUT = sys.argv[sys.argv.index('--') + 3:][:2]
hexc = lambda h: np.float32([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
ORANGE, BLACK, TEAL, BLUE, WHITE, INK = map(hexc, ('#ff800a', '#191b1d', '#0b4f55', '#15178a', '#f4f5f6', '#141517'))
_mk = {}


def mark(n):
    if n not in _mk: i = bpy.data.images.load(f'{MK}/mk_{n}.png'); w, h = i.size; _mk[n] = np.array(i.pixels[:], np.float32).reshape(h, w, 4); _mk[n][..., :3] *= _mk[n][..., 3:]      # colour x alpha
    return _mk[n]


def small(n, w):      # the mark averaged down to about w texels wide, for clean edges
    a = mark(n); k = max(1, int(a.shape[1] / w)); h, q = a.shape[0] // k * k, a.shape[1] // k * k; return a if k < 2 else a[:h, :q].reshape(h // k, k, q // k, k, 4).mean((1, 3))


def sample(a, u, v):
    h, w = a.shape[:2]; x, y = np.clip(u * w - .5, 0, w - 1.001), np.clip(v * h - .5, 0, h - 1.001); i, j = x.astype(int), y.astype(int); f, g = (x - i)[..., None], (y - j)[..., None]
    r = (a[j, i] * (1 - f) + a[j, i + 1] * f) * (1 - g) + (a[j + 1, i] * (1 - f) + a[j + 1, i + 1] * f) * g
    return r * ((u > 0) & (u < 1) & (v > 0) & (v < 1))[..., None]


def poly(a, b, pts):      # signed distance to a convex outline, > 0 inside
    pts = np.array(pts, float); c = pts.mean(0); d = np.full(a.shape, 9., np.float32)
    for p, q in zip(pts, np.roll(pts, -1, 0)):
        n = np.array([-(q - p)[1], (q - p)[0]]); n /= np.hypot(*n); n *= np.sign((c - p) @ n); d = np.minimum(d, (a - p[0]) * n[0] + (b - p[1]) * n[1])
    return d


def mclaren(P, N, px, part=None):
    x, y, z = P[..., 0], P[..., 1], P[..., 2]; ax = np.abs(x); s = np.sign(x); nx, ny, nz = [N[..., i] / (np.linalg.norm(N, axis=-1) + 1e-6) for i in range(3)]
    C = np.ones(x.shape + (3,), np.float32) * ORANGE
    def put(c, d): m = np.clip(d / px + .5, 0, 1)[..., None]; C[...] = C * (1 - m) + c * m
    def only(d, k): return np.where(k, d, -9)
    def ink(n, u, v, c, k, w=.3):
        if px > .004: return      # too fine for the distant model
        t = sample(small(n, w / px), u, v); a = (t[..., 3] * k)[..., None]; C[...] = C * (1 - a) + (t[..., :3] / np.maximum(t[..., 3:], 1e-3) if c is None else c) * a
    asp = lambda n: mark(n).shape[1] / mark(n).shape[0]
    def side(n, cy, cz, w, c, k=True, tilt=0):      # tilt: the mark climbs this much per metre towards the back
        h = w / asp(n); a = y - cy; ink(n, .5 + s * a / w, .5 + (z - cz - tilt * a) / h, c, (np.abs(nx) > .3) & k, w)
    def top(n, cx, cy, w, c, k=True): h = w / asp(n); ink(n, .5 + (x - cx) / w, .5 + (y - cy) / h, c, (nz > .3) & k, w)      # reads upright from the front of the car
    if part == 'wing_rear':
        plate = np.abs(nx) > .6; put(BLACK, only(.655 - z, plate)); put(BLACK, np.where(~plate & (nz < -.1), 1, -9)); side('mara', 2.42, .87, .34, INK, plate & (nx * x > 0))
        ink('okx', .5 + x / .74, .5 + (y - 2.425) / (.74 / asp('okx')) * 1.15, INK, (nz > .3) & (y < 2.52) & (ax < .5)); return C
    if part == 'board': C[...] = BLACK; side('swoosh', -.44, .335, .20, ORANGE); return C
    wing = (y < -1.75) & ((ax > .19) | (z < .30)); body = ~wing
    # engine cover: slanted black band between the orange cockpit sides and the orange tail
    back, front = (z - .432) * 1.365 + .965 - y, y - (z - .612) * 1.33 - .43
    put(BLACK, only(np.minimum(back, front), y > .05))
    # sidepods: black, orange beside the cockpit, orange lip at the front and orange wedge low at the back
    lim = np.interp(y, [-.43, -.2, .3], [.29, .36, .445]); pod = (y > -.75) & (y < 1.6) & (z < .80)
    crease = np.interp(y, [-.2, .275, .794, 1.374], [.735, .69, .515, .245])
    put(BLACK, only(ax - lim, pod & (y < .62) & (front < .02))); flank = pod & (ax > .34) & (z < crease)
    put(BLACK, np.where(flank, 1, -9))
    lip = np.minimum(.04 + 1.02 * (z - .53) - y, z - (.525 - .3 * (y - .04))); put(ORANGE, only(np.minimum(lip, crease - .012 - z), flank & (ax > .42) & (nz < .55)))
    put(ORANGE, only(np.minimum(poly(y, z, [(1.30, .24), (.80, .475), (.60, .30)]), crease - .022 - z), flank))
    put(TEAL, only(poly(ax, y, [(.19, -.47), (.19, -.20), (.42, -.24), (.42, -.47)]), pod & (ax < lim) & (z > .6)))
    # air intake
    put(TEAL, only(np.minimum(z - .955, 1.08 - 1.1 * ax - y), y > .36)); put(BLACK, only(z - 1.075, (y > .3) & (y < .7) & (ax < .14)))
    # halo
    put(BLACK, np.where((y > -.80) & (y < .33) & (z > np.where(y > .05, .84, .815)) & (ax < .36), 1, -9)); put(BLACK, np.where((y > -.80) & (y < -.45) & (z > .748) & (ax < .045), 1, -9))
    put(BLACK, only(np.minimum(.25 - ax, .42 - y), (y > -.40) & (z > .74)))      # rim round the driver
    # cockpit sides: blue panel; nose: black tip with a pointed edge
    f = np.abs(nx) > .5; put(BLUE, only(poly(y, z, [(-.52, .655), (-1.03, .650), (-1.12, .575), (-.60, .575)]), f & body)); put(BLACK, only(-2.44 + .8 * ax - y, body))
    # front wing: orange outer panels on black
    put(BLACK, np.where(wing, 1, -9)); plate = wing & (ax > .60)
    put(ORANGE, only(poly(ax, y, [(.575, -2.10), (.575, -2.44), (.18, -2.56), (.18, -2.45)]), wing & ~plate & (nz > .1))); put(ORANGE, only(-1.93 - 1.14 * (.40 - z) - y, plate))
    # marks
    c = body & (y > 0)
    side('kira', 1.06, .865, .42, WHITE, c & (ax < .36) & (z > .60) & (back > .01) & (front > .01)); side('mara', .74, 1.005, .25, WHITE, c & (z > .957)); side('mind', 1.50, .635, .30, INK, c & (back < -.01))
    side('okx', .34, .555, .27, WHITE, flank, -.12); side('kvicon', .70, .43, .115, None, flank); side('shanix', -.095, .626, .135, INK, flank)
    side('mind', -.83, .613, .36, WHITE, f & body); side('kira', -.82, .688, .36, INK, f & body)
    n = body & (y < -1.4); top('okx', 0, -1.62, .17, INK, n); top('mind', 0, -1.78, .19, INK, n); top('kira', 0, -1.92, .17, INK, n); top('shanix', 0, -2.06, .145, INK, n); top('mara', 0, -2.20, .125, INK, n); top('swoosh', 0, -2.55, .065, ORANGE, n)
    k = wing & ~plate; r = .155
    for q in (-1, 1): a, b = x - q * .39, y + 2.40 + .18 * (.39 - np.abs(x)) * 1.6; ink('android', .5 + a / .30, .5 + b / (.30 / asp('android')), INK, k & (nz > .1))
    top('kvicon', .40, -2.06, .10, None, k); top('kvicon', -.40, -2.06, .10, None, k); side('kira', -2.27, .285, .26, INK, plate & (y < -2.05))
    return np.clip(C, 0, 1)


def fill(img, P, N, M, px, part=None): img = img.copy(); img[M] = mclaren(P[M], N[M], px, part); return img      # paint only the covered pixels


def webp(a, path):
    im = bpy.data.images.new('S', a.shape[1], a.shape[0]); im.pixels.foreach_set(np.concatenate([a, np.ones_like(a[..., :1])], -1).astype(np.float32).ravel()); r = bpy.context.scene.render.image_settings; r.file_format = 'WEBP'; r.quality = 92; r.color_mode = 'RGB'; bpy.context.scene.view_settings.view_transform = 'Standard'
    im.filepath_raw = path; im.file_format = 'WEBP'; im.save(); print(path, os.path.getsize(path) // 1024, 'KB')


def near():
    # body
    z = np.load(f'{CA}/{model}_hi.npz'); N = len(z['P']); bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'assets/cars/{model}_hi.glb')
    pm = next(m for m in bpy.data.materials if 'paint' in m.name); im = next(n for n in pm.node_tree.nodes if n.type == 'TEX_IMAGE').image; W = im.size[0]; old = np.array(im.pixels[:], np.float32).reshape(W, W, 4)[..., :3].repeat(N // W, 0).repeat(N // W, 1)
    a = fill(old, z['P'], z['N'], z['M'], .0022); X = z['X'] & z['M']; X[:270, :137] = X[N - 272:, :137] = True; a[X] = BLACK      # flat swatches shared by small parts
    old_f = old[N - 140:N, 1300:1692]; a[N - 140:N, 1300:1692] = old_f; a[N - 118:N - 45, 1300:1560] = (.04, .08, .19); a[N - 100:N - 80, 1425:1560] = (.93, .92, .95)
    webp(a, f'{OUT}/mclaren_hi.webp')


def parts():
    global FLAT; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'assets/cars/{model}_hi.glb')
    # parts
    sc = bpy.context.scene; G = []; sel = {'wing_rear': lambda o, m, c, n: o == 'wing_rear' and 'paint' in m, 'fin': lambda o, m, c, n: o == 'body' and m[:-1].endswith('carbon') and abs(c[0]) < .035 and .9 < c[1] < 1.95 and c[2] > .70 and abs(n[0]) > .5,
        'wing_front': lambda o, m, c, n: o == 'wing_front' and 'paint' in m,
        # the base car's panels in one flat colour
        'flat': lambda o, m, c, n: o == 'body' and 'paint' in m and FLAT and 1.07 > c[2] > .55 and -2 < c[1] < .75 and abs(c[0]) < .50,
    'board': lambda o, m, c, n: o == 'body' and m.endswith('carbon1') and abs(c[0]) > .60 and -.78 < c[1] < -.14 and .2 < c[2] < .47 and n[0] * c[0] > .75 * abs(c[0])}
    T = {}
    for o in bpy.data.objects:
        if o.type != 'MESH' or o.name not in ('body', 'wing_front', 'wing_rear'): continue
        me = o.data; me.calc_loop_triangles(); mw = np.array(o.matrix_world); cn = me.corner_normals; uvs = me.uv_layers[0].data; R = mw[:3, :3]
        for t in me.loop_triangles:
            m = me.materials[t.material_index].name; L = [np.array(me.vertices[i].co) for i in t.vertices]; p = [R @ l + mw[:3, 3] for l in L]; c = np.mean(p, 0); UV = np.array([uvs[l].uv[:] for l in t.loops]) % 1; FLAT = UV[:, 0].max() < .07 and (UV[:, 1].max() < .135 or UV[:, 1].min() > .865); g = np.cross(p[1] - p[0], p[2] - p[0]); g /= np.linalg.norm(g) + 1e-12
            for k, fn in sel.items():
                if fn(o.name, m, c, g): d = 0 if k == 'fin' else int(np.argmax(np.abs(g) * (1, .6, 1))); T.setdefault((k, d, bool(g[d] > 0), bool(c[0] > 0) if d == 0 else True), []).append((o.name, L, p, [np.array(cn[l].vector) for l in t.loops], [R @ np.array(cn[l].vector) for l in t.loops]))
    S = 2560; DENS = lambda k: 260 if k == 'flat' else 760; cx = cy = 6; row = 0; H = []; polys = {'body': [], 'wing_front': [], 'wing_rear': []}; CP = {}
    for key in sorted(T, key=lambda k: -DENS(k[0]) * np.ptp(np.array([p for t in T[k] for p in t[2]])[:, 2 if k[1] != 2 else 1])):
        dens = DENS(key[0])
        A = np.array([t[2] for t in T[key]]); d = key[1]; u, v = (A[..., 1], A[..., 2]) if d == 0 else (A[..., 0], A[..., 1 if d == 2 else 2]); w, h = np.ptp(u) * dens, np.ptp(v) * dens
        if cx + w + 6 > S: cx = 6; cy += row + 8; row = 0
        U = np.stack([(u - u.min()) * dens + cx, (v - v.min()) * dens + cy], -1) / S; cx += w + 8; row = max(row, h); print('cell', key, len(A), int(w), int(h), A.reshape(-1, 3).min(0).round(2), A.reshape(-1, 3).max(0).round(2)); assert cy + row < S
        CP.setdefault(key[0], []).extend((0, 0, t[2], t[4], list(q)) for t, q in zip(T[key], U)); [polys[t[0]].append((key[0], t[1], t[3], q)) for t, q in zip(T[key], U)]
    img = np.ones((S, S, 3), np.float32) * BLACK
    for k, L in CP.items(): P, Q, M, _ = raster(L, S); P, Q, M = grow(P, Q, M, 3); img = fill(img, P, Q, M, .0018, k if k in ('wing_rear', 'board') else None)
    webp(img, f'{OUT}/mclaren_parts.webp')
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    for on, L in polys.items():
        me = bpy.data.meshes.new('parts_' + on); V = [l + (0 if k.startswith('wing') else .0012) * n for k, ls, ns, _ in L for l, n in zip(ls, ns)]; me.from_pydata([tuple(q) for q in V], [], [(3 * i, 3 * i + 1, 3 * i + 2) for i in range(len(L))]); uv = me.uv_layers.new(name='UVMap'); uv.data.foreach_set('uv', np.array([q for *_, U in L for q in U], np.float32).ravel()); me.normals_split_custom_set([tuple(n) for _, _, ns, _ in L for n in ns]); sc.collection.objects.link(bpy.data.objects.new('parts_' + on, me))
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/mclaren_parts.glb', export_format='GLB', export_materials='NONE', export_animations=False); print('parts', os.path.getsize(f'{OUT}/mclaren_parts.glb') // 1024, 'KB')


def far():
    # distant model
    z = np.load(f'{CA}/{model}_lod.npz'); x_, y_, z_ = np.abs(z['P'][..., 0]), z['P'][..., 1], z['P'][..., 2]
    M = z['M'] | (z['rgb'].mean(-1) > .30) & ((np.abs(y_) < 1.15) | (x_ < .6)) & (z_ > .2) & (z_ < 1.05) & ((y_ < 2.05) | (x_ > .5)) | (x_ < .03) & (y_ > .9) & (y_ < 1.95) & (z_ > .70) | (y_ > 2.05) & (z_ > .62) & (x_ < .6)
    rw = (y_ > 2.05) & (z_ > .55); a = fill(z['rgb'], z['P'], z['N'], M & ~rw, .006); a = fill(a, z['P'], z['N'], M & rw, .006, 'wing_rear')
    st = [(0, '#2f6fd6'), (.3, '#2f7be0'), (.4, '#12a37a'), (.48, '#35b34a'), (.55, '#e8e21c'), (.63, '#ff8a1c'), (.7, '#e8322e'), (.78, '#8a4ec4'), (.84, '#2f6fd6'), (1, '#2f6fd6')]      # wheel rings, as team.rims in the game
    for cy, cz in ((-1.415, .361), (1.957, .355)):
        r = np.hypot(y_ - cy, z_ - cz); w = (x_ > .6) & (r > .115) & (r < .215) & (z['rgb'].mean(-1) > .30); t = (np.arctan2(z_ - cz, y_ - cy) / (2 * np.pi)) % 1; a[w] = np.stack([np.interp(t[w], [p for p, _ in st], [hexc(c)[i] for _, c in st]) for i in range(3)], -1)
    webp(a, f'{OUT}/mclaren_lod.webp')


for k, fn in (('near', near), ('parts', parts), ('far', far)):
    if k in sys.argv or not {'near', 'parts', 'far'} & set(sys.argv): fn()      # add near / parts / far to build only that
