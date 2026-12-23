# F1 Reloaded - car liveries, step 2: paint by position on the car, so both sides line up and the near and distant models match.
# blender -b -P tools/car_livery/paint.py -- <livery> <cache dir> <marks dir> <out dir> [preview]   -> <out>/<livery>_hi.webp, <livery>_lod.webp
# Car space: nose = -y, his left = +x, up = +z (metres).
import bpy, numpy as np, sys, os
liv, CA, MK, OUT = sys.argv[sys.argv.index('--') + 1:][:4]; PREV = 'preview' in sys.argv
LIV = {'alpine': 'cadillac'}
hexc = lambda h: np.float32([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
_mk = {}


def mark(n):
    if n not in _mk: i = bpy.data.images.load(f'{MK}/mk_{n}.png'); w, h = i.size; _mk[n] = np.array(i.pixels[:], np.float32).reshape(h, w, 4)[..., 3]
    return _mk[n]


def sample(a, u, v):
    h, w = a.shape; x, y = np.clip(u * w - .5, 0, w - 1.001), np.clip(v * h - .5, 0, h - 1.001); i, j = x.astype(int), y.astype(int); f, g = x - i, y - j
    r = (a[j, i] * (1 - f) + a[j, i + 1] * f) * (1 - g) + (a[j + 1, i] * (1 - f) + a[j + 1, i + 1] * f) * g
    return r * ((u > 0) & (u < 1) & (v > 0) & (v < 1))


def alpine(P, N, px):
    x, y, z = P[..., 0], P[..., 1], P[..., 2]; ax = np.abs(x); s = np.sign(x); nx, ny, nz = [N[..., i] / (np.linalg.norm(N, axis=-1) + 1e-6) for i in range(3)]
    pink, blue, navy, white = map(hexc, ('#f06db0', '#0a6fd0', '#0b1430', '#f6f7fb')); C = np.ones(x.shape + (3,), np.float32) * pink
    def put(c, d, w=px): m = np.clip(d / w + .5, 0, 1)[..., None]; C[...] = C * (1 - m) + c * m      # d: signed distance (m), > 0 = inside
    def key(d, c, g=.012, wd=.012): put(white, d + g + wd); put(c, d + g * 0)                           # area with a white keyline round it
    def side(n, cy, cz, w, h, c, sel=1):
        if px > .004: return      # too fine for the distant model
        u = .5 + s * (y - cy) / w; put(c, (sample(mark(n), u, .5 + (z - cz) / h) - .5) * px * 3 - (np.abs(nx) < .28) * 9 - (sel is not 1) * (~np.broadcast_to(sel, x.shape)) * 9)
    def top(n, cx, cy, w, h, c, lo=-9, hi=9):
        if px > .004: return
        put(c, (sample(mark(n), .5 + (x - cx) / w, .5 + (y - cy) * -1 / h) - .5) * px * 3 - (nz < .35) * 9 - ((z < lo) | (z > hi)) * 9)
    rear = y > 2.05; wing = y < -1.78; body = ~rear & ~wing
    # blue: a wedge that starts on the cockpit sides, sweeps down over the sidepods and takes the whole tail; the nose has a blue spine
    d = np.where(y > -.9, (y - (1.02 + 1.35 * (z - .62))), -9); key(np.where(rear & (z > .58) & (ax < .6), -9, d), blue)
    d = np.where(y < -.55, .052 + .035 * (y + 2.7) / 2 - ax, -9) - (nz < .3) * 9; key(d, blue)
    d = -1.0 * (z - (.30 + .05 * (y + 1))); put(navy, np.where(body & (y > -1.0), d, -9))                 # dark sill
    # front wing: blue in the middle, pink tips; rear wing: blue main plane, pink end plates
    f = P[..., 1] < -1.78
    put(blue, np.where((z > .58) & (y > 2.0) & (ax < .54), .02, -9))
    put(navy, np.where((z > .98) & body & (y > -.2) & (y < .55), z - 1.03, -9))                            # roll hoop top
    # marks
    flat = np.abs(nx) > .5      # only panels that face sideways, so a mark never breaks over an edge
    side('kira', .46, .475, .50, .083, hexc('#0b3f9e'), body & flat & (ax > .52)); side('a', .93, .885, .32, .16, white, body & flat & (ax < .3)); side('alpine', -.95, .50, .62, .089, white, body)
    top('a', 0, -1.52, .17, .085, white)
    put(blue, np.where(wing & (z < .5) & (ax > .3), 1, -9)); put(blue, np.where(rear, 1, -9))       # wings: plain blue (their panels share texture)
    return np.clip(C, 0, 1)


def webp(a, path):
    im = bpy.data.images.new('S', a.shape[1], a.shape[0]); im.pixels.foreach_set(np.concatenate([a, np.ones_like(a[..., :1])], -1).astype(np.float32).ravel()); sc = bpy.context.scene; sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.quality = 90; sc.render.image_settings.color_mode = 'RGB'; sc.view_settings.view_transform = 'Standard'
    im.filepath_raw = path; im.file_format = 'WEBP'; im.save(); print(path, os.path.getsize(path) // 1024, 'KB')


model = LIV[liv]; fn = globals()[liv]; bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=f'assets/cars/{model}_hi.glb')
pm = next(m for m in bpy.data.materials if 'paint' in m.name); tn = next(n for n in pm.node_tree.nodes if n.type == 'TEX_IMAGE'); sw = tn.image; W = sw.size[0]; old = np.array(sw.pixels[:], np.float32).reshape(W, W, 4)[..., :3]
z = np.load(f'{CA}/{model}_hi.npz'); N = len(z['P']); old = old.repeat(N // W, 0).repeat(N // W, 1); col = fn(z['P'], z['N'], .0022)
keep = ~z['M'] ; X = z['X'].copy(); X[:270, :137] = X[N - 272:, :137] = True; col[X & z['M']] = hexc('#f06db0');      # flat swatches shared all over the car: body colour (the game gives the wings their own, team.wingColor)
a = np.where(keep[..., None], old, col)
fia = np.zeros((N, N), bool); fia[N - 140:N, 1300:1692] = True; a[fia] = old[fia]; a[N - 118:N, 1300:1570] = (.04, .08, .19)   # base car's chassis plate
webp(a, f'{OUT}/{liv}_hi.webp')
z = np.load(f'{CA}/{model}_lod.npz'); x_, y_ = np.abs(z['P'][..., 0]), z['P'][..., 1]; M = z['M'] | (z['rgb'].mean(-1) > .30) & ((np.abs(y_) < 1.15) | (x_ < .6)) & (z['P'][..., 2] > .2) & (z['P'][..., 2] < 1.05) & ((y_ < 2.05) | (x_ > .5))      # + the base car's pale leftovers
webp(np.where(M[..., None], fn(z['P'], z['N'], .006), z['rgb']), f'{OUT}/{liv}_lod.webp')
if PREV:
    im = bpy.data.images.load(f'{OUT}/{liv}_hi.webp'); tn.image = im
    for o in bpy.data.objects:
        if o.type == 'MESH':
            if o.name.startswith('wing_'):
                for i, m in enumerate(o.data.materials):
                    if m is pm: w_ = bpy.data.materials.new('wing'); w_.use_nodes = True; w_.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.003, .159, .631, 1); o.data.materials[i] = w_
            for i, m in enumerate(o.data.materials):
                if m.name.endswith('_decals') and 'sw' not in m.name: o.data.materials[i] = bpy.data.materials.new('hid') ; o.data.materials[i].use_nodes = True; nt = o.data.materials[i].node_tree; nt.nodes['Principled BSDF'].inputs['Alpha'].default_value = 0
    from mathutils import Vector
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 12; sc.cycles.use_denoising = True; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.8, .85, .95, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .9
    l = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); l.data.energy = 2; l.rotation_euler = (.6, .4, 0); sc.collection.objects.link(l); c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(c); sc.camera = c; sc.render.resolution_x, sc.render.resolution_y = 1000, 560; c.data.lens = 50; sc.render.image_settings.file_format = 'PNG'
    for n, p in (('fl', (4.6, -5.6, 2.2)), ('side', (-8.6, .1, 1.3)), ('rear', (4.2, 6.2, 2.4)), ('top', (0.01, -.2, 9.2))):
        c.location = p; c.rotation_euler = (Vector((0, 0, .45)) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{CA}/car_{n}.png'; bpy.ops.render.render(write_still=True)
