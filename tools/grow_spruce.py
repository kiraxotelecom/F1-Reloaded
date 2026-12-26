# Ardennes spruce for F1 Reloaded: straight stem, whorls of drooping branches, needles modelled and rendered into fronds.
# Same files as tools/grow_tree.py, which this follows.   blender -b -P tools/grow_spruce.py -- <out dir> <spruce | spruce_tall>
import bpy, sys, math, json, struct, os
import numpy as np
from mathutils import Vector, Matrix
A = sys.argv[sys.argv.index('--') + 1:]; OUT, SP = A[0], A[1]; os.makedirs(OUT, exist_ok=True); pi = math.pi
S = dict(spruce=dict(H=24, R=4.7, base=.035, trunk=.27, seed=5, gap=.80, col=(.040, .080, .028)),
         spruce_tall=dict(H=29, R=4.2, base=.30, trunk=.27, seed=9, gap=.95, col=(.040, .080, .028)))[SP]
rng = np.random.default_rng(S['seed']); H, R = S['H'], S['R']; z0 = H * S['base']
unit = lambda v: v / np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True))

# ---------- branches: whorl by whorl, long and hanging below, short and rising at the top ----------
BR = []; z = z0; a0 = 0
while z < H * .985:
    t = (z - z0) / (H - z0); L = R * ((1 - t) ** .82 * min(1, .62 + t * 3.2) if SP == 'spruce' else (1 - t) ** .75 * min(1, .45 + t * 3.5)) + .16; n = int(rng.integers(5, 8)) if t < .93 else 4; a0 += rng.uniform(.3, .9)
    for k in range(n):
        ln = L * rng.uniform(.62, 1.22) * (rng.random() > .05 or .4); BR.append((z + rng.uniform(-.25, .25) * S['gap'], a0 + 2 * pi * k / n + rng.normal() * .16, ln, .30 - .75 * (1 - t) ** 1.2 + rng.normal() * .07))
    z += S['gap'] * (1.05 - .62 * t)
def along(b, u):   # point at u (0-1) of a branch: hangs, then lifts its tip
    z, a, l, s = b; r = l * u; return np.array([math.cos(a) * r, math.sin(a) * r, z + l * (s * u + .28 * u ** 3)])
def tube(P, N, U, C, I, path, rad, n):
    prev = None; v = 0
    for q, p in enumerate(path):
        d = unit(path[min(q + 1, len(path) - 1)] - path[max(q - 1, 0)]); u = unit(np.cross(d, [.31, .95, .07])); w = np.cross(d, u); b = len(P)
        if q: v += np.linalg.norm(p - path[q - 1]) / 1.6
        for j in range(n + 1):
            a = 2 * pi * j / n; e = u * math.cos(a) + w * math.sin(a); P.append(p + e * rad[q]); N.append(e); U.append((j / n * max(1, round(rad[q] * 9)), v)); C.append(.42 if p[2] > z0 + 1 else .62)
        if prev is not None:
            for j in range(n): I.extend([prev + j, prev + j + 1, b + j, prev + j + 1, b + j + 1, b + j])
        prev = b
def wood(n, every):
    P, N, U, C, I = [], [], [], [], []; zs = np.linspace(0, H * .97, 12); tube(P, N, U, C, I, [np.array([.05 * math.sin(z * .2), .04 * math.cos(z * .17), z]) for z in zs], [S['trunk'] * (1 - z / H * .96) * (1 + .5 * math.exp(-z / .6)) for z in zs], n)
    if every:
        for b in BR[::every]: tube(P, N, U, C, I, [along(b, u) for u in (0, .5, .9)], [.035 * (b[2] / R) + .012, .02, .006], 3)
        if SP == 'spruce_tall':   # dead stubs on the bare stem
            for q in range(26): a = rng.uniform(0, 6.3); z = rng.uniform(H * .08, z0); l = rng.uniform(.5, 1.7); d = np.array([math.cos(a), math.sin(a), -.18]); tube(P, N, U, C, I, [np.array([0, 0, z]), np.array([0, 0, z]) + d * l], [.022, .005], 3)
    return dict(pos=np.array(P), nrm=np.array(N), uv=np.array(U), ao=np.array(C), index=np.array(I))
trunk, trunk1 = wood(9, 1), wood(5, 0)

# ---------- fronds: a flat one along each branch, hanging ones under it ----------
def leaves(level):
    P, Nn, U, C, I = [], [], [], [], []
    def card(p, ax, sd, w, l, cell, ao, nout):
        u0, v0 = (cell % 2) * .5, (cell // 2) * .5; b = len(P); fl = rng.random() < .5
        for x, y in ((-.5, 0), (.5, 0), (.5, 1), (-.5, 1)):
            q = p + sd * x * w + ax * y * l; P.append(q); Nn.append(unit(nout + sd * x * .5)); U.append((u0 + (.5 - x if fl else x + .5) * .5, v0 + y * .5)); C.append(ao * (.55 + .45 * min(1, np.hypot(q[0], q[1]) / max(.3, R * (1 - (q[2] - z0) / (H - z0)) + .2))))
        I.extend([b, b + 1, b + 2, b, b + 2, b + 3])
    for i, b in enumerate(BR):
        if level and i % 2 and b[2] > .8: continue
        z, a, l, s = b; t = (z - z0) / (H - z0); out = np.array([math.cos(a), math.sin(a), 0]); sd = np.array([-math.sin(a), math.cos(a), 0]); ao = rng.uniform(.80, 1.08) * (.72 + .28 * min(1, t * 2.2)); up = np.array([0, 0, 1.])
        p0, p1 = along(b, .06), along(b, 1.05); ax = unit(p1 - p0); ln = np.linalg.norm(p1 - p0) * 1.08; k = 1.55 if level else 1.0; tw = rng.normal() * .30; s2 = unit(sd * math.cos(tw) + up * math.sin(tw)); card(p0, ax, s2, max(.5, min(2.5, ln * .74)) * k, ln, int(rng.integers(2)), ao, unit(out * .72 + up * .75))
        n = (0 if l < .7 else 1 if l < 1.6 else 2 if level == 0 else 1)
        for q in range(n):   # curtain: hangs from the branch, seen from the side
            u = (.30, .72)[q] if n == 2 else .5; m = along(b, u); w = min(2.3, l * (.62 if n == 2 else .95)) * (1.25 if level else 1); h = rng.uniform(.75, 1.15) * min(1.7, .5 + l * .38) * (1.25 if level else 1); yw = rng.normal() * .5; d = unit(out * math.cos(yw) + sd * math.sin(yw)); card(m + up * .10, unit(-up + out * .10), d, w, h, 2 + int(rng.integers(2)), ao * .86, unit(out * 1.0 + up * .20 + sd * rng.normal() * .3))
        if level == 0 and l > 1.2:   # tip across the view, so the outline is full from every side
            m = along(b, .80); card(m + up * .18, unit(-up * .9 + out * .5), sd, min(2., l * .7), min(1.5, .5 + l * .3), 2 + int(rng.integers(2)), ao, unit(out + up * .35))
    for q in range(3): a = q * pi / 3; card(np.array([0, 0, H * .955]), up, np.array([math.cos(a), math.sin(a), 0]), .55, H * .05, 0, 1, unit(np.array([math.cos(a + 1.6), math.sin(a + 1.6), .5])))
    return dict(pos=np.array(P), nrm=np.array(Nn), uv=np.array(U), ao=np.array(C), index=np.array(I))
up = np.array([0, 0, 1.]); lv0 = leaves(0); lv1 = leaves(1)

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

# fronds: a stem, side twigs, side twigs of those; short needles all round every twig
def spray(kind, seed):
    r = np.random.default_rng(seed); V, F, K, TV, TF = [], [], [], [], []
    def seg(a, b, rr):
        d = (b - a).normalized(); u = d.orthogonal().normalized(); v = d.cross(u); k = len(TV)
        for e in (a, b): TV.extend([tuple(e + (u * math.cos(t) + v * math.sin(t)) * rr) for t in (0, 2.1, 4.2)])
        TF.extend([(k + j, k + (j + 1) % 3, k + 3 + (j + 1) % 3, k + 3 + j) for j in range(3)])
    def needles(a, b, dens, ln):
        d = b - a; L = d.length; d.normalize(); u = d.orthogonal().normalized(); v = d.cross(u); g = float(np.clip(r.normal(.45, .2), 0, 1))
        for q in range(max(2, int(L * dens))):
            t = r.uniform(0, 1); an = r.uniform(0, 6.3); s = u * math.cos(an) + v * math.sin(an); e = (s * .75 + d * .85).normalized(); p = a + d * (t * L); w = e.cross(Vector((0, 1, 0))); w = (w.normalized() if w.length > .05 else u) * .0021; k = len(V); n = ln * r.uniform(.75, 1.2)
            V.extend([tuple(p - w), tuple(p + w), tuple(p + e * n + w * .4), tuple(p + e * n - w * .4)]); F.append((k, k + 1, k + 2, k + 3)); K.append(float(np.clip(g + r.normal() * .15 + .25 * (t > .7), 0, 1)))
    def twig(p, a, ln, lv, droop):
        n = max(2, int(ln / .035)); st = ln / n; q = Vector(p); side = 1
        for i in range(n):
            a += r.normal() * .05; a += droop * (1 if math.sin(a) < 0 else -1) * .0 ; nq = q + Vector((math.sin(a), r.normal() * .06, math.cos(a))) * st; seg(q, nq, .0045 * (1 - .6 * i / n) * (1.7 if lv == 0 else 1)); needles(q, nq, 430 if lv else 360, .026); q = nq; t = (i + 1) / n
            if lv < 2 and .05 < t < .97 and (lv == 0 or i % 2 == 0):
                for sd in ((-1, 1) if lv == 0 else (side,)):
                    l2 = ln * (.46 * math.sin(pi * min(1, .16 + t * .80)) ** .9 if kind == 'flat' else .30 * (1 - .55 * t) + .07) * r.uniform(.72, 1.12) if lv == 0 else ln * .30 * (1 - .5 * t)
                    if l2 > .03: twig(q, a + sd * r.uniform(.72, 1.0), l2, lv + 1, droop)
                side = -side
    if kind == 'flat': twig((0, 0, .01), r.normal() * .04, .94, 0, 0)
    else:   # curtain: many hanging twigs side by side under a branch
        for x in np.linspace(-.46, .46, 13): twig((x + r.normal() * .02, r.normal() * .04, .0), r.normal() * .10, r.uniform(.45, .98) * (1 - 1.45 * abs(x)), 1, 0)
        seg(Vector((-.5, 0, .005)), Vector((.5, 0, .012)), .008)
    me = bpy.data.meshes.new('l'); me.from_pydata(V, [], F); at = me.attributes.new('k', 'FLOAT', 'FACE'); at.data.foreach_set('value', K); o = bpy.data.objects.new('l', me); m2 = bpy.data.meshes.new('t'); m2.from_pydata(TV, [], TF); o2 = bpy.data.objects.new('t', m2); sc.collection.objects.link(o); sc.collection.objects.link(o2); return o, o2
def leafmat(nt, b):
    c = np.array(S['col']); at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'k'; rp = nt.nodes.new('ShaderNodeValToRGB'); e = rp.color_ramp.elements
    e[0].color = (*(c * (.55, .62, .6)), 1); e[1].color = (*(c * (1.9, 1.62, 1.35)), 1); x = e.new(.5); x.color = (*c, 1); x = e.new(.78); x.color = (*(c * (1.32, 1.25, 1.05)), 1)
    geo = nt.nodes.new('ShaderNodeNewGeometry'); mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MIX'; mx.inputs[7].default_value = (*(c * (1.45, 1.3, 1.9)), 1); mt_ = nt.nodes.new('ShaderNodeMath'); mt_.operation = 'MULTIPLY'; mt_.inputs[1].default_value = .55
    nt.links.new(geo.outputs['Backfacing'], mt_.inputs[0]); nt.links.new(mt_.outputs[0], mx.inputs[0]); nt.links.new(at.outputs['Fac'], rp.inputs[0]); nt.links.new(rp.outputs[0], mx.inputs[6]); nt.links.new(mx.outputs[2], b.inputs['Base Color'])
LM = mat('leaf', leafmat); TM = mat('twig', lambda nt, b: b.inputs['Base Color'].__setattr__('default_value', (.06, .036, .02, 1)))
CELL = 512; at_ = np.zeros((CELL * 2, CELL * 2, 4), 'f4'); cd.ortho_scale = 1.06
for k in range(4):
    ob = spray('flat' if k < 2 else 'hang', 100 * S['seed'] + k); ob[0].data.materials.append(LM); ob[1].data.materials.append(TM); look((0, -10, .50), (0, 0, .50)); x, y = k % 2, k // 2; px = render(f'{OUT}/_{SP}{k}.png', CELL, CELL)
    px[:, :3, 3] = 0; px[:, -3:, 3] = 0; px[-3:, :, 3] = 0; px[:2, :, 3] = 0; at_[y * CELL:(y + 1) * CELL, x * CELL:(x + 1) * CELL] = px
    for o in ob: bpy.data.objects.remove(o)
at_ = bleed(at_); save(at_, SP + '_leaf'); print('[spray] cover', (at_[..., 3] > .5).mean(), flush=True)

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
