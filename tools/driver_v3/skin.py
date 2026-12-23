# F1 Reloaded - driver v3: head UV with ~2x the face detail (uv()), and per-driver skin painted into it (paint()).
# Run on the EXPORT_driver copies after face.apply(). Writes <out>/<code>_skin.png and <code>_orm.png (R occlusion, G roughness, B metal).
import bpy, os, numpy as np
MPFB = os.path.expanduser("~/Library/Application Support/Blender/4.5/extensions/user_default/mpfb/data/textures/")
SKINS = os.path.expanduser("~/Library/Application Support/Blender/4.5/extensions/.user/user_default/mpfb/data/skins/")
CACHE = None
SKIN = {'ANT': dict(skin='young_caucasian_male', face=(0.815, 0.555, 0.440), sat=1.12, hair=(0.040, 0.025, 0.016), beard=0.03, temple=True, front=(1.7500, 5.0), scalp=1.30, lip=(0.70, 0.27, 0.24), seed=12, moles=[]),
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
    beard = blur(np.clip((orm - .5 - .28 * scalp + .12 * lips) / .1, 0, 1), 7) * (1 - scalp) * (1 - sm(.15, .5, lips)); beard = np.clip(beard * (.78 + .4 * np.exp(-((x / .035) ** 2))), 0, 1.1)
    if 'grow' in P:      # where it grows: cheeks, moustache, chin and jawline
        a, b, c = P['grow']; beard = beard * (a + (b - a) * np.exp(-((x / .027) ** 4)) * sm(1.612, 1.622, z) * sm(-.10, -.11, y) + (c - a) * sm(1.612, 1.598, z)); beard = blur(np.clip(beard, 0, 1.6), 3)
    g = rgb.mean(-1, keepdims=True); rgb = g + (rgb - g) * P['sat']; fh = (np.abs(x) < .04) & (z > 1.72) & (z < 1.745) & (y < -.11); tone = np.float32(P['face']) / np.median(rgb[fh], 0); print('tone', tone.round(3)); rgb *= tone      # face: sRGB of the bare forehead
    # blood under thin skin: nose, cheeks, ears; a fine pore / tone mottling keeps the face from looking airbrushed
    red = np.exp(-(((np.abs(x) - .042) / .02) ** 2 + ((z - 1.655) / .02) ** 2)) * (y < -.09) + .8 * np.exp(-((x / .014) ** 2 + ((z - 1.647) / .014) ** 2)) * (y < -.12) + .7 * (np.abs(x) > .078) * (z < 1.71) * (z > 1.61)
    rgb *= 1 + (np.float32([.03, -.05, -.045]) * red[..., None])
    n1 = rng.normal(0, 1, (N, N)).astype(np.float32); pores = blur(n1, 1) * 1.9 - blur(n1, 4) * 2; mott = blur(rng.normal(0, 1, (N, N)).astype(np.float32), 14) * 25
    rgb *= (1 + .035 * pores + .022 * np.clip(mott, -2, 2))[..., None]
    lp = np.clip(blur(lips, 3) * .8, 0, 1)[..., None]; rgb = rgb * (1 - lp) + (rgb * .4 + np.float32(P['lip']) * .6) * lp
    hc = np.float32(P['hair']) ** (1 / 2.2)              # paint in sRGB
    # beard: shadow under the skin, then short strokes running down and out along the jaw
    B = np.clip(beard * P['beard'], 0, 1); rgb = rgb * (1 - .34 * B[..., None]) + (hc * np.float32([1.15, 1, .95])) * .34 * B[..., None]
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
    strokes(B, int(52000 * min(1, .15 + P['beard'])), *P.get('stub', (11, .62) if P['beard'] > .4 else (3, .30)), .45)
    for mx, mz, mr in P.get('moles', []): k = np.exp(-(((x - mx) ** 2 + (z - mz) ** 2) / mr ** 2) ** 2)[..., None] * (y < -.03)[..., None]; rgb = rgb * (1 - .75 * k) + np.float32([.24, .13, .10]) * .75 * k      # (x, z, radius) in metres
    Sc = np.clip(scalp * 1.15, 0, 1) * P['scalp']; rgb = rgb * (1 - .72 * Sc[..., None]) + hc * .8 * .72 * Sc[..., None]; strokes(Sc, 60000, 9, .6, .3)
    rough = .47 + .16 * np.clip(mott * .1, -1, 1) * .3 + .05 * pores - .03 * lp[..., 0] + .2 * scalp + .13 * B - .07 * np.exp(-((x / .03) ** 2)) * (z > 1.64) * (z < 1.75) * (y < -.1)
    if 'shirt' in P: k = sm(.0008, -.0008, z - P['shirt'][0] - P['shirt'][1] * (y + .10))[..., None]; rgb = rgb * (1 - k) + .86 * k; rough = rough * (1 - k[..., 0]) + .9 * k[..., 0]      # white undershirt: top edge (height in front, rise towards the back)
    save(rgb, f'{out}/{code}_skin.png'); save(np.stack([np.ones_like(rough), rough, np.zeros_like(rough)], -1), f'{out}/{code}_orm.png')
    print('skin', code, 'beard', round(float(B.mean()), 3))
