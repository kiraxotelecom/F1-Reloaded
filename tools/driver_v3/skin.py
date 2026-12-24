# F1 Reloaded - driver v3: head UV with ~2x the face detail (uv()), and per-driver skin painted into it (paint()).
# Run on the EXPORT_driver copies after face.apply(). Writes <out>/<code>_skin.png and <code>_orm.png (R occlusion, G roughness, B metal).
import bpy, os, numpy as np
MPFB = os.path.expanduser("~/Library/Application Support/Blender/4.5/extensions/user_default/mpfb/data/textures/")
SKINS = os.path.expanduser("~/Library/Application Support/Blender/4.5/extensions/.user/user_default/mpfb/data/skins/")
CACHE = None
TACHE = {'BOT': 1.6205}      # moustache: height of the line between the lips
SKIN = {'OCO': dict(skin='young_caucasian_male', brows=.62, tint=.8, under=.20, warm=.80, face=(0.800, 0.555, 0.430), sat=1.08, hair=(0.024, 0.017, 0.014), beard=0.76, stub=(6, .58), grow=(.18, 1.35, .90), bcol=(0.082, 0.045, 0.027), clean=.6, fadeout=True, front=(1.7490, 2.0), scalp=1.30, lip=(0.68, 0.31, 0.34), seed=31, moles=[]),
        'BEA': dict(skin='young_caucasian_male', brows=.45, tint=.8, under=.14, warm=.86, face=(0.830, 0.592, 0.495), sat=1.08, hair=(0.050, 0.030, 0.019), beard=0.03, clean=.8, temple=True, fadeout=True, front=(1.7440, 5.0), scalp=1.25, lip=(0.74, 0.35, 0.34), seed=87, moles=[(-.0160, 1.6010, .0007)]),
        'HUL': dict(skin='young_caucasian_male', brows=.42, tint=.8, under=.24, warm=.86, face=(0.822, 0.582, 0.480), sat=1.08, hair=(0.200, 0.120, 0.062), beard=0.45, stub=(5, .46), grow=(.20, 1.0, 1.0), bcol=(0.190, 0.100, 0.045), clean=.6, fadeout=True, front=(1.7530, 1.6), scalp=1.05, lip=(0.70, 0.36, 0.32), seed=27, moles=[]),
        'BOR': dict(skin='young_caucasian_male', brows=.60, tint=.8, under=.16, warm=.80, face=(0.812, 0.578, 0.455), sat=1.08, hair=(0.026, 0.018, 0.014), beard=0.16, stub=(4, .26), grow=(.08, 1.2, .8), clean=.8, high=(1.757, 1.769), scalp=1.30, lip=(0.72, 0.34, 0.33), seed=5, moles=[]),
        'LAW': dict(skin='young_caucasian_male', brows=.30, tint=.8, under=.14, warm=.88, face=(0.838, 0.592, 0.502), sat=1.10, hair=(0.200, 0.115, 0.055), beard=0.10, grow=(.2, .8, 1.0), bcol=(0.230, 0.130, 0.060), clean=.8, front=(1.7535, 3.0), scalp=1.10, lip=(0.76, 0.34, 0.33), seed=30, moles=[(.0440, 1.6420, .0008), (.0350, 1.6300, .0006)]),
        'LIN': dict(skin='young_caucasian_male', brows=.62, tint=.8, under=.20, warm=.76, face=(0.755, 0.525, 0.408), sat=1.05, hair=(0.022, 0.016, 0.013), beard=0.22, stub=(4, .34), grow=(.10, 1.3, .8), clean=.7, temple=True, fadeout=True, front=(1.7440, 5.0), scalp=1.30, lip=(0.68, 0.36, 0.32), seed=41, moles=[]),
        'BOT': dict(skin='young_caucasian_male', brows=.26, tint=.8, under=.24, warm=.86, face=(0.795, 0.555, 0.455), sat=1.10, hair=(0.250, 0.140, 0.070), beard=0.56, stub=(6, .50), grow=(.25, .6, 1.0), bcol=(0.200, 0.092, 0.036), tache=1.0, clean=.8, high=(1.754, 1.766), scalp=1.15, lip=(0.70, 0.36, 0.33), seed=77, moles=[]),
        'PER': dict(skin='young_caucasian_male', brows=.62, tint=.8, under=.26, warm=.80, face=(0.770, 0.525, 0.415), sat=1.02, hair=(0.022, 0.016, 0.013), beard=0.46, stub=(6, .44), grow=(.12, 1.45, 1.0), clean=.6, high=(1.745, 1.757), scalp=1.30, lip=(0.66, 0.34, 0.31), seed=11, moles=[]),
        'SAI': dict(skin='young_caucasian_male', brows=.62, tint=.8, under=.38, warm=.79, face=(0.748, 0.484, 0.370), sat=1.10, hair=(0.024, 0.016, 0.012), beard=0.62, stub=(6, .50), grow=(.20, 1.7, .90), clean=.55, temple=True, front=(1.7470, 5.0), scalp=1.38, lip=(0.62, 0.27, 0.27), seed=55, moles=[]),
        'ALB': dict(skin='young_caucasian_male', brows=.45, tint=.8, under=.20, warm=.78, face=(0.750, 0.472, 0.362), sat=1.10, hair=(0.026, 0.017, 0.012), beard=0.20, stub=(4, .36), grow=(.10, 1.3, .85), clean=.7, scalp=1.25, lip=(0.44, 0.17, 0.20), seed=23, moles=[]),
        'STR': dict(skin='young_caucasian_male', brows=.62, tint=.8, under=.22, warm=.80, face=(0.835, 0.568, 0.488), sat=1.08, hair=(0.034, 0.021, 0.014), beard=0.28, stub=(6, .45), grow=(.10, 1.5, .85), clean=.6, scalp=1.35, lip=(0.70, 0.37, 0.35), seed=18, moles=[]),
        'ALO': dict(skin='young_caucasian_male', brows=.62, tint=.8, under=.24, warm=.82, face=(0.800, 0.527, 0.430), sat=1.10, hair=(0.034, 0.021, 0.014), beard=0.90, stub=(6, .60), grow=(.30, 1.75, .95), bcol=(0.082, 0.045, 0.027), soul=(1.6090, 1.0), hairs=2.1, clean=.4, high=(1.752, 1.766), scalp=1.0, lip=(0.68, 0.35, 0.33), seed=14, moles=[(-.0140, 1.7290, .0007)]),
        'PIA': dict(skin='young_caucasian_male', brows=.55, face=(0.830, 0.575, 0.455), sat=1.08, hair=(0.055, 0.032, 0.020), beard=0.05, clean=.8, scalp=1.05, sides=.95, low=.80, brow=1.770, lip=(0.69, 0.37, 0.34), seed=81, moles=[(.0455, 1.6365, .0008)]),
        'NOR': dict(skin='young_caucasian_male', brows=.62, tint=1.0, under=.16, warm=.78, face=(0.800, 0.540, 0.405), sat=1.10, hair=(0.046, 0.029, 0.019), beard=0.62, stub=(10, .62), hairs=1.3, grow=(.10, 1.0, .62), sparse=.85, clean=.85, fadeout=True, temple=True, front=(1.7560, 5.0), scalp=1.05, sides=.80, bcol=(0.110, 0.060, 0.032), lip=(0.70, 0.33, 0.32), seed=4, moles=[(.0284, 1.6565, .0010), (-.0290, 1.6390, .0013), (.0500, 1.6330, .0006)]),
        'LEC': dict(skin='young_caucasian_male', brows=.62, soul=(1.6090, 1.9), tint=.8, under=.42, warm=.80, face=(0.805, 0.550, 0.420), sat=1.08, hair=(0.040, 0.023, 0.014), beard=0.66, stub=(6, .48), grow=(.12, 2.1, .72), temple=True, scalp=1.0, lip=(0.68, 0.33, 0.31), seed=16, moles=[]),
        'HAM': dict(skin='young_african_male', warm=.74, brows=.80, smooth=.85, face=(0.690, 0.410, 0.275), sat=1.10, hair=(0.030, 0.018, 0.012), beard=1.0, stub=(9, .66), under=.36, hairs=1.9, tattoo=('tattoo_ham.png', -.0235, .0215, 1.5965, .0185), goatee=1.6110, dull=.07, bare=True, rows=True, scalp=1.0, lip=(0.66, 0.32, 0.29), seed=44, moles=[(-.030, 1.6500, .0009)]),
        'ANT': dict(skin='young_caucasian_male', face=(0.815, 0.555, 0.440), sat=1.12, hair=(0.040, 0.025, 0.016), beard=0.03, temple=True, front=(1.7500, 5.0), scalp=1.30, lip=(0.70, 0.27, 0.24), seed=12, moles=[]),
        'RUS': dict(skin='young_caucasian_male', face=(0.79, 0.555, 0.435), sat=1.10, hair=(0.060, 0.034, 0.020), beard=0.24, scalp=1.34, lip=(0.72, 0.36, 0.34), seed=63, temple=True, front=(1.7570, 5.0), moles=[]),
        'HAD': dict(skin='young_caucasian_male', face=(0.79, 0.560, 0.435), sat=1.05, hair=(0.016, 0.011, 0.009), beard=0.16, temple=True, front=(1.7470, 5.5), scalp=1.15, lip=(0.68, 0.38, 0.33), seed=6, moles=[]),
        'VER': dict(skin='young_caucasian_male', face=(0.82, 0.600, 0.500), sat=1.0, hair=(0.060, 0.036, 0.022), beard=0.46, stub=(6, .44), grow=(.28, 1.40, 1.0), temple=True, scalp=1.0, lip=(0.66, 0.36, 0.34), seed=33, moles=[(.040, 1.6500, .0008)], shirt=(1.556, .16)),
        'COL': dict(skin='young_caucasian_male', face=(0.82, 0.592, 0.485), sat=1.0, hair=(0.045, 0.024, 0.014), beard=0.20, scalp=1.0, lip=(0.72, 0.36, 0.33), seed=43, moles=[(-.040, 1.6405, .0011)]),
        'GAS': dict(skin='young_caucasian_male', face=(0.80, 0.575, 0.465), sat=1.0, hair=(0.050, 0.028, 0.017), beard=0.8, scalp=1.0, lip=(0.70, 0.36, 0.33), seed=10)}


def uv():
    me = bpy.data.objects['DRV_Head'].data; old = me.uv_layers.active; old.name = 'UVOld'
    if 'UVMap' in me.uv_layers: return
    a = np.zeros(len(me.loops) * 2, np.float32); old.data.foreach_get('uv', a); a = a.reshape(-1, 2); b = a.copy()
    for p in me.polygons:
        L = list(p.loop_indices); u, v = a[L].mean(0)
        if u > 0.62 and v > 0.142: r = (0.625, 0.14, 0.375, 0.695, 0.005, 0.005, 0.80, 0.99)          # head and neck
        elif u > 0.7: r = (0.745, 0.0, 0.2, 0.145, 0.82, 0.005, 0.17, 0.25)                             # mouth interior
        elif v < 0.62: r = (0.0, 0.53, 0.16, 0.12, 0.82, 0.28, 0.17, 0.2)                               # eye sockets
        else: r = (0.19, 0.8, 0.39, 0.19, 0.82, 0.5, 0.17, 0.2)                                         # chest under the suit
        b[L] = (a[L] - r[:2]) / np.array(r[2:4]) * np.array(r[6:8]) + np.array(r[4:6])
    n = me.uv_layers.new(name='UVMap'); n.data.foreach_set('uv', b.ravel()); me.uv_layers.active = n; n.active_render = True


def show(l):
    l.exclude = False; l.hide_viewport = False; l.collection.hide_viewport = l.collection.hide_render = False
    for c in l.children: show(c)


def bake(N, src, key=None):
    """cached: set CACHE to a folder to reuse bakes while tuning the paint"""
    f = key and CACHE and f'{CACHE}/bake_{key}_{N}.npy'
    if f and os.path.exists(f): return np.load(f)
    a = _bake(N, src() if callable(src) else src)
    if f: np.save(f, a)
    return a


def _bake(N, src):
    """src: 'pos' or an image, sampled through the old UVs"""
    o = bpy.data.objects['DRV_Head']; sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 1; sc.cycles.use_denoising = False
    img = bpy.data.images.new('TMP', N, N, float_buffer=True); m = bpy.data.materials.new('TMP'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); e = nt.nodes.new('ShaderNodeEmission'); nt.links.new(e.outputs[0], out.inputs[0])
    if src == 'pos':
        g = nt.nodes.new('ShaderNodeNewGeometry'); k = nt.nodes.new('ShaderNodeVectorMath'); k.operation = 'MULTIPLY_ADD'; k.inputs[1].default_value = (.25,) * 3; k.inputs[2].default_value = (.5,) * 3
        nt.links.new(g.outputs['Position'], k.inputs[0]); nt.links.new(k.outputs[0], e.inputs[0])
    else:
        t = nt.nodes.new('ShaderNodeTexImage'); src.colorspace_settings.name = 'Non-Color'; t.image = src; q = nt.nodes.new('ShaderNodeUVMap'); q.uv_map = 'UVOld'; nt.links.new(q.outputs[0], t.inputs[0]); nt.links.new(t.outputs[0], e.inputs[0])
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; nt.nodes.active = t
    mats = list(o.data.materials); o.data.materials.clear(); o.data.materials.append(m); vis = o.hide_render; o.hide_render = False
    show(bpy.context.view_layer.layer_collection)
    for x in bpy.context.selected_objects: x.select_set(False)
    o.hide_viewport = False; o.hide_set(False); o.select_set(True); bpy.context.view_layer.objects.active = o; sc.render.bake.margin = 12
    arm = [x for x in o.modifiers if x.type == 'ARMATURE']; [setattr(x, 'show_render', False) for x in arm]
    bpy.ops.object.bake(type='EMIT'); [setattr(x, 'show_render', True) for x in arm]
    o.data.materials.clear(); [o.data.materials.append(x) for x in mats]; o.hide_render = vis
    a = np.array(img.pixels[:], np.float32).reshape(N, N, 4)[..., :3]; bpy.data.images.remove(img); bpy.data.materials.remove(m)
    return (a - .5) * 4 if src == 'pos' else a


def sm(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def hairzone(x, y, z):
    """where short hair grows round the ears: sideburns, above and behind the ear, nape (0..1); the v2 scalp mask leaves these bare"""
    ax = np.abs(x); lo = np.interp(y, [-.092, -.080, -.069, -.064, -.030, -.014, .004, .030, .085], [1.76, 1.668, 1.662, 1.704, 1.702, 1.664, 1.636, 1.610, 1.598])
    ear = (y > -.066) & (y < -.016) & (z < 1.699)
    return sm(0, .007, z - lo) * sm(.045, .06, ax + .6 * np.maximum(0, y)) * sm(-.088, -.076, y) * (1 - ear)


def temple(x, y, z):
    """fuller hairline: hair comes forward over the temples and down in front of the ears"""
    e = np.interp(z, [1.690, 1.705, 1.725, 1.745], [.0745, .0690, .0610, .0560]); return sm(-.001, .004, np.abs(x) - e) * sm(1.688, 1.696, z) * sm(-.045, -.055, y)


ROWS = dict(n=18, spread=1.95, c=(0, -.015, 1.690), tilt=-.13)      # braids: rows run over the head from a point in front of the brow to the bun at the back


def rowpos(x, y, z):
    """row number (fraction) and angle from the front along the row"""
    c, t = ROWS['c'], ROWS['tilt']; a, b, d = x - c[0], y - c[1], z - c[2]; b, d = b * np.cos(t) - d * np.sin(t), b * np.sin(t) + d * np.cos(t); r = np.sqrt(a * a + b * b + d * d) + 1e-9
    return (np.arctan2(a, d) / ROWS['spread'] + 1) / 2 * (ROWS['n'] - 1), np.arccos(np.clip(-b / r, -1, 1))


def bare(x, y, z, o=0):
    """high, squared hairline: 1 where the forehead and temples have no hair"""
    ex = np.interp(z, [1.690, 1.705, 1.725, 1.745, 1.760, 1.768], [.0715, .0690, .0662, .0630, .0590, .0550]) + o * .5; top = 1.7815 + o - 3.0 * x * x + .0008 * np.sin(x * 500)
    return sm(.0025, -.0025, np.abs(x) - ex) * sm(.0015, -.0015, z - top) * sm(-.040, -.050, y) * sm(1.660, 1.668, z)


def fade(x, y, z):
    """short brown hair at the temples and in front of the ears, running down into the stubble on the cheeks (0..1)"""
    ax = np.abs(x); yf = np.interp(z, [1.560, 1.585, 1.610, 1.624, 1.643, 1.672, 1.696, 1.725, 1.744, 1.752], [-.126, -.124, -.122, -.119, -.106, -.087, -.086, -.098, -.096, -.084]); yr = np.interp(z, [1.585, 1.629, 1.672, 1.696, 1.704, 1.712], [-.060, -.069, -.067, -.064, -.045, -.030]); jz = np.interp(ax, [.018, .030, .045, .057, .064, .070], [1.560, 1.564, 1.578, 1.598, 1.612, 1.625])
    return sm(-.002, .012, y - yf + .003 * np.sin(z * 700) * np.cos(z * 1900)) * sm(.004, -.004, y - yr) * sm(.034, .046, ax) * sm(-.005, .004, z - jz) * sm(1.754, 1.746, z)


def goatee(x, y, z, lip):
    """moustache, goatee and a strip along the jaw up to the ears (0..1); second value: the chin part. lip = height of the line between the lips"""
    ax = np.abs(x); d = z - lip; fr = sm(-.080, -.095, y)
    must = np.exp(-((d - .0160 + .42 * np.maximum(0, ax - .003)) / .0044) ** 2) * sm(.031, .025, ax) * (.72 + .28 * sm(.0005, .004, ax)) * fr; side = .85 * np.exp(-((ax - .0275 + .10 * np.minimum(0, d)) / .0036) ** 2) * sm(.009, .004, d) * (.30 + .70 * sm(-.018, -.008, d)) * sm(-.040, -.032, d) * fr
    chin = sm(.030, .020, ax) * sm(-.0255, -.0335, d + .10 * ax) * sm(1.548, 1.556, z) * fr; soul = .65 * sm(.0065, .0035, ax) * sm(-.0105, -.0135, d) * sm(-.024, -.019, d) * fr
    jz = np.interp(ax, [.018, .030, .045, .057, .064, .070], [1.564, 1.568, 1.582, 1.603, 1.632, 1.672]); w = np.interp(ax, [.018, .045, .060, .070], [.0105, .0090, .0070, .0045]); jaw = .60 * np.exp(-(np.abs(z - jz) / w) ** 2) * sm(-.007, -.001, z - jz) * sm(.014, .022, ax) * sm(.0760, .0725, ax) * sm(-.042, -.056, y) * sm(1.622, 1.606, z)
    burn = .6 * np.exp(-((ax - .0705) / .0035) ** 2) * sm(1.655, 1.665, z) * sm(1.700, 1.690, z) * sm(-.052, -.062, y)
    cheek = fade(x, y, z) * np.interp(z, [1.570, 1.600, 1.640, 1.675, 1.700], [.76, .68, .54, .56, .62]) * sm(1.712, 1.700, z); return np.maximum.reduce([must, side, chin, soul, jaw, cheek, 0 * burn]), chin


def tache(x, y, z, lip):
    """full moustache from under the nose to past the corners of the mouth (0..1); lip = height of the line between the lips"""
    ax = np.abs(x); d = z - lip; top = np.interp(ax, [0, .009, .020, .031, .039], [.0165, .0205, .0185, .0125, .0040]); bot = np.interp(ax, [0, .014, .027, .039], [.0070, .0055, .0020, -.0010])
    return sm(-.0010, .0022, top - d) * sm(-.0010, .0020, d - bot) * sm(.0400, .0365, ax) * sm(-.070, -.085, y)


def front(x, y, z, h):
    """lower hairline over the forehead: h = (height in the middle, drop towards the temples)"""
    e = h[0] - h[1] * x * x + .0012 * np.sin(x * 420) + .0008 * np.sin(x * 910 + 1); return sm(-.002, .004, z - e) * sm(-.050, -.060, y)


def blur(a, r):
    for ax in (0, 1):
        for _ in range(2):
            p = [(r + 1, r) if i == ax else (0, 0) for i in range(a.ndim)]; c = np.cumsum(np.pad(a, p, mode='edge').astype(np.float64), axis=ax); n = c.shape[ax]
            a = ((np.take(c, range(2 * r + 1, n), axis=ax) - np.take(c, range(0, n - 2 * r - 1), axis=ax)) / (2 * r + 1)).astype(np.float32)
    return a


def save(a, path):
    im = bpy.data.images.new('SAVE', a.shape[1], a.shape[0]); im.pixels.foreach_set(np.concatenate([np.clip(a, 0, 1), np.ones_like(a[..., :1])], -1).astype(np.float32).ravel())
    im.filepath_raw = path; im.file_format = 'PNG'; im.save(); return im


def paint(code, out, N=2048):
    P = SKIN[code]; L = lambda p: bpy.data.images.load(p, check_existing=False); d = SKINS + P['skin'] + '/'
    f = [x for x in os.listdir(d) if x.lower().endswith(('.png', '.jpg')) and 'diffuse' in x.lower()][0]
    rgb = bake(N, lambda: L(d + f), P['skin']); lips = bake(N, lambda: L(MPFB + 'mpfb_lips.jpg'), 'lips')[..., 0]
    T = os.path.dirname(os.path.abspath(bpy.data.filepath)) + '/textures/'
    scalp = blur(bake(N, lambda: L(T + 'scalp_mask.png'), 'scalp')[..., 0], 5); orm = bake(N, lambda: L(T + 'head_orm.png'), 'orm')[..., 1]; pos = bake(N, 'pos', 'pos_' + code)
    x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]; rng = np.random.default_rng(P['seed']); scalp = np.maximum(scalp, blur(hairzone(x, y, z).astype(np.float32), 4) * .8)
    if P.get('temple'): scalp = np.maximum(scalp, blur(temple(x, y, z).astype(np.float32), 5) * .9)
    if 'front' in P: scalp = np.maximum(scalp, blur(front(x, y, z, P['front']).astype(np.float32), 4) * .9)
    if 'fadeout' in P: scalp = blur((scalp * np.interp(z, [1.640, 1.675, 1.705, 1.735], [.48, .85, 1.0, 1.0])).astype(np.float32), 9)      # short sides, thinner towards the ears and the neck
    if 'sides' in P:      # skin fade over and behind the ears, full again at the back
        lo = np.interp(y, [-.092, -.080, -.069, -.064, -.030, -.018, -.008, .012, .030, .085], [1.76, 1.690, 1.678, 1.690, 1.693, 1.687, 1.660, 1.634, 1.616, 1.602]); in_ = sm(0, .012, z - lo) * sm(.045, .06, np.abs(x) + .6 * np.maximum(0, y)) * sm(-.092, -.078, y)
        bk = sm(.012, .042, y); up = sm(1.700, 1.742, z); scalp = np.maximum(scalp, in_) * np.maximum(bk, up) + in_ * (1 - np.maximum(bk, up)) * P['sides'] * (P.get('low', .22) + (1 - P.get('low', .22)) * sm(1.682, 1.732, z)); scalp = blur(scalp.astype(np.float32), 6)
    if 'brow' in P: scalp = scalp * (1 - blur((sm(P['brow'] + .003, P['brow'] - .003, z) * sm(.056, .046, np.abs(x)) * sm(-.060, -.072, y)).astype(np.float32), 4))      # no paint showing under the front hairline
    if 'high' in P: hi_ = blur((sm(P['high'][1], P['high'][0], z) * sm(.066, .054, np.abs(x) + .5 * np.maximum(0, 1.735 - z)) * sm(-.050, -.062, y)).astype(np.float32), 3); scalp = scalp * (1 - hi_)      # high forehead: bare skin up to the front hairline
    scalp0 = scalp.copy()
    if P.get('bare'): bz = blur(bare(x, y, z, .0055).astype(np.float32), 2); scalp = scalp * sm(.45, .10, bz)
    if P.get('rows'):      # skin shows in the partings
        rn_, _ = rowpos(x, y, z); th_ = _; d_ = np.abs((rn_ % 1) - .5); wd = .15 + .10 * np.abs(np.cos(th_ * 9 + np.floor(rn_ + .5) * 1.7)); tz = sm(-.054, -.062, y) * sm(1.754, 1.748, z) * sm(.040, .048, np.abs(x)); scalp = scalp * (1 - tz); scalp = np.maximum(scalp, .50 * blur(fade(x, y, z).astype(np.float32), 3) * sm(1.700, 1.712, z)); scalp = scalp * (1 - .88 * sm(wd, wd * .55, d_) * sm(-.076, -.060, y) * sm(1.640, 1.665, z)); scalp = scalp * np.where(y > -.03, .16 + .74 * sm(1.645, 1.712, z), 1)
    beard = blur(np.clip((orm - .5 - .28 * scalp + .12 * lips) / .1, 0, 1), 7) * (1 - scalp) * (1 - sm(.15, .5, lips)); beard = np.clip(beard * (.78 + .4 * np.exp(-((x / .035) ** 2))), 0, 1.1)
    if 'grow' in P:      # where it grows: cheeks, moustache, chin and jawline
        a, b, c = P['grow']; beard = beard * (a + (b - a) * np.exp(-((x / .027) ** 4)) * sm(1.612, 1.622, z) * sm(-.10, -.11, y) + (c - a) * sm(1.612, 1.598, z)); beard = blur(np.clip(beard, 0, 1.6), 3)
    if 'sparse' in P:      # thin, patchy beard: wisps over the corners of the mouth, a tuft along the chin, hardly anything between
        ax = np.abs(x); g_ = lambda c, w: np.exp(-(c / w) ** 2); fr = sm(-.075, -.092, y); wisp = g_(ax - .0255, .0075) * g_(z - 1.6365 + .35 * (ax - .0255), .0048) + .70 * g_(ax - .014, .009) * g_(z - 1.6395, .0036); jaw_ = 1.5790 + 5.5 * ax * ax; chin_ = g_(z - jaw_ - .0035, .0085) * sm(.034, .016, ax) * 1.35 + .75 * g_(x, .0065) * g_(z - 1.5985, .0050)
        patch = np.clip(.75 + .09 * blur(rng.normal(0, 1, (N, N)).astype(np.float32), 7) * 14, .25, 1.35); beard = np.clip(.16 * beard + P['sparse'] * (wisp + chin_) * fr * patch, 0, 1.6) * (1 - sm(.25, .6, lips))
    if 'soul' in P: beard = np.maximum(beard, P['soul'][1] * np.exp(-((x / .0055) ** 2 + ((z - P['soul'][0]) / .0045) ** 2)) * (y < -.09))      # patch under the lip
    if 'tache' in P: lz = float(np.median(z[(lips > .5) & (np.abs(x) < .012) & (y < -.09)])); print('lips', round(lz, 4)); beard = np.maximum(beard, P['tache'] * 2.2 * blur(tache(x, y, z, TACHE.get(code, lz)).astype(np.float32), 3) * (1 - sm(.35, .7, lips)))
    if 'goatee' in P: beard = blur(np.clip(goatee(x, y, z, P['goatee'])[0], 0, 1).astype(np.float32), 3) * (1 - sm(.25, .6, lips)) + (.07 if 'under' not in P else 0) * beard
    g = rgb.mean(-1, keepdims=True); rgb = g + (rgb - g) * P['sat']; fh = (np.abs(x) < .04) & (z > 1.72) & (z < 1.745) & (y < -.11); tone = np.float32(P['face']) / np.median(rgb[fh], 0); print('tone', tone.round(3)); rgb *= tone; rgb[..., 2] = np.minimum(rgb[..., 2], rgb[..., 1] * P.get('warm', 9))      # face: sRGB of the bare forehead
    if 'smooth' in P:      # the base skin has its own stubble at the hairline: clear it from the bare forehead and temples
        base_ = np.clip(scalp0 * 1.2, 0, 1)[..., None] * .92; rgb = rgb * (1 - base_) + np.float32(P['face']) * .84 * base_      # and it has black hair painted on the scalp: skin there, for the partings
        k = P['smooth'] * np.clip(blur((bare(x, y, z, .012) * np.maximum(sm(1.744, 1.756, z), sm(.050, .058, np.abs(x)) * sm(1.700, 1.712, z))).astype(np.float32), 8), 0, 1)[..., None]; rgb = rgb * (1 - k) + np.float32(P['face']) * .97 * k
    if 'high' in P: k = (hi_ * sm(1.740, 1.752, z))[..., None]; rgb = rgb * (1 - k) + np.float32(P['face']) * .97 * k
    if 'clean' in P:      # the base skin has a grey shadow on the upper lip: plain skin there
        k = P['clean'] * blur((sm(.046, .036, np.abs(x)) * sm(1.616, 1.624, z) * sm(1.654, 1.644, z) * (y < -.075)).astype(np.float32), 6)[..., None] * np.clip(1 - 2 * lips, 0, 1)[..., None]; rgb = rgb * (1 - k) + np.float32(P['face']) * np.float32([.93, .90, .88]) * k
    # blood under thin skin: nose, cheeks, ears; a fine pore / tone mottling keeps the face from looking airbrushed
    red = np.exp(-(((np.abs(x) - .042) / .02) ** 2 + ((z - 1.655) / .02) ** 2)) * (y < -.09) + .8 * np.exp(-((x / .014) ** 2 + ((z - 1.647) / .014) ** 2)) * (y < -.12) + .7 * (np.abs(x) > .078) * (z < 1.71) * (z > 1.61)
    rgb *= 1 + (np.float32([.03, -.05, -.045]) * red[..., None])
    n1 = rng.normal(0, 1, (N, N)).astype(np.float32); pores = blur(n1, 1) * 1.9 - blur(n1, 4) * 2; mott = blur(rng.normal(0, 1, (N, N)).astype(np.float32), 14) * 25
    rgb *= (1 + .035 * pores + .022 * np.clip(mott, -2, 2))[..., None]
    lp = np.clip(blur(lips, 3) * .8, 0, 1)[..., None]; rgb = rgb * (1 - lp) + (rgb * .4 + np.float32(P['lip']) * .6) * lp
    hc = np.float32(P['hair']) ** (1 / 2.2)              # paint in sRGB
    if 'tint' in P: t_ = np.clip(beard * P['tint'], 0, 1)[..., None]; f_ = np.float32(P['face']); rgb = rgb * (1 - t_) + rgb.mean(-1, keepdims=True) * f_ / f_.mean() * t_      # no grey cast in the stubble of the base skin
    if 'soul' in P: k_ = (np.abs(x) < .004) & (np.abs(z - P['soul'][0]) < .004) & (y < -.09); print('soul', int(k_.sum()), float(beard[k_].mean()) if k_.any() else 0)
    # beard: shadow under the skin, then short strokes running down and out along the jaw
    hh_ = hc; hc = np.float32(P.get('bcol', P['hair'])) ** (1 / 2.2); B = np.clip(beard * P['beard'], 0, 1); S_ = P.get('under', .34); rgb = rgb * (1 - S_ * B[..., None]) + (hc * np.float32([1.15, 1, .95])) * S_ * B[..., None]
    gz = np.stack(np.gradient(-z), -1)                   # downwards direction in texture space (rows, columns)
    gz /= np.linalg.norm(gz, axis=-1, keepdims=True) + 1e-9

    def strokes(m, count, length, strength, jit):
        ys, xs = np.nonzero(m > .06)
        if not len(ys): return
        k = rng.choice(len(ys), count); py, px = ys[k].astype(np.float32), xs[k].astype(np.float32); keep = rng.random(count) < m[ys[k], xs[k]] ** 1.2; py, px = py[keep], px[keep]
        dr = gz[py.astype(int), px.astype(int)]; a = rng.normal(0, jit, len(py)); c, s = np.cos(a), np.sin(a); dr = np.stack([dr[:, 0] * c - dr[:, 1] * s, dr[:, 0] * s + dr[:, 1] * c], -1)
        sh = rng.uniform(.6, 1.35, (len(py), 1)).astype(np.float32)
        for i in range(length):
            iy = np.clip((py + dr[:, 0] * i).astype(int), 0, N - 1); ix = np.clip((px + dr[:, 1] * i).astype(int), 0, N - 1); al = strength * (1 - .6 * i / length)
            rgb[iy, ix] = rgb[iy, ix] * (1 - al) + hc * sh * al
    strokes(B, int(52000 * min(1, .15 + P['beard']) * P.get('hairs', 1)), *P.get('stub', (11, .62) if P['beard'] > .4 else (3, .30)), .45); hc = hh_
    if 'brows' in P:      # hairs on the skin under the brow strip, so it reads full and dark
        import face
        X_, Z_, T_ = face.ARCH[code]; ax = np.abs(x) * 1000; k = np.exp(-(np.abs(z * 1000 - np.interp(ax, X_, Z_) - face.UP.get(code, 0) * 1000) / (np.interp(ax, X_, T_) * 1.55)) ** 3) * sm(9.5, 13, ax) * sm(58, 50, ax) * (y < -.07); k = np.clip(blur(k.astype(np.float32), 3), 0, 1); rgb = rgb * (1 - P['brows'] * k[..., None]) + hc * P['brows'] * k[..., None]
    if 'tattoo' in P:      # faded script on the left of the neck: file, y from / to, height of the middle, height of the picture
        f_, y0, y1, zc, hh = P['tattoo']; im = L(os.path.join(os.path.dirname(os.path.abspath(__file__)), f_)); w_, h_ = im.size; px = np.array(im.pixels[:], np.float32).reshape(h_, w_, 4)[..., 0]
        u, v = (y - y0) / (y1 - y0), (z - zc) / hh + .5; k = np.where((u > 0) & (u < 1) & (v > 0) & (v < 1) & (x > .02), px[np.clip(v * h_, 0, h_ - 1).astype(int), np.clip(u * w_, 0, w_ - 1).astype(int)], 0); k = blur(k.astype(np.float32), 1)[..., None] * .85; rgb = rgb * (1 - k) + np.float32([.17, .13, .13]) * k
    for mx, mz, mr in P.get('moles', []): k = np.exp(-(((x - mx) ** 2 + (z - mz) ** 2) / mr ** 2) ** 2)[..., None] * (y < -.03)[..., None]; rgb = rgb * (1 - .75 * k) + np.float32([.24, .13, .10]) * .75 * k      # (x, z, radius) in metres
    Sc = np.clip(scalp * 1.15, 0, 1) * P['scalp']; rgb = rgb * (1 - .72 * Sc[..., None]) + hc * .8 * .72 * Sc[..., None]; strokes(Sc, 60000, 9, .6, .3)
    rough = .47 + .16 * np.clip(mott * .1, -1, 1) * .3 + .05 * pores - .03 * lp[..., 0] + .2 * scalp + .13 * B - .07 * np.exp(-((x / .03) ** 2)) * (z > 1.64) * (z < 1.75) * (y < -.1)
    rough = rough + P.get('dull', 0)
    if 'clean' in P: rough = rough + .30 * blur((sm(.052, .036, np.abs(x)) * sm(1.612, 1.622, z) * sm(1.662, 1.648, z) * (y < -.075) * (lips < .2)).astype(np.float32), 8)      # no cool shine on the upper lip
    if 'shirt' in P: k = sm(.0008, -.0008, z - P['shirt'][0] - P['shirt'][1] * (y + .10))[..., None]; rgb = rgb * (1 - k) + .86 * k; rough = rough * (1 - k[..., 0]) + .9 * k[..., 0]      # white undershirt: top edge (height in front, rise towards the back)
    save(rgb, f'{out}/{code}_skin.png'); save(np.stack([np.ones_like(rough), rough, np.zeros_like(rough)], -1), f'{out}/{code}_orm.png')
    print('skin', code, 'beard', round(float(B.mean()), 3))
