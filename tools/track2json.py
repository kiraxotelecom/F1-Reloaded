#!/usr/bin/env python3
"""Convert a TUMFTM racetrack-database CSV (x_m, y_m, w_tr_right_m, w_tr_left_m) to game JSON.

Usage: python3 tools/track2json.py <csv> <id> [--step 5] [--bridge-height 8]
Output: src/track/data/<id>.json with the centreline resampled to ~step metres,
y flipped (north -> -z, so the layout isn't mirrored in three.js), per-point
left/right half widths and an elevation profile. Where the layout crosses
itself (Suzuka), the later part of the lap is raised into a bridge.
"""
import csv, json, math, os, sys, argparse

ap = argparse.ArgumentParser()
ap.add_argument('csv'); ap.add_argument('id')
ap.add_argument('--step', type=float, default=5.0)
ap.add_argument('--bridge-height', type=float, default=8.0)
ap.add_argument('--bridge-ramp', type=float, default=260.0)
a = ap.parse_args()

rows = [r for r in csv.reader(open(a.csv)) if r and not r[0].startswith('#')]
P = [(float(r[0]), -float(r[1]), float(r[2]), float(r[3])) for r in rows]  # x, z(-north), wr, wl
n0 = len(P)

# cumulative arc length of the closed loop
L = [0.0]
for i in range(n0):
    p, q = P[i], P[(i + 1) % n0]
    L.append(L[-1] + math.hypot(q[0] - p[0], q[1] - p[1]))
total = L[-1]
N = max(16, round(total / a.step))
step = total / N

# resample at equal arc length
out, j = [], 0
for k in range(N):
    s = k * step
    while L[j + 1] < s: j += 1
    t = (s - L[j]) / (L[j + 1] - L[j] or 1)
    p, q = P[j], P[(j + 1) % n0]
    out.append([p[m] + (q[m] - p[m]) * t for m in range(4)])

# light smoothing of position (circular [1,2,1]/4, 2 passes)
for _ in range(2):
    out = [[(out[i - 1][m] + 2 * out[i][m] + out[(i + 1) % N][m]) / 4 if m < 2 else out[i][m] for m in range(4)] for i in range(N)]

# self-crossings -> bridge on the later section
def seg_x(p1, p2, p3, p4):
    d = (p2[0] - p1[0]) * (p4[1] - p3[1]) - (p2[1] - p1[1]) * (p4[0] - p3[0])
    if abs(d) < 1e-9: return False
    t = ((p3[0] - p1[0]) * (p4[1] - p3[1]) - (p3[1] - p1[1]) * (p4[0] - p3[0])) / d
    u = ((p3[0] - p1[0]) * (p2[1] - p1[1]) - (p3[1] - p1[1]) * (p2[0] - p1[0])) / d
    return 0 <= t <= 1 and 0 <= u <= 1
cross = []
for i in range(N):
    for j in range(i + 20, N):
        if (j + 1) % N == i or N - (j - i) < 20: continue
        if seg_x(out[i], out[(i + 1) % N], out[j], out[(j + 1) % N]): cross.append(j)
elev = [0.0] * N
for j in cross:
    for k in range(N):
        d = min(abs(k - j), N - abs(k - j)) * step
        if d < a.bridge_ramp:
            x = 1 - d / a.bridge_ramp
            elev[k] = max(elev[k], a.bridge_height * x * x * (3 - 2 * x))  # smoothstep

r2 = lambda v: round(v, 2)
data = {
    'id': a.id, 'step': r2(step), 'length': round(total),
    'pts': [[r2(p[0]), r2(p[1])] for p in out],
    'wr': [r2(p[2]) for p in out], 'wl': [r2(p[3]) for p in out],
    'elev': [r2(e) for e in elev],
}
dst = os.path.join(os.path.dirname(__file__), '..', 'src', 'track', 'data', a.id + '.json')
with open(dst, 'w') as f: json.dump(data, f, separators=(',', ':'))
print(f'{a.id}: {total:.0f} m, {N} pts @ {step:.2f} m, crossings at {cross}, {os.path.getsize(dst)//1024} KB')
