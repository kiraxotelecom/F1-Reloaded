# F1 Reloaded - driver v3: hairstyles as alpha-tested hair cards grown on the scalp (one GLB mesh per style, tinted per driver).
# Cards start along the scalp normal, follow the flow away from the crown and settle under gravity without entering the head.
import bpy, numpy as np, math, skin
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
CROWN = Vector((0.012, 0.035, 1.80))
# n cards, top/side/nape length (m), lift 0..1, mess, sweep (+ = towards his left), front: extra forward throw of the fringe
STYLES = {'crop': dict(n=6400, top=.024, side=.0065, nape=.005, lift=.30, mess=.7, sweep=-.10, w=.0060, seed=6, temple=True, front=(1.7470, 5.5), curl=(.0050, .95, .0145)),      # short curly top, faded sides
          'tousled': dict(n=2900, top=.058, side=.020, nape=.013, lift=.72, mess=.75, sweep=-.75, w=.0085, seed=4),
          # combed styles: L (top, side, how much shorter at the back), H height of the pile (top, side), lim fringe edge (height, slope towards his left, raggedness),
          # amp / turns: size and number of the waves, x: sideways flow (over the top, change past the parting), ear: where the sides stop (in front of, over the ear)
          'fringe': dict(comb=True, n=3300, w=.0092, seed=9, L=(.118, .030, .55), H=(.033, .0065), lim=(1.7415, 0, .013), amp=(.0056, .0010), turns=6.0, x=(-.62, 1.45), ear=(1.668, 1.700)),
          'wavy': dict(comb=True, n=3300, w=.0088, seed=43, L=(.128, .046, .45), H=(.043, .013), lim=(1.7470, .26, .022), amp=(.0086, .0046), turns=6.4, x=(-.70, 1.55), ear=(1.664, 1.688), lock=17, seg=9, guides=230),
          'sidepart': dict(comb=True, n=4300, w=.0084, seed=33, L=(.112, .016, .45), H=(.027, .0050), lim=(1.7290, .16, .010), amp=(.0018, .0006), turns=3.0, x=(-1.05, 1.60), ear=(1.676, 1.712), lock=15, seg=8, guides=230, fwd=.60, calm=.35, part=(.050, .078), temple=True)}


def strand_texture(path, N=1024, cols=8):
    """8 strips of strands, root at v=0; grey (tinted by the material), alpha = strands thinning to the tips"""
    r = np.random.default_rng(1); a = np.zeros((N, N), np.float32); c = np.full((N, N), .55, np.float32); W = N // cols; v = np.arange(N) / N
    for k in range(cols):
        cnt = 34 if k < 6 else 16
        for s in range(cnt):
            x0 = r.uniform(.1, .9); x1 = .5 + (x0 - .5) * r.uniform(.25, .95) + r.normal(0, .05); end = r.uniform(.6, 1.0) if s > 3 else 1.0; w = r.uniform(1.2, 3.0); sh = r.uniform(.35, 1.0); ph = r.uniform(0, 6)
            x = (x0 + (x1 - x0) * v ** 1.4 + .012 * np.sin(v * 7 + ph)) * W; ww = w * np.clip((end - v) / .35, 0, 1) ** .6
            for dx in range(-3, 4):
                xi = np.clip(x + dx, 1, W - 2).astype(int) + k * W; cov = np.clip(ww / 2 + .5 - np.abs(xi - k * W + .5 - x), 0, 1); y = np.arange(N); up = cov > a[y, xi]
                a[y, xi] = np.maximum(a[y, xi], cov); c[y[up], xi[up]] = sh
    im = bpy.data.images.new('hair_strands', N, N, alpha=True); im.pixels.foreach_set(np.stack([c, c, c, a], -1).ravel()); im.filepath_raw = path; im.file_format = 'PNG'; im.save(); return im


def sm(a, b, x):
    t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)


def cap_rim(y): return 1.738 - .066 * min(1, max(0, (y + .165) / .225))      # tools/driver_v2/cap.py edge_z


def comb(root, n0, bvh, rng, cl, cl2, S):
    """longer hair combed over the head: walks along the scalp at a chosen height, so it lies in waves instead of standing up.
    Parted high on his left; the top falls forward and to his right as a wavy fringe, the sides lie flat."""
    top = sm(1.728, 1.768, root.z); back = sm(.03, .075, root.y); layer = rng.random(); side = sm(*S.get('part', (.030, .066)), root.x + .012 * cl.x); cl, cl2 = cl * S.get('calm', 1), cl2 * S.get('calm', 1)
    fl = Vector((S['x'][0] + S['x'][1] * side + .38 * cl.x * S.get('fwd', 1), -S.get('fwd', 1.0) + .3 * cl.y, 0)) * top + Vector(((.1 if root.x > 0 else -.1) + .12 * cl.x, .30 + .1 * cl.y, -1)) * (1 - top)
    if back > 0: fl = fl * (1 - back) + Vector((root.x * 5 + .35 * cl.x, .5, -1)) * back
    L = (S['L'][0] * (1 - S['L'][2] * back) * top + (S['L'][1] + .012 * sm(1.66, 1.73, root.z)) * (1 - top)) * rng.uniform(.75, 1.12); H = (S['H'][0] * top + S['H'][1] * (1 - top)) * (1 - .35 * back)
    lim = S['lim'][0] + S['lim'][1] * root.x + S['lim'][2] * cl2.x + .006 * rng.normal(); ph = 2.2 * cl.z + 1.1 * cl2.z; amp = S['amp'][0] * top + S['amp'][1] * (1 if S['amp'][1] < .002 else 1 - top); step = .004; p = root.copy(); pts = [root - n0 * .001]; s = 0.0
    while s < L:
        q, nn, _, _ = bvh.find_nearest(p); f = fl - nn * fl.dot(nn); f = f.normalized() if f.length > 1e-5 else Vector((0, -1, 0)); k = s / L; w = nn.cross(f)
        f2 = (f + w * (math.cos(S['turns'] * k * 1.25 + ph) * amp * 90 * .9)).normalized(); p = q + f2 * step; s += step
        q, nn, _, _ = bvh.find_nearest(p); rise = math.sin(math.pi * min(1, k * 1.15) ** .62) if k * 1.15 < 1 else 0.0; h = .0022 + layer * H * (.25 + .75 * rise) + .0035 * top * k * (1 + cl2.y); pts.append(q + nn * h); p = q
        if q.z < S['ear'][0] and q.y < .012 or (abs(q.x) > .066 and -.070 < q.y < -.012 and q.z < S['ear'][1]): break      # clear of the ears
        if q.y < -.085 and q.z < lim and top > .3: break
        if S.get('temple') and q.y < -.055 and q.z < 1.7395 + .13 * q.x + .004 * cl2.x and abs(q.x) < .060 + .012 * sm(1.725, 1.700, q.z): break      # keeps the forehead clear
        if S.get('temple') and root.x > .030 and q.y < -.070 and q.x < root.x - .010 and q.z < 1.756: break      # no lock from the parting across the forehead
    m = len(pts) - 1; return pts, top, back, layer, m


def build(style, tex, color=(.055, .032, .020), part=None):
    """part: 'low' = cards that stay visible under the cap, 'top' = the rest, None = all"""
    P = STYLES[style]; rng = np.random.default_rng(P['seed']); head = bpy.data.objects['DRV_Head']; me = head.data
    vs = [v.co.copy() for v in me.vertices]; ca = me.color_attributes['ScalpMask']; mk = [c.color[0] for c in ca.data]
    me.calc_loop_triangles(); T = [tuple(t.vertices) for t in me.loop_triangles]; bvh = BVHTree.FromPolygons(vs, T)
    if ca.domain != 'POINT': raise Exception('ScalpMask domain ' + ca.domain)
    mk = [max(m, float(skin.hairzone(v.x, v.y, v.z))) for m, v in zip(mk, vs)]
    if P.get('temple'): mk = [max(m, float(skin.temple(v.x, v.y, v.z))) for m, v in zip(mk, vs)]
    if P.get('front'): mk = [max(m, float(skin.front(v.x, v.y, v.z, P['front']))) for m, v in zip(mk, vs)]
    S = [t for t in T if min(mk[i] for i in t) > .12 and max(vs[i].z for i in t) > 1.60]
    ar = np.array([((vs[b] - vs[a]).cross(vs[c] - vs[a])).length * (1.0 if vs[a].z > 1.755 else 1.35) for a, b, c in S]); pick = rng.choice(len(S), P['n'], p=ar / ar.sum())
    V, F, UV, CO, NO = [], [], [], [], []; ctr = Vector((0, -.045, 1.70)); SEG = 5
    def emit(pts, SEG, top, shade, r):
        if part and (part == 'low') != (max(q.z - cap_rim(q.y) for q in pts) < .002): return
        wm, col, roll = r; w = P['w'] * wm * (.72 + .28 * top); b0 = len(V)
        for i, q in enumerate(pts):
            tg = (pts[min(i + 1, SEG)] - pts[max(i - 1, 0)]).normalized(); out = bvh.find_nearest(q)[1]; sd = tg.cross(out).normalized(); sd = (sd + out * roll * .5).normalized(); k = i / SEG; hw = w * .5 * (1 - .35 * k)
            nr = ((q - ctr).normalized() * .65 + out * .35).normalized()
            for s in (-1, 1):
                V.append(q + sd * hw * s); UV.append(((col + (.5 + .49 * s)) / 8, .004 + .99 * k)); nv = (nr + sd * s * .45).normalized(); NO.append(nv)
                ao = shade * (.42 + .58 * min(1, k * 1.7)) * (.8 + .2 * top); CO.append((min(1, ao),) * 3 + (1,))
        for i in range(SEG): F.append((b0 + 2 * i, b0 + 2 * i + 1, b0 + 2 * i + 3, b0 + 2 * i + 2))

    # locks: guide strands that the strands around them follow, closing in towards the tip
    guides = []; gt_ = None
    if P.get('guides'):
        for t in rng.choice(len(S), P['guides'] * 2, p=ar / ar.sum()):
            root = sum((vs[i] for i in S[t]), Vector()) / 3; n = bvh.find_nearest(root)[1].normalized(); n = -n if n.dot(root - ctr) < 0 else n
            if any((root - g[0]).length < .0085 for g in guides): continue
            cl = noise.noise_vector(root * P['lock']); cl2 = noise.noise_vector(root * P['lock'] * 2.4 + Vector((7, 3, 1))); raw, top, back, layer, m = comb(root, n, bvh, rng, cl, cl2, P)
            if m < 5: continue
            gp = [raw[min(m - 1, int(i * m / 24))].lerp(raw[min(m, int(i * m / 24) + 1)], i * m / 24 % 1) for i in range(25)]
            for _ in range(14): gp = [gp[0]] + [(gp[i - 1] + gp[i] * 2 + gp[i + 1]) / 4 for i in range(1, 24)] + [gp[24]]      # no kinks
            guides.append((root, gp, top, layer, rng.uniform(.70, 1.35), rng.uniform(.35, .8)))
        gt_ = KDTree(len(guides)); [gt_.insert(g[0], i) for i, g in enumerate(guides)]; gt_.balance(); print('hair locks', len(guides))
    for t in pick:
        a, b, c = S[t]; u, v = rng.random(2)
        if u + v > 1: u, v = 1 - u, 1 - v
        root = vs[a] + (vs[b] - vs[a]) * u + (vs[c] - vs[a]) * v; n = bvh.find_nearest(root)[1].normalized()
        if n.dot(root - ctr) < 0: n = -n
        if gt_ and rng.random() < .84:
            _, gi, gd = gt_.find(root)
            if gd < .022:
                g0, gp, top, lay, gs, tight = guides[gi]; off = root - g0; end = rng.uniform(.72, 1.0); SEG = P['seg'] if top > .4 else 6; dep = rng.random(); pts = []
                for i in range(SEG + 1):
                    k = i / SEG * end; j = min(23, int(k * 24)); q = gp[j].lerp(gp[j + 1], k * 24 - j) + off * (1 - .72 * tight * sm(0, .9, k)); l, nn, _, _ = bvh.find_nearest(q); hh = (q - l).dot(nn); lo = .0015 + .004 * dep * min(1, 4 * k)
                    pts.append(q + nn * max(0, lo - hh) + nn * (.0045 * (dep - .5) * min(1, 3 * k)))
                pts[0] = root - n * .001; emit(pts, SEG, top, gs * (.60 + .55 * dep) * (.70 + .45 * lay), (rng.uniform(.7, 1.15), int(rng.integers(0, 8)), rng.normal(0, .2))); continue
        if P.get('comb'):
            lk = P.get('lock'); cl = noise.noise_vector(root * (lk or 34)); cl2 = noise.noise_vector(root * (lk * 2.4 if lk else 85) + Vector((7, 3, 1))); raw, top, back, layer, m = comb(root, n, bvh, rng, cl, cl2, P)
            if m < 3: continue
            SEG = min(m, P['seg'] if top > .4 else 6) if lk else 7 if top > .4 else 4; pts = [raw[0]] + [raw[min(m, i * m // SEG)].lerp(raw[min(m, i * m // SEG + 1)], i * m / SEG % 1) for i in range(1, SEG)] + [raw[m]]
            shade = (.46 + .62 * layer) * rng.uniform(.72, 1.28) * (1.45 if rng.random() < .07 * top else 1); shade *= 1 + (.75 * cl2.y if lk else 0); emit(pts, SEG, top, shade, (rng.uniform(.75, 1.3), int(rng.integers(0, 8)), rng.normal(0, .28))); continue
        top = sm(1.735, 1.772, root.z); front = sm(-.08, -.125, root.y) * top; back = sm(.02, .06, root.y) * (1 - top)
        cl = noise.noise_vector(root * 42) ; cl2 = noise.noise_vector(root * 95 + Vector((7, 3, 1)))      # clumps: neighbours bend together
        flow = root - CROWN; flow -= n * flow.dot(n); flow = flow.normalized() if flow.length > 1e-4 else Vector((0, -1, 0))
        flow += Vector((P['sweep'] * top, -.10 * top, 0)) + (cl * 1.0 + cl2 * .6) * P['mess'] * (.35 + .65 * top); flow -= n * flow.dot(n); flow.normalize()
        if P.get('curl') and top > .12 + .25 * rng.random():      # curls: neighbouring strands coil the same way
            r, turns, H = P['curl']; ph = cl.x * 7 + rng.normal(0, .28); a = cl2.x * 3; w = n.cross(flow).normalized(); ax = flow * math.cos(a) + w * math.sin(a); H *= rng.uniform(.25, 1.0) * (.25 + .75 * top) * (1 - .35 * front); r *= rng.uniform(.75, 1.2); pts = []
            for i in range(9):
                k = i / 8; th = ph + k * turns * 6.283; q = root + n * (.001 + H * sm(0, .7, k)) + flow * (.014 + .004 * front) * k + (ax * (math.cos(th) - math.cos(ph)) + n * (math.sin(th) - math.sin(ph)) * .55) * r * min(1, 2.5 * k)
                l, nn, _, _ = bvh.find_nearest(q); hh = (q - l).dot(nn); pts.append(q + nn * max(0, .0016 * min(1, 3 * k) - hh))
            pts[0] = root - n * .001; emit(pts, 8, top, rng.uniform(.55, 1.35), (rng.uniform(.7, 1.2), int(rng.integers(0, 8)), rng.normal(0, .3))); continue
        L = (P['side'] + (P['top'] - P['side']) * top) * (1 - back) + P['nape'] * back; L *= rng.uniform(.72, 1.12) * (1 - .35 * math.exp(-((root - CROWN).length / .035) ** 2)) * (1 + .22 * cl.y * top)
        if top < .5: L *= .38 + .62 * sm(1.64, 1.735, root.z)                                             # fade above the ears and neck
        lift = P['lift'] * (.28 + .72 * top) + .12 * cl2.x; d = (n * lift + flow * (1 - lift * .55)).normalized(); p = root - n * .0015; pts = [p]; st = L / SEG
        for i in range(SEG):
            d = (d + flow * (.30 - .06 * front) + Vector((0, 0, -1)) * (.17 - .05 * top) + cl2 * .16 * P['mess'] * top).normalized(); p = p + d * st
            q, nn, _, dist = bvh.find_nearest(p); s = (p - q).dot(nn); mn = .0022 + .0045 * top * rng.uniform(.4, 1.6)
            if s < mn: p = q + nn * mn; d = (p - pts[-1]).normalized()
            pts.append(p)
        r4 = (rng.uniform(.75, 1.25), int(rng.integers(0, 8)), rng.uniform(.72, 1.22), rng.normal(0, .35)); emit(pts, SEG, top, r4[2], (r4[0], r4[1], r4[3]))
    m = bpy.data.meshes.new('Hair_' + style); m.from_pydata([tuple(v) for v in V], [], F); uvl = m.uv_layers.new(name='UVMap'); cc = m.color_attributes.new('Col', 'BYTE_COLOR', 'POINT')
    for l in m.loops: uvl.data[l.index].uv = UV[l.vertex_index]
    cc.data.foreach_set('color', np.array(CO, np.float32).ravel()); m.polygons.foreach_set('use_smooth', [True] * len(F)); m.update(); m.normals_split_custom_set_from_vertices([tuple(x) for x in NO])
    o = bpy.data.objects.new('DRV_Hair_' + style + ('_' + part if part else ''), m); bpy.data.collections['EXPORT_driver'].objects.link(o); g = o.vertex_groups.new(name='head'); g.add(range(len(V)), 1, 'REPLACE'); o.parent = bpy.data.objects['Driver']; md = o.modifiers.new('Armature', 'ARMATURE'); md.object = o.parent
    mt = bpy.data.materials.new('M_Hair'); mt.use_nodes = True; nt = mt.node_tree; bs = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'); t = nt.nodes.new('ShaderNodeTexImage'); t.image = tex
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; mx.inputs[7].default_value = (*[c * 2.2 for c in color], 1); nt.links.new(t.outputs[0], mx.inputs[6])
    vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'; m2 = nt.nodes.new('ShaderNodeMix'); m2.data_type = 'RGBA'; m2.blend_type = 'MULTIPLY'; m2.inputs[0].default_value = 1; nt.links.new(mx.outputs[2], m2.inputs[6]); nt.links.new(vc.outputs[0], m2.inputs[7]); nt.links.new(m2.outputs[2], bs.inputs['Base Color'])
    gt = nt.nodes.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = .4; nt.links.new(t.outputs['Alpha'], gt.inputs[0]); nt.links.new(gt.outputs[0], bs.inputs['Alpha']); bs.inputs['Roughness'].default_value = .5
    m.materials.append(mt); print('hair', style, len(F) * 2, 'tris'); return o
