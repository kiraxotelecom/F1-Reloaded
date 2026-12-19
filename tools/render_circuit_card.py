"""Circuit screen backdrops: an aerial still of each circuit's own 3D model (assets/tracks/<id>.glb) -> assets/ui/circuits/<id>.jpg.
Re-run for a circuit after its realism pass (PLAN Phase 4e):
  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/render_circuit_card.py -- spa suzuka
No ids = every circuit that has a model. Eevee, 1600x900, low golden sun + physical sky; the game darkens and tints it under the neon map.
"""
import bpy, sys, os, math, json
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ids = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if not ids:
    ids = sorted(f[:-4] for f in os.listdir(os.path.join(ROOT, 'assets/tracks')) if f.endswith('.glb'))
out_dir = os.path.join(ROOT, 'assets/ui/circuits')
os.makedirs(out_dir, exist_ok=True)


def setup_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    for eng in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):
        try:
            sc.render.engine = eng
            break
        except TypeError:
            pass
    sc.render.resolution_x, sc.render.resolution_y = 1600, 900
    sc.render.image_settings.file_format = 'JPEG'
    sc.render.image_settings.quality = 82
    try:
        sc.eevee.taa_render_samples = 48
    except AttributeError:
        pass
    sc.view_settings.view_transform = 'AgX' if 'AgX' in [i.identifier for i in bpy.types.ColorManagedViewSettings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'
    sc.view_settings.look = 'None'
    # physical sky, low golden sun
    w = bpy.data.worlds.new('sky'); sc.world = w; w.use_nodes = True
    nt = w.node_tree; bg = next(n for n in nt.nodes if n.type == 'BACKGROUND')
    sky = nt.nodes.new('ShaderNodeTexSky')
    try:
        sky.sky_type = 'NISHITA'
    except TypeError:
        pass
    sky.sun_elevation = math.radians(14); sky.sun_rotation = math.radians(220)
    nt.links.new(sky.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 1.0
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3.2; sun.color = (1.0, 0.86, 0.68); sun.angle = math.radians(2)
    so = bpy.data.objects.new('sun', sun); so.rotation_euler = (math.radians(72), 0, math.radians(220)); sc.collection.objects.link(so)
    return sc


def render(tid):
    sc = setup_scene()
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, f'assets/tracks/{tid}.glb'))
    # frame on the racing line from the track data (game x,z with z = -north -> Blender x, -z); ground height by ray-cast
    data = json.load(open(os.path.join(ROOT, f'src/track/data/{tid}.json')))
    xs = [p[0] for p in data['pts']]; ys = [-p[1] for p in data['pts']]
    lo = Vector((min(xs), min(ys), 0)); hi = Vector((max(xs), max(ys), 0))
    ctr, size = (lo + hi) / 2, hi - lo
    bpy.context.view_layer.update()
    hit, loc, *_ = sc.ray_cast(bpy.context.view_layer.depsgraph, Vector((ctr.x, ctr.y, 5000)), Vector((0, 0, -1)))
    ctr.z = loc.z if hit else 0
    # ground plane under the model: some circuit models stop short of the frame edges
    bpy.ops.mesh.primitive_plane_add(size=max(size.x, size.y) * 8, location=(ctr.x, ctr.y, ctr.z - 1.5))
    gm = bpy.data.materials.new('ground'); gm.use_nodes = True
    bsdf = next(n for n in gm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); bsdf.inputs['Base Color'].default_value = (0.10, 0.12, 0.08, 1); bsdf.inputs['Roughness'].default_value = 0.95
    bpy.context.active_object.data.materials.append(gm)
    # oblique aerial: look along the short axis so the long side of the circuit runs across the frame
    az = 0.0 if size.x >= size.y else math.pi / 2
    span = max(size.x, size.y)
    elev = math.radians(28); dist = span * 0.6
    d = Vector((math.sin(az) * math.cos(elev), -math.cos(az) * math.cos(elev), math.sin(elev)))
    cam = bpy.data.cameras.new('cam'); cam.lens = 30; cam.clip_end = span * 6; cam.clip_start = 1
    co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
    co.location = ctr + d * dist
    co.rotation_euler = (ctr - co.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = os.path.join(out_dir, f'{tid}.jpg')
    bpy.ops.render.render(write_still=True)
    print(f'[card] {tid}: {sc.render.filepath}')


for tid in ids:
    render(tid)
