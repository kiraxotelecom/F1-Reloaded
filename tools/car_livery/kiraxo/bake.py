# F1 Reloaded - Kiraxo liveries (car 17 dragon, car 2 butterflies) on the Cadillac model, painted by position from the decal sheets in tex/.
# run maps.py -- cadillac <cache dir> first;  blender -b -P tools/car_livery/kiraxo/bake.py -- cadillac <cache dir> <out dir> [preview]
# -> kiraxo_<kir|nak>_{hi,lod,parts}.webp and _parts.glb (both wings). Car space: nose = -y, +x = his left, +z up.
import bpy, numpy as np, sys, os
from mathutils import Vector
K = os.path.dirname(os.path.abspath(__file__)); exec(open(K + '/../maps.py').read().split('\nhi = tris')[0]); CA = OUT
argv = sys.argv[sys.argv.index('--') + 3:]; OUT = argv[0]; PREV = 'preview' in argv
hexc = lambda h: np.float32([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
_s = {}


def sheet(path, step):
    if (path, step) not in _s:
        i = bpy.data.images.load(f'{K}/{path}'); w, h = i.size; a = np.array(i.pixels[:], np.float32).reshape(h, w, 4); a[..., :3] *= a[..., 3:]
        if step > 1: a = a[:h // step * step, :w // step * step].reshape(h // step, step, w // step, step, 4).mean((1, 3))
        _s[path, step] = a
    return _s[path, step]


def layer(C, path, u, v, mask, px):
    a = sheet(path, max(1, int(px / .0017))); h, w = a.shape[:2]; x, y = np.clip(u * w - .5, 0, w - 1.001), np.clip(v * h - .5, 0, h - 1.001); i, j = x.astype(int), y.astype(int); f, g = (x - i)[..., None], (y - j)[..., None]
    r = (a[j, i] * (1 - f) + a[j, i + 1] * f) * (1 - g) + (a[j + 1, i] * (1 - f) + a[j + 1, i + 1] * f) * g
    r = r * (mask & (u > 0) & (u < 1) & (v > 0) & (v < 1))[..., None]
    return C * (1 - r[..., 3:]) + r[..., :3]


def ramp(t, stops): return np.stack([np.interp(t, [p for p, _ in stops], [hexc(c)[i] for _, c in stops]) for i in range(3)], -1).astype(np.float32)


def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def body17(x, y, z):      # violet nose, blue, teal, emerald sidepods, navy tail; blue halo and airbox. All blends are soft
    t = y + .30 * (z - .5)
    C = ramp(t, [(-2.8, '22107c'), (-2.1, '1c1a90'), (-1.55, '1636a6'), (-1.05, '0a62a4'), (-.6, '02808e'), (-.15, '00865e'), (.35, '007a48'), (.85, '065a4c'), (1.35, '07304a'), (1.9, '061436'), (2.8, '050d26')])
    k = ss(.60, .80, z) * ss(-1.15, -.55, y) * (1 - ss(.30 + .1 * ss(.70, .80, z), .42 + .18 * ss(.70, .80, z), np.abs(x)))
    C = C * (1 - k)[..., None] + ramp(y, [(-1.1, '1a3cac'), (-.4, '2230b4'), (.4, '1c30ac'), (.95, '10226e'), (1.6, '071440')]) * k[..., None]
    d = .9 * (1 - ss(.20, .36 + .14 * (1 - ss(-.35, .25, y)), z)); return (C * (1 - d)[..., None] + hexc('050d18') * d[..., None]).astype(np.float32)


def paint(code, P, N, px, part):
    x, y, z = P[..., 0], P[..., 1], P[..., 2]; nx, ny, nz = [N[..., i] / (np.linalg.norm(N, axis=-1) + 1e-6) for i in range(3)]
    d = 'tex/17' if code == 'kir' else 'tex'
    u, v = (y + 2.8) / 5.6, z / 1.2
    if part == 'wing_rear':
        C = ramp(.55 * x + 1.5 * (z - .62) + .09 * np.sin(9 * y), [(0, '050c45'), (.34, '0a2fb4'), (.55, '067ab8'), (.76, '18c86e')])
        if code == 'kir':      # navy flaps, so the lettering reads; end plates fade to emerald
            C = ramp(x, [(-.6, '0a1a58'), (0, '081a4a'), (.6, '073044')]); e = ((np.abs(x) > .44) & (np.abs(nx) > .5))[..., None]; C = np.where(e, ramp(z + .12 * (y - 2.4), [(.45, '02452a'), (.72, '034434'), (.95, '08264c')]), C)
        C = layer(C, f'{d}/rw_r.png', u, v, nx > .6, px); C = layer(C, f'{d}/rw_l.png', 1 - u, v, nx < -.6, px)
        if code == 'kir': C = layer(C, f'{d}/rw_front.png', (x + .6) / 1.2, (z * .98 + y * .19 - 1.27) / .2, (nz > .12) & (z > .88) & (y > 2.51) & (np.abs(x) < .56), px)      # the upper flap, as the eye sees it from the front
        else: C = layer(C, f'{d}/rw_top.png', (x + .6) / 1.2, (y - 2.0) / .8, (nz > .3) & (z > .8), px)
        return layer(C, f'{d}/rw_back.png', (.6 - x) / 1.2, z / 1.2, (ny > .5) & (z > .8) & (y > 2.5), px)
    if part == 'fin':
        C = np.ones(x.shape + (3,), np.float32) * hexc('101c5c' if code == 'kir' else '241064')
        C = layer(C, f'{d}/fin_r.png', u, v, nx > .3, px); return layer(C, f'{d}/fin_l.png', 1 - u, v, nx < -.3, px).astype(np.float32)
    if part == 'trim' and code == 'kir':      # near-black carbon below, the flanks painted on
        C = np.ones(x.shape + (3,), np.float32) * hexc('0a1420'); k = (y > -.95) & (y < 1.75) & (z < .9) & (np.abs(x) < .85) & (z > .24)
        if k.any(): C[k] = body17(x[k], y[k], z[k])
        C = layer(C, f'{d}/side_r.png', u, v, (nx > .06) & (nx * x > -.008), px); return layer(C, f'{d}/side_l.png', 1 - u, v, (nx < -.06) & (nx * x > -.008), px).astype(np.float32)
    if part == 'trim':      # what is bare carbon on the base car: the design's dark trim, with the side art running onto it
        C = np.ones(x.shape + (3,), np.float32) * hexc('08202c' if code == 'kir' else '22094e')
        C = layer(C, f'{d}/side_r.png', u, v, (nx > .25) & (nx * x > -.008), px); C = layer(C, f'{d}/side_l.png', 1 - u, v, (nx < -.25) & (nx * x > -.008), px)
        k = (y > -.95) & (y < 1.75) & (z < .9) & (np.abs(x) < .85)
        if k.any(): C[k] = paint(code, P[k], N[k], px, None)
        return C.astype(np.float32)
    if part == 'wing_front':
        C = np.ones(x.shape + (3,), np.float32) * hexc('0a1828' if code == 'kir' else '2a0a5e')
        C = layer(C, f'{d}/fw_r.png', u, v, (nx > .6) & (x > .5), px); return layer(C, f'{d}/fw_l.png', 1 - u, v, (nx < -.6) & (x < -.5), px)
    if code == 'kir': C = body17(x, y, z)
    else:
        C = ramp(y, [(-2.8, '2a9fe8'), (-.6, '1e90e4'), (1.2, '1672cc'), (2.8, '2a1a80')])
    m = .06 if code == 'kir' else .25; C = layer(C, f'{d}/side_r.png', u, v, (nx > m) & (nx * x > -.008), px); C = layer(C, f'{d}/side_l.png', 1 - u, v, (nx < -m) & (nx * x > -.008), px)
    return layer(C, f'{d}/top.png', u, (1 - x) / 2, nz > .62, px).astype(np.float32)


def webp(a, path):
    im = bpy.data.images.new('S', a.shape[1], a.shape[0]); im.pixels.foreach_set(np.concatenate([a, np.ones_like(a[..., :1])], -1).astype(np.float32).ravel()); sc = bpy.context.scene; r = sc.render.image_settings; r.file_format = 'WEBP'; r.quality = 92; r.color_mode = 'RGB'; sc.view_settings.view_transform = 'Standard'
    im.filepath_raw = path; im.file_format = 'WEBP'; im.save(); print(path, os.path.getsize(path) // 1024, 'KB')


def load(hi=True):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'assets/cars/{model}{"_hi" if hi else ""}.glb'); _s.clear()


def near(code):
    z = np.load(f'{CA}/{model}_hi.npz'); N = len(z['P']); load()
    pm = next(m for m in bpy.data.materials if 'paint' in m.name); im = next(n for n in pm.node_tree.nodes if n.type == 'TEX_IMAGE').image; W = im.size[0]; old = np.array(im.pixels[:], np.float32).reshape(W, W, 4)[..., :3].repeat(N // W, 0).repeat(N // W, 1)
    a = old.copy(); M = z['M']; a[M] = paint(code, z['P'][M], z['N'][M], .0022, None); X = np.zeros_like(M); X[:270, :137] = X[N - 272:, :137] = True; a[X] = hexc('0b1a3a' if code == 'kir' else '1c86d8')
    a[N - 140:N, 1300:1692] = old[N - 140:N, 1300:1692]; a[N - 118:N - 45, 1300:1560] = (.04, .08, .19)      # base car's chassis plate
    webp(a, f'{OUT}/kiraxo_{code}_hi.webp')


def parts(code):
    load(); T = {}
    for o in bpy.data.objects:
        if o.type != 'MESH' or o.name not in ('body', 'wing_front', 'wing_rear'): continue
        me = o.data; me.calc_loop_triangles(); mw = np.array(o.matrix_world); cn = me.corner_normals; R = mw[:3, :3]; uvs = me.uv_layers[0].data
        for t in me.loop_triangles:
            m = me.materials[t.material_index].name
            L = [np.array(me.vertices[i].co) for i in t.vertices]; p = [R @ l + mw[:3, 3] for l in L]; c = np.mean(p, 0); g = np.cross(p[1] - p[0], p[2] - p[0]); g = g / (np.linalg.norm(g) + 1e-12); name = o.name
            trim = 'carbon1' in m or 'carbon2' in m or m.endswith('_detail')
            if name == 'body':
                UV = np.array([uvs[l].uv[:] for l in t.loops]) % 1
                if 'paint' in m and UV[:, 0].max() < .07 and (UV[:, 1].max() < .135 or UV[:, 1].min() > .865): name = 'flat'
                elif trim: name = 'trim'
                else: continue
            elif trim and name == 'wing_front': name = 'trim_fw'
            elif trim: name = 'trim_rw'
            elif 'paint' not in m: continue
            d = int(np.argmax(np.abs(g) * (1, .6, 1)))
            T.setdefault((name, d, bool(g[d] > 0), (bool(c[0] > 0) if d == 0 else True, int(c[2] / .14), bool(abs(c[0]) > .42)) if name == 'flat' else bool(c[0] > 0) if d == 0 else True), []).append((L, p, [np.array(cn[l].vector) for l in t.loops], [R @ np.array(cn[l].vector) for l in t.loops]))
    S = 4096; DENS = {'flat': 300, 'fin': 500, 'trim': 170, 'trim_fw': 260, 'trim_rw': 260, 'wing_front': 620, 'wing_rear': 620}; cx = cy = 6; row = 0; polys = {'body': [], 'wing_front': [], 'wing_rear': []}; CP = {}
    for key in sorted(T, key=lambda k: -DENS[k[0]] * np.ptp(np.array([p for t in T[k] for p in t[1]])[:, 2 if k[1] != 2 else 1])):
        A = np.array([t[1] for t in T[key]]); d = key[1]; dens = DENS[key[0]]; u, v = (A[..., 1], A[..., 2]) if d == 0 else (A[..., 0], A[..., 1 if d == 2 else 2]); w, h = np.ptp(u) * dens, np.ptp(v) * dens
        if cx + w + 6 > S: cx = 6; cy += row + 8; row = 0
        U = np.stack([(u - u.min()) * dens + cx, (v - v.min()) * dens + cy], -1) / S; cx += w + 8; row = max(row, h); assert cy + row < S
        CP.setdefault(key[0], []).extend((0, 0, t[1], t[3], list(q)) for t, q in zip(T[key], U)); polys.setdefault({'flat': 'body', 'fin': 'body', 'trim': 'body', 'trim_fw': 'wing_front', 'trim_rw': 'wing_rear'}.get(key[0], key[0]), []).extend((t[0] if key[0] in ('wing_front', 'wing_rear') else [l + .0015 * (R_ / (np.linalg.norm(R_) + 1e-9)) for l, R_ in zip(t[0], t[2])], t[2], q) for t, q in zip(T[key], U))
    img = np.ones((S, S, 3), np.float32) * hexc('0b1a3a')
    for k, L in CP.items(): P, Q, M, _ = raster(L, S); P, Q, M = grow(P, Q, M, 3); img[M] = paint(code, P[M], Q[M], .0018, {'flat': None, 'trim_fw': 'wing_front', 'trim_rw': 'wing_rear'}.get(k, k))
    webp(img, f'{OUT}/kiraxo_{code}_parts.webp')
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    for on, L in polys.items():
        me = bpy.data.meshes.new('parts_' + on); me.from_pydata([tuple(q) for l, _, _ in L for q in l], [], [(3 * i, 3 * i + 1, 3 * i + 2) for i in range(len(L))]); uv = me.uv_layers.new(name='UVMap'); uv.data.foreach_set('uv', np.array([q for *_, U in L for q in U], np.float32).ravel()); me.normals_split_custom_set([tuple(n) for _, ns, _ in L for n in ns]); bpy.context.scene.collection.objects.link(bpy.data.objects.new('parts_' + on, me))
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/kiraxo_{code}_parts.glb', export_format='GLB', export_materials='NONE', export_animations=False)


def far(code):
    load(False); z = np.load(f'{CA}/{model}_lod.npz'); x_, y_, z_ = np.abs(z['P'][..., 0]), z['P'][..., 1], z['P'][..., 2]
    M = z['M'] | (z['rgb'].mean(-1) > .30) & ((np.abs(y_) < 1.15) | (x_ < .6)) & (z_ > .2) & (z_ < 1.05) & ((y_ < 2.05) | (x_ > .5)) | (y_ > 2.05) & (z_ > .62) & (x_ < .6)
    a = z['rgb'].copy(); rw = (y_ > 2.05) & (z_ > .55); fw = y_ < -1.78
    for part, k in ((None, ~rw & ~fw), ('wing_rear', rw), ('wing_front', fw)): m = M & k; a[m] = paint(code, z['P'][m], z['N'][m], .006, part)
    webp(a, f'{OUT}/kiraxo_{code}_lod.webp')


def preview(code):      # as the game puts it together: paint texture, own wings, base decals off
    load()
    def mat(path):
        m = bpy.data.materials.new('p'); m.use_nodes = True; n = m.node_tree.nodes; t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path); b = n['Principled BSDF']; m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .38; b.inputs['Coat Weight'].default_value = .08; b.inputs['Specular IOR Level'].default_value = .35; return m
    hm = mat(f'{OUT}/kiraxo_{code}_hi.webp')
    for o in bpy.data.objects:
        if o.type == 'MESH':
            for i, m in enumerate(o.data.materials):
                if m and 'paint' in m.name: o.data.materials[i] = hm
    for o in list(bpy.data.objects):
        if o.type != 'MESH': continue
        import bmesh
        bad = {i for i, m in enumerate(o.data.materials) if m and (m.name.endswith('_decals') or 'number' in m.name or (o.name.startswith('wing_') and 'paint' in m.name))}
        if bad: b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.delete(b, geom=[f for f in b.faces if f.material_index in bad], context='FACES'); b.to_mesh(o.data); b.free()
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{OUT}/kiraxo_{code}_parts.glb'); wm = mat(f'{OUT}/kiraxo_{code}_parts.webp')
    for o in set(bpy.data.objects) - before:
        if o.type == 'MESH': o.data.materials.clear(); o.data.materials.append(wm); o.matrix_world = bpy.data.objects[o.name.replace('parts_', '').split('.')[0]].matrix_world.copy()
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.05, .07, .12, 1)
    def area(loc, e, size, c=(1, 1, 1)):
        l = bpy.data.lights.new('a', 'AREA'); l.energy = e; l.size = size; l.color = c; o = bpy.data.objects.new('a', l); sc.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector((0, 0, .4)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bg.inputs[0].default_value = (.012, .02, .045, 1); sc.view_settings.exposure = -.55
    try: sc.view_settings.look = 'Medium High Contrast'
    except TypeError: pass
    area((3, -3, 4), 350, 3); area((6, 2, 2), 180, 4, (.6, .75, 1)); area((-4, 1, 2.5), 300, 2, (.55, .3, 1)); area((-1, 5, 2), 300, 2, (.3, .6, 1)); area((0, 0, 4.5), 150, 5)
    zmin = min((o.matrix_world @ Vector(c)).z for o in sc.objects if o.type == 'MESH' for c in o.bound_box)
    f = bpy.data.materials.new('floor'); f.use_nodes = True; fb = f.node_tree.nodes['Principled BSDF']; fb.inputs['Base Color'].default_value = (.012, .014, .02, 1); fb.inputs['Roughness'].default_value = .18
    bpy.ops.mesh.primitive_plane_add(size=600, location=(0, 0, zmin)); bpy.context.object.data.materials.append(f)
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(c); sc.camera = c; c.data.lens = 60; sc.render.resolution_x, sc.render.resolution_y = 1600, 900; sc.render.image_settings.file_format = 'PNG'
    for n, loc in (('front', (7.6, -6.0, 2.5)), ('side', (10, 0, 1.6))):
        c.location = loc; c.rotation_euler = (Vector((0, -.1, .3) if n == 'front' else (0, 0, .4)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{CA}/{code}_{n}.png'; bpy.ops.render.render(write_still=True)


for code in ('kir', 'nak'):
    near(code); parts(code); far(code)
    if PREV: preview(code)
