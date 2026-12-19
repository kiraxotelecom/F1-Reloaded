"""Team car plan views for the menus: a top-down render of each team's own car model (assets/cars/<model>_hi.glb),
transparent background -> assets/ui/cars_top/<team>.png. Re-run after a car model changes:
  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/render_car_top.py -- ferrari mclaren
No ids = every team in src/data/teams.js. Teams with a tint (Williams on the Mercedes model) are tinted like cars.js does.
"""
import bpy, sys, os, math, re
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(ROOT, 'src/data/teams.js')).read()
TEAMS = {m.group(1): {'model': re.search(r"model:'([^']+)'", m.group(0)).group(1),
                      'tint': (lambda t: int(t.group(1), 16) if t else None)(re.search(r'tint:0x([0-9a-fA-F]+)', m.group(0)))}
         for m in re.finditer(r"\{id:'([a-z_]+)'[^\n]*", src)}
ids = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ids = ids or list(TEAMS)
out_dir = os.path.join(ROOT, 'assets/ui/cars_top'); os.makedirs(out_dir, exist_ok=True)


def render(tid):
    T = TEAMS[tid]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    for eng in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):
        try:
            sc.render.engine = eng; break
        except TypeError:
            pass
    sc.render.resolution_x, sc.render.resolution_y = 1000, 440
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.compression = 90
    try:
        sc.eevee.taa_render_samples = 64
    except AttributeError:
        pass
    vt = [i.identifier for i in bpy.types.ColorManagedViewSettings.bl_rna.properties['view_transform'].enum_items]
    sc.view_settings.view_transform = 'AgX' if 'AgX' in vt else 'Filmic'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (0.5, 0.52, 0.56, 1); bg.inputs[1].default_value = 0.6
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, f"assets/cars/{T['model']}_hi.glb"))
    roots = [o for o in sc.objects if o.parent is None and o.type in ('EMPTY', 'MESH')]
    piv = bpy.data.objects.new('piv', None); sc.collection.objects.link(piv)
    for o in roots:
        o.parent = piv
    piv.rotation_euler = (0, 0, math.pi / 2)   # glTF nose +z -> Blender -y -> rotated to +x (nose right)
    bpy.context.view_layer.update()
    if T['tint'] is not None:
        t = T['tint']; tc = ((t >> 16 & 255) / 255, (t >> 8 & 255) / 255, (t & 255) / 255)
        for m in bpy.data.materials:
            if m.use_nodes:
                for n in m.node_tree.nodes:
                    if n.type == 'BSDF_PRINCIPLED':
                        c = n.inputs['Base Color']
                        if c.is_linked:
                            mix = m.node_tree.nodes.new('ShaderNodeMixRGB'); mix.blend_type = 'MULTIPLY'; mix.inputs[0].default_value = 1
                            mix.inputs[2].default_value = (*tc, 1); m.node_tree.links.new(c.links[0].from_socket, mix.inputs[1]); m.node_tree.links.new(mix.outputs[0], c)
                        else:
                            v = c.default_value; c.default_value = (v[0] * tc[0], v[1] * tc[1], v[2] * tc[2], 1)
    meshes = [o for o in sc.objects if o.type == 'MESH']
    pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    ctr = (lo + hi) / 2
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = (hi.x - lo.x) * 1.06
    co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
    co.location = (ctr.x, ctr.y, hi.z + 20); co.rotation_euler = (0, 0, 0)
    # studio: big soft key overhead, two side strips for edge highlights
    def area(name, loc, size, power, rot=(0, 0, 0)):
        L = bpy.data.lights.new(name, 'AREA'); L.size = size; L.energy = power
        o = bpy.data.objects.new(name, L); o.location = loc; o.rotation_euler = rot; sc.collection.objects.link(o)
    span = hi.x - lo.x
    area('key', (ctr.x, ctr.y, hi.z + 6), span * 1.2, 2500)
    area('s1', (ctr.x, ctr.y + 4, hi.z + 2), span, 600, (math.radians(-60), 0, 0))
    area('s2', (ctr.x, ctr.y - 4, hi.z + 2), span, 600, (math.radians(60), 0, 0))
    sc.render.filepath = os.path.join(out_dir, f'{tid}.png')
    bpy.ops.render.render(write_still=True)
    print(f'[top] {tid}: {sc.render.filepath}')


for tid in ids:
    render(tid)
