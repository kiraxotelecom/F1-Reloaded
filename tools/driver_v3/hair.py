# F1 Reloaded - driver v3: hairstyles as alpha-tested hair cards grown on the scalp (one GLB mesh per style, tinted per driver).
# Cards start along the scalp normal, follow the flow away from the crown and settle under gravity without entering the head.
import bpy, numpy as np, math, skin, face
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
CROWN = Vector((0.012, 0.035, 1.80))
# n cards, top/side/nape length (m), lift 0..1, mess, sweep (+ = towards his left), front: extra forward throw of the fringe
STYLES = {'braids': dict(n=0, w=.0052, seed=44, face='HAM', braid=dict(pitch=.0165, w=.0050, r=.0043, h=(.0030, .0026), cards=5, tail=.014, ends=9), beard=dict(n=2600, w=.0030), studs=dict(nose=((-.0118, 1.6530), (.0138, 1.6530)), ear=.0017)),      # cornrows from the hairline to the nape, short beard
          'curls': dict(n=1200, top=.022, side=.010, nape=.010, lift=.30, mess=.7, sweep=0, w=.0038, seed=12, temple=True, front=(1.7480, 5.0), curl=(.0050, .95, .0080),      # big loose ringlets over a short dark undercoat
                          ring=dict(n=4200, gap=.0118, cards=7, over=.0112, L=(.066, .046, .052), H=(.0130, .0225), r=(.0062, .0100), pitch=(.026, .040), lim=(1.7270, .005), loops=(23, 1.7160), flicks=13, arcs=26, ear=(1.688, 1.606))),
          'mop': dict(face='NOR', n=11000, top=.026, side=.0060, nape=.020, pale=1.5, lift=.40, mess=.9, sweep=0, w=.0042, seed=4, temple=True, front=(1.7560, 5.0), thin=(1.738, 1.752), hem=1.644, curl=(.0050, 1.0, .0190),      # loose curls on top and down the back of the neck, skin fade over the ears (painted)
                      ring=dict(n=6500, gap=.0090, cards=8, over=.0078, L=(.056, .020, .030), H=(.0158, .0040), r=(.0040, .0085), pitch=(.018, .032), lim=(1.7440, .009), loops=(7, 1.7385), fr=(7, .30, 1, .0020), flicks=0, arcs=0, burns=0, ear=(1.724, 1.724), low=1.728, back=1.628, smooth=3, seg=20, jit=.0019, arc=(.32, .80), ovc=(8, .44), tone=(.45, 1.45), rough=.0085)),
          'curtain': dict(comb=True, n=6000, w=.0072, seed=81, L=(.104, .030, .66), H=(.027, .0070), lim=(1.7500, -.66, .006), limr=(1.7780, 1.05), amp=(.0046, .0022), turns=4.6, x=(-1.30, 2.35), fwd=.86, ear=(1.678, 1.694), lock=17, seg=11, guides=330, part=(-.030, -.014), calm=.40, corner=1.704, nape=1.646),      # parted on his right, a long wavy lock falling to his left temple
          'texture': dict(comb=True, face='ALB', n=8200, w=.0058, seed=23, L=(.080, .032, .40), H=(.026, .0138), lim=(1.7385, 0, .015), swirl=.040, taper=(1.640, 1.700), amp=(.0088, .0040), turns=6.0, x=(-.25, .70), fwd=1.05, ear=(1.658, 1.679), part=(-.040, .045), lock=27, seg=11, guides=560, nape=1.648, corner=1.708, calm=1.15,
                          wisps=dict(n=11, z=1.7345, r=(.0070, .0130), cards=3)),      # short textured hair pushed forward, thin open curls over the forehead
          'sidesweep': dict(comb=True, face='SAI', n=8200, w=.0062, seed=55, L=(.118, .048, .30), H=(.025, .0105), open=(1.7500, .60, .16), lim=(1.7500, 0, .010), front=(1.7470, 5.0), swirl=.010, flip=.014, amp=(.0060, .0042), turns=4.4, x=(-1.05, 1.70), fwd=.42, ear=(1.660, 1.682), part=(.034, .060), lock=20, seg=18, guides=460, calm=.65, corner=1.700, nape=1.622, temple=True),      # full dark hair parted on his left, swept across the forehead to his right, over the ear tops
          'brush': dict(comb=True, face='OCO', n=10500, w=.0048, seed=31, L=(.056, .012, .40), H=(.0200, .0040), lim=(1.7400, 0, .005), amp=(.0016, .0006), turns=2.6, x=(.10, .75), ear=(1.684, 1.712), lock=16, seg=11, guides=420, fwd=-1.0, calm=.40, part=(-.076, -.054), front=(1.7490, 2.0), nape=1.642),      # short thick black hair brushed up and over to his left, tapered sides
          'moppy': dict(face='BEA', n=11500, top=.028, side=.0100, nape=.012, lift=.42, mess=.9, sweep=0, w=.0042, seed=87, temple=True, front=(1.7440, 5.0), thin=(1.678, 1.694), hem=1.642, curl=(.0050, 1.0, .0190),      # brown curls piled up and falling over the forehead, shorter sides
                        ring=dict(n=7800, gap=.0092, cards=8, over=.0078, L=(.052, .020, .026), H=(.0175, .0050), r=(.0066, .0135), pitch=(.034, .060), lim=(1.7225, .010), loops=(46, 1.7200), fr=(9, .60, 1, .0028), flicks=0, arcs=22, burns=0, ear=(1.703, 1.703), low=1.709, back=1.658, smooth=3, seg=20, jit=.0019, arc=(.32, .80), ovc=(8, .44), tone=(.40, 1.75), rough=.0120)),
          'flick': dict(comb=True, face='HUL', n=10500, w=.0054, seed=27, L=(.084, .014, .40), H=(.0285, .0045), tone2=(.40, 1.95), lim=(1.7350, 0, .006), amp=(.0044, .0012), turns=3.8, x=(.12, .70), ear=(1.686, 1.712), lock=18, seg=13, guides=420, fwd=-.85, calm=.45, part=(-.070, -.046), front=(1.7530, 1.6), nape=1.642),      # streaked blond hair swept up and over to his left, short sides
          'ruffle': dict(comb=True, face='BOR', n=10500, w=.0058, seed=11, L=(.098, .040, .32), H=(.0315, .0105), open=(0, 0, 0), line=([-.066, -.052, -.040, -.028, -.012, .006, .030, .048, .060, .066], [1.722, 1.730, 1.737, 1.744, 1.754, 1.759, 1.757, 1.750, 1.738, 1.724]), lim=(1.7560, 0, .004), swirl=.012, flip=.006, amp=(.0105, .0058), turns=6.0, x=(-.90, 1.60), fwd=.60, ear=(1.666, 1.688), part=(.026, .040), lock=20, seg=15, guides=460, calm=.8, corner=1.704, nape=1.632),      # full dark waves brushed over to his right, a lock at the temple
          'slick': dict(comb=True, face='LAW', n=8600, w=.0052, seed=30, L=(.092, .022, .38), H=(.0165, .0055), tone2=(.42, 1.85), lim=(1.7350, 0, .006), amp=(.0040, .0014), turns=3.4, x=(-1.05, 2.05), ear=(1.678, 1.704), lock=17, seg=13, guides=420, fwd=-1.0, calm=.55, part=(-.004, .020), front=(1.7535, 3.0), nape=1.634),      # parted a little left of the middle, swept up and back, trimmed sides
          'frizz': dict(face='LIN', n=11000, top=.026, side=.0080, nape=.018, lift=.40, mess=.9, sweep=0, w=.0042, seed=41, temple=True, front=(1.7440, 5.0), thin=(1.690, 1.708), hem=1.630, curl=(.0050, 1.0, .0190),      # full dark curls falling over the forehead, short dark sides
                        ring=dict(n=7600, gap=.0086, cards=8, over=.0078, L=(.060, .020, .030), H=(.0165, .0045), r=(.0042, .0088), pitch=(.018, .032), lim=(1.7240, .009), loops=(52, 1.7215), fr=(9, .62, 1, .0028), flicks=0, arcs=45, burns=0, ear=(1.706, 1.706), low=1.712, back=1.640, smooth=3, seg=20, jit=.0019, arc=(.32, .80), ovc=(8, .44), tone=(.40, 1.80), rough=.0135)),
          'sandy': dict(comb=True, face='BOT', n=9600, w=.0044, seed=77, L=(.066, .013, .35), H=(.0130, .0034), open=(0, 0, 0), line=([-.066, -.0575, -.052, -.030, 0, .025, .045, .057, .065], [1.732, 1.738, 1.749, 1.761, 1.766, 1.765, 1.757, 1.738, 1.732]), lim=(1.7660, 0, .004), amp=(.0010, .0005), turns=2.0, swirl=.012, x=(-.10, 1.25), fwd=.50, ear=(1.684, 1.712), part=(-.062, -.034), lock=15, seg=10, guides=420, calm=.35, corner=1.712, nape=1.640,
                         tache=dict(n=2600, w=.0030)),      # short fair hair brushed over to his left, trimmed sides, full moustache
          'middle': dict(comb=True, face='PER', n=8200, w=.0064, seed=11, L=(.112, .044, .34), H=(.027, .0095), open=(0, 0, 0), line=([-.066, -.050, -.030, -.009, .010, .026, .040, .052, .064], [1.722, 1.733, 1.746, 1.752, 1.757, 1.768, 1.752, 1.741, 1.726]), lim=(1.7560, 0, .007), swirl=.010, flip=.008, amp=(.0070, .0040), turns=4.0, x=(-.95, 2.00), fwd=.75, ear=(1.660, 1.684), part=(.016, .038), lock=15, seg=14, guides=380, calm=.55, corner=1.702, nape=1.628),      # full wavy dark hair parted left of the middle, falling to both temples
          'shag': dict(comb=True, face='STR', n=9800, w=.0058, seed=18, L=(.114, .060, .35), H=(.030, .0195), lim=(1.7190, 0, .012), peak=.012, swirl=.040, amp=(.0056, .0034), turns=5.0, x=(-.30, .52), fwd=1.1, ear=(1.652, 1.671), part=(-.040, .045), calm=1.05, lock=27, seg=11, guides=560, nape=1.626, corner=1.698),      # thick layered hair falling forward over the forehead and the ear tops
          'swept': dict(comb=True, face='ALO', n=8800, w=.0060, seed=14, L=(.082, .044, .15), H=(.030, .0100), lim=(1.7550, 0, .009), flip=.020, amp=(.0122, .0080), turns=7.0, x=(-.85, 1.60), front=(1.7550, 3.0), ear=(1.670, 1.682), lock=30, seg=16, guides=560, fwd=-.80, calm=1.5, part=(-.045, .035), nape=1.604),      # thick waves swept up and back off the forehead, over the ear tops, curling out at the nape
          'quiff': dict(comb=True, n=6000, w=.0074, seed=63, L=(.074, .022, .40), H=(.031, .0065), lim=(1.7350, 0, .006), amp=(.0078, .0030), turns=5.2, x=(-.12, .36), ear=(1.676, 1.706), lock=24, seg=10, guides=380, fwd=-1.0, calm=.7, part=(-.030, .040), front=(1.7500, 5.0)),      # swept up and back from a soft middle parting
          'crop': dict(n=6400, top=.024, side=.0065, nape=.005, lift=.30, mess=.7, sweep=-.10, w=.0060, seed=6, temple=True, front=(1.7470, 5.5), curl=(.0050, .95, .0145)),      # short curly top, faded sides
          'tousled': dict(n=2900, top=.058, side=.020, nape=.013, lift=.72, mess=.75, sweep=-.75, w=.0085, seed=4),
          # combed styles: L (top, side, how much shorter at the back), H height of the pile (top, side), lim fringe edge (height, slope towards his left, raggedness),
          # amp / turns: size and number of the waves, x: sideways flow (over the top, change past the parting), ear: where the sides stop (in front of, over the ear)
          'fringe': dict(comb=True, n=3300, w=.0092, seed=9, L=(.118, .030, .55), H=(.033, .0065), lim=(1.7415, 0, .013), amp=(.0056, .0010), turns=6.0, x=(-.62, 1.45), ear=(1.668, 1.700)),
          'tumble': dict(comb=True, n=5600, w=.0074, seed=16, L=(.096, .040, .40), H=(.037, .0150), lim=(1.7290, .05, .020), amp=(.0125, .0080), turns=8.5, x=(-.30, .95), fwd=1.15, ear=(1.672, 1.690), lock=25, seg=11, guides=420, nape=1.652, corner=1.716,
                         wisps=dict(n=26, z=1.7235, r=(.0060, .0125), cards=6)),      # thick tousled waves falling forward, loose open curls on the forehead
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
    top = sm(1.728, 1.768, root.z); back = sm(.03, .075, root.y + S.get('swirl', 0) * cl2.y); layer = rng.random(); side = sm(*S.get('part', (.030, .066)), root.x + .012 * cl.x); cl, cl2 = cl * S.get('calm', 1), cl2 * S.get('calm', 1)
    fl = Vector((S['x'][0] + S['x'][1] * side + .38 * cl.x * S.get('fwd', 1), -S.get('fwd', 1.0) + .3 * cl.y, 0)) * top + Vector(((.1 if root.x > 0 else -.1) + .12 * cl.x, .30 + .1 * cl.y, -1)) * (1 - top)
    if back > 0: fl = fl * (1 - back) + Vector((root.x * 5 + .35 * cl.x, .5, -1)) * back
    L = (S['L'][0] * (1 - S['L'][2] * back) * top + (S['L'][1] + .012 * sm(1.66, 1.73, root.z)) * (1 - top)) * rng.uniform(.75, 1.12); H = (S['H'][0] * top + S['H'][1] * (1 - top)) * (1 - .35 * back)
    if 'taper' in S and root.y > .010: H *= .25 + .75 * sm(*S['taper'], root.z)      # close to the neck at the nape
    lm = S['limr'] if 'limr' in S and side < .5 else S['lim']; lim = lm[0] + lm[1] * root.x + S['lim'][2] * cl2.x + S.get('peak', 0) * sm(.034, .008, abs(root.x)) + .006 * rng.normal(); ph = 2.2 * cl.z + 1.1 * cl2.z; amp = S['amp'][0] * top + S['amp'][1] * (1 if S['amp'][1] < .002 else 1 - top); step = .004; p = root.copy(); pts = [root - n0 * .001]; s = 0.0
    edge = lambda x: float(np.interp(x, *S['line'])) if 'line' in S else S['open'][0] + S['open'][1] * min(0, x + .008) - S['open'][2] * max(0, x - .015)      # fringe edge falling to his right temple
    while s < L:
        q, nn, _, _ = bvh.find_nearest(p); f = fl - nn * fl.dot(nn); f = f.normalized() if f.length > 1e-5 else Vector((0, -1, 0)); k = s / L; w = nn.cross(f)
        f2 = (f + w * (math.cos(S['turns'] * k * 1.25 + ph) * amp * 90 * .9)).normalized(); p = q + f2 * step; s += step
        q, nn, _, _ = bvh.find_nearest(p); rise = math.sin(math.pi * min(1, k * 1.15) ** .62) if k * 1.15 < 1 else 0.0; h = .0022 + layer * H * (.25 + .75 * rise) + .0035 * top * k * (1 + cl2.y) + S.get('flip', 0) * k * k * sm(1.668, 1.640, q.z) * (.6 + .8 * layer); pts.append(q + nn * h); p = q
        if q.z < S['ear'][0] and q.y < .012 or (abs(q.x) > .066 and -.070 < q.y < -.012 and q.z < S['ear'][1]): break      # clear of the ears
        if q.y < -.085 and q.z < (lim - lm[0] + edge(q.x) if 'open' in S else lim) and top > .3: break
        if S.get('corner') and root.z > S['corner'] + .008 and q.y < -.070 and abs(q.x) > .040 and q.z < S['corner'] + .006 * cl2.x: break      # waves reach over the temple corner
        if S.get('nape') and q.y > .012 and q.z < S['nape'] + .010 * cl2.x: break      # short neck line
        if S.get('temple') and q.y < -.055 and q.z < (edge(q.x) if 'open' in S else 1.7395 + .13 * q.x) + .004 * cl2.x and abs(q.x) < .060 + .012 * sm(1.725, 1.700, q.z): break      # keeps the forehead clear
        if S.get('temple') and not S.get('open') and root.x > .030 and q.y < -.070 and q.x < root.x - .010 and q.z < 1.756: break      # no lock from the parting across the forehead
    m = len(pts) - 1; return pts, top, back, layer, m


def build(style, tex, color=(.055, .032, .020), part=None):
    """part: 'low' = cards that stay visible under the cap, 'top' = the rest, None = all"""
    P = STYLES[style]; rng = np.random.default_rng(P['seed'])
    if P.get('face') and not bpy.data.objects['DRV_Head'].get('faced'): face.apply(P['face']); bpy.data.objects['DRV_Head']['faced'] = 1      # hair that has to sit on one driver's own head
    head = bpy.data.objects['DRV_Head']; me = head.data
    vs = [v.co.copy() for v in me.vertices]; ca = me.color_attributes['ScalpMask']; mk = [c.color[0] for c in ca.data]
    me.calc_loop_triangles(); T = [tuple(t.vertices) for t in me.loop_triangles]; bvh = BVHTree.FromPolygons(vs, T)
    if ca.domain != 'POINT': raise Exception('ScalpMask domain ' + ca.domain)
    mk = [max(m, float(skin.hairzone(v.x, v.y, v.z))) for m, v in zip(mk, vs)]
    if P.get('temple'): mk = [max(m, float(skin.temple(v.x, v.y, v.z))) for m, v in zip(mk, vs)]
    if P.get('front'): mk = [max(m, float(skin.front(v.x, v.y, v.z, P['front']))) for m, v in zip(mk, vs)]
    S = [t for t in T if min(mk[i] for i in t) > .12 and max(vs[i].z for i in t) > 1.60]
    ar = np.array([((vs[b] - vs[a]).cross(vs[c] - vs[a])).length * (1.0 if vs[a].z > 1.755 else 1.35) for a, b, c in S]); pick = rng.choice(len(S), P['n'], p=ar / ar.sum())
    V, F, UV, CO, NO = [], [], [], [], []; ctr = Vector((0, -.045, 1.70)); SEG = 5
    def emit(pts, SEG, top, shade, r, rad=None, vr=None):
        if part and (part == 'low') != (max(q.z - cap_rim(q.y) for q in pts) < .002): return
        wm, col, roll = r; w = P['w'] * wm * (.72 + .28 * top); b0 = len(V)
        for i, q in enumerate(pts):
            tg = (pts[min(i + 1, SEG)] - pts[max(i - 1, 0)]).normalized(); out = bvh.find_nearest(q)[1]; up = out; out = rad[i] if rad else out; sd = tg.cross(out).normalized(); sd = (sd + out * roll * .5).normalized(); k = i / SEG; hw = w * .5 * (1 - .35 * k)
            nr = ((q - ctr).normalized() * .65 + out * .35).normalized()
            for s in (-1, 1):
                V.append(q + sd * hw * s); UV.append(((col + (.5 + .49 * s)) / 8, .004 + (.70 if rad else .99) * k if not vr else vr[0] + (vr[1] - vr[0]) * k)); nv = (nr + sd * s * .45).normalized(); NO.append(nv)
                ao = shade * (.42 + .58 * min(1, k * 1.7)) * (.8 + .2 * top) * (.50 + .62 * max(0, .5 + .5 * out.dot(up)) if rad else 1); CO.append((min(1, ao),) * 3 + (1,))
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
            guides.append((root, gp, top, layer, rng.uniform(*P.get('tone2', (.70, 1.35))), rng.uniform(.35, .8)))
        gt_ = KDTree(len(guides)); [gt_.insert(g[0], i) for i, g in enumerate(guides)]; gt_.balance(); print('hair locks', len(guides))
    if P.get('ring'):      # ringlets: each lock is a loose coil round a centre line that walks over the scalp, its cards follow the same coil
        bk_ = lambda lo, q: lo + (R['back'] - lo) * sm(.012, .040, q.y) if 'back' in R else lo      # curls reach lower at the back
        R = P['ring']; used = KDTree(R['n']); done = []; cnt = 0
        fr = np.array([1 + 5 * (vs[a].y < -.085 and vs[a].z > 1.735) for a, b, c in S]) * ar      # denser fringe
        for t in rng.choice(len(S), R['n'], p=fr / fr.sum()):
            root = sum((vs[i] for i in S[t]), Vector()) / 3; n = bvh.find_nearest(root)[1].normalized(); n = -n if n.dot(root - ctr) < 0 else n
            fg = sm(-.080, -.098, root.y) * sm(1.732, 1.742, root.z)
            if any((root - g).length < R['gap'] * (1 - .30 * fg) for g in done): continue
            done.append(root); top = sm(1.712, 1.762, root.z); back = sm(.02, .07, root.y) * (1 - top); layer = rng.random(); c = noise.noise_vector(root * 24); sg = 1 if root.x > 0 else -1
            fl = root - CROWN; fl = fl.normalized() if fl.length > 1e-4 else Vector((0, -1, 0)); fl = (fl + Vector((root.x * 4, -.25 - .9 * fg, 0)) + c * 1.1) * top + (Vector((sg * (.12 + .45 * back), .10 + .10 * back, -1)) + c * .7) * (1 - top)
            L = ((R['L'][0] * top + R['L'][1] * (1 - top)) * (1 - back) + R['L'][2] * back) * rng.uniform(.75, 1.2); H = (R['H'][0] * top + R['H'][1] * (1 - top)) * (1 + .5 * back) * (1 - .70 * sm(.016, .046, abs(root.x)) * sm(1.764, 1.784, root.z)); r = rng.uniform(*R['r']) * (.78 + .22 * top); pitch = rng.uniform(*R['pitch']) * (1 - .34 * fg); hand = 1 if rng.random() < .5 else -1; lim = R['lim'][0] + R['lim'][1] * rng.normal() * .7 + .25 * max(0, abs(root.x) - .035)
            p = root.copy(); C = []; s = 0; st = .003
            while s < L:
                q, nn, _, _ = bvh.find_nearest(p); f = fl - nn * fl.dot(nn); f = f.normalized() if f.length > 1e-5 else Vector((0, -1, 0)); C.append((q, nn, f, s)); p = q + f * st; s += st
                if q.y < -.075 and q.z < lim and abs(q.x) < .062: break      # fringe edge
                if abs(q.x) > .064 and -.074 < q.y < -.008 and q.z < R['ear'][0]: break      # over the ear tops
                if q.z < bk_(R['ear'][1], q) or (q.y < -.063 and top < .5 and q.z < 1.693): break      # nothing hangs on the cheek
            if len(C) < 8: continue
            S1 = C[-1][3]; ph = rng.uniform(0, 6.283); SG = max(7, min(15, round(S1 / pitch * 8))); sh = rng.uniform(.45, 1.0) * (.45 + .60 * layer); cnt += 1
            for _ in range(R['cards']):
                dp, dr, end = rng.normal(0, .42 - .16 * fg), rng.uniform(.62 + .16 * fg, 1.15), rng.uniform(.80, 1.0); jx, jy = rng.normal(0, .0011, 2); pts, rad = [], []
                for i in range(SG + 1):
                    x_ = i / SG * end * (len(C) - 1); j = min(len(C) - 2, int(x_)); a_ = x_ - j; q = C[j][0].lerp(C[j + 1][0], a_); nn = C[j][1].lerp(C[j + 1][1], a_).normalized(); f = C[j][2].lerp(C[j + 1][2], a_).normalized(); s = C[j][3] + a_ * st; w = nn.cross(f).normalized()
                    rr = r * dr * sm(0, .014, s); h = .0015 + max(H * (.25 + .75 * layer) * sm(0, .020, s) * (1 - .40 * sm(.55, 1, s / L)), rr * (.85 + .20 * fg)); th = ph + dp + hand * s / pitch * 6.283; e = nn * math.cos(th) + w * math.sin(th)
                    pt = q + nn * h + e * rr + w * jx + nn * jy; l, n2, _, _ = bvh.find_nearest(pt); hh = (pt - l).dot(n2); pts.append(pt + n2 * max(0, .0015 - hh)); rad.append((e * .85 + nn * .25).normalized())
                pts[0] = root + w * jx - n * .001; emit(pts, SG, top, sh * rng.uniform(.78, 1.22) * (1.35 if rng.random() < .08 else 1), (rng.uniform(.55, 1.0) * (1 - .34 * fg), int(rng.integers(0, 8)), rng.normal(0, .15)), rad)
        def lock(path, nrm, cards, wd, top, jit, sh):      # flat lock: cards side by side along one drawn line
            for _ in range(R.get('smooth', 0)): path = [path[0]] + [(path[i - 1] + path[i] * 2 + path[i + 1]) / 4 for i in range(1, len(path) - 1)] + [path[-1]]
            for _ in range(cards):
                o1, o2, end = rng.normal(0, jit), rng.normal(0, jit * .6), rng.uniform(.82, 1.0); SG = min(R.get('seg', 18), len(path) - 1); pts = []
                for i in range(SG + 1):
                    x_ = i / SG * end * (len(path) - 1); j = min(len(path) - 2, int(x_)); q = path[j].lerp(path[j + 1], x_ - j); nn = nrm[j].lerp(nrm[j + 1], x_ - j).normalized(); tg = (path[j + 1] - path[j]).normalized(); g_ = min(1, 4 * i / SG); pts.append(q + nn.cross(tg).normalized() * o1 * g_ + nn * o2 * g_)
                emit(pts, SG, top, sh * rng.uniform(.75, 1.25), (wd * rng.uniform(.7, 1.1), int(rng.integers(0, 8)), rng.normal(0, .2)), [nrm[min(len(nrm) - 1, int(i / SG * end * (len(nrm) - 1)))] for i in range(SG + 1)])
        done = []      # open loops lying over the whole head: the curls one sees
        for t in rng.choice(len(S), R['n'], p=ar / ar.sum()):
            root = sum((vs[i] for i in S[t]), Vector()) / 3; q, nn, _, _ = bvh.find_nearest(root); nn = -nn if nn.dot(q - ctr) < 0 else nn
            if root.z < bk_(R.get('low', 1.690), root) or any((root - g).length < R['over'] for g in done): continue
            done.append(root); top = sm(1.712, 1.762, root.z); sg = 1 if root.x > 0 else -1; c = noise.noise_vector(root * 30); fl = root - CROWN; fl = fl.normalized() if fl.length > 1e-4 else Vector((0, -1, 0)); fl = (fl + Vector((root.x * 4, -.3, 0)) + c * 1.3) * top + (Vector((sg * .1, .1, -1)) + c * 1.1) * (1 - top)
            H = (R['H'][0] * top + R['H'][1] * (1 - top)) * (1 - .70 * sm(.016, .046, abs(root.x)) * sm(1.764, 1.784, root.z)) * rng.uniform(.80, 1.12) + .0055 + R.get('rough', 0) * c.y * 1.6; r0 = rng.uniform(.0062, .0118); hand = 1 if rng.random() < .5 else -1; l0 = rng.uniform(.006, .020); tot = l0 + r0 * 6.283 * rng.uniform(*R.get('arc', (.55, 1.0))); hd = rng.normal(0, .5); s = 0; st = .0020; path, nrm = [], []; tilt = rng.normal(0, .55) * top + rng.choice([-1, 1]) * rng.uniform(.8, 1.5) * (1 - top)
            while s < tot:
                f = fl - nn * fl.dot(nn); f = f.normalized() if f.length > 1e-5 else Vector((0, -1, 0)); w = nn.cross(f); d = f * math.cos(hd) + w * math.sin(hd); path.append(q + nn * (.002 + H * sm(0, .012, s) + tilt * r0 * math.sin(max(0, s - l0) / r0) * .75)); nrm.append((nn + w * tilt * .5).normalized()); hd += hand * st / (r0 * (1 - .30 * max(0, s - l0) / (tot - l0))) if s > l0 else -hand * .03; q, n2, _, _ = bvh.find_nearest(q + d * st); nn = -n2 if n2.dot(q - ctr) < 0 else n2; s += st
                if (q.y < -.085 and q.z < 1.726) or (abs(q.x) > .064 and -.074 < q.y < -.008 and q.z < R['ear'][0]) or (q.y < -.060 and q.z < 1.700) or q.z < bk_(R.get('low', 0), q) - .006: break
            if len(path) < 9: continue
            lock(path, nrm, *R.get('ovc', (6, .62)), 1, R.get('jit', .0010), rng.uniform(*R.get('tone', (.60, 1.75))))
        for i in range(R.get('burns', 28)):      # sideburns: small flat curls in front of the ears
            sg = 1 if i % 2 else -1; q, nn, _, _ = bvh.ray_cast(Vector((sg * .2, rng.uniform(-.077, -.068), 1.670 + .032 * (i // 2 / 13))), Vector((-sg, 0, 0)))
            if q is None: continue
            nn = -nn if nn.dot(q - ctr) < 0 else nn; r0 = rng.uniform(.0035, .0060); hand = rng.choice([-1, 1]); hd = rng.normal(0, .5); s = 0; st = .0012; tot = .004 + r0 * rng.uniform(2.6, 4.6); path, nrm = [], []; hh0 = rng.uniform(.002, .006)
            while s < tot:
                f = Vector((0, .15, -1)); f = (f - nn * f.dot(nn)).normalized(); w = nn.cross(f); d = f * math.cos(hd) + w * math.sin(hd); path.append(q + nn * (.0012 + hh0 * sm(0, .006, s))); nrm.append(nn.copy()); hd += hand * st / r0 if s > .004 else 0; q, n2, _, _ = bvh.find_nearest(q + d * st); nn = -n2 if n2.dot(q - ctr) < 0 else n2; s += st
            if any(p_.y > -.060 for p_ in path): continue      # not onto the ear
            lock(path, nrm, 6, .55, .4, .0009, rng.uniform(.5, 1.1))
        nl, zb = R['loops']      # fringe: every lock comes down over the forehead and ends in an open loop lying on the skin
        for i in range(nl):
            x0 = (-1 + 2 * ((i * .618) % 1)) * .054 + rng.normal(0, .003); r0 = rng.uniform(.0052, .0108); hand = 1 if rng.random() < .5 else -1; b_ = zb + float(np.clip(rng.normal(0, .0042), -.0045, .008)) + .22 * max(0, abs(x0) - .036); z0 = 1.750 + rng.uniform(0, .010) - 3.0 * x0 * x0; q, nn, _, _ = bvh.ray_cast(Vector((x0, -.30, z0)), Vector((0, 1, 0)))
            if nn.dot(q - ctr) < 0: nn = -nn
            l0 = max(.004, z0 - b_ - r0); hd = rng.normal(0, .40); s = 0; st = .0018; tot = l0 + r0 * 6.283 * rng.uniform(.42, .88); path, nrm = [], []; hh0 = rng.uniform(.0030, .0095)
            while s < tot and (q.z > b_ - .003 or s < .004):
                dn = Vector((0, 0, -1)) - nn * -nn.z; dn.normalize(); w = nn.cross(dn); d = dn * math.cos(hd) + w * math.sin(hd); path.append(q + nn * (.002 + hh0 * sm(0, .012, s) * (1 - .55 * sm(.5, 1, s / tot)))); nrm.append(nn.copy()); hd += hand * st / (r0 * (1 - .30 * max(0, s - l0) / (tot - l0))) if s > l0 else -hand * .035; q, nn, _, _ = bvh.find_nearest(q + d * st); s += st
            lock(path, nrm, *R.get('fr', (7, .50, 1, .0009)), rng.uniform(.65, 1.15))
        for i in range(R['flicks'] * 2):      # behind and below the ears: ends turn outwards
            sg = 1 if i % 2 else -1; k = (i // 2 + rng.random()) / R['flicks']; q, nn, _, _ = bvh.find_nearest(Vector((sg * .075, -.004 + .050 * k, 1.650 + rng.uniform(-.014, .012)))); nn = -nn if nn.dot(q - ctr) < 0 else nn; o_ = Vector((sg, .10, 0)).normalized(); hd = rng.uniform(.30, .80); r0 = rng.uniform(.012, .022); L = rng.uniform(.030, .046); st = .002; s = 0; path, nrm = [], []
            while s < L:
                d = Vector((0, 0, -1)) * math.cos(hd) + o_ * math.sin(hd); path.append(q.copy()); nrm.append((Vector((0, 0, -1)).cross(o_) * .3 + o_ * math.cos(hd) + Vector((0, 0, 1)) * math.sin(hd) + Vector((0, -.5, 0))).normalized()); q = q + d * st; hd += st / r0 if s > .012 else -.02; s += st
            lock(path, nrm, 9, .75, .3, .0022, rng.uniform(.6, 1.1))
        for i, t in enumerate(rng.choice(len(S), R['arcs'], p=ar / ar.sum())):      # single thin curls standing off the outline
            root = vs[S[t][0]]; n = bvh.find_nearest(root)[1].normalized(); n = -n if n.dot(root - ctr) < 0 else n; top = sm(1.712, 1.762, root.z)
            if root.z < bk_(R.get('low', 1.692), root) + .008 or root.y < -.095: continue
            a = rng.uniform(0, 6.283); w = n.orthogonal(); u = (w * math.cos(a) + n.cross(w) * math.sin(a)).normalized(); A, B, h0 = rng.uniform(.006, .011), rng.uniform(.018, .030), .010 + .002 * top; path = [root + n * (h0 + A * math.sin(math.pi * k / 14 * 1.15)) + u * B * (k / 14 - .5) for k in range(15)]; nv = n.cross(u); lock(path, [(n + nv * .8).normalized()] * 15, 2, .26, 1, .0007, rng.uniform(.6, 1.0))
        print('hair ringlets', cnt)
    if P.get('wisps'):      # loose locks over the forehead, each ends in an open curl
        W = P['wisps']
        for i in range(W['n']):
            x0 = (-1 + 2 * ((i * .618) % 1)) * .052 + rng.normal(0, .003); r0 = rng.uniform(*W['r']); hand = 1 if rng.random() < .5 else -1; b_ = W['z'] + float(np.clip(rng.normal(0, .005), -.006, .010)) + .10 * max(0, abs(x0) - .034); z0 = 1.760 + rng.uniform(0, .010) - 3.0 * x0 * x0
            q, nn, _, _ = bvh.ray_cast(Vector((x0, -.30, z0)), Vector((0, 1, 0))); nn = -nn if nn.dot(q - ctr) < 0 else nn; l0 = max(.006, z0 - b_ - r0); hd = rng.normal(0, .45); s = 0; st = .0018; tot = l0 + r0 * 6.283 * rng.uniform(.22, .52); path, nrm = [], []; hh0 = rng.uniform(.008, .016)
            while s < tot and (q.z > b_ - .004 or s < .006):
                dn = Vector((0, 0, -1)) - nn * -nn.z; dn.normalize(); w = nn.cross(dn); d = dn * math.cos(hd) + w * math.sin(hd); path.append(q + nn * (.002 + hh0 * (1 - .75 * sm(.35, 1, s / tot)))); nrm.append(nn.copy()); hd += hand * st / r0 if s > l0 else -hand * .030; q, nn, _, _ = bvh.find_nearest(q + d * st); s += st
            tone = rng.uniform(.65, 1.15)
            for _ in range(W['cards']):
                o1, o2, end = rng.normal(0, .0016), rng.normal(0, .0009), rng.uniform(.78, 1.0); SG = min(16, len(path) - 1); pts = []; ns = []
                for m_ in range(SG + 1):
                    x_ = m_ / SG * end * (len(path) - 1); j = min(len(path) - 2, int(x_)); q_ = path[j].lerp(path[j + 1], x_ - j); n_ = nrm[j].lerp(nrm[j + 1], x_ - j).normalized(); tg = (path[j + 1] - path[j]).normalized(); g_ = 1 - .75 * m_ / SG; pts.append(q_ + n_.cross(tg).normalized() * o1 * g_ + n_ * o2); ns.append(n_)
                emit(pts, SG, 1, tone * rng.uniform(.75, 1.25), (.42 * rng.uniform(.7, 1.1), int(rng.integers(0, 8)), rng.normal(0, .2)), ns)
    if P.get('braid'):      # three-strand rows lying on the scalp; every strand is a bundle of cards
        R, Q = P['braid'], skin.ROWS; c0 = Vector(Q['c']); ct, st_ = math.cos(Q['tilt']), math.sin(Q['tilt']); cnt = 0; hb = bvh.ray_cast(c0 + Vector((0, ct, -st_)) * .3, -Vector((0, ct, -st_))); bun = hb[0] + Vector((0, .026, .002)); print('bun', [round(k, 3) for k in bun])

        def rope(path, full, sw):      # path(s) -> point, outward normal, direction, thickness
            pitch = R['pitch'] * rng.uniform(.92, 1.08); ph1 = rng.uniform(0, 6.28)
            for k in range(3):
                tone_ = rng.uniform(.80, 1.12)
                def strand(s):
                    q, nn, tg, gg = path(s); sd = nn.cross(tg).normalized(); g = gg * (.62 + .38 * sm(0, .010, s)) * (1 - .45 * sm(full - .012, full, s)); a_ = 6.2832 * (s / pitch / max(gg, .6) + k / 3) + ph1; return q + sd * sw * R['w'] * g * math.sin(a_) + nn * (.0016 + g * (R['h'][0] + R['h'][1] * math.sin(2 * a_))), nn, tg, g
                s0 = -rng.uniform(0, .012); chunk = .026
                while s0 < full - .004:
                    for m_ in range(R['cards']):
                        an = 6.2832 * (m_ + rng.uniform(-.3, .3)) / R['cards']; o0 = max(0, s0 + rng.uniform(-.006, .006)); SG = 9; pts, rad = [], []
                        for j in range(SG + 1):
                            p_, nn, tg, g = strand(min(full, o0 + chunk * j / SG)); sd = nn.cross(tg).normalized(); e = nn * math.cos(an) + sd * math.sin(an); pts.append(p_ + e * R['r'] * g * .80); rad.append(e)
                        if (pts[-1] - pts[0]).length < .003: continue
                        emit(pts, SG, .8, tone_ * rng.uniform(.45, 1.15), (rng.uniform(.80, 1.10), int(rng.integers(0, 6)), 0), rad)
                    s0 += chunk * .55

        for i in range(Q['n']):
            ph0 = (2 * i / (Q['n'] - 1) - 1) * Q['spread']; C = []; th = .25
            while th < 3.10:
                a, b_, d_ = math.sin(th) * math.sin(ph0), -math.cos(th), math.sin(th) * math.cos(ph0); dr = Vector((a, b_ * ct + d_ * st_, -b_ * st_ + d_ * ct)); hit = bvh.ray_cast(c0 + dr * .3, -dr); th += .012
                if hit[0] is None: continue
                q, nn = hit[0], hit[1]; nn = -nn if nn.dot(q - ctr) < 0 else nn; nn = (nn * .6 + dr * .4).normalized()
                if not C and (float(skin.bare(q.x, q.y, q.z)) > .93 or q.y < -.05 and q.z < 1.700 or q.y < -.072 + .009 * (i * 7 % 3 - 1) and q.z < 1.752 and abs(q.x) > .045 or (abs(q.x) > .064 and q.z < 1.703 and q.y < .008) or q.z < 1.655): continue
                if th > 3.14 - .10: break
                C.append((q, nn))
            if len(C) < 8: continue
            D_ = [0]; [D_.append(D_[-1] + (C[k][0] - C[k - 1][0]).length) for k in range(1, len(C))]; LN = D_[-1]; cnt += 1
            def row(s, C=C, D_=D_, LN=LN):
                if s >= LN: q, nn = C[-1]; tg = (bun - q).normalized(); return q + tg * (s - LN), nn, tg, 1
                k = min(len(C) - 2, int(np.searchsorted(D_, s, side='right')) - 1); u = (s - D_[k]) / max(1e-6, D_[k + 1] - D_[k]); q = C[k][0].lerp(C[k + 1][0], u); d = q - c0; along = -d.y * ct + d.z * st_; rp = math.sqrt(max(0, d.length_squared - along * along)); return q, C[k][1].lerp(C[k + 1][1], u).normalized(), (C[k + 1][0] - C[k][0]).normalized(), min(1, max(.78, rp * 2 * Q['spread'] / (Q['n'] - 1) / .0175))
            rope(row, LN + R['tail'], 1 if i % 2 else -1)
        # the bun: braids wound round each other, loose ends hanging out
        for rad_, turns in ((.007, 2.0), (.0155, 1.6), (.0215, 1.5), (.0225, 1.5), (.0215, 1.5), (.0235, 1.4), (.0225, 1.4), (.0240, 1.2)):
            ax_ = Vector(rng.normal(0, 1, 3)).normalized(); e1 = ax_.orthogonal().normalized(); e2 = ax_.cross(e1); pr = rng.uniform(.10, .22)
            def coil(s, rad_=rad_, ax_=ax_, e1=e1, e2=e2, pr=pr): a = s / rad_; n = (e1 * math.cos(a) + e2 * math.sin(a) + ax_ * math.sin(a * pr + pr)).normalized(); t = (e2 * math.cos(a) - e1 * math.sin(a)); t = (t - n * t.dot(n)).normalized(); return bun + Vector((n.x * 1.10, n.y, n.z * 1.05)) * rad_, n, t, 1.12
            rope(coil, rad_ * 6.283 * turns, 1)
        for j in range(R['ends']):
            d0 = Vector((rng.normal(0, .75), rng.uniform(.25, 1.0), rng.uniform(-.8, .55))).normalized(); ln = rng.uniform(.018, .036); sg = rng.choice((-1, 1)); sx = d0.cross(Vector((0, 0, 1))).normalized()
            def end(s, d0=d0, ln=ln, sg=sg, sx=sx):
                f = lambda e: bun + d0 * (.021 + e) + Vector((0, 0, -1)) * e * e * 11 + sx * sg * .0035 * math.sin(e * 120)
                t = (f(s + .001) - f(s)).normalized(); n = t.cross(sx).normalized(); return f(s), n, t, .74
            rope(end, ln, 1)
        print('hair rows', cnt)
    if P.get('tache'):      # thick moustache: cards combed outwards and down
        W0 = P['w']; P = {**P, 'w': P['tache']['w']}; lz = skin.TACHE[P['face']]; c0 = len(CO); tr = [t for t in T if all(1.590 < vs[i].z < 1.660 and vs[i].y < -.060 and abs(vs[i].x) < .050 for i in t)]; ar2 = np.array([((vs[b] - vs[a]).cross(vs[c] - vs[a])).length for a, b, c in tr]); cnt = 0
        for t in rng.choice(len(tr), P['tache']['n'] * 12, p=ar2 / ar2.sum()):
            a, b, c = tr[t]; u, v = rng.random(2); u, v = (1 - u, 1 - v) if u + v > 1 else (u, v); root = vs[a] + (vs[b] - vs[a]) * u + (vs[c] - vs[a]) * v
            if cnt >= P['tache']['n'] or rng.random() > float(skin.tache(np.float64(root.x), np.float64(root.y), np.float64(root.z - .0030), lz)): continue
            _, n, _, _ = bvh.find_nearest(root); n = -n if n.dot(root - Vector((0, -.05, root.z))) < 0 else n; cnt += 1
            L = .0072 * rng.uniform(.7, 1.25); sg = 1 if root.x > 0 else -1; d = Vector((sg * (.45 + 48 * abs(root.x)) + rng.normal(0, .25), -.15, -1)); d = (d - n * d.dot(n) + n * .22).normalized(); hh = rng.uniform(.0004, .0032); pts = [root - n * .0004 + d * L * k / 4 + n * hh * math.sin(min(1, k / 3) * 1.7) for k in range(5)]
            emit(pts, 4, .5, rng.uniform(.50, 1.05), (rng.uniform(.6, 1.2), int(rng.integers(0, 8)), rng.normal(0, .5)))
        CO[c0:] = [(min(1, c[0] * 1.16), c[0] * .90, c[0] * .68, 1) for c in CO[c0:]]; P = {**P, 'w': W0}; print('moustache', cnt)      # more ginger than the hair
    if P.get('beard'):      # moustache, goatee and jaw line: short cards growing down and forward
        W0 = P['w']; P = {**P, 'w': P['beard']['w']}; tr = [t for t in T if all(1.545 < vs[i].z < 1.700 and vs[i].y < -.040 for i in t)]; mid = np.array([sum((vs[i] for i in t), Vector()) / 3 for t in tr])
        dn, dc = skin.goatee(mid[:, 0], mid[:, 1], mid[:, 2], skin.SKIN[P['face']]['goatee']); up_ = np.array([(vs[b] - vs[a]).cross(vs[c] - vs[a]).normalized().z for a, b, c in tr]); ar2 = np.array([((vs[b] - vs[a]).cross(vs[c] - vs[a])).length for a, b, c in tr]) * np.where(dn > .30, dn, 0); print('beard tris', int((ar2 > 0).sum()))
        for t in rng.choice(len(tr), P['beard']['n'], p=ar2 / ar2.sum()):
            a, b, c = tr[t]; u, v = rng.random(2); u, v = (1 - u, 1 - v) if u + v > 1 else (u, v); root = vs[a] + (vs[b] - vs[a]) * u + (vs[c] - vs[a]) * v; e_, ec = skin.goatee(*(np.float64(k) for k in root), skin.SKIN[P['face']]['goatee'])
            if rng.random() > e_ * 1.1 or (root.z > 1.640 or abs(root.x) > .068) or (float(ec) < .3 and root.z < 1.600) or abs(root.x) > .032: continue
            _, n, _, _ = bvh.find_nearest(root); n = -n if n.dot(root - Vector((0, -.05, root.z))) < 0 else n
            root = root + Vector((0, 0, .0015)); L = (.0050 + .0060 * float(ec)) * rng.uniform(.7, 1.3); d = (Vector((root.x * 4 + rng.normal(0, .35), -.25, -1)) + n * .35); d = (d - n * d.dot(n) * .6).normalized(); pts = [root - n * .0004 + (d * (k / 3) + n * .14 * math.sin(k / 3 * 2.4)) * L for k in range(4)]
            emit(pts, 3, .4, rng.uniform(1.4, 2.8), (rng.uniform(.6, 1.2), int(rng.integers(6, 8)), rng.normal(0, .8)), vr=(.40, .98))
        P = {**P, 'w': W0}
    for t in pick:
        a, b, c = S[t]; u, v = rng.random(2)
        if u + v > 1: u, v = 1 - u, 1 - v
        root = vs[a] + (vs[b] - vs[a]) * u + (vs[c] - vs[a]) * v; n = bvh.find_nearest(root)[1].normalized()
        if n.dot(root - ctr) < 0: n = -n
        if 'hem' in P and root.z < P['hem'] + .006 * rng.random(): continue      # neck line
        if P.get('thin') and root.y < (.022 if 'back' in P.get('ring', {}) else .045) and rng.random() > sm(*P['thin'], root.z): continue      # short sides: only painted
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
            pts[0] = root - n * .001; emit(pts, 8, top, rng.uniform(.25, .60) if P.get('ring') else rng.uniform(.55, 1.35), (rng.uniform(.7, 1.2), int(rng.integers(0, 8)), rng.normal(0, .3))); continue
        L = (P['side'] + (P['top'] - P['side']) * top) * (1 - back) + P['nape'] * back; L *= rng.uniform(.72, 1.12) * (1 - .35 * math.exp(-((root - CROWN).length / .035) ** 2)) * (1 + .22 * cl.y * top)
        if top < .5: L *= .38 + .62 * sm(1.64, 1.735, root.z)                                             # fade above the ears and neck
        lift = P['lift'] * (.28 + .72 * top) + .12 * cl2.x; d = (n * lift + flow * (1 - lift * .55)).normalized(); p = root - n * .0015; pts = [p]; st = L / SEG
        for i in range(SEG):
            d = (d + flow * (.30 - .06 * front) + Vector((0, 0, -1)) * (.17 - .05 * top) + cl2 * .16 * P['mess'] * top).normalized(); p = p + d * st
            q, nn, _, dist = bvh.find_nearest(p); s = (p - q).dot(nn); mn = .0022 + .0045 * top * rng.uniform(.4, 1.6)
            if s < mn: p = q + nn * mn; d = (p - pts[-1]).normalized()
            pts.append(p)
        r4 = (rng.uniform(.75, 1.25), int(rng.integers(0, 8)), rng.uniform(.72, 1.22), rng.normal(0, .35)); emit(pts, SEG, top, r4[2] * (1 + (P.get('pale', 1) - 1) * (1 - top)), (r4[0], r4[1], r4[3]))
    m = bpy.data.meshes.new('Hair_' + style); m.from_pydata([tuple(v) for v in V], [], F); uvl = m.uv_layers.new(name='UVMap'); cc = m.color_attributes.new('Col', 'BYTE_COLOR', 'POINT')
    for l in m.loops: uvl.data[l.index].uv = UV[l.vertex_index]
    cc.data.foreach_set('color', np.array(CO, np.float32).ravel()); m.polygons.foreach_set('use_smooth', [True] * len(F)); m.update(); m.normals_split_custom_set_from_vertices([tuple(x) for x in NO])
    o = bpy.data.objects.new('DRV_Hair_' + style + ('_' + part if part else ''), m); bpy.data.collections['EXPORT_driver'].objects.link(o); g = o.vertex_groups.new(name='head'); g.add(range(len(V)), 1, 'REPLACE'); o.parent = bpy.data.objects['Driver']; md = o.modifiers.new('Armature', 'ARMATURE'); md.object = o.parent
    mt = bpy.data.materials.new('M_Hair'); mt.use_nodes = True; nt = mt.node_tree; bs = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'); t = nt.nodes.new('ShaderNodeTexImage'); t.image = tex
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; mx.inputs[7].default_value = (*[c * 2.2 for c in color], 1); nt.links.new(t.outputs[0], mx.inputs[6])
    vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'; m2 = nt.nodes.new('ShaderNodeMix'); m2.data_type = 'RGBA'; m2.blend_type = 'MULTIPLY'; m2.inputs[0].default_value = 1; nt.links.new(mx.outputs[2], m2.inputs[6]); nt.links.new(vc.outputs[0], m2.inputs[7]); nt.links.new(m2.outputs[2], bs.inputs['Base Color'])
    gt = nt.nodes.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = .4; nt.links.new(t.outputs['Alpha'], gt.inputs[0]); nt.links.new(gt.outputs[0], bs.inputs['Alpha']); bs.inputs['Roughness'].default_value = .5
    m.materials.append(mt); print('hair', style, len(F) * 2, 'tris'); return o
