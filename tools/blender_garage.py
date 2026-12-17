"""Menu garage (own design): white panelled walls, rows of ceiling light panels, a lighting truss, glossy grey floor.
Lighting is baked in Cycles into one texture (the game shows it unlit), and a 360 panorama is rendered for car reflections.

Blender 4.5:  Blender -b --factory-startup --python tools/blender_garage.py -- out_dir [samples]
Writes out_dir/garage.glb (one mesh, baked map) and out_dir/garage_env.jpg (2:1 equirectangular, camera at 1.4 m).
Game space = Blender with Y/Z swapped by the glTF exporter: the turntable sits at the origin, the room spans x/y +-7 m.
"""
import bpy,bmesh,sys,math,os
from mathutils import Vector
ARGS=sys.argv[sys.argv.index('--')+1:];OUT=ARGS[0];SAMPLES=int(ARGS[1]) if len(ARGS)>1 else 160
os.makedirs(OUT,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
W,D,H=14.0,14.0,5.2                                   # room width (x), depth (y), height
def mat(name,rgb,rough=0.5,metal=0.0,emit=None,strength=0.0):
  m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF']
  b.inputs['Base Color'].default_value=(*rgb,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
  if emit:b.inputs['Emission Color'].default_value=(*emit,1);b.inputs['Emission Strength'].default_value=strength
  return m
M=dict(floor=mat('floor',(0.07,0.075,0.08),0.28,0.0),panel=mat('panel',(0.82,0.83,0.84),0.45),groove=mat('groove',(0.25,0.26,0.28),0.6),
  ceil=mat('ceil',(0.05,0.05,0.055),0.8),light=mat('light',(1,1,1),0.5,0,(1,0.97,0.92),14.0),truss=mat('truss',(0.12,0.12,0.13),0.4,0.8),
  skirt=mat('skirt',(0.1,0.1,0.11),0.5),red=mat('red',(0.9,0.02,0.02),0.5,0,(1,0.03,0.02),10.0))
objs=[]
def box(name,m,loc,size):
  bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.active_object;o.name=name;o.scale=size
  bpy.ops.object.transform_apply(scale=True);o.data.materials.append(M[m]);objs.append(o);return o
# floor + ceiling
box('floor','floor',(0,0,-0.05),(W,D,0.1));box('ceil','ceil',(0,0,H+0.05),(W,D,0.1))
# walls: white panels (1.6 m wide) separated by dark grooves, dark skirting, red LED line at the top
def wall(axis,sign):
  L=W if axis=='x' else D;n=int(L/1.6)
  for i in range(n):
    c=-L/2+(i+0.5)*L/n
    loc=(c,sign*D/2,H/2) if axis=='x' else (sign*W/2,c,H/2);size=(L/n-0.04,0.12,H-0.5) if axis=='x' else (0.12,L/n-0.04,H-0.5)
    box('panel','panel',loc,size)
  loc=(0,sign*(D/2+0.04),H/2) if axis=='x' else (sign*(W/2+0.04),0,H/2);size=(L,0.08,H) if axis=='x' else (0.08,L,H)
  box('groove','groove',loc,size)
  loc=(0,sign*(D/2-0.08),0.2) if axis=='x' else (sign*(W/2-0.08),0,0.2);size=(L,0.1,0.4) if axis=='x' else (0.1,L,0.4)
  box('skirt','skirt',loc,size)
  loc=(0,sign*(D/2-0.09),H-0.35) if axis=='x' else (sign*(W/2-0.09),0,H-0.35);size=(L,0.04,0.05) if axis=='x' else (0.04,L,0.05)
  box('redline','red',loc,size)
for a,s in(('x',1),('x',-1),('y',1),('y',-1)):wall(a,s)
# ceiling light panels: 3 rows x 4, plus a truss over the turntable with spot cans
for r in(-3.2,0,3.2):
  for c in(-4.5,-1.5,1.5,4.5):box('light','light',(c,r,H-0.03),(2.2,0.55,0.04))
for y in(-1.6,1.6):
  box('truss','truss',(0,y,H-1.0),(9,0.08,0.08));box('truss','truss',(0,y,H-1.4),(9,0.08,0.08))
  for x in [i*0.6-4.2 for i in range(15)]:box('truss','truss',(x,y,H-1.2),(0.03,0.03,0.4))
  for x in(-3,-1,1,3):box('can','truss',(x,y,H-1.55),(0.22,0.22,0.3));box('canlight','light',(x,y,H-1.71),(0.16,0.16,0.02))
# extra fill so the turntable is lit like the reference (soft area lights above, in front)
def area(loc,size,power,rot=(0,0,0)):
  L=bpy.data.lights.new('a','AREA');L.size=size;L.energy=power;o=bpy.data.objects.new('a',L);o.location=loc;o.rotation_euler=rot;sc.collection.objects.link(o)
area((0,0,H-0.2),4.0,900);area((0,4,3),3.0,300,(math.radians(60),0,math.radians(180)));area((4,-3,3),3.0,250,(math.radians(-60),0,math.radians(-50)))
# ---- join everything into one mesh, unwrap, bake ----
bpy.ops.object.select_all(action='DESELECT')
for o in objs:o.select_set(True)
bpy.context.view_layer.objects.active=objs[0];bpy.ops.object.join();room=bpy.context.active_object;room.name='garage'
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=0.004);bpy.ops.object.mode_set(mode='OBJECT')
RES=int(ARGS[2]) if len(ARGS)>2 else 2048
img=bpy.data.images.new('garage_bake',RES,RES)
for m in room.data.materials:
  t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=img;m.node_tree.nodes.active=t
sc.render.engine='CYCLES';sc.cycles.samples=SAMPLES;sc.cycles.use_denoising=True
try:   # Apple GPU (Metal) when available: ~10x faster bakes
  cp=bpy.context.preferences.addons['cycles'].preferences;cp.compute_device_type='METAL';cp.get_devices()
  for d in cp.devices:d.use=True
  sc.cycles.device='GPU' if any(d.type=='METAL' for d in cp.devices) else 'CPU';print('DEVICE',sc.cycles.device)
except Exception as e:sc.cycles.device='CPU';print('DEVICE CPU',e)
sc.render.bake.margin=6
bpy.ops.object.bake(type='COMBINED',pass_filter={'DIRECT','INDIRECT','DIFFUSE','GLOSSY','EMIT'},use_clear=True)
img.filepath_raw=os.path.join(OUT,'garage_bake.png');img.file_format='PNG';img.save()   # CPU-only Mac: 2048 @ 96 samples is clean enough
# export: one unlit-ready material with the baked map
for m in list(room.data.materials):pass
bake=bpy.data.materials.new('GarageBaked');bake.use_nodes=True;nt=bake.node_tree;bsdf=nt.nodes['Principled BSDF']
tx=nt.nodes.new('ShaderNodeTexImage');tx.image=img;nt.links.new(tx.outputs['Color'],bsdf.inputs['Base Color'])
room.data.materials.clear();room.data.materials.append(bake)
bpy.ops.object.select_all(action='DESELECT');room.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'garage.glb'),export_format='GLB',use_selection=True,export_yup=True,export_image_format='JPEG',export_jpeg_quality=90)
# ---- 360 panorama for reflections (original materials, camera at turntable height) ----
for m in M.values():pass
room.data.materials.clear()
for m in M.values():room.data.materials.append(m)
cam=bpy.data.cameras.new('pano');cam.type='PANO';cam.panorama_type='EQUIRECTANGULAR'
co=bpy.data.objects.new('pano',cam);co.location=(0,0,1.4);co.rotation_euler=(math.radians(90),0,math.radians(-90));sc.collection.objects.link(co);sc.camera=co
sc.render.resolution_x=2048;sc.render.resolution_y=1024;sc.cycles.samples=max(64,SAMPLES//2)
sc.view_settings.exposure=0.6
sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=90;sc.render.filepath=os.path.join(OUT,'garage_env.jpg')
bpy.ops.render.render(write_still=True)
print('GARAGE done',len(room.data.polygons))
