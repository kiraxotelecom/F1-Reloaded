# F1 Reloaded - car liveries, step 1: position / normal / material maps of a car's painted surfaces in texture space (cached as npz).
# blender -b -P tools/car_livery/maps.py -- <model> <cache dir> [lod]   (lod: only the distant model)      (reads assets/cars/<model>_hi.glb and <model>.glb)
import bpy, numpy as np, sys
from mathutils.bvhtree import BVHTree
model, OUT = sys.argv[sys.argv.index('--') + 1:][:2]


def tris(path, want=None):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=path); R = []
    for o in bpy.data.objects:
        if o.type != 'MESH': continue
        me = o.data; me.calc_loop_triangles(); mw = np.array(o.matrix_world); uv = me.uv_layers[0].data; cn = me.corner_normals
        for t in me.loop_triangles:
            m = me.materials[t.material_index].name
            p = [mw[:3, :3] @ np.array(me.vertices[i].co) + mw[:3, 3] for i in t.vertices]
            R.append((o.name, m, p, [mw[:3, :3] @ np.array(cn[l].vector) for l in t.loops], [tuple(uv[l].uv) for l in t.loops]))
    return R


def raster(T, N):
    P = np.zeros((N, N, 3), np.float32); Q = np.zeros((N, N, 3), np.float32); M = np.zeros((N, N), bool); X2 = np.zeros((N, N), bool)      # X2: used by two different places on the car
    for _, _, p, n, uv in T:
        a = np.array(uv) % 1.0001 * N - .5; x0, y0 = np.maximum(np.floor(a.min(0) - 1), 0).astype(int); x1, y1 = np.minimum(np.ceil(a.max(0) + 1), N - 1).astype(int)
        if x1 < x0 or y1 < y0: continue
        d = (a[1, 0] - a[0, 0]) * (a[2, 1] - a[0, 1]) - (a[2, 0] - a[0, 0]) * (a[1, 1] - a[0, 1])
        if abs(d) < 1e-9: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); b = ((X - a[0, 0]) * (a[2, 1] - a[0, 1]) - (a[2, 0] - a[0, 0]) * (Y - a[0, 1])) / d; c = ((a[1, 0] - a[0, 0]) * (Y - a[0, 1]) - (X - a[0, 0]) * (a[1, 1] - a[0, 1])) / d
        e = .9 / max(1, abs(d) ** .5); k = (b >= -e) & (c >= -e) & (b + c <= 1 + e); w = np.stack([1 - b - c, b, c], -1)[k]; iy, ix = Y[k], X[k]; X2[iy, ix] |= M[iy, ix] & (np.linalg.norm(P[iy, ix] - w @ np.array(p), axis=-1) > .06); P[iy, ix] = w @ np.array(p); Q[iy, ix] = w @ np.array(n); M[iy, ix] = True
    return P, Q, M, X2


def grow(P, Q, M, r=6):      # bleed past the island edges so mip levels don't pick up the background
    for _ in range(r):
        for ax, s in ((0, 1), (0, -1), (1, 1), (1, -1)):
            m = np.roll(M, s, ax) & ~M; P[m] = np.roll(P, s, ax)[m]; Q[m] = np.roll(Q, s, ax)[m]; M = M | m
    return P, Q, M


hi = tris(f'assets/cars/{model}_hi.glb'); paint = [t for t in hi if 'paint' in t[1]]
sw = lambda t: np.ptp(np.array(t[4]), 0).max() < .002          # faces that only use a flat colour swatch
if 'lod' not in sys.argv:
    P, Q, M, X2 = raster([t for t in paint if not sw(t)], 2048); P, Q, M = grow(P, Q, M); np.savez(f'{OUT}/{model}_hi.npz', P=P, N=Q, M=M, X=X2)
    A = np.concatenate([t[2] for t in paint]); print('shared', round(X2.mean(), 3)); print('paint tris', len(paint), 'swatch', sum(map(sw, paint)), A.min(0).round(2), A.max(0).round(2))
    for n in sorted({t[0] for t in paint}): a = np.concatenate([t[2] for t in paint if t[0] == n]); print(n, a.min(0).round(2), a.max(0).round(2))
def bvh(T): return BVHTree.FromPolygons([tuple(q) for t in T for q in t[2]], [(3 * i, 3 * i + 1, 3 * i + 2) for i in range(len(T))])
isp = lambda t: 'paint' in t[1] or 'number' in t[1] or (t[1].endswith('_decals') and 'sw' not in t[1])
bp, bo = bvh([t for t in hi if isp(t)]), bvh([t for t in hi if not isp(t)])
lo = tris(f'assets/cars/{model}.glb'); im = next(i for i in bpy.data.images if i.size[0] > 200); N = im.size[0]; rgb = np.array(im.pixels[:], np.float32).reshape(N, N, 4)[..., :3]
P, Q, M, X2 = raster(lo, N); h = N // 2; k = np.zeros((h, h), np.float32); ys, xs = np.nonzero(M[::2, ::2])      # mask at half size: quick, and smoother
for y, x in zip(ys, xs):      # paint wins over the carbon right under it (the distant model is up to 2 cm off the detailed one)
    c = P[y * 2, x * 2].tolist(); a = bp.find_nearest(c, .05)[3]
    if a is not None: b = bo.find_nearest(c, .05)[3]; k[y, x] = a < .008 or b is None or a < b + .012
w = M[::2, ::2].astype(np.float32); f = lambda a: sum(np.roll(a, (i, j), (0, 1)) for i in range(-2, 3) for j in range(-2, 3))
K = ((f(k) / np.maximum(f(w), 1)) > .5).repeat(2, 0).repeat(2, 1) & M
P, Q, K2 = grow(P, Q, M.copy(), 3); np.savez(f'{OUT}/{model}_lod.npz', P=P, N=Q, M=K, rgb=rgb); print('lod atlas', N, 'painted', round(K.mean(), 3), 'covered', round(M.mean(), 3))
