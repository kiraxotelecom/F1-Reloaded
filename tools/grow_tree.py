# Park trees for F1 Reloaded, grown from scratch: a branch skeleton that grows into a clumpy crown (space colonisation),
# real modelled leaves rendered into leafy sprays, and sprays hung on the branch ends.
#   blender -b -P tools/grow_tree.py -- <out dir> <species: oak | lime | hornbeam> [preview.png]
# writes <species>.bin (trunk, leaves near / middle), <species>_leaf.webp (2x2 sprays), <species>_far.webp (8 views), bark.webp
import bpy, sys, math, json, struct, os
import numpy as np
from mathutils import Vector, Matrix
A = sys.argv[sys.argv.index('--') + 1:]; OUT, SP = A[0], A[1]; PREV = A[2] if len(A) > 2 else None
os.makedirs(OUT, exist_ok=True); pi = math.pi
S = dict(oak=dict(H=17.5, R=7.6, base=.24, trunk=.42, seed=3, lobes=15, card=1.75, n=(1250, 400), leaf=.105, shape='oak', col=(.115, .185, .035)),
         lime=dict(H=22, R=5.9, base=.17, trunk=.36, seed=11, lobes=17, card=1.7, n=(1250, 400), leaf=.10, shape='heart', col=(.125, .21, .040)),
         hornbeam=dict(H=9.5, R=4.3, base=.09, trunk=.17, seed=23, lobes=11, card=1.25, n=(850, 280), leaf=.085, shape='ovate', col=(.095, .165, .032)))[SP]
rng = np.random.default_rng(S['seed']); H, R = S['H'], S['R']; z0 = H * S['base']
unit = lambda v: v / np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True))

# ---------- crown: lobes round a core; growth points sit mostly near the lobes' skin ----------
cz = (z0 + H) / 2; hh = (H - z0) / 2; L = [(np.array([0, 0, cz]), np.array([R * .62, R * .62, hh * .8]))]
for i in range(S['lobes']):
    t = (i + .5) / S['lobes']; a = i * 2.39996 + rng.uniform(-.3, .3); u = 1 - 2 * t; w = math.sqrt(1 - u * u) ** .8
    prof = 1.0 if SP != 'lime' else (1.05 if u < 0 else 1 - .35 * u); r = rng.uniform(.30, .44) * R
    c = np.array([math.cos(a) * w * (R - r) * prof, math.sin(a) * w * (R - r) * prof, cz + u * (hh - r * .85)]); L.append((c, np.array([r, r, r * rng.uniform(.7, .92)])))
pts = []
for c, r in L:
    n = int(260 * (r[0] / R) ** 2 * 9); d = unit(rng.normal(size=(n, 3))); pts.append(c + d * r * rng.uniform(.62, 1, (n, 1)))
pts = np.concatenate(pts); inside = lambda p, k: np.min([np.sum(((p - c) / r) ** 2, -1) for c, r in L], 0) < k
pts = pts[~np.any([np.sum(((pts - c) / (r * .86)) ** 2, -1) < .5 for c, r in L[1:]], 0)]; pts = pts[pts[:, 2] > z0 * .9]; pts = pts[rng.permutation(len(pts))[:2600]]

# ---------- skeleton ----------
step = H / 46; nodes = [np.zeros(3)]; par = [-1]; d = np.array([rng.uniform(-.04, .04), rng.uniform(-.04, .04), 1.])
while nodes[-1][2] < z0 + .12 * H:
    d = unit(d + np.array([rng.normal() * .06, rng.normal() * .06, .05])); nodes.append(nodes[-1] + d * step); par.append(len(nodes) - 2)
live = pts.copy()
for it in range(110):
    N_ = np.array(nodes); D = np.linalg.norm(live[:, None] - N_[None], axis=2); k = D.argmin(1); m = D.min(1); ok = m < (H * .34 if it < 14 else H * .16)
    if not ok.any(): break
    for i in np.unique(k[ok]):
        v = unit(live[ok & (k == i)] - N_[i]).mean(0) + rng.normal(size=3) * .16 + np.array([0, 0, .10]); p = N_[i] + unit(v) * step
        if np.linalg.norm(N_ - p, axis=1).min() > step * .45: nodes.append(p); par.append(int(i))
    live = live[m > step * 1.25]
    if len(live) < 25: break
N_ = np.array(nodes); par = np.array(par); kids = [[] for _ in nodes]
for i, p in enumerate(par):
    if p >= 0: kids[p].append(i)
load = np.ones(len(nodes))
for i in range(len(nodes) - 1, 0, -1): load[par[i]] += load[i]
rad = np.maximum(.012, S['trunk'] * (load / load[0]) ** .46); root = np.exp(-N_[:, 2] / (.045 * H)); rad *= 1 + .55 * root
print('[skeleton]', len(nodes), 'nodes', flush=True)

# ---------- wood: tubes along the branches ----------
def wood(rmin, sides):
    P, Nn, U, C, I = [], [], [], [], []; frame = {}
    def ring(i, dirv, r, v, n):
        u = np.cross(dirv, [0.31, .95, .07]); u /= np.linalg.norm(u); w = np.cross(dirv, u); b = len(P)
        for j in range(n + 1):
            a = 2 * pi * j / n; q = u * math.cos(a) + w * math.sin(a); P.append(N_[i] + q * r * (1 + .07 * math.sin(a * 3 + i * .3) * (r > .1))); Nn.append(q); U.append((j / n * max(1, round(r * 9)), v)); C.append(min(1, .42 + .6 * min(1, max(0, 1 - N_[i][2] / (z0 * 2.2)))))
        return b
    def go(i, start):
        chain = [i]
        while True:
            ks = [k for k in kids[chain[-1]] if rad[k] >= rmin]
            if not ks: break
            ks.sort(key=lambda k: -load[k]); chain.append(ks[0])
            for k in ks[1:]: todo.append((k, chain[-2]))
        seq = ([start] if start is not None else []) + chain
        if len(seq) < 2: return
        k_ = 4 if rad[chain[0]] < .07 else 2; seq = seq[:1] + seq[1:-1][k_ - 1::k_] + seq[-1:]   # thin branches need few rings
        n = 3 if rad[chain[0]] < .05 else sides if rad[chain[0]] > .12 else 5; prev = None; v = 0
        for q, a in enumerate(seq):
            e = seq[min(q + 1, len(seq) - 1)]; s = seq[max(q - 1, 0)]; dv = unit(N_[e] - N_[s]); r = rad[a] if not (q == 0 and start is not None) else rad[chain[0]]
            if q: v += np.linalg.norm(N_[a] - N_[seq[q - 1]]) / 1.6
            b = ring(a, dv, r if q < len(seq) - 1 else r * .5, v, n)
            if prev is not None:
                for j in range(n): I.extend([prev + j, prev + j + 1, b + j, prev + j + 1, b + j + 1, b + j])
            prev = b
    todo = [(0, None)]
    while todo: go(*todo.pop())
    return dict(pos=np.array(P), nrm=np.array(Nn), uv=np.array(U), ao=np.array(C), index=np.array(I))
trunk = wood(dict(oak=.034, lime=.026, hornbeam=.020)[SP], 9); trunk1 = wood(dict(oak=.08, lime=.06, hornbeam=.045)[SP], 6)

# ---------- leaves: sprays at the branch ends, facing out, darker inside the crown ----------
tips = np.array([i for i in range(len(nodes)) if load[i] <= 3 and N_[i][2] > z0 * .8]); ctr = np.array([0, 0, cz - hh * .15])
def leaves(n, size):
    P, Nn, U, C, I = [], [], [], [], []; T = rng.choice(tips, n, replace=n > len(tips)); lo = np.array([R, R, hh])
    for q, i in enumerate(T):
        p = N_[i] + rng.normal(size=3) * step * .35; out = unit((p - ctr) / lo); br = unit(N_[i] - N_[par[i]]); ax = unit(br * .7 + out * .75 + rng.normal(size=3) * .42 + np.array([0, 0, -.12])); sd = unit(np.cross(ax, rng.normal(size=3) + out * .2)); s = size * rng.uniform(.78, 1.25)
        depth = min(1, np.linalg.norm((p - ctr) / lo)); ao = (.34 + .66 * depth ** 1.7) * (.80 + .20 * min(1, max(0, (p[2] - z0) / (H - z0) * 1.6))) * rng.uniform(.86, 1.1); cell = rng.integers(4); u0, v0 = (cell % 2) * .5, (cell // 2) * .5; b = len(P); fl = rng.random() < .5
        fn = np.cross(sd, ax); fn = fn if fn @ out > 0 else -fn
        for x, y in ((-.5, 0), (.5, 0), (.5, 1), (-.5, 1)):
            w = p + sd * x * s + ax * (y - .12) * s; w = w - out * (.16 * s * (y - .4) ** 2); P.append(w); Nn.append(unit(unit((w - ctr) / lo) * .95 + fn * .38 + np.array([0, 0, .22]))); U.append((u0 + (.5 - x if fl else x + .5) * .5, v0 + y * .5)); C.append(ao)
        I.extend([b, b + 1, b + 2, b, b + 2, b + 3])
    return dict(pos=np.array(P), nrm=np.array(Nn), uv=np.array(U), ao=np.array(C), index=np.array(I))
lv0 = leaves(S['n'][0], S['card']); lv1 = leaves(S['n'][1], S['card'] * 1.72)
allp = lv0['pos']; Hm = float(allp[:, 2].max()); Rm = float(np.percentile(np.hypot(allp[:, 0], allp[:, 1]), 98))

# ---------- file ----------
head = {}; blob = b''
for name, m in (('trunk0', trunk), ('trunk1', trunk1), ('leaves0', lv0), ('leaves1', lv1)):
    q = m['pos']; n = m['nrm']; a = dict(pos=np.stack([q[:, 0], q[:, 2], -q[:, 1]], 1).astype('f4'), nrm=np.round(np.stack([n[:, 0], n[:, 2], -n[:, 1]], 1) * 127).astype('i1'), uv=m['uv'].astype('f4'), ao=np.round(np.clip(m['ao'], 0, 1) * 255).astype('u1'), index=m['index'].astype('u2')); r = {}
    assert len(q) < 65536
    for k, v in a.items(): blob += b'\0' * (-len(blob) % 4); r[k] = [len(blob), int(v.size), v.dtype.str[1:]]; blob += v.tobytes()
    head[name] = r; print(name, 'tris', len(m['index']) // 3, flush=True)
FR = max(Hm, 2 * Rm) * 1.05; head['meta'] = dict(H=Hm, R=Rm, frame=FR)
h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-(len(h) + 4) % 4); open(f'{OUT}/{SP}.bin', 'wb').write(struct.pack('<I', len(h)) + h + blob); print('meta', head['meta'], (len(h) + len(blob)) // 1024, 'KB', flush=True)

# ---------- pictures ----------
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 40; sc.cycles.use_denoising = False; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'; sc.cycles.transparent_max_bounces = 24; sc.cycles.max_bounces = 6
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = 1
cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cd.clip_end = 500; cam = bpy.data.objects.new('c', cd); sc.collection.objects.link(cam); sc.camera = cam
def look(p, t): cam.location = p; cam.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
def render(path, rx, ry):
    sc.render.resolution_x, sc.render.resolution_y = rx, ry; sc.render.filepath = path; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(path); px = np.array(im.pixels[:], 'f4').reshape(ry, rx, 4); bpy.data.images.remove(im); os.remove(path); return px
def bleed(px, n=24):
    rgb = px[..., :3].copy(); m = px[..., 3] > .25; acc = rgb * m[..., None]; mean = acc.reshape(-1, 3).sum(0) / max(1, m.sum()); m = m.astype('f4')
    for _ in range(n):
        s = np.zeros_like(acc); c = np.zeros_like(m)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)): s += np.roll(acc, (dy, dx), (0, 1)); c += np.roll(m, (dy, dx), (0, 1))
        new = (m == 0) & (c > 0); acc[new] = s[new] / c[new][:, None]; m[new] = 1
    acc[m == 0] = mean; o = px.copy(); o[..., :3] = acc; return o
def save(px, name):
    # lossless alpha matters more than size: webp at high quality keeps both small; colour under alpha 0 must survive, so alpha never reaches 0
    px = px.copy(); px[..., 3] = np.maximum(px[..., 3], 1.2 / 255); H_, W_ = px.shape[:2]; im = bpy.data.images.new('o', W_, H_, alpha=True); im.alpha_mode = 'STRAIGHT'; im.pixels.foreach_set(px.ravel()); im.filepath_raw = f'{OUT}/{name}.png'; im.file_format = 'PNG'; im.save()
def mat(n, build):
    m = bpy.data.materials.new(n); m.use_nodes = True; nt = m.node_tree; b = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value = .9; b.inputs['Specular IOR Level'].default_value = 0; build(nt, b); return m

# leaves really modelled: outline, a fold along the midrib, a little curl
def outline(k):
    n = 14; y = np.linspace(0, 1, n)
    if k == 'oak': w = (.10 + .30 * np.sin(pi * y ** .8) ** .9) * (1 + .30 * np.cos(y * 7 * pi)) * (y > 0) * (y < 1) + .012
    elif k == 'heart': w = .44 * np.sin(pi * np.minimum(1, y * .86 + .14)) ** .8 * (1 - .25 * y); w[-1] = .004
    else: w = .31 * np.sin(pi * y ** .85) ** .85 + .004
    return y, w
ly, lw = outline(S['shape'])
def spray(seed):
    r = np.random.default_rng(seed); V, F, K = [], [], []; tw = []
    def leaf(p, a, size):
        # a = angle in the picture plane; tilt out of it at random
        T = Matrix.Translation(p) @ Matrix.Rotation(a, 4, 'Y') @ Matrix.Rotation(r.normal() * .55, 4, 'Z') @ Matrix.Rotation(r.normal() * .5, 4, 'X'); o = len(V); g = float(np.clip(r.normal(.5, .22), 0, 1)); cu = r.uniform(.05, .3)
        for y, ww in zip(ly, lw):
            for s in (-1, 0, 1): V.append(T @ Vector((s * ww * size, (-.10 * abs(s) * ww * 2 + cu * y * y * .5) * size, (y + .12) * size)))
        for i in range(len(ly) - 1):
            for s in (0, 1): F.append((o + i * 3 + s, o + i * 3 + s + 1, o + i * 3 + s + 4, o + i * 3 + s + 3)); K.append(g)
    def twig(p, a, ln, lv):
        q = Vector(p); n = max(3, int(ln / .046)); st = ln / n; side = 1
        for i in range(n):
            a += r.normal() * .09; nq = q + Vector((math.sin(a), r.normal() * .10, math.cos(a))) * st; tw.append((q.copy(), nq.copy(), .006 * (1 - .6 * i / n) * (1 if lv else 1.6)))
            q = nq; side = -side; t = (i + 1) / n
            if lv == 0 and .12 < t < .93: twig(q, a + side * r.uniform(.55, 1.0), ln * r.uniform(.34, .52) * (1.12 - .55 * t), 1)
            if lv or t > .3:
                for s in (side, -side) if lv else (side,): leaf(q, a + s * r.uniform(.5, 1.25), S['leaf'] * r.uniform(.8, 1.2) / S['card'] * 1.25)
        leaf(q, a, S['leaf'] / S['card'] * 1.6)
    twig((0, 0, .01), r.normal() * .06, .82, 0)
    me = bpy.data.meshes.new('l'); me.from_pydata([tuple(v) for v in V], [], F); at = me.attributes.new('k', 'FLOAT', 'FACE'); at.data.foreach_set('value', K); o = bpy.data.objects.new('l', me); sc.collection.objects.link(o); objs = [o]
    TV, TF = [], []
    for a, b, rr in tw:
        dv = (b - a).normalized(); u = dv.orthogonal().normalized(); v = dv.cross(u); k = len(TV)
        for e in (a, b): TV += [tuple(e + (u * math.cos(t) + v * math.sin(t)) * rr) for t in (0, 2.1, 4.2)]
        TF += [(k + j, k + (j + 1) % 3, k + 3 + (j + 1) % 3, k + 3 + j) for j in range(3)]
    m2 = bpy.data.meshes.new('t'); m2.from_pydata(TV, [], TF); o2 = bpy.data.objects.new('t', m2); sc.collection.objects.link(o2); objs.append(o2); return objs
def leafmat(nt, b):
    c = np.array(S['col']); at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'k'; rp = nt.nodes.new('ShaderNodeValToRGB'); e = rp.color_ramp.elements
    e[0].color = (*(c * (.55, .62, .6)), 1); e[1].color = (*(c * (1.9, 1.62, 1.35)), 1); x = e.new(.5); x.color = (*c, 1); x = e.new(.78); x.color = (*(c * (1.32, 1.25, 1.05)), 1)
    geo = nt.nodes.new('ShaderNodeNewGeometry'); mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MIX'; mx.inputs[7].default_value = (*(c * (1.45, 1.3, 1.9)), 1); mt_ = nt.nodes.new('ShaderNodeMath'); mt_.operation = 'MULTIPLY'; mt_.inputs[1].default_value = .55
    nt.links.new(geo.outputs['Backfacing'], mt_.inputs[0]); nt.links.new(mt_.outputs[0], mx.inputs[0]); nt.links.new(at.outputs['Fac'], rp.inputs[0]); nt.links.new(rp.outputs[0], mx.inputs[6]); nt.links.new(mx.outputs[2], b.inputs['Base Color'])
LM = mat('leaf', leafmat); TM = mat('twig', lambda nt, b: b.inputs['Base Color'].__setattr__('default_value', (.05, .035, .02, 1)))
CELL = 512; at_ = np.zeros((CELL * 2, CELL * 2, 4), 'f4'); cd.ortho_scale = 1.12
for k in range(4):
    ob = spray(100 * S['seed'] + k); ob[0].data.materials.append(LM); ob[1].data.materials.append(TM); look((0, -10, .54), (0, 0, .54)); x, y = k % 2, k // 2; px = render(f'{OUT}/_{SP}{k}.png', CELL, CELL)
    px[:, :3, 3] = 0; px[:, -3:, 3] = 0; px[-3:, :, 3] = 0; px[:2, :, 3] = 0; at_[y * CELL:(y + 1) * CELL, x * CELL:(x + 1) * CELL] = px
    for o in ob: bpy.data.objects.remove(o)
at_ = bleed(at_); save(at_, SP + '_leaf'); print('[spray] cover', (at_[..., 3] > .5).mean(), flush=True)

# bark, tileable: ridges along the stem
if SP == 'oak':
    n = 512; yy, xx = np.mgrid[0:n, 0:n] / n * 2 * pi; r = np.random.default_rng(1); f = np.zeros((n, n))
    for _ in range(90): kx, ky = r.integers(3, 34), r.integers(-5, 6); f += np.cos(kx * xx + ky * yy + r.uniform(0, 6.3)) / kx ** .45
    f /= f.std(); g = np.zeros((n, n))
    for _ in range(50): g += np.cos(r.integers(-4, 5) * xx + r.integers(-4, 5) * yy + r.uniform(0, 6.3))
    g /= g.std(); v = np.clip(.5 + .24 * np.tanh(f) + .06 * g, .06, 1)[..., None]; c = np.array([.30, .26, .215]) * v * 1.5 + np.clip(g - 1, 0, 1)[..., None] * np.array([.0, .03, 0]); px = np.ones((n, n, 4), 'f4'); px[..., :3] = np.clip(c, 0, 1); save(px, 'bark')

# ---------- distant pictures: 8 views of the full tree under a white sky ----------
def obj(m, n):
    me = bpy.data.meshes.new(n); me.from_pydata(m['pos'].tolist(), [], m['index'].reshape(-1, 3).tolist()); uv = me.uv_layers.new(name='uv'); li = np.empty(len(me.loops), 'i4'); me.loops.foreach_get('vertex_index', li); uv.data.foreach_set('uv', m['uv'][li].ravel().astype('f4')); at = me.attributes.new('ao', 'FLOAT', 'POINT'); at.data.foreach_set('value', m['ao'].astype('f4')); o = bpy.data.objects.new(n, me); sc.collection.objects.link(o); return o
li_ = bpy.data.images.load(f'{OUT}/{SP}_leaf.png')
def card(nt, b):
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = li_; at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'ao'; mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; nt.links.new(t.outputs[0], mx.inputs[6]); nt.links.new(at.outputs['Fac'], mx.inputs[7]); g = nt.nodes.new('ShaderNodeMath'); g.operation = 'GREATER_THAN'; g.inputs[1].default_value = .45; nt.links.new(t.outputs[1], g.inputs[0])
    out = next(x for x in nt.nodes if x.type == 'OUTPUT_MATERIAL'); em = nt.nodes.new('ShaderNodeEmission'); tr = nt.nodes.new('ShaderNodeBsdfTransparent'); ms = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(mx.outputs[2], em.inputs[0]); nt.links.new(g.outputs[0], ms.inputs[0]); nt.links.new(tr.outputs[0], ms.inputs[1]); nt.links.new(em.outputs[0], ms.inputs[2]); nt.links.new(ms.outputs[0], out.inputs[0])
def barkm(nt, b):
    out = next(x for x in nt.nodes if x.type == 'OUTPUT_MATERIAL'); em = nt.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value = (.055, .042, .030, 1); nt.links.new(em.outputs[0], out.inputs[0])
a, b_ = obj(lv0, 'lv'), obj(trunk, 'tr'); a.data.materials.append(mat('card', card)); b_.data.materials.append(mat('bark', barkm)); sc.cycles.samples = 24
F_ = 384; far = np.zeros((F_, F_ * 8, 4), 'f4'); cd.ortho_scale = FR
for k in range(8):
    th = k * pi / 4; look((60 * math.cos(th), 60 * math.sin(th), FR / 2), (0, 0, FR / 2)); far[:, k * F_:(k + 1) * F_] = render(f'{OUT}/_{SP}f{k}.png', F_, F_)
far[:, ::F_, 3] = 0; far[:, F_ - 1::F_, 3] = 0; save(bleed(far, 12), SP + '_far'); print('[done]', SP, flush=True)
