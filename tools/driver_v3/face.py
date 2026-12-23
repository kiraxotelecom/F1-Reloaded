# F1 Reloaded - driver v3: per-driver face. Mixes MPFB face targets on top of the v2 head and moves head, brows, lashes, eyes,
# teeth and tongue with it. The scalp and the neck under the collar stay as they are, so hair, cap, helmet and suit fit everyone.
# FACES[code]: MPFB target -> weight (0 = the v2 face's own value is replaced; names not listed keep the v2 value).
import bpy, gzip, os, numpy as np
from mathutils import Vector
from mathutils.kdtree import KDTree

TG = os.path.expanduser("~/Library/Application Support/Blender/4.5/extensions/user_default/mpfb/data/targets/")
LR = lambda d: {p + k: v for k, v in d.items() for p in ('l-', 'r-')}
BROWS = {'GAS': 1.5, 'COL': 1.7}
POSE = {'GAS': {'jawOpen': -.17, 'mouthSmileLeft': .16, 'mouthSmileRight': .16, 'browInnerUp': .30}, 'COL': {'jawOpen': -.15, 'mouthSmileLeft': .10, 'mouthSmileRight': .10, 'browInnerUp': .15}}      # resting expression, mixed into the face (jawOpen backwards closes the lips)
FACES = {
    'COL': {'head/head-rectangular': 0.0, 'head/head-square': 0.05, 'head/head-oval': 0.5, 'head/head-age-decr': 0.4, 'chin/chin-width-incr': 0.0, 'chin/chin-width-decr': 0.25, 'chin/chin-bones-incr': 0.1, 'chin/chin-prominent-incr': 0.1, 'chin/chin-height-incr': 0.0,
            'nose/nose-scale-vert-incr': 0.15, 'nose/nose-hump-incr': 0.0, 'nose/nose-point-width-incr': 0.25, 'nose/nose-point-down': 0.0, 'nose/nose-scale-horiz-decr': 0.0, 'nose/nose-nostrils-angle-down': 0.1,
            'mouth/mouth-lowerlip-volume-incr': 0.9, 'mouth/mouth-upperlip-volume-incr': 0.9, 'mouth/mouth-scale-horiz-incr': 0.05, 'mouth/mouth-lowerlip-middle-up': 0.4, 'mouth/mouth-upperlip-middle-down': 0.45, 'mouth/mouth-angles-up': 0.3,
            'eyebrows/eyebrows-trans-down': 0.35, 'eyebrows/eyebrows-trans-forward': 0.0,
            **{'cheek/' + k: v for k, v in LR({'cheek-bones-incr': 0.15, 'cheek-volume-decr': 0.25, 'cheek-inner-decr': 0.0}).items()},
            **{'eyes/' + k: v for k, v in LR({'eye-eyefold-down': 0.15, 'eye-scale-decr': 0.0, 'eye-scale-incr': 0.15, 'eye-height2-incr': 0.0}).items()}},
    'GAS': {'head/head-rectangular': 0.1, 'head/head-oval': 0.6, 'chin/chin-width-incr': 0.0, 'chin/chin-width-decr': 0.5, 'chin/chin-bones-incr': 0.1, 'chin/chin-prominent-incr': 0.1, 'chin/chin-height-incr': 0.05,
            'nose/nose-scale-vert-incr': 0.35, 'nose/nose-hump-incr': 0.1, 'nose/nose-point-width-decr': 0.0, 'nose/nose-point-down': 0.35, 'nose/nose-scale-horiz-decr': 0.1, 'nose/nose-nostrils-angle-down': 0.3,
            'mouth/mouth-lowerlip-volume-incr': 0.5, 'mouth/mouth-upperlip-volume-incr': 0.4, 'mouth/mouth-scale-horiz-incr': 0.15, 'mouth/mouth-lowerlip-middle-up': 0.45, 'mouth/mouth-upperlip-middle-down': 0.6, 'mouth/mouth-angles-up': 0.35,
            'eyebrows/eyebrows-trans-down': 0.0, 'eyebrows/eyebrows-trans-forward': 0.0,
            **{'cheek/' + k: v for k, v in LR({'cheek-bones-incr': 0.2, 'cheek-volume-decr': 0.35, 'cheek-inner-decr': 0.1}).items()},
            **{'eyes/' + k: v for k, v in LR({'eye-eyefold-down': 0.0, 'eye-scale-decr': 0.0, 'eye-scale-incr': 0.2, 'eye-height2-incr': 0.12}).items()}},
}


def target(name, n):
    d = np.zeros((n, 3))
    with gzip.open(TG + name + '.target.gz', 'rt') as f:
        for ln in f:
            p = ln.split()
            if len(p) == 4 and p[0][0] != '#':
                x, y, z = map(float, p[1:]); d[int(p[0])] = (x * 0.1, -z * 0.1, y * 0.1)
    return d


def full_body():
    body = bpy.data.objects['Driver.body']; kb = body.data.shape_keys.key_blocks
    B = np.array([v.co for v in kb['Basis'].data]); F = B.copy()
    skip = ('eye', 'brow', 'jaw', 'mouth', 'cheek', 'nose', 'tongue')
    for k in kb:
        if k.name != 'Basis' and k.value and not (k.name.startswith(skip) and '-' not in k.name):
            F += (np.array([v.co for v in k.data]) - B) * k.value
    return F, {k.name: k.value for k in kb}


def sm(t):
    t = np.clip(t, 0, 1); return t * t * (3 - 2 * t)


def face_delta(code):
    F, cur = full_body(); D = np.zeros_like(F)
    for name, w in FACES[code].items():
        dw = w - cur.get(name.split('/')[1], 0.0)
        if abs(dw) > 1e-4 and os.path.exists(TG + name + '.target.gz'):
            D += target(name, len(F)) * dw
    x, y, z = F.T
    keep = sm((z - 1.50) / 0.06) * (1 - sm((z - (1.735 + 0.25 * np.clip(-0.10 - y, 0, 1))) / 0.03)) * (1 - 0.0 * x)
    return F, D * keep[:, None]


def apply(code, names=('DRV_Head', 'DRV_Eyebrows', 'DRV_Eyelashes', 'DRV_Eyes', 'DRV_Teeth', 'DRV_Tongue')):
    F, D = face_delta(code); kd = KDTree(len(F))
    for i, c in enumerate(F):
        kd.insert(Vector(c), i)
    kd.balance(); out = {}
    for n in names:
        o = bpy.data.objects[n]; me = o.data
        co = np.array([v.co for v in me.vertices]); d = np.zeros_like(co)
        for i, c in enumerate(co):
            near = kd.find_n(Vector(c), 1 if n == 'DRV_Head' else 6); w = np.array([1 / (q[2] + 1e-4) for q in near])
            d[i] = (D[[q[1] for q in near]] * w[:, None]).sum(0) / w.sum()
        if n == 'DRV_Eyes':                     # eyeballs move rigidly, or they would stop being round
            for s in (co[:, 0] > 0, co[:, 0] <= 0):
                d[s] = d[s].mean(0)
        if me.shape_keys:
            K = me.shape_keys.key_blocks; b0 = np.array([v.co for v in K[0].data])
            for k, w in POSE.get(code, {}).items():
                if k in K: d += (np.array([v.co for v in K[k].data]) - b0) * w
        if n in ('DRV_Teeth', 'DRV_Tongue'): d[:, 1] += .005
        if me.shape_keys:
            for k in me.shape_keys.key_blocks:
                a = np.array([v.co for v in k.data]) + d; k.data.foreach_set('co', a.astype(np.float32).ravel())
        me.vertices.foreach_set('co', (co + d).astype(np.float32).ravel()); me.update(); out[n] = d
    b = bpy.data.objects['DRV_Eyebrows'].data; k = BROWS.get(code, 1.0)      # fuller brows: taller strip, inner ends kept low
    for s in (1, -1):
        ids = [v.index for v in b.vertices if v.co.x * s > 0]; lay = [q.data for q in b.shape_keys.key_blocks]
        c = np.array([b.vertices[i].co for i in ids]); fit = np.polyfit(c[:, 0], c[:, 2], 3)
        for i, q in zip(ids, c):
            dz = (q[2] - np.polyval(fit, q[0])) * (k - 1) - .0015
            for L in lay: L[i].co.z += dz; L[i].co.y -= .0006
            b.vertices[i].co.z += dz
    print('face', code, 'max move mm', round(float(np.abs(D).max()) * 1000, 1))
    return out
