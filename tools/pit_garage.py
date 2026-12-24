# One team garage for F1 Reloaded (three bays, 14.94 m) with everything in it, its baked light, and the pit stop equipment.
#   blender -b -P tools/pit_garage.py -- <out dir> <samples> [preview.png]     garage.bin, garage_light.webp
# Box coordinates (game): origin = the car's box, x along the lane (driving direction), y up, z from the lane into the garage.
# Every vertex has a colour and a mode: 0 plain, 1 team colour, 2 team accent, 3 shines by itself, 4 screen (uv = screen atlas), 5 team dark
import bpy, sys, math, json, struct, os, random
import numpy as np
from mathutils import Vector, Matrix
A = sys.argv[sys.argv.index('--') + 1:]; OUT = A[0]; SPP = int(A[1]); PREV = A[2] if len(A) > 2 else None
random.seed(4); pi = math.pi
H = {}      # mesh name -> lists
cur = None
def on(n):
    global cur; cur = H.setdefault(n, dict(v=[], f=[], c=[], m=[], uv=[], s=[]))
M = [Matrix.Identity(4)]
class at:   # with at(x, y, z, yaw): local frame
    def __init__(s, x=0, y=0, z=0, yaw=0, pitch=0, roll=0): s.m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(-yaw, 4, 'Y') @ Matrix.Rotation(pitch, 4, 'Z') @ Matrix.Rotation(roll, 4, 'X')
    def __enter__(s): M.append(M[-1] @ s.m)
    def __exit__(s, *a): M.pop()
def add(vs, fs, col, mode=0, smooth=False, uvs=None):
    W = [M[-1] @ Vector(v) for v in vs]; o = len(cur['v']); cur['v'] += W
    # faces look outwards; single panels look into the room
    ctr = sum(W, Vector()) / len(W); room = Vector((0, 1.5, 9)) if len(fs) == 1 else None; vol = 0
    for f in fs:
        for i in range(1, len(f) - 1): n = (W[f[i]] - W[f[0]]).cross(W[f[i + 1]] - W[f[0]]); vol += n.dot(room - ctr) if room else n.dot((W[f[0]] + W[f[i]] + W[f[i + 1]]) / 3 - ctr)
    if vol < 0: fs = [tuple(f)[::-1] for f in fs]; uvs = [list(u)[::-1] for u in uvs] if uvs else None
    for i, f in enumerate(fs):
        cur['f'].append([o + k for k in f]); cur['c'].append(col); cur['m'].append(mode); cur['s'].append(smooth); cur['uv'].append(uvs[i] if uvs else [(0, 0)] * len(f))
def box(x, y, z, sx, sy, sz, col, mode=0, skip='', uv=None, uvface=None):
    """centre x,z ; y = bottom"""
    a, b, c = sx / 2, sy, sz / 2; V = [(x + i * a, y + j * b, z + k * c) for i in (-1, 1) for j in (0, 1) for k in (-1, 1)]
    F = {'l': (0, 1, 3, 2), 'r': (4, 6, 7, 5), 'b': (0, 4, 5, 1), 't': (2, 3, 7, 6), 'f': (0, 2, 6, 4), 'k': (1, 5, 7, 3)}
    fs = [(n, f) for n, f in F.items() if n not in skip]; add(V, [f for _, f in fs], col, mode)
def cyl(p, q, r, col, n=12, mode=0, r2=None, caps=True, smooth=True):
    p, q = Vector(p), Vector(q); d = (q - p).normalized(); u = d.orthogonal().normalized(); w = d.cross(u); r2 = r if r2 is None else r2
    V = [p + (u * math.cos(2 * pi * i / n) + w * math.sin(2 * pi * i / n)) * r for i in range(n)] + [q + (u * math.cos(2 * pi * i / n) + w * math.sin(2 * pi * i / n)) * r2 for i in range(n)]
    add(V, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], col, mode, smooth)
    if caps: add(V, [tuple(range(n))[::-1], tuple(range(n, 2 * n))], col, mode)
def lathe(P, c, axis, col, n=24, mode=0):
    """profile [(radius, along)] turned round an axis ('x','y','z') through c"""
    V = []; ax = {'x': (1, 2, 0), 'y': (0, 2, 1), 'z': (0, 1, 2)}[axis]
    for r, h in P:
        for i in range(n):
            q = [0, 0, 0]; q[ax[0]] = r * math.cos(2 * pi * i / n); q[ax[1]] = r * math.sin(2 * pi * i / n); q[ax[2]] = h; V.append((q[0] + c[0], q[1] + c[1], q[2] + c[2]))
    add(V, [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(len(P) - 1) for i in range(n)], col, mode, True)
def tube(pts, r, col, n=6, mode=0):
    for a, b in zip(pts, pts[1:]): cyl(a, b, r, col, n, mode, caps=False)
def quad(a, b, c, d, col, mode=0, uv=None): add([a, b, c, d], [(0, 1, 2, 3)], col, mode, False, [uv] if uv else None)

WHITE = (.62, .63, .65); LIGHT = (.42, .43, .45); GREY = (.16, .165, .175); DARK = (.035, .037, .042); BLACK = (.010, .010, .012); STEEL = (.36, .37, .39); RUB = (.012, .012, .013); YEL = (.75, .45, .02); RED = (.55, .015, .015); BLUE = (.02, .10, .45)
W2, Z0, Z1, HT = 7.44, 4.62, 14.7, 3.0
SCR = 0
def screen(cx, cy, z, w, h, face=-1, frame=True):
    """flat screen in the local frame looking to -z (face -1) or +z"""
    global SCR; k = SCR % 8; SCR += 1; u0, v0 = (k % 4) / 4 + .004, (k // 4) / 2 + .008; u1, v1 = u0 + .242, v0 + .484
    if frame: box(cx, cy - h / 2 - .015, z, w + .03, h + .03, .035, BLACK)
    f = z + face * .019; a, b = (cx - w / 2, cx + w / 2) if face > 0 else (cx + w / 2, cx - w / 2)
    quad((a, cy - h / 2, f), (b, cy - h / 2, f), (b, cy + h / 2, f), (a, cy + h / 2, f), (1, 1, 1), 4, [(u0, v1), (u1, v1), (u1, v0), (u0, v0)])
def tyre(x, y, z, axis='y', r=.36, w=.36, blanket=None, mode=0, n=22):
    c = (x, y, z); h = w / 2
    if blanket is None:
        lathe([(.235, -h * .86), (.29, -h), (.335, -h * .97), (r, -h * .72), (r, h * .72), (.335, h * .97), (.29, h), (.235, h * .86)], c, axis, RUB, n)
        for s in (-1, 1): lathe([(.05, s * h * .55), (.2, s * h * .7), (.235, s * h * .86)], c, axis, (.05, .052, .058), n); lathe([(.296, s * (h + .002)), (.312, s * (h + .001))], c, axis, YEL if mode != 2 else RED, n)
    else:
        lathe([(.0, -h), (r + .01, -h), (r + .035, -h * .8), (r + .035, h * .8), (r + .01, h), (.0, h)], c, axis, blanket, n, mode)

def cabinet(x, z, yaw, w=.9, h=.95, d=.6, mode=1, drawers=5):
    with at(x, 0, z, yaw):
        box(0, .1, 0, w, h - .1, d, (1, 1, 1), mode, 'b'); box(0, h, 0, w + .02, .035, d + .02, STEEL, 0, 'b')
        y = .16
        for i in range(drawers):
            dh = (h - .22) / drawers; box(0, y + .008, -d / 2 - .008, w - .06, dh - .016, .016, (1, 1, 1), 5, 'k'); box(0, y + dh - .035, -d / 2 - .024, w - .12, .014, .016, STEEL, 0, 'k'); y += dh
        for sx in (-1, 1):
            for sz in (-1, 1): cyl((sx * (w / 2 - .08) - .02, .05, sz * (d / 2 - .08)), (sx * (w / 2 - .08) + .02, .05, sz * (d / 2 - .08)), .05, BLACK, 8)

def wing(x, y, z, yaw=0, pitch=0, roll=0):
    """front wing with nose: nose tip to +x"""
    with at(x, y, z, yaw, pitch, roll):
        N = 9
        def prof(cx, cy, ch, ang, th=.10):
            P = [(0, 0), (.12, .05), (.35, .075), (.7, .05), (1, 0), (.7, -.012), (.35, .0), (.1, -.03)]; c, s = math.cos(ang), math.sin(ang); return [(cx - (px * c - py * s) * ch, cy + (px * s + py * c) * ch) for px, py in P]
        for k, (cx, cy, ch, an, md) in enumerate([(.10, .0, .30, .06, 5), (-.14, .045, .17, .25, 1), (-.27, .10, .14, .42, 1), (-.37, .165, .12, .60, 2)]):
            V = []; ks = [-.94 + 1.88 * i / (N - 1) for i in range(N)]
            for q in ks:
                a = abs(q); lift = .055 * math.exp(-((a - .0) / .22) ** 2) if k == 0 else .03 * (1 - a); sweep = -.14 * a ** 1.4
                V += [(px + sweep, py + lift, q) for px, py in prof(cx, cy, ch * (1 - .12 * a), an * (1 - .35 * a))]
            add(V, [(i * 8 + j, i * 8 + (j + 1) % 8, (i + 1) * 8 + (j + 1) % 8, (i + 1) * 8 + j) for i in range(N - 1) for j in range(8)], (1, 1, 1), md, True); add(V, [tuple(range(8)), tuple(range((N - 1) * 8, N * 8))[::-1]], (1, 1, 1), md)
        for s in (-1, 1):
            V = [(.02, -.05, s * .95), (-.62, -.05, s * .97), (-.60, .20, s * .97), (-.36, .24, s * .96), (-.02, .05, s * .95)]; V += [(p[0], p[1], p[2] + s * .014) for p in V]
            add(V, [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5)] + [(i, (i + 1) % 5, 5 + (i + 1) % 5, 5 + i) for i in range(5)], (1, 1, 1), 1)
        S = [(.22, .10, .055, .035), (.12, .125, .10, .06), (-.25, .19, .15, .10), (-.8, .28, .19, .15), (-1.05, .31, .20, .17)]; n = 14; V = []
        for px, py, a, b in S: V += [(px, py + b * math.sin(2 * pi * i / n), a * math.cos(2 * pi * i / n)) for i in range(n)]
        add(V, [(k * n + i, (k + 1) * n + i, (k + 1) * n + (i + 1) % n, k * n + (i + 1) % n) for k in range(len(S) - 1) for i in range(n)], (1, 1, 1), 1, True); add(V, [tuple(range(n))], (1, 1, 1), 1); add(V, [tuple(range(4 * n, 5 * n))[::-1]], BLACK)

def stool(x, z, yaw=0):
    with at(x, 0, z, yaw):
        cyl((0, .43, 0), (0, .47, 0), .17, BLACK, 14); cyl((0, .1, 0), (0, .43, 0), .022, STEEL, 8)
        for i in range(5): a = i * 2 * pi / 5; tube([(0, .1, 0), (.2 * math.cos(a), .04, .2 * math.sin(a))], .014, STEEL, 5)
def gun(mode=2):
    """wheel gun: nose to +x, grip down; origin at the grip"""
    cyl((-.12, .09, 0), (.13, .09, 0), .058, (1, 1, 1), 14, mode); cyl((.13, .09, 0), (.21, .09, 0), .058, STEEL, 14, r2=.036); cyl((.21, .09, 0), (.33, .09, 0), .036, GREY, 12); cyl((.33, .09, 0), (.38, .09, 0), .048, BLACK, 12)
    cyl((-.17, .09, 0), (-.12, .09, 0), .044, BLACK, 12); box(-.02, -.09, 0, .05, .15, .042, BLACK); box(.03, -.02, 0, .012, .05, .02, RED); cyl((-.02, -.13, 0), (-.02, -.09, 0), .02, STEEL, 8)
def jack(front=True):
    """jack: head to +x, lifting point near x = 0, handle towards -x"""
    box(-.16, .05, 0, .42, .05, .30, (1, 1, 1), 1); box(.0, .10, 0, .10, .05, .34, BLACK)
    for s in (-1, 1):
        cyl((-.32, .055, s * .19), (-.32, .055, s * .235), .055, BLACK, 14); cyl((.04, .035, s * .13), (.04, .035, s * .17), .035, BLACK, 10); tube([(-.3, .07, s * .13), (-.95, .60, s * .10), (-1.28, .86, s * .10)], .018, (1, 1, 1), 8, 1)
    cyl((-1.28, .86, -.24), (-1.28, .86, .24), .017, BLACK, 8); cyl((-.95, .60, -.10), (-.95, .60, .10), .014, STEEL, 8); cyl((-.12, .1, 0), (-.5, .30, 0), .026, STEEL, 10)

# ---------- the garage ----------
on('garage')
# floor: light epoxy, team border, two car bays marked
n = 8
for i in range(12):
    for j in range(8):
        x0, x1 = -W2 + i * 2 * W2 / 12, -W2 + (i + 1) * 2 * W2 / 12; z0, z1 = Z0 - .35 + j * (Z1 - Z0 + .35) / 8, Z0 - .35 + (j + 1) * (Z1 - Z0 + .35) / 8
        quad((x0, .012, z0), (x0, .012, z1), (x1, .012, z1), (x1, .012, z0), (.21, .217, .23))
def stripe(x0, x1, z0, z1, mode, col=(1, 1, 1), y=.016): quad((x0, y, z0), (x0, y, z1), (x1, y, z1), (x1, y, z0), col, mode)
stripe(-W2, W2, Z0 - .30, Z0 - .12, 1); stripe(-W2, W2, Z0 - .10, Z0 - .06, 2)
for s in (-1, 1):
    x = s * 3.55
    for a in (-1, 1): stripe(x + a * 1.35 - .04, x + a * 1.35 + .04, 5.6, 11.6, 1)
    stripe(x - 1.35, x + 1.35, 11.56, 11.64, 1)
# walls: white panels with a team band; back wall
for s in (-1, 1):
    x = s * W2
    for j in range(5):
        z0, z1 = Z0 + j * (Z1 - Z0) / 5, Z0 + (j + 1) * (Z1 - Z0) / 5
        for y0, y1, md, c in ((0, .9, 5, (1, 1, 1)), (.9, .97, 2, (1, 1, 1)), (.97, 2.3, 0, WHITE), (2.3, HT, 1, (1, 1, 1))):
            q = [(x, y0, z0), (x, y0, z1), (x, y1, z1), (x, y1, z0)]; quad(*(q if s > 0 else q[::-1]), c, md)
        box(x - s * .012, 0, z1 - .012, .02, HT, .024, GREY, 0, 'bt')
for i in range(6):
    x0, x1 = -W2 + i * 2 * W2 / 6, -W2 + (i + 1) * 2 * W2 / 6
    for y0, y1, md, c in ((0, .9, 5, (1, 1, 1)), (.9, .97, 2, (1, 1, 1)), (.97, 2.55, 0, WHITE), (2.55, HT, 1, (1, 1, 1))): quad((x1, y0, Z1), (x0, y0, Z1), (x0, y1, Z1), (x1, y1, Z1), c, md)
    box(x1 - .012, 0, Z1 - .012, .024, HT, .02, GREY, 0, 'bt')
# ceiling: dark, with light frames and a cable tray
for i in range(6):
    for j in range(4): x0, x1 = -W2 + i * W2 / 3, -W2 + (i + 1) * W2 / 3; z0, z1 = Z0 + j * (Z1 - Z0) / 4, Z0 + (j + 1) * (Z1 - Z0) / 4; quad((x0, HT, z0), (x1, HT, z0), (x1, HT, z1), (x0, HT, z1), (.10, .105, .115))
for s in (-1, 1):   # one LED frame per car
    x = s * 3.55
    for a in (-1, 1): box(x + a * 1.25, 2.80, 8.6, .16, .07, 5.6, GREY); quad((x + a * 1.25 - .055, 2.798, 5.85), (x + a * 1.25 + .055, 2.798, 5.85), (x + a * 1.25 + .055, 2.798, 11.35), (x + a * 1.25 - .055, 2.798, 11.35), (1, .98, .95), 3)
    for z in (5.8, 8.6, 11.4): box(x, 2.80, z, 2.66, .07, .16, GREY); quad((x - 1.2, 2.798, z - .055), (x + 1.2, 2.798, z - .055), (x + 1.2, 2.798, z + .055), (x - 1.2, 2.798, z + .055), (1, .98, .95), 3)
    for a in (-1, 1):
        for z in (6.4, 10.8): cyl((x + a * 1.25, 2.87, z), (x + a * 1.25, HT, z), .012, STEEL, 5)
    # air reels with a hanging coil
    for z in (7.2, 10.0): lathe([(.0, -.05), (.14, -.05), (.14, .05), (0, .05)], (x, 2.68, z), 'x', BLACK, 16); tube([(x + .1 * math.cos(t * .9), 2.55 - t * .035, z + .1 * math.sin(t * .9)) for t in range(22)], .012, RED if z < 8 else BLUE, 5)
box(0, 2.86, 9.6, .5, .05, 9.6, STEEL)
for i in range(5): tube([(-.18 + i * .09, 2.93, 5), (-.18 + i * .09, 2.93, 14.4)], .02, BLACK if i % 2 else BLUE, 5)
# centre island between the cars: desk, screens on both sides, hung monitors at the front
box(0, 0, 10.0, .7, .82, 4.2, (1, 1, 1), 5); box(0, .82, 10.0, .95, .04, 4.4, LIGHT); box(0, .86, 10.0, .06, 1.35, 4.0, DARK); box(0, .2, 7.88, .55, .45, .02, (1, 1, 1), 1)
for s in (-1, 1):
    with at(s * .055, 0, 10.0, pi / 2 * s):   # local -z = away from the island's middle
        for i in range(4): screen(-1.45 + i * .97, 1.28, -.02, .86, .50); screen(-1.45 + i * .97, 1.86, -.02, .86, .50)
    for i in range(4): box(s * .33, .862, 8.55 + i * .97, .15, .02, .42, BLACK); box(s * .33, .862, 8.88 + i * .97, .06, .025, .10, DARK)
with at(0, 0, 0):   # four monitors hanging at the front, facing the lane, for the crew
    for i in range(3): screen(-1.05 + i * 1.05, 2.38, 7.5, .98, .56)
    box(0, 2.70, 7.52, 3.0, .04, .04, STEEL)
# side benches: rolling tool cabinets, screens above, stools for the crew in front
for s in (-1, 1):
    yaw = -pi / 2 * s
    for i in range(4): cabinet(s * 7.08, 9.2 + i * .94, yaw, .9, .95, .6, 1 if i % 2 == 0 else 5)
    with at(s * 7.38, 0, 10.6, yaw):
        for i in range(3): screen(-1.2 + i * 1.2, 1.75, -.03, 1.08, .62)
    for i, (w, h, c, md) in enumerate([(.34, .16, RED, 0), (.22, .24, BLACK, 0), (.40, .12, (1, 1, 1), 1), (.18, .28, BLUE, 0), (.30, .18, GREY, 0), (.26, .14, YEL, 0), (.2, .2, STEEL, 0)]): box(s * 7.05, .985, 8.95 + i * .47, .3, h, w, c, md)
    # tyres in their blankets by the door, one bare set on a trolley
    for a, z in ((0, 5.45), (0, 6.30), (0, 7.15)):
        x = s * 6.92; box(x, .0, z, .66, .09, .66, STEEL)
        for k in range(4): tyre(x, .09 + .19 + k * .385, z, 'y', blanket=(1, 1, 1), mode=5 if k % 2 else 1, n=20)
        box(x - s * .40, 1.2, z, .03, .16, .22, YEL if z > 7 else BLACK); quad((x - s * .418, 1.23, z - .08), (x - s * .418, 1.23, z + .08), (x - s * .418, 1.33, z + .08), (x - s * .418, 1.33, z - .08), (.9, .12, .02), 3) if s > 0 else quad((x + .418, 1.23, z + .08), (x + .418, 1.23, z - .08), (x + .418, 1.33, z - .08), (x + .418, 1.33, z + .08), (.9, .12, .02), 3)
        tube([(x - s * .38, 1.2, z), (x - s * .42, .5, z + .1), (x - s * .40, .03, z + .2), (s * 7.35, .03, z + .4)], .012, BLACK, 5)
    for i in range(6): stool(s * 5.72, 5.5 + i * .72)
    # helmets / kit shelf over the tyres
    box(s * 7.25, 2.05, 6.3, .34, .03, 2.6, STEEL)
    for i in range(5): lathe([(.0, .27), (.07, .26), (.12, .2), (.135, .13), (.12, .05), (.1, .0)], (s * 7.24, 2.08, 5.25 + i * .52), 'y', (1, 1, 1), 14, 2 if i % 2 else 1)
    # pillars inside the front: extinguishers, wheel gun hooks
    for x in (s * 2.49,):
        cyl((x + .28, .02, 4.75), (x + .28, .52, 4.75), .085, RED, 14); cyl((x + .28, .52, 4.75), (x + .28, .60, 4.75), .03, BLACK, 8); tube([(x + .28, .58, 4.75), (x + .38, .5, 4.72), (x + .37, .2, 4.70)], .012, BLACK, 5)
# back: spare nose on the wall, rack of slick tyres, gas bottles, server rack, doorway, coolers
with at(-4.9, 1.75, 14.45, 0, 0): wing(0, 0, 0, pi / 2, 0, 0)
for r in range(2):
    box(5.0, .05 + r * .82, 14.25, 3.4, .04, .08, STEEL); box(5.0, .05 + r * .82, 14.6, 3.4, .04, .08, STEEL)
    for i in range(8): tyre(3.55 + i * .41, .09 + .36 + r * .82, 14.43, 'x', n=20, mode=2 if i < 4 else 0)
for x in (3.3, 6.75): box(x, 0, 14.43, .05, 1.75, .5, STEEL)
for i in range(4): cyl((-6.95 + i * .27, .02, 14.4), (-6.95 + i * .27, 1.35, 14.4), .115, (.25, .27, .30) if i % 2 else BLUE, 14); cyl((-6.95 + i * .27, 1.35, 14.4), (-6.95 + i * .27, 1.52, 14.4), .115, STEEL, 14, r2=.03)
box(1.9, 0, 14.3, .8, 2.0, .7, BLACK)
for i in range(9): box(1.9, .15 + i * .2, 13.94, .7, .16, .02, DARK); quad((2.2, .2 + i * .2, 13.925), (1.6 + (i % 3) * .12, .2 + i * .2, 13.925), (1.6 + (i % 3) * .12, .215 + i * .2, 13.925), (2.2, .215 + i * .2, 13.925), (.05, .9, .25) if i % 2 else (.1, .4, 1), 3)
box(-1.9, 0, 14.66, 1.1, 2.15, .06, DARK); box(-1.9, 1.2, 14.62, .5, .5, .02, (.35, .5, .6))
# a nose with front wing on a trestle, tool trolley, blowers, parked jacks, tyre trolley
for s, z in ((-1, 6.1),):
    for a in (-.5, .5): tube([(s * 3.9 + a, 0, z - .35), (s * 3.9 + a, .78, z), (s * 3.9 + a, 0, z + .35)], .02, STEEL, 6)
    box(s * 3.9, .78, z, 1.3, .05, .12, BLACK); wing(s * 3.9, .93, z, -pi / 2 * 0 + pi, 0, 0)
cabinet(4.7, 12.6, 0, 1.1, .9, .55, 1, 4); cabinet(-2.6, 13.2, 0, 1.0, .9, .55, 5, 4)
for x, z in ((2.3, 12.2), (-3.4, 12.1)): lathe([(.16, -.12), (.22, -.12), (.22, .12), (.16, .12)], (x, .45, z), 'z', (1, 1, 1), 20, 1); lathe([(.0, 0), (.16, 0)], (x, .45, z), 'z', DARK, 20); box(x, 0, z, .3, .24, .3, BLACK)
with at(2.55, 0, 6.0, -.5): jack()
with at(3.4, 0, 6.3, -.8): jack()
with at(4.55, 0, 8.6, .1):
    box(0, .12, 0, 1.6, .05, .5, STEEL)
    for i in range(4): tyre(-.6 + i * .4, .54, 0, 'x', n=20, mode=2)
    for sx in (-1, 1):
        for sz in (-1, 1): cyl((sx * .65, .06, sz * .2 - .02), (sx * .65, .06, sz * .2 + .02), .06, BLACK, 10)
    tube([(.8, .15, -.2), (1.0, .95, -.2), (1.0, .95, .2), (.8, .15, .2)], .016, STEEL, 6)

# ---------- outside: overhead boom with hoses and lights, sun-lit ----------
on('boom')
box(0, 2.72, 1.9, .18, .18, 6.0, (1, 1, 1), 1); box(0, 2.70, .05, 4.3, .13, .15, (1, 1, 1), 5); box(0, 2.72, 4.45, .5, .30, .12, STEEL)
for s in (-1, 1): lathe([(0, -.05), (.14, -.05), (.14, .05), (0, .05)], (s * 1.76, 2.62, .05), 'x', BLACK, 16); box(s * 2.17, 2.66, .05, .05, .22, .24, (1, 1, 1), 2)
tube([(-.12, 2.84, 4.4), (-.12, 2.84, .1), (-1.7, 2.84, .05)], .022, RED, 6); tube([(.12, 2.84, 4.4), (.12, 2.84, .1), (1.7, 2.84, .05)], .022, BLUE, 6)
box(3.05, 2.72, .05, 1.8, .06, .07, STEEL); box(3.9, 2.38, .05, .06, .36, .06, STEEL); box(3.9, 2.06, .05, .10, .34, .98, BLACK)   # signal lights for the driver
on('gun'); gun()
on('jack'); jack()
on('wing'); wing(0, 0, 0)

# ---------- meshes ----------
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def mesh(n):
    d = H[n]; me = bpy.data.meshes.new(n); me.from_pydata([(v.x, -v.z, v.y) for v in d['v']], [], d['f']); uv = me.uv_layers.new(name='uv')
    for p in me.polygons:
        p.use_smooth = d['s'][p.index]
        for k, l in enumerate(p.loop_indices): uv.data[l].uv = d['uv'][p.index][k]
    o = bpy.data.objects.new(n, me); sc.collection.objects.link(o); return o
def fixnormals(o):
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True)
G = {n: mesh(n) for n in H}
def export(o, d, lm=None):
    me = o.data; me.calc_loop_triangles(); cn = me.corner_normals; uv = me.uv_layers['uv'].data; l2 = me.uv_layers['lm'].data if lm else None; V = {}; pos, nr, u, u2, col, md, idx = [], [], [], [], [], [], []
    for t in me.loop_triangles:
        for l in t.loops:
            vi = me.loops[l].vertex_index; q = me.vertices[vi].co; nn = cn[l].vector; a = uv[l].uv; b = l2[l].uv if l2 else (0, 0); pi_ = t.polygon_index; k = (vi, tuple(round(x, 2) for x in nn), round(a[0], 4), round(a[1], 4), round(b[0], 5), round(b[1], 5), d['c'][pi_], d['m'][pi_]); i = V.get(k)
            if i is None:
                i = V[k] = len(pos); pos.append((q.x, q.z, -q.y)); nr.append((nn[0], nn[2], -nn[1])); u.append((a[0], a[1])); u2.append((b[0], 1 - b[1])); col.append(d['c'][pi_]); md.append(d['m'][pi_])
            idx.append(i)
    r = dict(pos=np.array(pos, 'f4'), nrm=np.round(np.array(nr) * 127).astype('i1'), uv=np.array(u, 'f4'), color=np.round(np.sqrt(np.clip(np.array(col), 0, 1)) * 255).astype('u1'), mode=np.array(md, 'u1'), index=np.array(idx, 'u4' if len(pos) > 65535 else 'u2'))
    if lm: r['uv1'] = np.array(u2, 'f4')
    print(o.name, 'tris', len(idx) // 3, 'verts', len(pos)); return r

g = G['garage']; me = g.data; me.uv_layers.new(name='lm'); me.uv_layers.active = me.uv_layers['lm']; fixnormals(g)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.0015, area_weight=0, correct_aspect=True, scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.0012, rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
P = {n: export(o, H[n], n == 'garage') for n, o in G.items()}
head = {}; blob = b''
for n, a in P.items():
    r = {}
    for k, v in a.items(): blob += b'\0' * (-len(blob) % 4); r[k] = [len(blob), int(v.size), v.dtype.str[1:]]; blob += v.tobytes()
    head[n] = r
h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-(len(h) + 4) % 4); open(OUT + '/garage.bin', 'wb').write(struct.pack('<I', len(h)) + h + blob); print('garage.bin', (len(h) + len(blob)) // 1024, 'KB', flush=True)
if SPP == 0: sys.exit()

# ---------- light ----------
def mat(n, col, emit=0):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = .6
    if emit: b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = emit
    return m
keys = {}; d = H['garage']
for i, p in enumerate(me.polygons):
    c, m = d['c'][i], d['m'][i]; c = {1: (.35, .35, .36), 2: (.5, .5, .5), 5: (.06, .06, .065)}.get(m, c); e = 0 if m not in (3, 4) else (1.2 if m == 4 else (26 if min(c) > .8 else 2))
    if m == 4: c = (.3, .45, .7)
    k = (c, e)
    if k not in keys: keys[k] = len(me.materials); me.materials.append(mat(f'm{len(keys)}', c, e))
    p.material_index = keys[k]
for n in ('boom', 'gun', 'jack', 'wing'): bpy.data.objects.remove(G[n])
# the building round it, the apron and the sky
def slab(n, vs, c): m2 = bpy.data.meshes.new(n); m2.from_pydata([(x, -z, y) for x, y, z in vs], [], [(0, 1, 2, 3)]); o = bpy.data.objects.new(n, m2); sc.collection.objects.link(o); m2.materials.append(mat(n, c)); return o
slab('apron', [(-40, 0, -30), (40, 0, -30), (40, 0, 4.3), (-40, 0, 4.3)], (.16, .16, .165)); slab('beam', [(-40, 3.0, 4.3), (40, 3.0, 4.3), (40, 14, 4.3), (-40, 14, 4.3)], (.3, .3, .3)); slab('roof', [(-40, 3.05, 4.3), (40, 3.05, 4.3), (40, 3.05, 20), (-40, 3.05, 20)], (.3, .3, .3))
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.75, .87, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 3.0
sc.render.engine = 'CYCLES'; sc.cycles.samples = SPP; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 5; sc.cycles.diffuse_bounces = 4; sc.cycles.caustics_reflective = sc.cycles.caustics_refractive = False; sc.cycles.sample_clamp_indirect = 4
N = 2048 if SPP >= 32 else 1024
im = bpy.data.images.new('lm', N, N, float_buffer=True); im.colorspace_settings.name = 'Non-Color'
for m in me.materials: t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; m.node_tree.nodes.active = t
me.uv_layers.active = me.uv_layers['lm']; me.uv_layers['lm'].active_render = True; fixnormals(g); bk = sc.render.bake; bk.use_pass_color = False; bk.use_pass_direct = bk.use_pass_indirect = True; bk.margin = 4
bpy.ops.object.bake(type='DIFFUSE'); a = np.empty(N * N * 4, 'f4'); im.pixels.foreach_get(a); a = a.reshape(N, N, 4)[..., :3]
hot = np.max([np.median(np.stack([np.roll(a, d, (0, 1)) for d in ((0, 0), (0, 1), (0, -1), (1, 0), (-1, 0))]), 0)], 0); a = np.minimum(a, hot * 1.35 + .02)   # single bright grains
o = np.ones((N, N, 4), 'f4'); o[..., :3] = np.sqrt(np.clip(a / 6, 0, 1)); w2 = bpy.data.images.new('out', N, N); w2.colorspace_settings.name = 'Non-Color'; w2.pixels.foreach_set(o.ravel()); w2.filepath_raw = OUT + '/garage_light.webp'; w2.file_format = 'WEBP'; w2.save(quality=88); print('light mean', a.mean(), 'p99', np.percentile(a, 99), flush=True)
