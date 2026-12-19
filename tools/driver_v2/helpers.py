# F1 Reloaded - driver v2: posing / preview helpers (exec inside Blender; stored in bpy.app.driver_namespace).
import bpy, math, os, numpy as np
from mathutils import Vector, Matrix, Quaternion

OUT = os.path.expanduser("~/Desktop/Games/F1-Reloaded/assets/drivers/src/_renders/")
os.makedirs(OUT, exist_ok=True)
sc = bpy.context.scene
arm = bpy.data.objects['Driver']


def aim(name, d):
    """Rotate pose bone so its Y axis points along world direction d (minimal rotation)."""
    pb = arm.pose.bones[name]; bpy.context.view_layer.update()
    d = Vector(d).normalized(); cur = pb.matrix.copy()
    q = cur.to_3x3().col[1].normalized().rotation_difference(d)
    m = q.to_matrix().to_4x4() @ Matrix(cur.to_3x3()).to_4x4(); m.translation = cur.translation
    pb.matrix = m; bpy.context.view_layer.update()


def twist(name, deg):
    pb = arm.pose.bones[name]; bpy.context.view_layer.update()
    m = pb.matrix.copy(); ax = m.to_3x3().col[1].normalized()
    nm = Quaternion(ax, math.radians(deg)).to_matrix().to_4x4() @ Matrix(m.to_3x3()).to_4x4(); nm.translation = m.translation
    pb.matrix = nm; bpy.context.view_layer.update()


def curl(side, degs, axis=(1, 0, 0)):
    for f in ['index', 'middle', 'ring', 'pinky']:
        for k, dg in zip(['01', '02', '03'], degs):
            arm.pose.bones[f'{f}_{k}_{side}'].rotation_quaternion = Quaternion(Vector(axis), math.radians(dg))


def cam(name, loc, target, lens):
    c = bpy.data.objects.get(name)
    if not c:
        c = bpy.data.objects.new(name, bpy.data.cameras.new(name)); sc.collection.objects.link(c)
    c.data.lens = lens; c.location = loc; c.hide_viewport = True
    c.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); c.data.clip_start = 0.01
    return c


def render(camname, fname, res=(900, 900), engine='CYCLES', samples=64):
    sc.camera = bpy.data.objects[camname]; sc.render.engine = engine
    if engine == 'CYCLES':
        sc.cycles.samples = samples; sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = res; sc.render.resolution_percentage = 100
    sc.render.filepath = OUT + fname
    bpy.ops.render.render(write_still=True)
    return OUT + fname


def sheet(files, out, cols=2):
    ims = [bpy.data.images.load(OUT + f, check_existing=False) for f in files]
    w, h = ims[0].size; rows = (len(ims) + cols - 1) // cols
    big = np.zeros((rows * h, cols * w, 4), np.float32)
    for k, im in enumerate(ims):
        a = np.array(im.pixels[:], np.float32).reshape(im.size[1], im.size[0], 4)[:h, :w]
        r = rows - 1 - k // cols; c = k % cols
        big[r * h:(r + 1) * h, c * w:(c + 1) * w] = a; bpy.data.images.remove(im)
    o = bpy.data.images.new('sheet', cols * w, rows * h, alpha=True); o.pixels = big.ravel()
    o.filepath_raw = out; o.file_format = 'PNG'; o.save(); bpy.data.images.remove(o)


bpy.app.driver_namespace.update(aim=aim, twist=twist, curl=curl, cam=cam, render=render, sheet=sheet)
print('helpers loaded')
