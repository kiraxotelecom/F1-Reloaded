# F1 Reloaded - driver v2: paints the head base-colour texture (run inside Blender).
# Inputs: bpy.app.driver_namespace['roots'] = {hair_object_name: Nx2 array of root UVs} (see hair_roots.py)
# Params via bpy.app.driver_namespace['head_params'] (dict) - per-driver look:
#   skin: MPFB skin folder name, stubble: 0..1, scalp: 0..1 (buzz-cut darkness), hair_rgb: stubble/scalp colour
import bpy, numpy as np, os

P = dict(skin='toigo_light_skin_male_bronze', stubble=1.0, scalp=1.0, hair_rgb=(0.035, 0.028, 0.025),
         size=4096, out='head_basecolor.png', seed=7,
         lip_rgb=(0.40, 0.22, 0.19), saturation=0.9)
P.update(bpy.app.driver_namespace.get('head_params', {}))
MPFB = os.path.expanduser("~/Library/Application Support/Blender/4.5/extensions/user_default/mpfb/data/textures/")
SKINS = os.path.expanduser("~/Library/Application Support/Blender/4.5/extensions/.user/user_default/mpfb/data/skins/")
OUTD = os.path.join(os.path.dirname(bpy.data.filepath) if bpy.data.filepath else
                    os.path.expanduser("~/Desktop/Games/F1-Reloaded/assets/drivers/src"), "textures/")
os.makedirs(OUTD, exist_ok=True)
N = P['size']


def load(p, size=None):
    im = bpy.data.images.load(p, check_existing=False)
    if size and tuple(im.size) != (size, size):
        im.scale(size, size)
    a = np.array(im.pixels[:], dtype=np.float32).reshape(im.size[1], im.size[0], 4)
    bpy.data.images.remove(im)
    return a


def blur(a, r):
    for ax in (0, 1):
        pad = [(r + 1, r) if i == ax else (0, 0) for i in range(2)]
        c = np.cumsum(np.pad(a, pad, mode='edge'), axis=ax)
        n = c.shape[ax]
        a = (np.take(c, range(2 * r + 1, n), axis=ax) - np.take(c, range(0, n - 2 * r - 1), axis=ax)) / (2 * r + 1)
    return a.astype(np.float32)


def mask(R, lo=512, r=6):
    h = np.zeros((lo, lo), np.float32)
    ix = np.clip((R[:, 0] * lo).astype(int), 0, lo - 1)
    iy = np.clip((R[:, 1] * lo).astype(int), 0, lo - 1)
    np.add.at(h, (iy, ix), 1)
    h = blur(blur(h, r), max(1, r // 2))
    th = np.percentile(h[h > 0], 40)
    return np.kron(np.clip(h / th, 0, 1), np.ones((N // lo, N // lo), np.float32))


skin_dir = SKINS + P['skin'] + '/'
diffuse = [f for f in os.listdir(skin_dir) if f.lower().endswith(('.png', '.jpg')) and 'diffuse' in f.lower()][0]
base = load(skin_dir + diffuse, N)
lips = load(MPFB + 'mpfb_lips.jpg', N)[..., 0]
lids = load(MPFB + 'mpfb_eyelids.jpg', N)[..., 0]
roots = bpy.app.driver_namespace['roots']
beard = blur(mask(np.concatenate([roots[k] for k in ('wild_thick_beard', 'wild_thick_moustache') if k in roots]), r=5), 8)
geo = bpy.app.driver_namespace.get('scalp_geo')  # baked geometric hairline mask (scalp_mask.py)
if geo is not None:
    scalp = blur(np.kron(geo, np.ones((N // geo.shape[0],) * 2, np.float32)), 6)
else:
    scalp = blur(mask(np.concatenate([roots[k] for k in ('short_cap', 'short_crown', 'basic_short_hair') if k in roots]), r=4), 8)

rgb = base[..., :3].copy()
g = rgb.mean(-1, keepdims=True)
L = (blur(lips, 6)[..., None] * 0.85).astype(np.float32)
rgb = rgb * (1 - L) + (rgb * 0.35 + np.float32(P['lip_rgb']) * 0.65) * L
E = (blur(lids, 6)[..., None] * 0.7).astype(np.float32)
rgb = rgb * (1 - E) + (g * 0.5 + rgb * 0.5) * np.float32([0.98, 0.9, 0.86]) * E
rng = np.random.default_rng(P['seed'])
col = np.float32(P['hair_rgb'])


def dots(m, count, c, strength, rad=1):
    global rgb
    ys, xs = np.nonzero(m > 0.15)
    if len(ys) == 0 or count <= 0:
        return
    idx = rng.choice(len(ys), int(count))
    y = np.clip(ys[idx] + rng.integers(-1, 2, idx.size), 0, N - 1)
    x = np.clip(xs[idx] + rng.integers(-1, 2, idx.size), 0, N - 1)
    s = (strength * m[y, x] * rng.uniform(0.5, 1.0, idx.size)).astype(np.float32)[:, None]
    for dy in range(rad):
        for dx in range(rad):
            yy = np.clip(y + dy, 0, N - 1); xx = np.clip(x + dx, 0, N - 1)
            rgb[yy, xx] = rgb[yy, xx] * (1 - s) + c * s


B = beard[..., None] * np.float32(P['stubble'])
rgb = rgb * (1 - 0.22 * B) + rgb * np.float32([0.6, 0.6, 0.64]) * 0.22 * B
dots(beard, 200000 * P['stubble'], col * 0.8, 0.6, 1)
Sm = scalp[..., None] * np.float32(P['scalp'])
rgb = rgb * (1 - 0.78 * Sm) + col * 0.9 * 0.78 * Sm
dots(scalp, 500000 * P['scalp'], col * 0.45, 0.8, 2)

gy = rgb.mean(-1, keepdims=True)
rgb = gy + (rgb - gy) * np.float32(P['saturation'])
# ORM (glTF: R=occlusion, G=roughness, B=metal): skin 0.5, lips 0.38, buzz scalp 0.78, stubble 0.6
rough = 0.5 + 0.28 * scalp + 0.1 * beard - 0.12 * L[..., 0]
orm = np.stack([np.ones_like(rough), np.clip(rough, 0, 1), np.zeros_like(rough), np.ones_like(rough)], -1).astype(np.float32)
imo = bpy.data.images.get('Head_ORM') or bpy.data.images.new('Head_ORM', N, N)
if tuple(imo.size) != (N, N):
    imo.scale(N, N)
imo.colorspace_settings.name = 'Non-Color'
imo.pixels.foreach_set(orm.ravel()); imo.filepath_raw = OUTD + 'head_orm.png'; imo.file_format = 'PNG'; imo.save()
out = np.concatenate([np.clip(rgb, 0, 1), np.ones((N, N, 1), np.float32)], -1).astype(np.float32)
im = bpy.data.images.get('Head_BaseColor') or bpy.data.images.new('Head_BaseColor', N, N)
if tuple(im.size) != (N, N):
    im.scale(N, N)
im.pixels.foreach_set(out.ravel())
im.filepath_raw = OUTD + P['out']; im.file_format = 'PNG'; im.save()
bpy.app.driver_namespace['beard_mask'] = beard
bpy.app.driver_namespace['scalp_mask'] = scalp
print('painted', OUTD + P['out'])
