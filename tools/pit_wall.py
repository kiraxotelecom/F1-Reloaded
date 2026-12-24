# The team stand on the pit wall for F1 Reloaded: canopy with the team's sign, desk with screens, stools, mast, small kit.
#   blender -b -P tools/pit_wall.py -- <out dir> [preview.png]     pitwall.bin
# Stand coordinates (game): origin = middle of the wall's walkway, x along the lane (driving direction), y up, z from the track to the pit lane.
# Colours, modes and shapes are those of tools/pit_garage.py.
import sys, os
ARGV = sys.argv[sys.argv.index('--') + 1:]; OUTDIR = ARGV[0]; PIC = ARGV[1] if len(ARGV) > 1 else None
sys.argv = sys.argv[:sys.argv.index('--') + 1] + [OUTDIR, '0']
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pit_garage.py')).read(); mark = '# ---------- '
exec(src[:src.index(mark + 'the garage')])
RIS = .34; L = 6.6; T1 = (1, 1, 1)
on('stand')
# riser with checker-plate edge, steps on the pit side
box(0, -.35, .12, L, .35 + RIS, 1.62, GREY); box(0, RIS, .12, L, .012, 1.62, DARK); box(0, RIS - .05, .94, L, .06, .02, YEL); box(0, .10, .945, L, .14, .01, T1, 1)
for x in (-L / 2 - .32, L / 2 + .32): box(x, -.35, .3, .5, .35 + .17, .9, GREY); box(x, .17, .3, .5, .012, .9, DARK)
# posts, rail, end panels in team colour
for x in (-3.15, -1.05, 1.05, 3.15): box(x, RIS, .86, .07, 2.12, .07, STEEL)
for x in (-3.15, 3.15): box(x, RIS, -1.02, .07, 2.12, .07, STEEL)
for x in (-3.15, 1.05): box(x + 1.05, RIS + .98, .86, 2.03, .045, .045, STEEL); box(x + 1.05, RIS + .52, .86, 2.03, .03, .03, STEEL)
for s in (-1, 1): box(s * 3.2, RIS + .02, -.08, .035, 2.1, 1.83, T1, 5); box(s * 3.215, RIS + .02, -.93, .04, 2.1, .12, T1, 2)
# canopy: thin wing with a deep fascia, lit from below
R0, R1 = 2.40, 2.98
box(0, R0, 1.02, 7.0, R1 - R0, .07, T1, 5); box(0, R0, -1.27, 7.0, R1 - R0, .07, T1, 5)
for s in (-1, 1): box(s * 3.47, R0, -.125, .06, R1 - R0, 2.36, T1, 1)
box(0, R0 + .10, -.125, 6.9, .05, 2.24, LIGHT); box(0, R1 - .06, -.125, 6.96, .06, 2.32, T1, 1); box(0, R1, -.125, 7.04, .025, 2.40, DARK); box(0, R0 - .035, 1.02, 7.0, .035, .075, T1, 2); box(0, R0 - .035, -1.27, 7.0, .035, .075, T1, 2)
for x in (-2.2, 0, 2.2): box(x, R0 + .075, -.2, 1.5, .02, .10, (1, 1, 1), 3)
# desk over the wall; laptops, keyboards, cups
DZ, DH = -.92, RIS + .80
box(0, DH, DZ, 6.1, .045, .78, BLACK); box(0, DH - .10, DZ + .37, 6.1, .10, .03, T1, 1); box(0, RIS, -1.05, 6.1, .80, .04, DARK)
for x in (-3.0, -1.0, 1.0, 3.0): box(x, RIS, DZ, .05, .80, .66, STEEL)
random.seed(8)
for i in range(5):
    x = -2.4 + i * 1.2; box(x, DH + .045, DZ + .20, .40, .016, .14, GREY); box(x, DH + .061, DZ + .20, .37, .006, .115, DARK); cyl((x + .29, DH + .045, DZ + .2), (x + .29, DH + .065, DZ + .22), .03, GREY, 8)
    cyl((x - .34, DH + .045, DZ + .02), (x - .34, DH + .25, DZ + .02), .034, (.55, .62, .68) if i % 2 else BLUE, 10); cyl((x - .34, DH + .25, DZ + .02), (x - .34, DH + .28, DZ + .02), .02, T1, 8, 2)
    box(x + .36, DH + .045, DZ + .02, .10, .05, .16, BLACK); cyl((x + .36, DH + .095, DZ - .03), (x + .36, DH + .24, DZ - .03), .007, BLACK, 5)   # radio
    if i in (1, 3): box(x - .02, DH + .062, DZ + .33, .21, .008, .10, WHITE)
# screens: a low row on the desk and a high row under the roof; the gap between them looks onto the track
for i in range(6):
    x = -2.5 + i * 1.0
    with at(x, DH + .31, DZ - .10, 0, 0, -.12): screen(0, 0, 0, .86, .46, 1)
    cyl((x, DH + .045, DZ - .16), (x, DH + .2, DZ - .13), .025, STEEL, 8)
for i in range(5):
    x = -2.4 + i * 1.2
    with at(x, 2.19, DZ - .12, 0, 0, .20): screen(0, 0, 0, .92, .40, 1)
    cyl((x, 2.3, DZ - .16), (x, R0 + .1, DZ - .16), .022, STEEL, 8)
box(0, 2.43, DZ - .16, 6.2, .05, .05, STEEL)
# stools with backs, one bin, extinguisher, umbrella bag, cool box
for i in range(5):
    x = -2.4 + i * 1.2
    with at(x, RIS + .01, -.08): stool(0, 0)
    box(x, RIS + .56, .13, .32, .20, .035, T1, 1); tube([(x, RIS + .43, .05), (x, RIS + .58, .14)], .014, STEEL, 6)
cyl((2.98, RIS, .62), (2.98, RIS + .46, .62), .075, RED, 12); cyl((2.98, RIS + .46, .62), (2.98, RIS + .53, .62), .03, BLACK, 8)
box(-2.85, RIS + .01, .55, .5, .34, .34, T1, 2); box(-2.85, RIS + .35, .55, .52, .05, .36, WHITE)
# roof kit: mast with aerials, radio dome, camera, cooling unit
box(2.3, R1 + .02, -.3, .9, .30, .6, LIGHT); lathe([(.0, 0), (.2, 0), (.2, .02)], (2.3, R1 + .33, -.3), 'y', DARK, 16)
cyl((-2.6, R1, -.2), (-2.6, R1 + 1.5, -.2), .03, STEEL, 8); cyl((-2.6, R1 + 1.5, -.2), (-2.6, R1 + 2.1, -.2), .009, BLACK, 5)
for k, (dx, h) in enumerate(((.25, .8), (-.25, 1.05), (.18, 1.3))): tube([(-2.6, R1 + h, -.2), (-2.6 + dx, R1 + h, -.2)], .012, STEEL, 5); cyl((-2.6 + dx, R1 + h - .02, -.2), (-2.6 + dx, R1 + h + .42, -.2), .014, WHITE, 6)
lathe([(.0, .34), (.10, .33), (.19, .26), (.23, .14), (.23, 0), (.0, 0)], (-1.5, R1 + .02, -.2), 'y', WHITE, 18); box(.5, R1 + .02, -.9, .12, .14, .22, BLACK); cyl((.5, R1 + .11, -1.0), (.5, R1 + .11, -1.08), .05, DARK, 10)
a = src.index(mark + 'meshes'); b = src.index("g = G['garage']"); exec(src[a:b])
P = {n: export(o, H[n]) for n, o in G.items()}
head = {}; blob = b''
for n, q in P.items():
    r = {}
    for k, v in q.items(): blob += b'\0' * (-len(blob) % 4); r[k] = [len(blob), int(v.size), v.dtype.str[1:]]; blob += v.tobytes()
    head[n] = r
h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-(len(h) + 4) % 4); open(OUT + '/pitwall.bin', 'wb').write(struct.pack('<I', len(h)) + h + blob); print('pitwall.bin', (len(h) + len(blob)) // 1024, 'KB', flush=True)
