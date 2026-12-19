"""Race-setup backdrop: a high-end team pit garage (own design), rendered from the exact in-game setup camera so the 3D car,
drawn over it on a transparent canvas, stands on this floor. Output: assets/ui/garage_setup.jpg (1920x1080).
  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/render_setup_garage.py [-- --marker]
Camera = src/ui/preview.js 'setup' view: dir (0.62,0.2,0.76), dist 12.5, look (0.2,0.3,0), vertical fov 26, view shift 0.18 / 0.1.
three.js (x, y, z) -> Blender (x, -z, y). --marker adds a red sphere at the look point to check alignment.
"""
import bpy, os, sys, math
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MARK = '--marker' in sys.argv
W, H = 1920, 1080
T = lambda x, y, z: Vector((x, -z, y))           # three -> Blender

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
for eng in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):
    try:
        sc.render.engine = eng; break
    except TypeError:
        pass
sc.render.resolution_x, sc.render.resolution_y = W, H
sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 86
ee = sc.eevee
for k, v in (('taa_render_samples', 96), ('use_raytracing', True), ('use_gtao', True), ('use_bloom', True), ('use_ssr', True)):
    try:
        setattr(ee, k, v)
    except AttributeError:
        pass
vt = [i.identifier for i in bpy.types.ColorManagedViewSettings.bl_rna.properties['view_transform'].enum_items]
sc.view_settings.view_transform = 'AgX' if 'AgX' in vt else 'Filmic'
try:
    sc.view_settings.look = 'AgX - Punchy' if 'AgX' in vt else 'None'
except TypeError:
    pass
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (0.02, 0.022, 0.03, 1); bg.inputs[1].default_value = 1


def mat(name, rgb, rough=0.5, metal=0.0, emit=None, strength=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = strength
    return m


def box(name, m, loc, size, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); o = bpy.context.active_object; o.name = name
    o.scale = size; bpy.ops.object.transform_apply(scale=True); o.data.materials.append(m); return o


def cyl(name, m, loc, r, h, rot=(0, 0, 0), v=48):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=loc, rotation=rot, vertices=v); o = bpy.context.active_object; o.name = name
    o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o


M = dict(
    floor=mat('floor', (0.018, 0.019, 0.022), 0.08),          # glossy dark epoxy
    bay=mat('bay', (0.03, 0.031, 0.035), 0.1),
    paint=mat('paint', (0.85, 0.85, 0.82), 0.3),
    yellow=mat('yellow', (0.9, 0.62, 0.05), 0.35),
    red=mat('red', (0.75, 0.02, 0.02), 0.35),
    wall=mat('wall', (0.025, 0.026, 0.03), 0.45),
    panel=mat('panel', (0.045, 0.047, 0.053), 0.3, 0.35),
    seam=mat('seam', (0.015, 0.015, 0.018), 0.6),
    led=mat('led', (1, 1, 1), 0.5, 0, (1, 0.97, 0.93), 18),
    ledred=mat('ledred', (1, 0.05, 0.03), 0.5, 0, (1, 0.04, 0.02), 14),
    ceil=mat('ceil', (0.02, 0.02, 0.025), 0.8),
    truss=mat('truss', (0.16, 0.165, 0.18), 0.35, 0.85),
    chest=mat('chest', (0.55, 0.02, 0.02), 0.25, 0.4),
    chestdark=mat('chestdark', (0.04, 0.04, 0.045), 0.3, 0.6),
    alu=mat('alu', (0.7, 0.72, 0.75), 0.25, 1.0),
    rubber=mat('rubber', (0.018, 0.018, 0.02), 0.75),
    cover=mat('cover', (0.03, 0.03, 0.035), 0.9),
)
# telemetry screens (own design): dark panel, grid, speed / throttle traces and sector bars, drawn into images with numpy
import numpy as np
def tele_image(name, accent, seed):
    w, h = 640, 360; rng = np.random.default_rng(seed); img = np.zeros((h, w, 4), np.float32); img[..., 3] = 1
    img[..., :3] = (0.01, 0.015, 0.03)
    img[::40, :, :3] += 0.05; img[:, ::40, :3] += 0.05                       # grid
    def trace(ys, col, th=2):
        for x in range(w - 1):
            y0, y1 = int(ys[x]), int(ys[x + 1])
            for y in range(min(y0, y1) - th, max(y0, y1) + th):
                if 0 <= y < h: img[y, x, :3] = col
    t = np.linspace(0, 6 * np.pi, w)
    speed = 190 - 70 * np.sin(t * 0.55 + seed) - 45 * np.sin(t * 1.7 + 2 * seed) ** 2 - 25 * np.sin(t * 3.1 + seed) + rng.normal(0, 2, w).cumsum() * 0.15
    trace(np.clip(speed, 20, 340), accent, 2)
    thr = np.where(np.sin(t * 0.7 + seed + 0.4) > -0.2, 300, 330)
    trace(thr.astype(float), (0.95, 0.95, 0.95), 1)
    for i in range(3):                                                         # sector bars
        bx = 20 + i * 205; img[16:34, bx:bx + 180, :3] = (0.05, 0.05, 0.07); fill = int(180 * (0.55 + 0.4 * rng.random()))
        img[16:34, bx:bx + fill, :3] = [(1, 0.2, 0.2), (0.25, 0.65, 1), (1, 0.82, 0.15)][i]
    im = bpy.data.images.new(name, w, h); im.pixels = np.flipud(img).ravel(); return im
def screen_mat(name, accent, seed):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Roughness'].default_value = 0.2
    tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = tele_image(name, accent, seed)
    nt.links.new(tx.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 3.0
    return m
SCR = [screen_mat('scr1', (0.2, 0.6, 1.0), 1), screen_mat('scr2', (1.0, 0.25, 0.1), 2), screen_mat('scr3', (0.3, 1.0, 0.5), 3)]

# room (Blender coords, Z up). Car at the origin; the camera looks from +x/-y towards the back walls (x=-7, y=+6)
box('floor', M['floor'], (0, 0, -0.05), (30, 30, 0.1))
box('bay', M['bay'], (0, 0, 0.001), (8.6, 5.2, 0.002))
for (x, y, sx, sy) in ((0, 2.6, 8.6, 0.08), (0, -2.6, 8.6, 0.08), (4.3, 0, 0.08, 5.2), (-4.3, 0, 0.08, 5.2)):
    box('line', M['paint'], (x, y, 0.003), (sx, sy, 0.004))
for i in range(12):                                     # yellow/black hatch at the bay front
    box('hatch', M['yellow'] if i % 2 == 0 else M['rubber'], (5.0 + 0.0, -2.4 + i * 0.42, 0.003), (0.9, 0.2, 0.004), (0, 0, math.radians(35)))
box('redline', M['red'], (0, 3.4, 0.003), (14, 0.12, 0.004))
H_ = 5.0
# back wall (y=+6.5) and left wall (x=-7.5): panels with seams, LED bands, red accent
for name, loc, size, axis in (('wallB', (0, 6.6, H_ / 2), (16, 0.2, H_), 'x'), ('wallL', (-7.6, 0, H_ / 2), (0.2, 16, H_), 'y')):
    box(name, M['wall'], loc, size)
for k in range(10):
    xb = -7 + k * 1.6
    box('pB', M['panel'], (xb + 0.8, 6.48, 2.2), (1.54, 0.04, 3.0)); box('pL', M['panel'], (-7.48, -6 + k * 1.6 + 0.8, 2.2), (0.04, 1.54, 3.0))
box('ledB', M['led'], (0, 6.44, 3.85), (16, 0.03, 0.05)); box('ledL', M['led'], (-7.44, 0, 3.85), (0.03, 16, 0.05))
box('redB', M['ledred'], (0, 6.44, 0.55), (16, 0.03, 0.035)); box('redL', M['ledred'], (-7.44, 0, 0.55), (0.03, 16, 0.035))
# telemetry screens on the back wall
for i, x in enumerate((-4.2, -1.6, 1.0)):
    box('scrFrame', M['chestdark'], (x, 6.42, 2.05), (2.3, 0.06, 1.35)); bpy.ops.mesh.primitive_plane_add(size=1, location=(x, 6.385, 2.05), rotation=(math.pi / 2, 0, 0)); sp = bpy.context.active_object; sp.scale = (2.18, 1.23, 1); sp.data.materials.append(SCR[i])
# tool chests along the left wall
for j, y in enumerate((-3.6, -2.2, 3.4)):
    box('chest', M['chest'], (-6.9, y, 0.55), (0.8, 1.3, 1.0)); box('top', M['chestdark'], (-6.9, y, 1.07), (0.82, 1.32, 0.04))
    for d in range(5):
        box('drawer', M['seam'], (-6.49, y, 0.18 + d * 0.19), (0.01, 1.2, 0.012)); box('handle', M['alu'], (-6.48, y, 0.26 + d * 0.19), (0.02, 0.6, 0.02))
# tyre stacks under covers + one stack with coloured bands
for (x, y, bands) in ((-6.2, 1.2, None), (-5.4, 1.4, None), (-6.2, 5.6, (0.9, 0.62, 0.05)), (-5.3, 5.7, (0.75, 0.02, 0.02))):
    for s in range(4):
        z = 0.19 + s * 0.37
        cyl('tyre', M['cover'] if bands is None else M['rubber'], (x, y, z), 0.36, 0.35)
        if bands:
            bm = mat('band', bands, 0.4); cyl('band', bm, (x, y, z + 0.18), 0.37, 0.012)
# workbench + pit wall monitors stand on the right
box('bench', M['alu'], (2.6, 6.0, 0.9), (3.0, 0.8, 0.06)); box('benchleg', M['chestdark'], (2.6, 6.0, 0.45), (2.9, 0.7, 0.9))
# ceiling, truss rig and light panels over the bay
box('ceil', M['ceil'], (0, 0, H_ + 0.05), (30, 30, 0.1))
for x in (-3, 0, 3):
    box('truss', M['truss'], (x, 0, H_ - 0.6), (0.18, 9, 0.18))
    box('lightbar', M['led'], (x, 0, H_ - 0.72), (0.5, 7.5, 0.03))
for y in (-3.5, 3.5):
    box('truss2', M['truss'], (0, y, H_ - 0.6), (9, 0.18, 0.18))
# lights: big soft key over the bay, cool fill, red rim from the back
def area(name, loc, size, power, rgb=(1, 1, 1), rot=(0, 0, 0)):
    L = bpy.data.lights.new(name, 'AREA'); L.size = size; L.energy = power; L.color = rgb; L.specular_factor = 0.08   # no hotspots on the glossy floor
    o = bpy.data.objects.new(name, L); o.location = loc; o.rotation_euler = rot; sc.collection.objects.link(o)
area('key', (0, 0, 4.2), 5, 900, (1, 0.97, 0.93))
area('fill', (2, 2, 4.6), 3, 160, (0.85, 0.9, 1))   # overhead fill, out of the floor's reflection toward the camera
# (the car itself is lit in the game; no rim light here)
if MARK:
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.25, location=T(0.2, 0.3, 0)); bpy.context.active_object.data.materials.append(M['ledred'])
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.15, location=T(2.0, 0.0, 0)); bpy.context.active_object.data.materials.append(M['led'])

# camera: identical to the in-game setup view
look = T(0.2, 0.3, 0); d = Vector((0.62, 0.2, 0.76)); pos = look + T(*d) * 12.5
cam = bpy.data.cameras.new('cam'); cam.sensor_fit = 'VERTICAL'; cam.angle_y = math.radians(26); cam.clip_start = 0.05; cam.clip_end = 100
co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
co.location = pos; co.rotation_euler = (look - pos).to_track_quat('-Z', 'Y').to_euler()
# three setViewOffset(-0.18 W, +0.1 H): the subject moves right 0.18 W and up 0.1 H
cam.shift_x = -0.18 * W / H; cam.shift_y = -0.1   # with a vertical sensor fit Blender's shift is in units of the image height
sc.render.filepath = os.path.join(ROOT, 'assets/ui/garage_setup_mark.jpg' if MARK else 'assets/ui/garage_setup.jpg')
bpy.ops.render.render(write_still=True)
print('[garage]', sc.render.filepath)
