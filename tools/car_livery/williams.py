# F1 Reloaded - Williams livery (FW48) on the Cadillac model, painted by position from the launch and overhead pictures. Same steps and files as mclaren.py,
# whose tools it uses: maps.py -- cadillac <cache dir> first, then blender -b -P tools/car_livery/williams.py -- cadillac <cache dir> <marks dir> <out dir> [near] [parts] [far]
import os
exec(open(os.path.dirname(os.path.abspath(__file__)) + '/mclaren.py').read().split("\nfor k, fn in (('near'")[0].replace('/mclaren_', '/williams_').replace("st = [(0, '#2f6fd6')", "st = RIM or [(0, '#2f6fd6')"))
BLUE, BLACK, CYAN, SILVER, VIOLET, COPPER, WHITE, INK, PINK = map(hexc, ('#1668e4', '#14161a', '#35aef6', '#d3d8e2', '#2429a6', '#c4622a', '#f4f5f6', '#1f2a9c', '#e6dcec'))
RIM = [q for i in range(18) for q in ((i / 18, '#f1f0f6' if i % 2 else '#6a3cc0'), ((i + .96) / 18, '#f1f0f6' if i % 2 else '#6a3cc0'))]


def mclaren(P, N, px, part=None):      # the name the shared steps call
    x, y, z = P[..., 0], P[..., 1], P[..., 2]; ax = np.abs(x); s = np.sign(x); nx, ny, nz = [N[..., i] / (np.linalg.norm(N, axis=-1) + 1e-6) for i in range(3)]
    C = np.ones(x.shape + (3,), np.float32) * BLUE
    def put(c, d): m = np.clip(d / px + .5, 0, 1)[..., None]; C[...] = C * (1 - m) + c * m
    def only(d, k): return np.where(k, d, -9)
    def ink(n, u, v, c, k, w=.3):
        if px > .004: return      # too fine for the distant model
        t = sample(small(n, w / px), u, v); a = (t[..., 3] * k)[..., None]; C[...] = C * (1 - a) + (t[..., :3] / np.maximum(t[..., 3:], 1e-3) if c is None else c) * a
    asp = lambda n: mark(n).shape[1] / mark(n).shape[0]
    def side(n, cy, cz, w, c, k=True, tilt=0): h = w / asp(n); a = y - cy; ink(n, .5 + s * a / w, .5 + (z - cz - tilt * a) / h, c, (np.abs(nx) > .3) & k, w)
    def top(n, cx, cy, w, c, k=True): h = w / asp(n); ink(n, .5 + (x - cx) / w, .5 + (y - cy) / h, c, (nz > .3) & k, w)
    if part == 'wing_rear':      # black planes; violet end plates over a silver wedge that climbs to the back
        C[...] = BLACK; plate = np.abs(nx) > .6; put(VIOLET, np.where(plate, 1, -9)); put(SILVER, only(.77 + .62 * (y - 2.40) - z, plate)); side('kira', 2.42, .93, .36, WHITE, plate & (nx * x > 0))
        ink('kira', .5 + x / .80, .5 + (y - 2.425) / (.80 / asp('kira')) * 1.15, WHITE, (nz > .3) & (y < 2.52) & (ax < .5)); return C
    if part == 'board': C[...] = BLACK; side('kvicon', -.52, .335, .085, None); side('kira', -.38, .335, .16, WHITE); return C
    wing = (y < -1.75) & ((ax > .19) | (z < .30)); body = ~wing
    # nose: blue on top, black flanks under a pale line that rises to the cockpit
    top_ = np.interp(y, [-2.65, -2.3, -1.9, -1.5, -1.1, -.75, -.5], NOSE); line = top_ - np.interp(y, [-2.65, -1.9, -1.1, -.5], [.030, .062, .085, .120])
    k = body & (y < -.46); put(PINK, only(line + .006 - z, k)); put(BLACK, only(line - z, k))
    # sidepods: blue on top; the flank is cyan, then silver sweeping down to the back, over a black undercut
    pod = (y > -.75) & (y < 1.6) & (z < .80); crease = np.interp(y, [-.2, .275, .794, 1.374], [.735, .69, .515, .245]); flank = pod & (ax > .34) & (z < crease) & ((nx * s > .15) & (nz < .85) | (nz < .2))
    put(BLACK, np.where(flank, 1, -9)); lim = crease - .014 - z
    low = np.interp(y, [-.10, .20, .55, .90, 1.30], [.545, .485, .375, .255, .205]); cut = .46 + 1.15 * (z - .50) - y      # cyan / silver split leans back
    put(SILVER, only(np.minimum(lim, np.minimum(z - low, -cut)), flank & (y < 1.40))); put(CYAN, only(np.minimum(lim, np.minimum(np.minimum(z - low, cut), y + .22 - .55 * (.70 - z))), flank))
    # engine cover: black behind the copper intake, running out to a point; sweep down to the blue
    put(BLACK, only(np.minimum(z - .875 - .10 * (y - .55), 1.10 - y - 1.3 * (.98 - z)), body & (y > .30) & (y < 1.2)))
    put(COPPER, only(np.minimum(np.minimum(z - .925, .66 - y), y - .40), body))
    if px < .004: put(COPPER * .62, np.where(body & (z > .925) & (y > .40) & (y < .66) & (np.sin(y * 230) > .72), 1, -9))
    # halo and the rim round the driver
    put(BLACK, np.where((y > -.80) & (y < .33) & (z > np.where(y > .05, .84, .815)) & (ax < .36), 1, -9)); put(BLACK, np.where((y > -.80) & (y < -.45) & (z > .748) & (ax < .045), 1, -9)); put(BLACK, only(np.minimum(.25 - ax, .42 - y), (y > -.40) & (z > .74)))
    # front wing: black, silver plane beside the nose
    plate = wing & (ax > .60); put(BLACK, np.where(wing, 1, -9)); put(SILVER, only(poly(ax, y, [(.575, -2.13), (.575, -2.44), (.18, -2.60), (.18, -2.42)]), wing & ~plate & (nz > .1)))
    # marks
    f = np.abs(nx) > .5; c = body & (y > 0); side('kira', 1.18, .800, .50, WHITE, c & (ax < .36) & (z > .60)); side('mind', .80, .975, .21, WHITE, c & (z > .90)); side('williams', -.94, .672, .32, WHITE, f & body & (z > line))
    side('mind', .22, .605, .36, WHITE, flank & (cut > .02), -.10); side('shanix', .80, .405, .30, INK, flank & (cut < 0), -.42); side('mara', -1.55, .43, .20, WHITE, f & body & (y < -1.2))
    n = body & (y < -1.4); top('kira', 0, -1.62, .18, WHITE, n); top('shanix', 0, -1.78, .15, WHITE, n); top('mind', 0, -1.93, .17, WHITE, n); top('mara', 0, -2.07, .125, WHITE, n); top('kvicon', 0, -2.24, .075, None, n); top('williams', 0, -2.47, .095, WHITE, n)
    for q in (-1, 1): a, b = x - q * .39, y + 2.42 + .18 * (.39 - ax) * 1.6; ink('mind', .5 + a / .27, .5 + b / (.27 / asp('mind')), VIOLET, wing & ~plate & (nz > .1))
    side('kira', -2.25, .290, .28, WHITE, plate & (y < -2.05)); return np.clip(C, 0, 1)


_q = np.load(f'{CA}/{model}_hi.npz'); _p = _q['P'][_q['M']]; _p = _p[np.abs(_p[:, 0]) < .12]; _y = np.array([-2.65, -2.3, -1.9, -1.5, -1.1, -.75, -.5]); _t = [_p[np.abs(_p[:, 1] - c) < .08, 2] for c in _y]; _k = np.array([len(t) > 0 for t in _t])
NOSE = np.interp(_y, _y[_k], [np.percentile(t, 98) for t in _t if len(t)]); print('nose', NOSE.round(3), _k)      # height of the nose top along the car
for k_, fn in (('near', near), ('parts', parts), ('far', far)):
    if k_ in sys.argv or not {'near', 'parts', 'far'} & set(sys.argv): fn()
