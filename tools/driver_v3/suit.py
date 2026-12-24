# F1 Reloaded - driver v3: race suit. loosen(): the v2 suit hangs off the body with folds. normal(): matching normal map.
# paint(layout): team panel mask (R, G, B = the team's 2nd, 3rd, 4th colour; none = main colour). decals(): one mesh for every logo,
# name and flag, all in one atlas that the game draws per driver; slot rectangles (px, top-left) go to slots.json.
import bpy, bmesh, json, os, numpy as np
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
import skin
sm = skin.sm; ATLAS = 2048


def nz(p, f, o=0): return noise.noise(Vector((p[0] * f[0] + o, p[1] * f[1] + o, p[2] * f[2])))


def strip():
    """the v2 belt, buckle and shoulder pads go: this suit is one clean piece with a flat waist"""
    me = bpy.data.objects['DRV_Suit'].data; b = bmesh.new(); b.from_mesh(me); l = b.faces.layers.float['PartF']; bmesh.ops.delete(b, geom=[f for f in b.faces if round(f[l] * 10) in (3, 5, 6)], context='FACES'); b.to_mesh(me); b.free(); me.update()


def loosen():
    o = bpy.data.objects['DRV_Suit']; me = o.data; arma = bpy.data.objects['Driver'].data.bones; n = len(me.vertices)
    co = np.array([v.co for v in me.vertices]); nr = np.array([v.normal for v in me.vertices]); G = {g.index: g.name for g in o.vertex_groups}
    arm = np.zeros(n); part = np.zeros(n, bool); pf = me.attributes.get('PartF')
    for v in me.vertices: arm[v.index] = min(1, sum(g.weight for g in v.groups if G[g.group].startswith(('upperarm', 'lowerarm', 'hand'))))
    for p in me.polygons:
        if pf and pf.data[p.index].value > .05: part[list(p.vertices)] = True
    wr = [np.array(arma['hand_' + s].head_local) for s in 'lr']; el = [np.array(arma['lowerarm_' + s].head_local) for s in 'lr']
    dw = np.minimum(*[np.linalg.norm(co - w, axis=1) for w in wr]); de = np.minimum(*[np.linalg.norm(co - w, axis=1) for w in el])
    z = co[:, 2]; leg = sm(.98, .86, z) * (1 - arm)
    amt = leg * (.007 + .004 * sm(.55, .35, z) + .006 * np.exp(-((z - .24) / .09) ** 2)) + (1 - leg) * (1 - arm) * (.006 * np.exp(-((z - 1.12) / .09) ** 2) + .002) * sm(1.46, 1.38, z) + arm * (.004 + .004 * sm(.30, .12, dw)) * sm(.055, .09, dw)
    fold = leg * (.35 + .6 * np.exp(-((z - .50) / .09) ** 2) + .55 * np.exp(-((z - .20) / .06) ** 2) + .7 * np.exp(-((z - .84) / .07) ** 2)) + (1 - leg) * (1 - arm) * (.2 + .9 * np.exp(-((z - 1.10) / .05) ** 2)) * sm(1.40, 1.30, z) + arm * (.3 + .9 * np.exp(-(de / .07) ** 2) + .5 * np.exp(-((dw - .10) / .04) ** 2)) * sm(.055, .09, dw)
    hem = sm(.115, .165, z); kd = np.zeros(n)
    for i in range(n):
        p = co[i] + .02 * np.array([nz(co[i], (9, 9, 9)), nz(co[i], (9, 9, 9), 5), nz(co[i], (9, 9, 9), 9)])
        r = 1 - abs(nz(p, (8, 8, 21))) * 2.6; r2 = nz(p, (17, 17, 34), 3); kd[i] = r * .0045 + r2 * .002
    d = np.nan_to_num((amt + fold * kd) * hem); d[part] *= .0
    # soften the step between parts and cloth
    adj = [[] for _ in range(n)]
    for e in me.edges: a, b = e.vertices; adj[a].append(b); adj[b].append(a)
    for _ in range(2): d = np.array([d[i] if part[i] or not adj[i] else .5 * d[i] + .5 * np.mean(d[adj[i]]) for i in range(n)])
    me.vertices.foreach_set('co', (co + nr * d[:, None]).astype(np.float32).ravel()); me.update(); print('suit loosened, max mm', round(d.max() * 1000, 1))


LEG = [(.09, .100, .108), (.13, .112, .116), (.17, .118, .124), (.24, .121, .128), (.32, .128, .136), (.42, .139, .148), (.52, .149, .156), (.62, .166, .170), (.70, .186, .186)]      # height, width, depth of a trouser leg (from the reference photo)


def fit():
    """collar close round the neck, trouser legs tapered to the ankle"""
    o = bpy.data.objects['DRV_Suit']; me = o.data; n = len(me.vertices); co = np.array([v.co for v in me.vertices]); h = bpy.data.objects['DRV_Head'].data; pf = me.attributes['PartF']
    G = {g.index: g.name for g in o.vertex_groups}; arm = np.array([sum(g.weight for g in v.groups if G[g.group].startswith(('upperarm', 'lowerarm', 'hand'))) for v in me.vertices])
    # legs: scale each cross-section about its own middle
    Z = np.arange(.09, .74, .02); T = np.array(LEG)
    for s in (1, -1):
        L = (co[:, 0] * s > .004) & (co[:, 2] < .78) & (arm < .1); R = []
        for z in Z:
            q = co[L & (np.abs(co[:, 2] - z) < .014)]; a, b = np.percentile(q[:, :2], 1, 0), np.percentile(q[:, :2], 99, 0); k = float(sm(.72, .60, z)); t = [np.interp(z, T[:, 0], T[:, i]) for i in (1, 2)]
            R.append([*(a + b) / 2, *[1 + (min(1.05, t[i] / (b - a)[i]) - 1) * k for i in (0, 1)]])
        R = np.array(R)
        for _ in range(3): R[1:-1] = (R[:-2] + 2 * R[1:-1] + R[2:]) / 4
        c = np.stack([np.interp(co[L, 2], Z, R[:, i]) for i in range(4)], -1); co[L, :2] = c[:, :2] + (co[L, :2] - c[:, :2]) * c[:, 2:]
        # tidy hem: a smooth oval with a level edge
        q = np.nonzero(L & (co[:, 2] < .135))[0]; c = np.stack([np.interp(co[q, 2], Z, R[:, i]) for i in (0, 1)], -1); e = co[q, :2] - c; w2 = np.stack([np.interp(co[q, 2], T[:, 0], T[:, i]) / 2 for i in (1, 2)], -1); u = np.hypot(*(e / w2).T); k = sm(.135, .118, co[q, 2]); co[q, :2] = c + e * (1 + (np.clip(u, .90, .97) / np.maximum(u, .2) - 1) * k)[:, None]; 
        cnt = {}
        for p in me.polygons:
            for e_ in p.edge_keys: cnt[e_] = cnt.get(e_, 0) + 1
        rim = np.array(sorted({i for e_, k_ in cnt.items() if k_ == 1 for i in e_ if L[i] and co[i, 2] < .16})); mid = co[rim, :2].mean(0); an = lambda i: np.arctan2(co[i, 1] - mid[1], co[i, 0] - mid[0]); q = np.nonzero(L & (co[:, 2] < .19))[0]
        ar = an(rim); lo = np.array([co[rim, 2][np.argsort(np.abs((ar - t + np.pi) % (2 * np.pi) - np.pi))[:3]].min() for t in an(q)]); t = .112; co[q, 2] = np.maximum(t, t + (co[q, 2] - lo) * (.19 - t) / (.19 - lo)); co[rim, 2] = t
    # collar: measure neck and collar round an axis through the neck, then move the collar in by the gap (fading out over the shoulders)
    ring = np.zeros(n, bool)
    for p in me.polygons:
        if round(pf.data[p.index].value * 10) == 1: ring[list(p.vertices)] = True
    neck = BVHTree.FromPolygons([v.co for v in h.vertices], [p.vertices[:] for p in h.polygons]); cy = -.035; A = np.linspace(-np.pi, np.pi, 73); H = np.arange(1.48, 1.60, .01); N = np.zeros((len(H), 73))
    for i, z in enumerate(H):
        for j, a in enumerate(A): d = Vector((np.sin(a), -np.cos(a), 0)); hit = neck.ray_cast(Vector((0, cy, z)), d); N[i, j] = hit[3] if hit[0] else .09
    fr = np.abs(A) < 1.25
    for i in range(1, len(H)): N[i, fr] = np.where(H[i] > 1.515, N[i - 1, fr], N[i, fr])      # not the chin
    d = co[:, :2] - (0, cy); r = np.hypot(d[:, 0], d[:, 1]); az = np.arctan2(d[:, 0], -d[:, 1]); z = co[:, 2]
    fj = (az + np.pi) / (2 * np.pi) * 72; j0 = np.clip(fj.astype(int), 0, 71); f = fj - j0; hi = np.clip(np.round((z - 1.48) / .01).astype(int), 0, len(H) - 1); rn = N[hi, j0] * (1 - f) + N[hi, j0 + 1] * f
    # the ring itself: laid round the neck, its two layers kept; the cloth under it follows, fading out over the shoulders
    I = np.nonzero(ring)[0]; da = np.abs((az[I][:, None] - az[I][None] + np.pi) % (2 * np.pi) - np.pi); nb = (da < .16) & (np.abs(z[I][:, None] - z[I][None]) < .014); rin = np.where(nb, r[I][None], 9).min(1)
    tgt = rn[I] + .003 + np.clip(r[I] - rin, 0, .005); wt = np.exp(-(da / .07) ** 2) * np.exp(-((z[I][:, None] - z[I][None]) / .005) ** 2); dl = r[I] - tgt; sh = (wt * dl[None]).sum(1) / wt.sum(1); new = np.maximum(r[I] - sh, rn[I] + .0025); m = np.zeros(n); m[I] = r[I] - new
    lowq = z[I] < 1.53 + .03 * (np.abs(az[I]) > 1.2); g = np.zeros(73); re = np.zeros(73)
    for q, a in enumerate(A): e = np.exp(-(((az[I] - a + np.pi) % (2 * np.pi) - np.pi) / .2) ** 2) * (lowq + .02); g[q] = (e * m[I]).sum() / e.sum(); re[q] = (e * r[I]).sum() / e.sum()
    print('suit collar moved in, mm: front', round(g[36] * 1000), 'side', round(g[54] * 1000), 'back', round(g[0] * 1000))
    gv, rv = [q[j0] * (1 - f) + q[j0 + 1] * f for q in (np.maximum(g, 0), re)]; c0 = ~ring; m[c0] = (gv * sm(.085, .0, r - rv) * sm(1.44, 1.50, z) * (arm < .6))[c0]; k = (r - m) / np.maximum(r, 1e-4); k[z < 1.44] = 1; co[:, 0] = d[:, 0] * k; co[:, 1] = cy + d[:, 1] * k
    # never inside the neck
    push = 0
    for i in np.nonzero((z > 1.45) & (r < .20) & (arm < .3))[0]:
        l, nn, _, ds = neck.find_nearest(Vector(co[i]))
        if l is None: continue
        sd = (Vector(co[i]) - l).dot(nn); want = .006 if not ring[i] else .0025
        if sd < want and ds < .03 and l.z < 1.59: co[i] += np.array(nn) * (want - sd); push += 1
    # the collar moves with the neck (weights from the skin under it), the hem with the shin and not the foot
    hg = {g.index: g.name for g in bpy.data.objects['DRV_Head'].vertex_groups}; bones = {b.name for b in bpy.data.objects['Driver'].data.bones}; base = np.array([z[I][np.abs((az[I] - az[i] + np.pi) % (2 * np.pi) - np.pi) < .15].min() for i in I]); ix = {g.name: g.index for g in o.vertex_groups}
    def bary(i):
        l, _, fi, _ = neck.find_nearest(Vector(co[i])); vs = list(h.polygons[fi].vertices); w = np.array([1 / ((h.vertices[k].co - l).length + .001) for k in vs]); w /= w.sum(); acc = {}
        for k, x in zip(vs, w):
            for ge in h.vertices[k].groups:
                if hg[ge.group] in bones: acc[hg[ge.group]] = acc.get(hg[ge.group], 0) + ge.weight * x
        return acc
    def setw(i, acc):
        acc = dict(sorted(acc.items(), key=lambda q: -q[1])[:4]); t = sum(acc.values())
        for g in [g.group for g in me.vertices[i].groups if G[g.group] in bones]: o.vertex_groups[g].remove([i])
        for k, x in acc.items():
            if k not in ix: ix[k] = o.vertex_groups.new(name=k).index; G[ix[k]] = k
            o.vertex_groups[ix[k]].add([i], x / t, 'REPLACE')
    own = lambda i: {G[g.group]: g.weight for g in me.vertices[i].groups if G[g.group] in bones and g.weight > 0}
    for i, b0 in zip(I, base):
        i = int(i); k = float(sm(b0 + .004, b0 + .022, z[i])); A0, B0 = own(i), bary(i); ta, tb = sum(A0.values()) or 1, sum(B0.values()) or 1; setw(i, {q: A0.get(q, 0) / ta * (1 - k) + B0.get(q, 0) / tb * k for q in {*A0, *B0}})
    for i in np.nonzero((co[:, 2] < .22) & (arm < .1))[0]: setw(int(i), {'calf_l' if co[i, 0] > 0 else 'calf_r': 1.})
    me.vertices.foreach_set('co', co.astype(np.float32).ravel()); me.update(); print('suit fitted, pushed out of the neck', push)


def normal(path, N=2048):
    o = bpy.data.objects['DRV_Suit']; m = bpy.data.materials.new('TMPN'); m.use_nodes = True; nt = m.node_tree; bs = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'); nn = nt.nodes.new; L = nt.links.new
    pos = nn('ShaderNodeNewGeometry').outputs['Position']; prev = None
    def tex(scale, detail, dist, sq=(1, 1, 1), ridge=False):
        v = nn('ShaderNodeVectorMath'); v.operation = 'MULTIPLY'; v.inputs[1].default_value = sq; L(pos, v.inputs[0]); t = nn('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = detail; t.inputs['Distortion'].default_value = dist; L(v.outputs[0], t.inputs['Vector'])
        if not ridge: return t.outputs['Fac']
        a = nn('ShaderNodeMath'); a.operation = 'SUBTRACT'; a.inputs[1].default_value = .5; L(t.outputs['Fac'], a.inputs[0]); b = nn('ShaderNodeMath'); b.operation = 'ABSOLUTE'; L(a.outputs[0], b.inputs[0]); return b.outputs[0]
    def quilt():      # fine diagonal stitching
        w = nn('ShaderNodeTexWave'); w.bands_direction = 'DIAGONAL'; w.inputs['Scale'].default_value = 26; w.inputs['Distortion'].default_value = .8; w.inputs['Detail Scale'].default_value = .5; L(pos, w.inputs['Vector']); p = nn('ShaderNodeMath'); p.operation = 'POWER'; p.inputs[1].default_value = .2; L(w.outputs['Fac'], p.inputs[0]); return p.outputs[0]
    for h, st, ds in ((tex(6, 1, .35, (1, 1, 2.8)), .34, .030), (tex(8, 1.5, .8, (1, 1, 2.4), True), .22, .020), (tex(26, 1.5, .4, (1, 1, 1.8)), .30, .006), (quilt(), .24, .0012), (tex(1100, 1, 0), .10, .0003)):
        b = nn('ShaderNodeBump'); b.inputs['Strength'].default_value = st; b.inputs['Distance'].default_value = ds; L(h, b.inputs['Height'])
        if prev: L(prev.outputs[0], b.inputs['Normal'])
        prev = b
    L(prev.outputs[0], bs.inputs['Normal']); img = _bake(o, m, N, 'NORMAL'); img.filepath_raw = path; img.file_format = 'PNG'; img.save()


def _bake(o, m, N, kind, flt=False):
    img = bpy.data.images.new('TMPB', N, N, float_buffer=flt); img.colorspace_settings.name = 'Non-Color'; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; m.node_tree.nodes.active = t; sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 1; sc.cycles.use_denoising = False
    skin.show(bpy.context.view_layer.layer_collection); mats = list(o.data.materials); o.data.materials.clear(); o.data.materials.append(m)
    for x in bpy.context.selected_objects: x.select_set(False)
    o.hide_viewport = o.hide_render = False; o.hide_set(False); o.select_set(True); bpy.context.view_layer.objects.active = o; sc.render.bake.margin = 16
    for x in o.modifiers: x.show_render = False
    bpy.ops.object.bake(type=kind)
    for x in o.modifiers: x.show_render = True
    o.data.materials.clear(); [o.data.materials.append(x) for x in mats]; return img


def maps(N=2048):
    f = skin.CACHE and skin.CACHE + '/suitmaps.npz'
    if f and os.path.exists(f): z = np.load(f); return z['P'], z['Nn'], z['A'], z['T']
    s = bpy.data.objects['Suit']; out = []
    for k in ('Position', 'Normal', 'Region', 'PartF'):
        m = bpy.data.materials.new('T'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); o = nt.nodes.new('ShaderNodeOutputMaterial'); e = nt.nodes.new('ShaderNodeEmission'); nt.links.new(e.outputs[0], o.inputs[0])
        if k in ('Position', 'Normal'):
            g = nt.nodes.new('ShaderNodeNewGeometry'); a = nt.nodes.new('ShaderNodeVectorMath'); a.operation = 'MULTIPLY_ADD'; a.inputs[1].default_value = (.25,) * 3; a.inputs[2].default_value = (.5,) * 3; nt.links.new(g.outputs[k], a.inputs[0]); nt.links.new(a.outputs[0], e.inputs[0])
        else: a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = k; nt.links.new(a.outputs['Color'], e.inputs[0])
        im = _bake(s, m, N, 'EMIT', True); out.append(np.array(im.pixels[:], np.float32).reshape(N, N, 4)[..., :3]); bpy.data.images.remove(im)
    R = ((out[0] - .5) * 4, (out[1] - .5) * 4, out[2][..., 0], np.round(out[3][..., 0] * 10))
    if f: np.savez(f, P=R[0], Nn=R[1], A=R[2], T=R[3])
    return R


def band(v, a, b, s): return np.clip((v - a) / s + .5, 0, 1) * np.clip((b - v) / s + .5, 0, 1)


def paint(layout, path):
    P, N, A, T = maps(); x, y, z = P[..., 0], P[..., 1], P[..., 2]; nx, ny, nzz = N[..., 0], N[..., 1], N[..., 2]; ax = np.abs(x); sd = np.where(x >= 0, 1, -1); arm = A > .5; B = bpy.data.objects['Driver'].data.bones
    az = np.degrees(np.arctan2(nx * sd, -ny)); C = np.zeros(x.shape + (3,), np.float32); body = ~arm & ((T == 0) | (T == 4))
    def put(k, m):
        m = np.clip(m, 0, 1).astype(np.float32)[..., None]; C[...] = C * (1 - m)
        if k is not None: C[..., k] += m[..., 0]
    if layout == 'alpine':       # black, pink sleeves + chest band, blue shoulders and side stripes, white keylines
        put(0, body * band(z, 1.213, 1.353, .0015) * (az < 80) * (y < .02))
        for s, sg in (('l', 1), ('r', -1)):
            a, b, c = [np.array(B[q + s].head_local) for q in ('upperarm_', 'lowerarm_', 'hand_')]; on = arm & (x * sg > 0) & (T != 2); p = np.stack([x, y, z], -1); L1 = np.linalg.norm(b - a); L2 = np.linalg.norm(c - b)
            t1 = ((p - a) @ (b - a)) / L1; t2 = ((p - b) @ (c - b)) / L2; t = np.where(t2 > 0, L1 + t2, np.minimum(t1, L1)) / (L1 + L2)    # 0 shoulder .. 1 wrist
            ud = (b - a) / L1; outw = np.array([sg, 0, 0]) - ud * (ud[0] * sg); outw /= np.linalg.norm(outw); q = nx * outw[0] + ny * outw[1] + nzz * outw[2]     # 1 on the outside of the arm
            edge = .16 + .44 * skin.sm(-.35, .9, q); put(0, on * np.clip((t - edge) / .004, 0, 1)  )
            fr = -ny * .9 + nx * sg * .43; put(None, on * band(q, .30, .40, .02) * (ny < .2) * np.clip((t - edge) / .004, 0, 1))
        # shoulder shields: blue with a white line inside, point down; they wrap over the top of the shoulder
        q = [(.156, 1.60), (.246, 1.60), (.236, 1.468), (.203, 1.378), (.166, 1.412)]; d = np.full(x.shape, 9.)
        for (x0, z0), (x1, z1) in zip(q, q[1:] + q[:1]): l = np.hypot(x1 - x0, z1 - z0); d = np.minimum(d, ((z - z0) * (x1 - x0) - (ax - x0) * (z1 - z0)) / l * -1)
        k = (T != 1) * (y < .035); d = np.minimum(d, .035 - y); put(1, k * np.clip(d / .0015 + .5, 0, 1)); put(2, k * band(d, .0085, .0125, .0012))
        side = body * band(az, 64, 116, 2); put(1, side * band(z, .83 + (az - 64) * .0014, 1.20, .004)); tp = 90 - 26 * skin.sm(.36, .50, z) * (1 - skin.sm(.52, .56, z)); put(1, body * (az > tp) * (az < 118) * band(z, .34, .56, .006))
    if layout == 'redbull':      # navy; red piping on shoulders, inner arms and legs, yellow patch over a dark cuff
        X = np.zeros(200); zi = np.clip((z * 100).astype(int), 0, 199); m = body & (nx * sd > .2)
        for i in range(200): v = ax[m & (zi == i)]; X[i] = np.percentile(v, 97) if len(v) > 20 else 0
        ok = np.nonzero(X)[0]; X = np.interp(np.arange(200), ok, X[ok]); X = np.convolve(np.pad(X, 4, mode='edge'), np.ones(9) / 9, 'valid'); out_ = np.interp(z, np.arange(200) / 100 + .005, X)      # outline of the body at each height
        d = np.interp(z, [.12, .30, .55, .80, .95, 1.05, 1.25], [.030, .034, .030, .026, .016, .008, .005]); w = .0085 * np.maximum(.22, -ny)
        put(0, body * (ny < .1) * band(ax, out_ - d - w / 2, out_ - d + w / 2, .0008) * band(z, .128, 1.27, .004))
        q = [(.118, 1.560), (.160, 1.512), (.170, 1.400)]; e = np.full(x.shape, 9.)
        for (x0, z0), (x1, z1), w0, w1 in ((*q[:2], .0025, .0055), (*q[1:], .0055, .0015)):
            t = np.clip(((ax - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / ((x1 - x0) ** 2 + (z1 - z0) ** 2), 0, 1); e = np.minimum(e, np.hypot(ax - x0 - t * (x1 - x0), z - z0 - t * (z1 - z0)) - (w0 + (w1 - w0) * t))
        put(0, (T != 1) * (y < .02) * np.clip(-e / .001 + .5, 0, 1))
        for s, sg in (('l', 1), ('r', -1)):
            a, b, c = [np.array(B[q + s].head_local) for q in ('upperarm_', 'lowerarm_', 'hand_')]; on = arm & (x * sg > 0) & (T != 2); p = np.stack([x, y, z], -1); L1 = np.linalg.norm(b - a); L2 = np.linalg.norm(c - b); u1 = (b - a) / L1; u2 = (c - b) / L2
            t1 = (p - a) @ u1; t2 = (p - b) @ u2; low = t2 > 0; t = np.where(low, L1 + t2, np.minimum(t1, L1)) / (L1 + L2); rp = np.where(low[..., None], p - b - t2[..., None] * u2, p - a - t1[..., None] * u1); rr = np.linalg.norm(rp, axis=-1)
            o_ = np.array([sg, 0, 0]) - u1 * (u1[0] * sg); o_ /= np.linalg.norm(o_); ang = np.arctan2(rp @ o_, -rp[..., 1]); hw = .0022 + .0050 * skin.sm(.16, .24, t) * (1 - skin.sm(.50, .58, t))
            put(0, on * band((ang + .45) * rr, -hw, hw, .0008) * band(t, .10, .955, .004))
            k = t2 / L2; edge = .60 + .30 * skin.sm(1.25, -.35, ang); put(1, on * np.clip((k - edge) / .006, 0, 1) * (np.abs(ang - 1.1) < 1.6)); put(2, on * np.clip((k - .925) / .004, 0, 1))
    if layout in ('mercedes', 'mercedes_sh', 'ferrari', 'mclaren', 'aston', 'williams', 'cadillac', 'vcarb', 'audi', 'audib', 'haas', 'haasb'):     # black; three straight stripes down the outer sides, from under the arm to the ankle
        Yc, Hd, Xo = np.zeros(200), np.zeros(200), np.zeros(200); zi = np.clip((z * 100).astype(int), 0, 199); m = body & (nx * sd > .3)
        for i in range(200):
            v = y[m & (zi == i)]
            if len(v) > 40: a, b = np.percentile(v, [3, 97]); Yc[i], Hd[i], Xo[i] = (a + b) / 2, (b - a) / 2, np.percentile(ax[m & (zi == i)], 97)
        ok = np.nonzero(Hd)[0]; g = np.arange(200); K_ = np.ones(9) / 9; Yc, Hd, Xo = (np.convolve(np.pad(np.interp(g, ok, q[ok]), 4, mode='edge'), K_, 'valid') for q in (Yc, Hd, Xo)); zz = g / 100 + .005; yc, hd = np.interp(z, zz, Yc), np.interp(z, zz, Hd)
        wd = np.interp(z, [.12, .45, .85, 1.02, 1.25], [1.0, 1.1, 1.15, .85, .80]); s_ = (np.radians(36) - np.arctan2(yc - y, ax - np.interp(z, zz, Xo) + hd)) * hd / wd; on = body * (nx * sd > .10)      # metres round the leg / torso from the stripes' centre line, which sits forward of the side seam
        for k, a0, b0, top in ((0, -.027, -.009, 1.235), (1, -.002, .009, 1.205), (0, .016, .025, 1.175)) if layout not in ('ferrari', 'mclaren', 'aston', 'williams', 'cadillac', 'vcarb', 'audi', 'audib', 'haas', 'haasb') else (): put(k, on * band(s_, a0, b0, .0008) * band(z + s_ * .9, .10, top, .002))      # broad teal, silver, slim teal; tops cut at an angle
    if layout == 'ferrari':     # red; one white stripe down each trouser leg, a white keyline level across the chest that turns down the sleeves, a stitched front
        put(0, on * band(s_, -.010, .009, .0008) * band(z, .170, .715, .002)); front = body & (y < .02) & (ny < .2)
        put(1, front * band(x, -.0135, -.0119, .0006) * band(z, 1.02, 1.505, .002)); put(1, front * band(z, 1.0175, 1.0190, .0006) * (ax < .17)); put(1, front * band(z, .9775, .9790, .0006) * (ax < .17))
        put(0, body * band(z, 1.4165, 1.4235, .0008))
        for s, sg in (('l', 1), ('r', -1)):
            a, b, c = [np.array(B[q + s].head_local) for q in ('upperarm_', 'lowerarm_', 'hand_')]; oa = arm & (x * sg > 0) & (T != 2); p = np.stack([x, y, z], -1); L1 = np.linalg.norm(b - a); L2 = np.linalg.norm(c - b); u1 = (b - a) / L1; u2 = (c - b) / L2
            t1 = (p - a) @ u1; t2 = (p - b) @ u2; low = t2 > 0; t = np.where(low, L1 + t2, np.minimum(t1, L1)) / (L1 + L2); rp = np.where(low[..., None], p - b - t2[..., None] * u2, p - a - t1[..., None] * u1); rr = np.linalg.norm(rp, axis=-1)
            o_ = np.array([sg, 0, 0]) - u1 * (u1[0] * sg); o_ /= np.linalg.norm(o_); ang = np.arctan2(rp @ o_, -rp[..., 1])
            i = oa & (np.abs(z - 1.42) < .003) & (rp[..., 1] < 0) & (t < .30); t0, g0 = (np.median(t[i & (t < np.percentile(t[i], 15))]), np.median(ang[i & (t < np.percentile(t[i], 15))])) if i.any() else (.1, 0); print('sleeve line starts', s, round(float(t0), 3), round(float(g0), 2))
            put(0, oa * (rp[..., 1] < 0) * band((ang - g0 - (.30 - g0) * skin.sm(t0, .50, t)) * rr, -.0035, .0035, .0008) * band(t, t0 - .02, .47, .003))
    if layout == 'mclaren':     # orange top, black below a line falling to his left hip; black collar, side panels and undersides of the sleeves, orange panel on his right shin
        cut = MCL_CUT[0] - MCL_CUT[1] * x; put(0, body * np.clip((cut - z) / .0012 + .5, 0, 1)); an = np.degrees(np.arctan2(yc - y, ax - np.interp(z, zz, Xo) + hd)); fr = np.interp(z, [.95, 1.10, 1.25, 1.33, 1.38], [12, 12, 14, 20, 30]); put(0, body * (nx * sd > -.2) * band(an, -30, fr, 1.2) * (z < 1.40) * (z > .7)); put(0, (T == 1) | (T == 2))
        put(0, body * (y < .02) * (ny < .2) * band(x, -.0052, -.0036, .0006) * band(z, .93, 1.505, .002))      # zip line
        ed = np.interp(z, [.105, .285, .300, .385], [60, 56, 54, 2]); put(None, body * (sd < 0) * (z < .385) * (nx * sd > -.5) * band(an, -62, ed, 1.5))
        q = [(.150, 1.476), (.204, 1.414), (.196, 1.376), (.146, 1.386)]; d = np.full(x.shape, 9.)      # black corner under each shoulder
        for (x0, z0), (x1, z1) in zip(q, q[1:] + q[:1]): l = np.hypot(x1 - x0, z1 - z0); d = np.minimum(d, ((z - z0) * (x1 - x0) - (ax - x0) * (z1 - z0)) / l * -1)
        put(0, (T != 1) * (y < .02) * np.clip(d / .0012 + .5, 0, 1)); q = [(.231, 1.470), (.214, 1.390), (.196, 1.318)]; e = np.full(x.shape, 9.)      # seam round the armhole
        for (x0, z0), (x1, z1) in zip(q, q[1:]): t = np.clip(((ax - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / ((x1 - x0) ** 2 + (z1 - z0) ** 2), 0, 1); e = np.minimum(e, np.hypot(ax - x0 - t * (x1 - x0), z - z0 - t * (z1 - z0)) - .0026)
        put(0, (T != 1) * (y < .0) * np.clip(-e / .001 + .5, 0, 1))
        for s, sg in (('l', 1), ('r', -1)):
            a, b, c = [np.array(B[q + s].head_local) for q in ('upperarm_', 'lowerarm_', 'hand_')]; oa = arm & (x * sg > 0) & (T != 2); p = np.stack([x, y, z], -1); L1 = np.linalg.norm(b - a); L2 = np.linalg.norm(c - b); u1 = (b - a) / L1; u2 = (c - b) / L2
            t1 = (p - a) @ u1; t2 = (p - b) @ u2; low = t2 > 0; t = np.where(low, L1 + t2, np.minimum(t1, L1)) / (L1 + L2); rp = np.where(low[..., None], p - b - t2[..., None] * u2, p - a - t1[..., None] * u1)
            o_ = np.array([sg, 0, 0]) - u1 * (u1[0] * sg); o_ /= np.linalg.norm(o_); ang = np.degrees(np.arctan2(rp @ o_, -rp[..., 1])); hw = np.interp(t, [.10, .22, .35, .55, .80, .88, .95], [14, 32, 52, 68, 74, 100, 182]); put(0, oa * np.clip((hw - np.abs((ang + 85 + 180) % 360 - 180)) / 1.5 + .5, 0, 1))
    if layout == 'aston':     # green; lime piping: under the arms down the front, over the hips to the side seams, along the shins; stitched front, black cuffs
        ins = np.interp(z, [.815, .893, .977, 1.030, 1.143, 1.221, 1.300, 1.350], [.001, .015, .032, .038, .028, .021, .013, .002]); xo = np.interp(z, zz, Xo); wl = np.interp(z, [.82, .90, 1.03, 1.18, 1.25, 1.35], [.0060, .0080, .0085, .0078, .0052, .0040])
        put(0, body * (ny < .15) * band(ax, xo - ins - wl / 2, xo - ins + wl / 2, .0008) * (band(z, .826, .985, .002) + band(z, 1.022, 1.345, .002)))
        an = np.degrees(np.arctan2(yc - y, ax - xo + hd)); mid = np.interp(z, [.280, .340, .401, .467, .52, .60, .72, .82], [40, 26, 15, 24, 12, 4, 2, 8]); put(0, body * (nx * sd > -.2) * band((an - mid) * np.pi / 180 * hd, -.0024, .0024, .0008) * band(z, .285, .826, .003))
        front = body & (y < .02) & (ny < .2)
        for x0, a0, b0 in ((-.0200, .840, 1.505), (.0200, .930, 1.505)): put(1, front * band(x, x0 - .0007, x0 + .0007, .0006) * band(z, a0, b0, .002))
        for z0 in (1.028, .980): put(1, front * band(z, z0 - .0008, z0 + .0008, .0006) * (ax < .16))
        put(2, T == 2)
    if layout in ('audi', 'audib'):     # silver; black sides with a red panel at the waist, black inside the sleeves, red shoulder shields. audi: black collar and chest panel, audib: plain
        one = layout == 'audi'; xo = np.interp(z, zz, Xo); an = np.degrees(np.arctan2(yc - y, ax - xo + hd)); out = nx * sd > -.5; tors = (T != 1) & (T != 2) & ~arm & (z > .80)
        fr = np.interp(z, [.12, .30, .55, .80, .97, 1.10, 1.25, 1.31, 1.36, 1.42, 1.47], [46, 45, 44, 43, 41, 36, 32, 37, 45, 52, 58]); side = body * out * band(an, np.interp(z, [.14, .45, .80, 1.3], [-28, -32, -38, -42]), fr, 1.2)
        put(0, side * (z < 1.50) * (z > .118)); dn = np.clip(fr - an, 0, 90) * .0012; put(1, side * tors * band(z, 1.170 - dn, 1.318 - dn, .001))
        s_ = (an + 15) * .00075
        if one:
            for z0, z1 in ((.303, .358), (.247, .284)): put(1, side * band(z, z0 - s_, z1 - s_, .0008))
        else:
            put(1, side * band(z, .345 - s_, .500 - s_ * 2.2, .001) * (an < fr - 5))
            for z0, z1 in ((.312, .334), (.285, .301), (.265, .274), (.640, .668)): put(1, side * band(z, z0 - s_, z1 - s_, .0008) * (an < fr - 5))
        for s, sg in (('l', 1), ('r', -1)):
            a, b, c = [np.array(B[q + s].head_local) for q in ('upperarm_', 'lowerarm_', 'hand_')]; oa = arm & (x * sg > 0) & (T != 2); p = np.stack([x, y, z], -1); L1 = np.linalg.norm(b - a); L2 = np.linalg.norm(c - b); u1 = (b - a) / L1; u2 = (c - b) / L2; t1 = (p - a) @ u1; t2 = (p - b) @ u2
            low = t2 > 0; t = np.where(low, L1 + t2, np.minimum(t1, L1)) / (L1 + L2); rp = np.where(low[..., None], p - b - t2[..., None] * u2, p - a - t1[..., None] * u1); o_ = np.array([sg, 0, 0]) - u1 * (u1[0] * sg); o_ /= np.linalg.norm(o_); g_ = np.degrees(np.arctan2(rp @ o_, -rp[..., 1])); hi = np.interp(t, [.02, .30, .60, .90], [0, -10, -26, -44])
            put(0, oa * band(g_, -118, hi, 1.2) * (t < .93))
        if one:
            fy = (y < yc + .004); low_ = 1.366 + np.clip(x, 0, .2) * .52; put(0, tors * fy * (x > .0045) * (z > low_))      # chest panel on his left
            put(0, tors * (z > np.where(fy, np.interp(ax, [.06, .10, .15, .19], [1.536, 1.518, 1.478, 1.44]), 1.488)))      # shoulder straps
            put(0, T == 1); put(0, T == 2); put(1, (T == 1) * ((nx * x + ny * (y - yc)) < -.012) * (ax > .032))
        P_ = [(.150, 1.60), (.152, 1.520), (.162, 1.440), (.192, 1.424), (.228, 1.500), (.232, 1.60)]; ins = np.full(x.shape, 1e3); wn = np.zeros(x.shape, bool); e = np.full(x.shape, 9.)
        for (x0, z0), (x1, z1) in zip(P_, P_[1:] + P_[:1]):
            q = np.clip(((ax - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / ((x1 - x0) ** 2 + (z1 - z0) ** 2), 0, 1); e = np.minimum(e, np.hypot(ax - x0 - q * (x1 - x0), z - z0 - q * (z1 - z0))); wn ^= ((z0 > z) != (z1 > z)) & (ax < (x1 - x0) * (z - z0) / ((z1 - z0) or 1e-9) + x0)
        d_ = np.where(wn, e, -e); m = (T != 1) * (T != 2) * (y < .035); put(1, m * np.clip(d_ / .0008 + .5, 0, 1)); put(0 if one else 2, m * band(d_, .0075, .0092, .0006))
    if layout in ('haas', 'haasb'):     # white; black sides and black inside the sleeves, both edged in red, black collar, red shoulder shields. haas: black straps, sides down to the ankle; haasb: red straps, sides ending in a point on the shin
        one = layout == 'haas'; xo = np.interp(z, zz, Xo); an = np.degrees(np.arctan2(yc - y, ax - xo + hd)); out = nx * sd > -.5; tors = (T != 1) & (T != 2) & ~arm & (z > .80)
        fr = np.interp(z, [.12, .30, .55, .80, .97, 1.10, 1.25, 1.31, 1.36, 1.42, 1.47], [46, 45, 44, 43, 41, 36, 32, 37, 45, 52, 58]); side = body * out * band(an, np.interp(z, [.14, .45, .80, 1.3], [-28, -32, -38, -42]), fr, 1.2) * (z < 1.50) * (z > .118); wd = np.interp(z, [.12, .50, .80, .97, 1.30], [8, 7.2, 5.6, 4.2, 3.6])
        if not one: side = side * np.clip((z - .205 - np.clip(fr - an, 0, 90) * .0011) / .0010 + .5, 0, 1)
        put(0, side); put(1, side * band(an, fr - wd - 1.2, fr + 2, .8) * band(z, .30 if one else .10, 1.318, .002))
        for s, sg in (('l', 1), ('r', -1)):
            a, b, c = [np.array(B[q + s].head_local) for q in ('upperarm_', 'lowerarm_', 'hand_')]; oa = arm & (x * sg > 0) & (T != 2); p = np.stack([x, y, z], -1); L1 = np.linalg.norm(b - a); L2 = np.linalg.norm(c - b); u1 = (b - a) / L1; u2 = (c - b) / L2; t1 = (p - a) @ u1; t2 = (p - b) @ u2
            k_ = skin.sm(-.045, .045, t2)[..., None]; t = ((L1 + t2) * k_[..., 0] + t1 * (1 - k_[..., 0])) / (L1 + L2); rp = (p - b - t2[..., None] * u2) * k_ + (p - a - t1[..., None] * u1) * (1 - k_); o_ = np.array([sg, 0, 0]) - u1 * (u1[0] * sg); o_ /= np.linalg.norm(o_); g_ = np.degrees(np.arctan2(rp @ o_, -rp[..., 1])); hi = np.interp(t, [.02, .30, .60, .90], [0, -10, -26, -44])
            put(0, oa * band(g_, -118, hi, 1.2) * (t < .99)); put(1, oa * band(g_, hi - 9, hi + 1.5, 1.2) * (t < .93))
        fy = (y < yc + .004); st = np.where(fy, np.interp(ax, [.06, .10, .15, .19], [1.536, 1.518, 1.478, 1.44]), 1.488); put(0 if one else 1, tors * (z > st)); put(1 if one else 0, tors * band(z, st - .0045, st, .0008))      # shoulder straps
        put(0, T == 1); put(1, (T == 1) * ((nx * x + ny * (y - yc)) < -.012) * (ax > .032))
        P_ = [(.150, 1.60), (.152, 1.520), (.162, 1.440), (.192, 1.424), (.228, 1.500), (.232, 1.60)]; wn = np.zeros(x.shape, bool); e = np.full(x.shape, 9.)
        for (x0, z0), (x1, z1) in zip(P_, P_[1:] + P_[:1]):
            q = np.clip(((ax - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / ((x1 - x0) ** 2 + (z1 - z0) ** 2), 0, 1); e = np.minimum(e, np.hypot(ax - x0 - q * (x1 - x0), z - z0 - q * (z1 - z0))); wn ^= ((z0 > z) != (z1 > z)) & (ax < (x1 - x0) * (z - z0) / ((z1 - z0) or 1e-9) + x0)
        d_ = np.where(wn, e, -e); m = (T != 1) * (T != 2) * (y < .035); put(1, m * np.clip(d_ / .0008 + .5, 0, 1)); put(2, m * band(d_, .0065, .0088, .0006))
    if layout == 'vcarb':     # white; blue yoke with a navy and green arch, blue sleeve tops ending in a point at the elbow, blue side panels and cuffs, three stripes round the shins
        xo = np.interp(z, zz, Xo); an = np.degrees(np.arctan2(yc - y, ax - xo + hd)); trunk = (T != 1) & (T != 2) & ~arm & (z > .80); vl = skin.blur((z > .02).astype(np.float32), 6); soft_ = np.clip((skin.blur(trunk.astype(np.float32), 6) / np.maximum(vl, .02) - .5) * 5 + .5, 0, 1); trunk = np.where((T == 1) | (np.abs(z - 1.50) < .05) & (ax < .11), soft_, trunk)      # smooth edge at the collar seam
        arch = np.interp(ax, [.03, .06, .09, .12, .145, .170, .20], [1.504, 1.499, 1.487, 1.472, 1.454, 1.430, 1.395]); e = z - arch; nav = np.interp(ax, [.03, .08, .15], [.012, .018, .026])
        up = lambda v: np.clip(v / .0006 + .5, 0, 1); put(2, trunk * up(e)); put(1, trunk * up(e - .0055)); put(0, trunk * np.clip((e - .0055 - nav) / .0006, 0, 1))
        fr = np.interp(z, [.968, .985, 1.02, 1.10, 1.25, 1.31, 1.36, 1.42], [-20, 18, 30, 26, 30, 40, 54, 66]); put(0, trunk * (nx * sd > -.5) * band(an, -38, fr, 1.2) * (z < arch) * (z > .970))
        for s, sg in (('l', 1), ('r', -1)):
            a, b, c = [np.array(B[q + s].head_local) for q in ('upperarm_', 'lowerarm_', 'hand_')]; oa = arm & (x * sg > 0); p = np.stack([x, y, z], -1); L1 = np.linalg.norm(b - a); L2 = np.linalg.norm(c - b); u1 = (b - a) / L1; u2 = (c - b) / L2; t1 = (p - a) @ u1; t2 = (p - b) @ u2
            low = t2 > 0; t = np.where(low, L1 + t2, np.minimum(t1, L1)) / (L1 + L2); rp = np.where(low[..., None], p - b - t2[..., None] * u2, p - a - t1[..., None] * u1); o_ = np.array([sg, 0, 0]) - u1 * (u1[0] * sg); o_ /= np.linalg.norm(o_); g_ = np.degrees(np.arctan2(rp @ o_, -rp[..., 1]))
            dd = np.abs((g_ - 100 + 180) % 360 - 180); lm = np.interp(t, [.02, .16, .30, .45, .58, .70], [158, 128, 98, 70, 40, 0]); m = oa * (T != 2)
            put(2, m * np.clip(lm - dd + .5, 0, 1)); put(1, m * np.clip(lm - 9 - dd + .5, 0, 1)); put(0, m * np.clip((lm - 34 - dd) / 1 + .5, 0, 1)); put(0, oa * np.clip((t - .895) / .003, 0, 1))
        put(0, T == 2); put(2, (T == 1) * ((nx * x + ny * (y - yc)) < -.012) * (ax > .032))
        q = [(.236, 1.500), (.228, 1.462), (.212, 1.390), (.200, 1.335)]; e = np.full(x.shape, 9.)      # white edge at the armhole
        for (x0, z0), (x1, z1) in zip(q, q[1:]): t = np.clip(((ax - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / ((x1 - x0) ** 2 + (z1 - z0) ** 2), 0, 1); e = np.minimum(e, np.hypot(ax - x0 - t * (x1 - x0), z - z0 - t * (z1 - z0)) - .0016)
        put(None, (T != 1) * (y < .012) * np.clip(-e / .0008 + .5, 0, 1))
        u = np.radians(96 - an) * hd; v = .398 - z; R_ = .042; d = np.where((u < R_) & (v < R_), R_ - np.hypot(R_ - u, R_ - v), np.minimum(u, v)); leg = body * (z < .45) * (z > .118)
        for k, a0, b0 in ((0, 0, .0510), (1, .0275, .0510), (2, .0420, .0510)): put(k, leg * band(d, a0, b0, .0006))
    if layout == 'cadillac':     # charcoal, quilted; silver panels down the sides, the outer legs and inside the sleeves, white shoulder lines, black knee patches and zip
        soft = lambda v, c: np.exp(-((v - c) / .0045) ** 2) * .30 + band(v, c - .0008, c + .0008, .0007) * .60
        Q = np.zeros_like(z); tors = body & (z > .80); leg = body & (z <= .80); xo = np.interp(z, zz, Xo)
        for z0 in (1.452, 1.392, 1.334, 1.236, 1.140, 1.050, .960, .872): Q = np.maximum(Q, tors * soft(z, z0))
        for x0 in (.062, .118): Q = np.maximum(Q, tors * soft(ax, x0) * (z < 1.392) * (z > 1.050) * .55 * (np.abs(ny) > .35))
        for z0 in np.arange(.215, .80, .083): Q = np.maximum(Q, leg * soft(z, z0))
        an = np.degrees(np.arctan2(yc - y, ax - xo + hd)); sleeves = []
        for s, sg in (('l', 1), ('r', -1)):
            a, b, c = [np.array(B[q + s].head_local) for q in ('upperarm_', 'lowerarm_', 'hand_')]; oa = arm & (x * sg > 0) & (T != 2); p = np.stack([x, y, z], -1); L1 = np.linalg.norm(b - a); L2 = np.linalg.norm(c - b); u1 = (b - a) / L1; u2 = (c - b) / L2; t1 = (p - a) @ u1; t2 = (p - b) @ u2
            for q0 in (.075, .150, .225): Q = np.maximum(Q, oa * (t2 < 0) * soft(t1, q0))
            for q0 in (.035, .115, .195): Q = np.maximum(Q, oa * (t2 > 0) * soft(t2, q0))
            low = t2 > 0; t = np.where(low, L1 + t2, np.minimum(t1, L1)) / (L1 + L2); rp = np.where(low[..., None], p - b - t2[..., None] * u2, p - a - t1[..., None] * u1); o_ = np.array([sg, 0, 0]) - u1 * (u1[0] * sg); o_ /= np.linalg.norm(o_); g_ = np.degrees(np.arctan2(rp @ o_, -rp[..., 1])); hi = np.interp(t, [.05, .30, .60, .84], [2, -4, -14, -34]); sleeves.append((oa, g_, hi, t))
        put(2, Q); front = body & (y < .02) & (ny < .2)
        for oa, g_, hi, t in sleeves: put(0, oa * band(g_, -112, hi - 20, 1.2) * band(t, .02, .84, .004)); put(1, oa * band(g_, hi - 20, hi, 1.2) * band(t, .02, .84, .004))
        fr = np.interp(z, [.135, .30, .55, .80, 1.0, 1.15, 1.30, 1.37], [44, 42, 40, 38, 40, 44, 38, 26]); bk = np.interp(z, [.14, .45, .80, 1.0, 1.3], [-24, -28, -34, -38, -40]); put(0, body * (nx * sd > -.5) * band(an, bk, fr, 1.2) * band(z, .130, 1.385, .002))
        for z0, z1, zm, w_ in ((.555, .735, .610, 33),): put(2, body * (nx * sd > -.5) * band(an, np.interp(z, [z0, zm, z1], [w_ - 8, -20, w_ - 8]), w_, 1.2) * band(z, z0, z1, .001))
        put(2, front * band(x, .0052, .0084, .0006) * band(z, .93, 1.505, .002))
        for q, w0, k in (([(.136, 1.560), (.153, 1.502), (.160, 1.436), (.194, 1.406)], .0048, 1), ([(.236, 1.500), (.228, 1.462), (.212, 1.390), (.196, 1.330)], .0036, 2)):      # white line round the shoulder, black edge at the armhole
            e = np.full(x.shape, 9.)
            for (x0, z0), (x1, z1) in zip(q, q[1:]): t = np.clip(((ax - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / ((x1 - x0) ** 2 + (z1 - z0) ** 2), 0, 1); e = np.minimum(e, np.hypot(ax - x0 - t * (x1 - x0), z - z0 - t * (z1 - z0)) - w0)
            put(k, (T != 1) * (y < .012) * np.clip(-e / .001 + .5, 0, 1))
    if layout == 'williams':     # white, quilted; navy panels from under the arms down the sides and the outer legs, slim navy line on each shoulder
        soft = lambda v, c: np.exp(-((v - c) / .0045) ** 2) * .30 + band(v, c - .0008, c + .0008, .0007) * .75
        Q = np.zeros_like(z); tors = body & (z > .80); leg = body & (z <= .80)
        for z0 in (1.452, 1.392, 1.334, 1.236, 1.140, 1.050, .960, .872): Q = np.maximum(Q, tors * soft(z, z0))
        for x0 in (.062, .118): Q = np.maximum(Q, tors * soft(ax, x0) * (z < 1.392) * (z > 1.050) * .55 * (np.abs(ny) > .35))
        for z0 in np.arange(.215, .80, .083): Q = np.maximum(Q, leg * soft(z, z0))
        for s, sg in (('l', 1), ('r', -1)):
            a, b, c = [np.array(B[q + s].head_local) for q in ('upperarm_', 'lowerarm_', 'hand_')]; oa = arm & (x * sg > 0) & (T != 2); p = np.stack([x, y, z], -1); L1 = np.linalg.norm(b - a); u1 = (b - a) / L1; u2 = (c - b) / np.linalg.norm(c - b); t1 = (p - a) @ u1; t2 = (p - b) @ u2
            for q0 in (.075, .150, .225): Q = np.maximum(Q, oa * (t2 < 0) * soft(t1, q0))
            for q0 in (.035, .115, .195): Q = np.maximum(Q, oa * (t2 > 0) * soft(t2, q0))
        put(1, Q); front = body & (y < .02) & (ny < .2); put(1, front * band(x, .0060, .0076, .0006) * band(z, .93, 1.505, .002) * .9)
        an = np.degrees(np.arctan2(yc - y, ax - np.interp(z, zz, Xo) + hd)); fr = np.interp(z, [.235, .272, .45, .80, 1.0, 1.25, 1.33, 1.39], [8, 46, 50, 50, 44, 46, 42, 30]); bk = np.interp(z, [.26, .45, .80, 1.0], [-20, -28, -34, -36])
        put(0, body * (nx * sd > -.5) * band(an, bk, fr, 1.2) * band(z, .237, 1.40, .002))
    if layout in ('mercedes_sh', 'ferrari', 'aston', 'williams'):     # plus three silver-white stripes along the top of each shoulder, broad to slim
        Yr, Zr = np.zeros(60), np.zeros(60); xi = (ax * 200).astype(int); m = (T != 1) & (T != 2) & (z > 1.30)
        for i in range(12, 48):
            k = np.nonzero((m & (xi == i)).ravel())[0]
            if len(k) > 40: zz_ = z.ravel()[k]; tq = zz_ >= np.percentile(zz_, 98.5); Yr[i], Zr[i] = y.ravel()[k][tq].mean(), zz_.max()
        ok = np.nonzero(Zr)[0]; g = np.arange(60); K_ = np.ones(7) / 7; Yr, Zr = (np.convolve(np.pad(np.interp(g, ok, q[ok]), 3, mode='edge'), K_, 'valid') for q in (Yr, Zr)); xx = g / 200 + .0025; yr, zr = np.interp(ax, xx, Yr), np.interp(ax, xx, Zr); s_ = np.arctan2(yr - y, z - zr + .055) * .055
        for a0, b0 in ((.036, .053), (.020, .030), (.008, .014)) if layout == 'mercedes_sh' else (): put(1, m * (T != 1) * (nzz > -.1) * band(s_, a0, b0, .0008) * band(ax + s_ * .25, .070, .208, .002))
        for a0, b0 in ((.040, .0445), (-.004, .0005)) if layout == 'ferrari' else (): put(0, m * (T != 1) * (nzz > -.1) * band(s_, a0, b0, .0008) * band(ax, .070, .205, .002))
        for a0, b0 in ((.038, .0445), (-.040, -.0335)) if layout == 'aston' else (): put(0, m * (T != 1) * (nzz > -.1) * band(s_, a0, b0, .0008) * band(ax, .068, .206, .002))
        for a0, b0 in ((.034, .052),) if layout == 'williams' else (): put(0, m * (T != 1) * (nzz > -.1) * band(s_, a0, b0, .0008) * band(ax, .066, .212, .002))
    skin.save(C, path); print('suit layout', layout)


# slot: where, width, height (m). F/B front / back at (x, z); A outside of an arm bone at t, L = text along the arm; S shoulder top; T outer leg, text running down
SLOTS = {'chest': (('F', 0, 1.300), .286, .090), 'chestSub': (('F', 0, 1.235), .27, .028), 'under': (('F', 0, 1.166), .246, .056), 'logoL': (('F', .082, 1.420), .092, .045), 'logoL2': (('F', .082, 1.380), .090, .024), 'logoR': (('F', -.082, 1.424), .104, .018), 'logoR2': (('F', -.082, 1.388), .098, .022),
         'collar': (('F', 0, 1.532), .080, .020), 'belt': (('F', -.012, .995), .215, .028), 'backName': (('B', 0, 1.435), .20, .034), 'backTeam': (('B', 0, 1.352), .29, .070), 'backSp': (('B', 0, 1.235), .25, .062),
         **{k + s.upper(): ((c, b + s, t), w, h) for s in 'lr' for k, c, b, t, w, h in (('arm', 'A', 'upperarm_', .50, .046, .150), ('fore', 'L', 'lowerarm_', .50, .165, .050), ('shoulder', 'S', '', 0, .046, .058), ('leg', 'T', '', .700, .30, .060), ('shin', 'T', '', .235, .13, .040))}}


# other teams' layouts; a 4th value = draws the same artwork as that slot. T: 4th place = how far it faces forward
LAYOUTS = {'redbull': {'title': (('F', 0, 1.339), .290, .036), 'bulls': (('F', 0, 1.244), .290, .124), 'rb': (('F', 0, 1.136), .272, .068), 'collar': (('F', 0, 1.532), .046, .030),
    'r1': (('F', -.086, 1.474), .036, .028), 'r2': (('F', -.086, 1.432), .074, .036), 'r3': (('F', -.086, 1.388), .098, .018), 'l1': (('F', .086, 1.474), .036, .028), 'l2': (('F', .086, 1.434), .088, .034), 'l3': (('F', .086, 1.401), .086, .018), 'l4': (('F', .086, 1.376), .092, .015),
    'beltL': (('F', .072, .995), .110, .024), 'beltR': (('F', -.078, .995), .070, .026), 'backName': (('B', 0, 1.440), .20, .032), 'backBulls': (('B', 0, 1.345), .290, .124, 'bulls'), 'backRb': (('B', 0, 1.238), .272, .068, 'rb'), 'backSp': (('B', 0, 1.170), .19, .030),
    **{k + s.upper(): ((c, b + s, *t), w, h) for s in 'lr' for k, c, b, t, w, h in (('arm', 'A', 'upperarm_', (.52,), .050, .160), ('fore', 'A', 'lowerarm_', (.79,), .080, .075), ('shoulder', 'S', '', (0,), .046, .058), ('leg', 'T', '', (.690, -.90), .29, .036), ('shin', 'T', '', (.235, -.80), .10, .026))}}}

LAYOUTS['mercedes'] = {'title': (('F', 0, 1.300), .290, .042), 'r1': (('F', -.088, 1.466), .050, .050), 'r2': (('F', -.088, 1.428), .090, .013), 'r3': (('F', -.088, 1.400), .090, .022), 'r4': (('F', -.088, 1.366), .096, .016),
    'l1': (('F', .088, 1.468), .044, .044), 'l2': (('F', .088, 1.434), .078, .012), 'l3': (('F', .088, 1.404), .090, .022), 'l4': (('F', .088, 1.364), .070, .032), 'collar': (('F', 0, 1.532), .030, .030),
    'flag': (('F', -.060, .998), .034, .020), 'beltL': (('F', .080, .998), .100, .020), 'backName': (('B', 0, 1.440), .20, .032), 'backStar': (('B', 0, 1.335), .130, .130), 'backTeam': (('B', 0, 1.240), .22, .028), 'backSp': (('B', 0, 1.180), .24, .036),
    **{k + s.upper(): ((c, b + s, *t), w, h) for s in 'lr' for k, c, b, t, w, h in (('arm', 'A', 'upperarm_', (.52,), .052, .180), ('shoulder', 'S', '', (0,), .080, .016))}}


LAYOUTS['ferrari'] = {'r1': (('F', -.093, 1.475), .090, .090), 'r2': (('F', -.097, 1.366), .084, .080), 'r3': (('F', -.097, 1.286), .082, .046), 'l1': (('F', .105, 1.474), .056, .074), 'l2': (('F', .098, 1.364), .100, .074), 'l3': (('F', .098, 1.286), .090, .032), 'collar': (('F', 0, 1.532), .062, .024),
    'belt': (('F', .004, .998), .290, .046), 'backName': (('B', 0, 1.448), .20, .032), 'backShield': (('B', 0, 1.335), .095, .124), 'backTeam': (('B', 0, 1.235), .24, .034), 'backSp': (('B', 0, 1.180), .24, .036),
    **{k + s.upper(): ((c, b + s, *t), w, h) for s in 'lr' for k, c, b, t, w, h in (('arm', 'A', 'upperarm_', (.52,), .054, .170), ('fore', 'L', 'lowerarm_', (.48,), .175, .026), ('top', 'U', '', (.130,), .095, .013))}}
for s_ in 'lr': LAYOUTS['ferrari']['shoulder' + s_.upper()] = (('F', .163 if s_ == 'l' else -.163, 1.497), .025, .020)

LAYOUTS['ferrari16'] = {**LAYOUTS['ferrari'], 'mid': (('F', .002, 1.166), .124, .124)}      # the lead driver's suit has a second big badge on the stomach


MCL_CUT = (.938, .805)      # orange / black split: height at the zip, fall per metre towards his left
LAYOUTS['mclaren'] = {'r1': (('F', -.084, 1.432), .094, .024), 'r2': (('F', -.084, 1.378), .107, .054), 'r3': (('F', -.084, 1.308), .107, .050), 'l1': (('F', .084, 1.432), .102, .020), 'l2': (('F', .084, 1.374), .112, .056), 'band': (('F', .002, 1.236), .272, .046), 'okx': (('F', .002, 1.122), .238, .070),
    'flag': (('F', .096, 1.014), .116, .026), 'mark': (('F', .100, .956), .100, .026), 'num': (('F', -.130, .910), .076, .084), 'collar': (('F', 0, 1.532), .028, .030), 'collarL': (('F', .050, 1.536), .042, .014), 'collarR': (('F', -.050, 1.536), .042, .014, 'collarL'),
    'backName': (('B', 0, 1.440), .20, .032), 'backTeam': (('B', 0, 1.362), .26, .044), 'backOkx': (('B', 0, 1.262), .238, .070, 'okx'), 'backSp': (('B', 0, 1.170), .22, .036), 'shin': (('T', 'r', .225, -.35), .085, .046),
    **{k + s.upper(): ((c, b + s, *t), w, h) for s in 'lr' for k, c, b, t, w, h in (('arm', 'A', 'upperarm_', (.56,), .056, .190), ('fore', 'L', 'lowerarm_', (.48, 'in'), .150, .022), ('top', 'U', '', (.128,), .060, .024))}}
for s_ in 'lr': k_ = 1 if s_ == 'l' else -1; LAYOUTS['mclaren'].update({'shoulder' + s_.upper(): (('F', .204 * k_, 1.468), .050, .062), 'bot' + s_.upper(): (('F', .171 * k_, 1.400), .034, .020)})
LAYOUTS['mclaren81'] = {**LAYOUTS['mclaren'], 'num': (('F', -.126, .912), .122, .080)}      # two digits on the hip

LAYOUTS['aston'] = {'title': (('F', -.004, 1.212), .280, .056), 'r1': (('F', -.122, 1.468), .066, .034), 'r2': (('F', -.098, 1.418), .102, .022), 'r3': (('F', -.098, 1.377), .080, .025), 'r4': (('F', -.098, 1.333), .086, .031), 'r5': (('F', -.098, 1.291), .082, .014),
    'l1': (('F', .114, 1.462), .064, .036), 'team': (('F', .086, 1.390), .104, .070), 'l3': (('F', .086, 1.326), .096, .022), 'collar': (('F', .002, 1.532), .070, .017), 'collarL': (('F', .054, 1.536), .016, .022), 'collarR': (('F', -.054, 1.536), .016, .022, 'collarL'),
    'num': (('F', -.110, 1.004), .046, .026), 'belt': (('F', .084, 1.004), .096, .022), 'backName': (('B', 0, 1.440), .20, .032), 'backWings': (('B', 0, 1.352), .250, .064), 'backTeam': (('B', 0, 1.275), .25, .026), 'backSp': (('B', 0, 1.205), .24, .046), 'legL': (('T', 'l', .564, -2.3, 'up'), .444, .042),
    **{k + s.upper(): ((c, b + s, *t), w, h) for s in 'lr' for k, c, b, t, w, h in (('arm', 'A', 'upperarm_', (.52,), .052, .180), ('fore', 'L', 'lowerarm_', (.47, 'fr'), .165, .032), ('top', 'U', '', (.128,), .088, .015))}}


LAYOUTS['williams'] = {'title': (('F', -.002, 1.288), .284, .048), 'star': (('F', -.098, 1.452), .062, .062), 'r2': (('F', -.098, 1.396), .100, .022), 'r3': (('F', -.098, 1.353), .098, .021), 'team': (('F', .086, 1.434), .108, .046), 'l2': (('F', .088, 1.386), .106, .020),
    'collar': (('F', .002, 1.531), .074, .034), 'collarL': (('F', .062, 1.538), .030, .014), 'collarR': (('F', -.062, 1.538), .030, .014, 'collarL'), 'mark': (('F', -.094, 1.008), .058, .042), 'belt': (('F', .072, 1.004), .124, .034),
    'backName': (('B', 0, 1.440), .20, .032), 'backTeam': (('B', 0, 1.350), .240, .096), 'backSp': (('B', 0, 1.235), .25, .044),
    **{k + s.upper(): ((c, b + s, *t), w, h) for s in 'lr' for k, c, b, t, w, h in (('arm', 'A', 'upperarm_', (.52,), .052, .165), ('fore', 'L', 'lowerarm_', (.50,), .190, .054), ('top', 'U', '', (.134,), .100, .014))}}
for s_ in 'lr': LAYOUTS['williams']['dot' + s_.upper()] = (('F', .166 if s_ == 'l' else -.166, 1.482), .048, .046)

LAYOUTS['cadillac'] = {'title': (('F', -.002, 1.272), .268, .078), 'crest': (('F', -.093, 1.432), .096, .040), 'r2': (('F', -.095, 1.372), .104, .022), 'team': (('F', .090, 1.424), .104, .054), 'collar': (('F', .002, 1.532), .056, .024), 'collarL': (('F', .060, 1.538), .032, .012), 'collarR': (('F', -.060, 1.538), .032, .012, 'collarL'),
    'mark': (('F', -.110, 1.004), .052, .030), 'flag': (('F', -.040, 1.004), .042, .028), 'belt': (('F', .054, 1.004), .096, .024), 'num': (('F', .094, .950), .076, .036),
    'backName': (('B', 0, 1.440), .20, .032), 'backCrest': (('B', 0, 1.350), .170, .070), 'backTeam': (('B', 0, 1.262), .262, .060), 'backSp': (('B', 0, 1.180), .24, .040),
    **{k + s.upper(): ((c, b + s, *t), w, h) for s in 'lr' for k, c, b, t, w, h in (('arm', 'A', 'upperarm_', (.56,), .054, .170), ('fore', 'L', 'lowerarm_', (.52,), .190, .046))}}
for s_ in 'lr': LAYOUTS['cadillac']['shoulder' + s_.upper()] = (('F', .197 if s_ == 'l' else -.197, 1.462), .044, .040)

LAYOUTS['vcarb'] = {'visa': (('F', -.002, 1.285), .226, .076), 'kv': (('F', -.002, 1.218), .222, .036), 'bulls': (('F', -.002, 1.124), .226, .144), 'r1': (('F', -.092, 1.462), .076, .022), 'r2': (('F', -.095, 1.418), .080, .040), 'r3': (('F', -.095, 1.366), .092, .024),
    'l1': (('F', .090, 1.469), .058, .020), 'l2': (('F', .092, 1.425), .078, .062), 'l3': (('F', .092, 1.384), .064, .014), 'l4': (('F', .092, 1.354), .088, .026), 'collar': (('F', .002, 1.531), .064, .036), 'collarL': (('F', .062, 1.538), .032, .012), 'collarR': (('F', -.062, 1.538), .032, .012, 'collarL'),
    'belt': (('F', .078, .992), .096, .020), 'legL': (('T', 'l', .700, -1.7, 'up'), .350, .072), 'backName': (('B', 0, 1.440), .20, .032), 'backVisa': (('B', 0, 1.350), .200, .068), 'backBulls': (('B', 0, 1.225), .226, .144, 'bulls'),
    **{k + s.upper(): ((c, b + s, *t), w, h) for s in 'lr' for k, c, b, t, w, h in (('arm', 'A', 'upperarm_', (.54,), .054, .165), ('fore', 'A', 'lowerarm_', (.66,), .072, .070), ('cuff', 'A', 'lowerarm_', (.935,), .044, .016))}}
for s_ in 'lr': LAYOUTS['vcarb']['shoulder' + s_.upper()] = (('F', .190 if s_ == 'l' else -.190, 1.462), .052, .060)

_a = {'belt': (('F', .074, 1.010), .150, .022), 'mark': (('F', -.106, 1.010), .052, .028), 'collar': (('F', .002, 1.531), .064, .036), 'backName': (('B', 0, 1.440), .20, .032), 'backTitle': (('B', 0, 1.350), .260, .062), 'backRings': (('B', 0, 1.250), .170, .062),
      **{k + s.upper(): ((c, b + s, *t), w, h) for s in 'lr' for k, c, b, t, w, h in (('arm', 'A', 'upperarm_', (.56,), .054, .170), ('fore', 'L', 'lowerarm_', (.55,), .180, .042), ('cuff', 'A', 'lowerarm_', (.935,), .044, .022))}, **{'shoulder' + s.upper(): (('F', .191 if s == 'l' else -.191, 1.474), .046, .050) for s in 'lr'}}
LAYOUTS['audi'] = {**_a, 'title': (('F', -.002, 1.298), .264, .064), 'sport': (('F', -.002, 1.220), .262, .038), 'r1': (('F', -.084, 1.472), .086, .032), 'r2': (('F', -.093, 1.424), .104, .026), 'r3': (('F', -.095, 1.374), .092, .020), 'panel': (('F', .080, 1.450), .146, .150), 'num': (('F', .094, .930), .082, .056)}
LAYOUTS['audib'] = {**_a, 'title': (('F', -.002, 1.290), .264, .064), 'r1': (('F', -.084, 1.456), .090, .052), 'r2': (('F', -.093, 1.390), .108, .027), 'panel': (('F', .080, 1.474), .100, .092), 'l2': (('F', .094, 1.404), .098, .018), 'l3': (('F', .094, 1.366), .092, .020)}
LAYOUTS['haas'] = {**{k: v for k, v in _a.items() if k != 'backRings'}, 'title': (('F', -.002, 1.342), .272, .060), 'box': (('F', -.006, 1.205), .204, .166), 'l1': (('F', .088, 1.468), .098, .066), 'l2': (('F', .088, 1.411), .098, .023), 'num': (('F', -.102, .917), .104, .082), 'backBox': (('B', 0, 1.236), .150, .122),
    **{'leg' + s.upper(): (('T', s, .660, -.62), .370, .046) for s in 'lr'}}


def decals(jsonp, layout=None):
    SLOTS = LAYOUTS[layout] if layout else globals()['SLOTS']
    suit = bpy.data.objects['DRV_Suit']; arma = bpy.data.objects['Driver']; me = suit.data; bones = arma.data.bones; vs = [v.co.copy() for v in me.vertices]; bvh = BVHTree.FromPolygons(vs, [p.vertices[:] for p in me.polygons]); kd = KDTree(len(vs)); [kd.insert(c, i) for i, c in enumerate(vs)]; kd.balance()
    for o in [o for o in bpy.data.objects if o.name.startswith('DRV_Decal_') and 'Cap' not in o.name]: bpy.data.objects.remove(o)
    R, X, Y, H = {}, 8, 8, 0; K = 3400
    for n, (_, w, h, *al) in sorted(SLOTS.items(), key=lambda q: -q[1][2]):
        if al: continue
        pw, ph = round(w * K), round(h * K)
        if X + pw + 8 > ATLAS: X, Y, H = 8, Y + H + 10, 0
        R[n] = [X, Y, pw, ph]; X += pw + 10; H = max(H, ph)
    print('atlas used', Y + H, 'of', ATLAS); assert Y + H < ATLAS
    b = bmesh.new(); uvl = b.loops.layers.uv.new('UVMap')
    for n, (wh, w, h, *al) in SLOTS.items():
        k = wh[0]; reach = .3
        if k in 'FB': fwd = Vector((0, -1 if k == 'F' else 1, 0)); right = Vector((1 if k == 'F' else -1, 0, 0)); up = Vector((0, 0, 1)); st = Vector((wh[1], 0, wh[2])) + fwd * .5; reach = .5
        elif k in 'AL':
            bb = bones[wh[1]]; h0, t0 = bb.head_local, bb.tail_local
            if 'lower' in wh[1]: t0 = bones['hand_' + wh[1][-1]].head_local
            ud = (t0 - h0).normalized(); s = 1 if h0.x > 0 else -1; fwd = Vector((s, -.55 if k == 'L' else -.25, .15 if k == 'L' else 0)) if len(wh) < 4 else Vector(((.42 if wh[3] == 'fr' else -.45) * s, -1, 0)); fwd = (fwd - ud * fwd.dot(ud)).normalized()
            if k == 'A': up = -ud; right = up.cross(fwd).normalized()
            else: right = ud * s * (1 if s > 0 else 1) if s > 0 else -ud * -1; up = fwd.cross(right).normalized()
            if k == 'L' and s < 0: right = -ud; up = fwd.cross(right).normalized()
            st = h0.lerp(t0, wh[2]) + fwd * .3
        elif k == 'U': s = 1 if wh[1] == 'l' else -1; fwd = Vector((.30 * s, -.62, .72)).normalized(); right = Vector((1, 0, -.42 * s)); right = (right - fwd * right.dot(fwd)).normalized(); up = fwd.cross(right).normalized(); st = Vector((wh[2] * s, -.030, 1.520)) + fwd * .25
        elif k == 'S': s = 1 if wh[1] == 'l' else -1; fwd = Vector((.30 * s, -.80, .50)).normalized(); up = (Vector((0, 0, 1)) - fwd * fwd.z).normalized(); right = up.cross(fwd).normalized(); st = Vector((.193 * s, -.045, 1.440)) + fwd * .3
        else: s = 1 if wh[1] == 'l' else -1; fwd = Vector((s, wh[3] if len(wh) > 3 else -.62, 0)).normalized(); right = Vector((0, 0, 1 if len(wh) > 4 else -1)); up = fwd.cross(right).normalized(); st = Vector((.13 * s if wh[2] > .5 else .19 * s, -.0, wh[2])) + fwd * .4
        org = bvh.ray_cast(st, -fwd)[0]
        if org is None: print('MISS', n); continue
        nx_, ny_ = max(4, round(w / .012)), max(3, round(h / .012)); g = []; x0, y0, pw, ph = R[al[0] if al else n]
        for j in range(ny_ + 1):
            for i in range(nx_ + 1):
                u, v = i / nx_, j / ny_; p = org + right * ((u - .5) * w) + up * ((v - .5) * h); hit = bvh.ray_cast(p + fwd * .10, -fwd, .2)
                loc, nn = (hit[0], hit[1]) if hit[0] else bvh.find_nearest(p)[:2]; g.append((loc + nn * .0022, ((x0 + u * pw) / ATLAS, 1 - (y0 + (1 - v) * ph) / ATLAS)))
        if k in 'FB':        # ride over the zip and other raised parts instead of being cut by them
            dep = np.array([a[0].dot(fwd) for a in g]).reshape(ny_ + 1, nx_ + 1); pd = np.pad(dep, 1, mode='edge'); hi = np.max([pd[1 + dy:pd.shape[0] - 1 + dy, 1 + dx:pd.shape[1] - 1 + dx] for dy in (-1, 0, 1) for dx in (-1, 0, 1)], 0)
            up_ = np.where(hi - dep > .0025, np.minimum(hi - dep, .012), 0).ravel(); g = [(a[0] + fwd * float(u_), a[1]) for a, u_ in zip(g, up_)]
        g = [(b.verts.new(a[0]), a[1]) for a in g]
        for j in range(ny_):
            for i in range(nx_):
                q = [g[j * (nx_ + 1) + i], g[j * (nx_ + 1) + i + 1], g[(j + 1) * (nx_ + 1) + i + 1], g[(j + 1) * (nx_ + 1) + i]]; f = b.faces.new([a[0] for a in q]); f.smooth = True
                for lp, a in zip(f.loops, q): lp[uvl].uv = a[1]
                f.normal_update()
                if f.normal.dot(fwd) < 0: f.normal_flip()
    m = bpy.data.meshes.new('Decals'); b.to_mesh(m); b.free(); o = bpy.data.objects.new('DRV_Decals', m); bpy.data.collections['EXPORT_driver'].objects.link(o); [o.vertex_groups.new(name=g.name) for g in suit.vertex_groups]
    for v in m.vertices:
        l, _, fi, _ = bvh.find_nearest(v.co); vs_ = list(me.polygons[fi].vertices); W = [1 / ((vs[k] - l).length + .0005) for k in vs_]; acc = {}      # of the cloth face it lies on
        for k, w in zip(vs_, W):
            for ge in me.vertices[k].groups:
                if suit.vertex_groups[ge.group].name in bones: acc[ge.group] = acc.get(ge.group, 0) + ge.weight * w / sum(W)
        top = sorted(acc.items(), key=lambda q: -q[1])[:4]; t = sum(q[1] for q in top) or 1
        for gi, w in top: o.vertex_groups[gi].add([v.index], w / t, 'REPLACE')
    o.parent = arma; md = o.modifiers.new('Armature', 'ARMATURE'); md.object = arma; mt = bpy.data.materials.new('M_Decals'); mt.use_nodes = True; bs = next(q for q in mt.node_tree.nodes if q.type == 'BSDF_PRINCIPLED'); bs.inputs['Roughness'].default_value = .55; bs.inputs['Base Color'].default_value = (.9, .9, .9, 1); m.materials.append(mt)
    json.dump({'size': ATLAS, 'slots': R}, open(jsonp, 'w')); print('decals', len(m.polygons)); return o


def boots(path, N=2048):
    """plain boots with one piping line sweeping down each side to the sole (G), and the sole edge (B)"""
    o = bpy.data.objects['DRV_Boots']; out = []
    for k in ('Position', 'Normal'):
        m = bpy.data.materials.new('T'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); u = nt.nodes.new('ShaderNodeOutputMaterial'); e = nt.nodes.new('ShaderNodeEmission'); g = nt.nodes.new('ShaderNodeNewGeometry'); a = nt.nodes.new('ShaderNodeVectorMath'); a.operation = 'MULTIPLY_ADD'; a.inputs[1].default_value = (.25,) * 3; a.inputs[2].default_value = (.5,) * 3
        nt.links.new(g.outputs[k], a.inputs[0]); nt.links.new(a.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], u.inputs[0]); im = _bake(o, m, N, 'EMIT', True); out.append((np.array(im.pixels[:], np.float32).reshape(N, N, 4)[..., :3] - .5) * 4)
    P, Q = out; y, z = P[..., 1], P[..., 2]; C = np.zeros((N, N, 3), np.float32); pt = np.array([(-.040, .082), (-.078, .076), (-.112, .060), (-.128, .034), (-.116, .008), (-.080, -.006)]); t = np.linspace(0, 5, 300); c = np.stack([np.interp(t, range(6), pt[:, i]) for i in (0, 1)], -1)
    for _ in range(150): c[1:-1] = (c[:-2] + c[1:-1] * 2 + c[2:]) / 4
    d = np.full((N, N), 9., np.float32)
    for a, b in c: d = np.minimum(d, np.hypot(y - a, z - b))
    C[..., 1] = np.clip((.0028 - d) / .0006, 0, 1) * np.clip((np.abs(Q[..., 0]) - .3) / .1, 0, 1); C[..., 2] = np.clip((-.004 - z) / .001, 0, 1); skin.save(C, path); print('boots line px', int((C[..., 1] > .5).sum()))
