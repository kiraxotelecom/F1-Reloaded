"""In-car driver for the player's car: "Race Car Driver" by tomkart (CC BY 4.0), a seated driver with hands forward.
Splits it into named materials (Suit, Gloves, Helmet, Visor) and fits it to the game's cockpit: helmet centre at
car (-0.13, 0.93, 0) and the hands at the wheel grips (0.43, 0.63, +-0.125) - the same spots cars.js addDriver used.
Output is car-local: +X nose, +Z up in Blender (= three.js +x forward, +y up).

Blender 4.5:  Blender -b --factory-startup --python tools/blender_incar_driver.py -- race_car_driver.glb out.glb render_prefix
"""
import bpy,bmesh,sys,math
from mathutils import Vector,Matrix
SRC,DST,REN=sys.argv[sys.argv.index('--')+1:]
HELMET=Vector((-0.13,0,0.93));GRIPS=Vector((0.43,0,0.63));HELMET_R=0.145
SHIFT=-0.09   # the model's arms are longer than the old helmet->grip span: seat it 9 cm further back, then aim the arms at the grips
HELMET=HELMET+Vector((SHIFT,0,0))
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=SRC)
sc=bpy.context.scene;ms=[o for o in sc.objects if o.type=='MESH']
for o in ms:mw=o.matrix_world.copy();o.parent=None;o.matrix_world=mw
for o in list(sc.objects):
  if o.type!='MESH':bpy.data.objects.remove(o,do_unlink=True)
bpy.ops.object.select_all(action='DESELECT')
for o in ms:o.select_set(True)
bpy.context.view_layer.objects.active=ms[0]
if len(ms)>1:bpy.ops.object.join()
body=bpy.context.active_object;body.name='driver';bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
# model faces -Y with X across: turn it to face +X
body.data.transform(Matrix.Rotation(math.radians(90),4,'Z'));body.data.update()
V=[v.co.copy() for v in body.data.vertices];zmax=max(v.z for v in V)
top=[v for v in V if v.z>zmax-0.22];hc=sum(top,Vector())/len(top)
hr=max((v-hc).length for v in top)*0.55
hc.z=zmax-hr                                                    # helmet centre: one radius below the top
ymid=sum(v.y for v in V)/len(V)
# hands: the most forward points of the arms (above the legs, below the helmet)
arm=[v for v in V if hc.z-0.75*hr*3<v.z<hc.z-hr*1.2]
fx=max(v.x for v in arm);hand=[v for v in arm if v.x>fx-0.12];hm=sum(hand,Vector())/len(hand);hm.y=ymid
print('MODEL helmet',hc,'r',hr,'hands',hm)
# fit: scale by helmet size, pitch so helmet->hands matches the car's helmet->grips direction, then translate
k=HELMET_R/hr
a0=math.atan2((hm-hc).z,(hm-hc).x);a1=math.atan2((GRIPS-HELMET).z,(GRIPS-HELMET).x)
M=Matrix.Translation(HELMET)@Matrix.Rotation(a0-a1,4,'Y')@Matrix.Scale(k,4)@Matrix.Translation(Vector((-hc.x,-ymid,-hc.z)))
body.data.transform(M);body.data.update()
hc2=M@Vector((hc.x,ymid,hc.z));hm2=M@hm;print('FIT helmet',hc2,'hands',hm2,'grips',GRIPS)
# materials by region
def mat(n,rgb,r=0.6,m=0.0):
  x=bpy.data.materials.new(n);x.use_nodes=True;b=x.node_tree.nodes['Principled BSDF']
  b.inputs['Base Color'].default_value=(*rgb,1);b.inputs['Roughness'].default_value=r;b.inputs['Metallic'].default_value=m;return x
body.data.materials.clear()
for x in(mat('Suit',(0.05,0.5,0.55),0.75),mat('Gloves',(0.03,0.03,0.05),0.8),mat('Helmet',(0.9,0.85,0.1),0.3,0.1),mat('Visor',(0.01,0.01,0.015),0.05,0.6)):body.data.materials.append(x)
SUIT,GLOVE,HELM,VISOR=range(4)
bm=bmesh.new();bm.from_mesh(body.data)
for f in bm.faces:
  c=f.calc_center_median();n=f.normal;k_=SUIT
  # regions measured on the fitted model (side render): helmet z 0.61..1.07 incl. chin bar, visor slot ~z 0.93..1.0 facing forward,
  # gloves from the cuff (x ~0.385) to the fists
  x=c.x-SHIFT                                                  # region bounds were measured before the seat moved back
  if c.z>0.70 or (c.z>0.6 and 0.005<x<0.13):
    k_=VISOR if (n.x>0.3 and 0.925<c.z<1.0 and x>-0.07) else HELM
  elif x>0.385 and 0.48<c.z<0.7:k_=GLOVE
  f.material_index=k_
bm.to_mesh(body.data);bm.free()
bpy.ops.object.shade_smooth()
# forearms + gloves -> separate node 'hands' (the game snaps it to the car's steering wheel and turns it with the steering)
bm=bmesh.new();bm.from_mesh(body.data)
for f in bm.faces:
  c=f.calc_center_median();x=c.x-SHIFT
  f.select=0.17<x<0.62 and 0.4<c.z<0.72 and abs(c.y)<0.26
bm.to_mesh(body.data);bm.free()
bpy.context.view_layer.objects.active=body;body.select_set(True)
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.separate(type='SELECTED');bpy.ops.object.mode_set(mode='OBJECT')
hands=[o for o in sc.objects if o.type=='MESH' and o!=body][0];hands.name='hands';print('HANDS faces',len(hands.data.polygons))
body.data.calc_loop_triangles();print('TRIS',len(body.data.loop_triangles))
for o in sc.objects:o.select_set(False)
bpy.ops.export_scene.gltf(filepath=DST,export_format='GLB',export_yup=True,export_apply=True)
# review: side + front with markers at the cockpit targets
for p,r in((HELMET,HELMET_R),(GRIPS+Vector((0,0.125,0)),0.04),(GRIPS-Vector((0,0.125,0)),0.04)):
  bpy.ops.mesh.primitive_uv_sphere_add(radius=r if r<0.1 else 0.02,location=p)
sc.render.engine='BLENDER_EEVEE_NEXT';sc.render.resolution_x=600;sc.render.resolution_y=500
w=bpy.data.worlds.new('w');w.color=(0.5,0.5,0.52);sc.world=w
L=bpy.data.lights.new('s','SUN');L.energy=3;lo=bpy.data.objects.new('s',L);lo.rotation_euler=(0.7,0.2,0.5);sc.collection.objects.link(lo)
cam=bpy.data.cameras.new('c');cam.type='ORTHO';cam.ortho_scale=1.6;co=bpy.data.objects.new('c',cam);sc.collection.objects.link(co);sc.camera=co
for name,loc in(('side',(0.1,-4,0.6)),('front',(4,0,0.7))):
  co.location=loc;co.rotation_euler=(Vector((0.1,0,0.6))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
  sc.render.filepath=f'{REN}_{name}.png';bpy.ops.render.render(write_still=True)
