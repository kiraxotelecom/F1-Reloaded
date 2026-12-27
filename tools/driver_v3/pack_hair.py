#!/usr/bin/env python3
"""Packs the drivers' hair for the game: hair_<name>.glb (Blender export) -> hair_<name>.hz, read by src/drivers/hairpack.js.
Every strand stays. Positions are rounded to 0.01 mm, directions to under half a degree, shades are exact; the strand picture is shared.
  python3 tools/driver_v3/pack_hair.py [folder with the .glb files]"""
import glob, hashlib, json, os, struct, sys, zlib
import numpy as np

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/drivers/v3/')
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(OUT, '../src/hair')   # the originals: not in git
CT = {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}; N = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

def planes(q):   # difference to the value before, small numbers first, byte by byte: packs well
    d = np.diff(q.astype(np.int64), axis=0, prepend=0); d = np.where(d < 0, -2 * d - 1, 2 * d); assert d.max() < 1 << 24
    d = d.astype('<u4').T.ravel(); return b''.join(((d >> s) & 255).astype('u1').tobytes() for s in (0, 8, 16))

pic = None; before = after = 0
for f in sorted(glob.glob(os.path.join(SRC, 'hair_*.glb'))):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]; V = j['bufferViews']
    name = {}
    for m in j['meshes']:
        for p in m['primitives']:
            name[p['indices']] = 'I'
            for k, i in p['attributes'].items(): name[i] = k
    acc, body, off, worst = [], [], 0, 0
    img = j['images'][0]; assert len(j['images']) == 1
    v = V[img['bufferView']]; data = B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]; assert pic in (None, data); pic = data
    for i, a in enumerate(j['accessors']):
        v = V[a['bufferView']]; c = N[a['type']]; assert 'byteStride' not in v and not a.get('byteOffset') and i in name
        x = np.frombuffer(B, CT[a['componentType']], a['count'] * c, v.get('byteOffset', 0)).reshape(-1, c); k = name[i]; e = {'n': a['count'], 'c': c, 't': a['componentType']}
        if k == 'I': q = x
        elif k == 'COLOR_0':   # few different shades: a list of them, and a number per point
            assert a['componentType'] == 5123 and c == 4
            pal, q = np.unique(x, axis=0, return_inverse=True); q = q.reshape(-1, 1); e.update(c=1, pal=pal.ravel().tolist())
        else:
            e['s'] = {'POSITION': 1e-5, 'NORMAL': 1 / 127, 'TEXCOORD_0': 1 / 16384}[k]; lo = x.min(0) if k == 'POSITION' else np.zeros(c)
            e['o'] = [float(z) for z in lo]; q = np.round((x - lo) / e['s']); 
            if k == 'POSITION': worst = max(worst, np.abs(q * e['s'] + lo - x).max())
        acc.append(e); body.append(planes(q))
    # the file as it will be rebuilt: same accessors, one buffer view each, the picture last
    J = {k: w for k, w in j.items() if k not in ('bufferViews', 'buffers')}
    head = json.dumps({'j': J, 'a': acc}, separators=(',', ':')).encode()
    co = zlib.compressobj(9, zlib.DEFLATED, -15); z = co.compress(struct.pack('<I', len(head)) + head + b''.join(body)) + co.flush()
    out = os.path.join(OUT, os.path.basename(f)[:-4] + '.hz'); open(out, 'wb').write(z); before += len(b); after += len(z)
    print(f'{os.path.basename(f):22} {len(b) / 1e6:5.1f} -> {len(z) / 1e6:4.2f} MB   furthest point {worst * 1000:.4f} mm')
open(os.path.join(OUT, 'hair_strands.webp'), 'wb').write(pic); after += len(pic)
print(f'all {before / 1e6:.0f} -> {after / 1e6:.1f} MB')
