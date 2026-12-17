"""Menu driver figure (driver selection screen), styled after the players' reference renders: slim photoscan body, team livery
(base / side panels / piping), helmet + visor, gloves, boots; KiraVault logo + text sponsors (MindStrike, La' Mara, Shanix, KiraVault).
Base: white_mesh.glb (the players' own image-to-3D of their reference driver).

Blender 4.5:  Blender -b --factory-startup --python tools/blender_menu_driver.py -- scene.gltf assets/sponsors out.glb render_prefix
Material names are read by src/ui/preview.js: SuitBase SuitPanel SuitPiping Helmet HelmetAccent Visor Gloves Boots SponsorText SponsorAccent Sponsor_kv Skin Cap
"""
import bpy,bmesh,sys,math
from mathutils import Vector,Quaternion
SRC,SP,DST,REN=sys.argv[sys.argv.index('--')+1:]
FONTS='/System/Library/Fonts/Supplemental/'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
sc=bpy.context.scene
def sel(o):
  bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
# ---- one mesh, ~30k tris, no texture ----
ms=[o for o in sc.objects if o.type=='MESH']
for o in ms:
  mw=o.matrix_world.copy();o.parent=None;o.matrix_world=mw
bpy.ops.object.select_all(action='DESELECT')
for o in ms:o.select_set(True)
bpy.context.view_layer.objects.active=ms[0];bpy.ops.object.join();body=bpy.context.active_object;body.name='driver'
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
for o in list(sc.objects):
  if o!=body:bpy.data.objects.remove(o,do_unlink=True)
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=0.0008);bpy.ops.object.mode_set(mode='OBJECT')
print('POLYS before',len(body.data.polygons))
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.delete_loose();bpy.ops.mesh.dissolve_degenerate();bpy.ops.object.mode_set(mode='OBJECT')
d=body.modifiers.new('dec','DECIMATE');d.decimate_type='COLLAPSE';d.ratio=min(1,20000/max(1,len(body.data.polygons)));d.use_collapse_triangulate=True
bpy.ops.object.modifier_apply(modifier='dec');print('POLYS after',len(body.data.polygons))
# one level of plain subdivision: finer faces = cleaner livery borders (the shape itself is unchanged)
sel(body);sd=body.modifiers.new('sd','SUBSURF');sd.subdivision_type='SIMPLE';sd.levels=1;bpy.ops.object.modifier_apply(modifier='sd')
bpy.ops.object.shade_smooth()
body.data.materials.clear()
def M(name,rgb,rough=0.6,metal=0.0):
  m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF']
  b.inputs['Base Color'].default_value=(*rgb,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;return m
# review colours = the reference suit (navy / teal / orange); the game re-tints per team
MATS=[M('SuitBase',(0.02,0.03,0.09),0.75),M('SuitPanel',(0.05,0.55,0.6),0.7),M('SuitPiping',(0.9,0.3,0.05),0.6),
      M('Helmet',(0.05,0.5,0.6),0.25,0.1),M('HelmetAccent',(0.9,0.3,0.05),0.25,0.1),M('Visor',(0.01,0.01,0.012),0.05,0.6),
      M('Gloves',(0.02,0.03,0.08),0.8),M('Boots',(0.02,0.03,0.08),0.5),M('Skin',(0.62,0.45,0.36),0.6),M('Cap',(0.02,0.03,0.09),0.7)]
for m in MATS:body.data.materials.append(m)
BASE,PANEL,PIPE,HELM,HACC,VISOR,GLOVE,BOOT,SKIN,CAP=range(10)
# ---- livery regions (z up, front -Y, height ~1.96 = 1.8 m); landmarks measured from front/side renders of white_mesh.glb ----
# normals from a heavily smoothed copy (same topology) so panels follow the body's broad shape, not surface noise
tmp=body.copy();tmp.data=body.data.copy();sc.collection.objects.link(tmp);sm=tmp.modifiers.new('sm','SMOOTH');sm.factor=1.0;sm.iterations=60
dg=bpy.context.evaluated_depsgraph_get();ev=tmp.evaluated_get(dg).data;SN=[p.normal.copy() for p in ev.polygons]
bpy.data.objects.remove(tmp,do_unlink=True)
bm=bmesh.new();bm.from_mesh(body.data);bm.faces.ensure_lookup_table()
# helmet under the arm: a sphere fitted to the front-most surface inside its box (x -0.36..-0.04, z 0.03..0.38)
hv=[f.calc_center_median() for f in bm.faces if -0.36<f.calc_center_median().x<-0.04 and 0.03<f.calc_center_median().z<0.38]
hx=(min(v.x for v in hv)+max(v.x for v in hv))/2;hz=(min(v.z for v in hv)+max(v.z for v in hv))/2;HR=(max(v.x for v in hv)-min(v.x for v in hv))/2
hy=min(v.y for v in hv)+HR;HC=Vector((hx,hy,hz));print('HELMET',HC,HR)
def in_helmet(c):return (c-HC).length<HR*1.04
for f in bm.faces:
  c=f.calc_center_median();n=SN[f.index];ax=abs(c.x);side=abs(n.x)
  if c.z>0.81:k=CAP
  elif c.z>0.63 and ax<0.12:k=SKIN if (c.z>0.66 or n.y<-0.2) else PANEL
  elif in_helmet(c):
    k=HELM
    if n.y<-0.3 and 0.165<c.z<0.25:k=VISOR
    elif 0.25<c.z<0.27 or 0.14<c.z<0.165:k=HACC
  elif c.z<-0.84:k=BOOT
  elif (c.x>0.26 and -0.24<c.z<0.05) or (-0.42<c.x<-0.2 and 0.0<c.z<0.2 and c.y<-0.02):k=GLOVE
  elif c.z>0.585 and ax<0.11:k=PANEL                           # collar
  else:
    k=BASE;arm=(ax>0.2 and c.z>0.0)
    if not arm and c.z<0.56:
      if side>0.66:k=PANEL
    if arm and side>0.75 and c.z>0.35:k=PANEL                   # shoulder/upper-arm side panel
    if 0.112<c.z<0.152 and ax<0.2 and n.y<-0.3:k=PANEL         # belt
  f.material_index=k
# clean the suit panel edges: majority vote among edge neighbours, then piping = panel faces that touch the base
SUIT={BASE,PANEL}
for it in range(6):
  new={}
  for f in bm.faces:
    if f.material_index not in SUIT:continue
    cnt={}
    for e in f.edges:
      for g in e.link_faces:
        if g.material_index in SUIT:cnt[g.material_index]=cnt.get(g.material_index,0)+1
    new[f]=max(cnt,key=cnt.get) if cnt else f.material_index
  for f,k in new.items():f.material_index=k
pipe=[f for f in bm.faces if f.material_index==PANEL and f.calc_center_median().z<0.56 and any(g.material_index==BASE for e in f.edges for g in e.link_faces)]
for f in pipe:f.material_index=PIPE
bm.to_mesh(body.data);bm.free()
# back down from the subdivided count, keeping livery borders (collapse inside each colour region only)
sel(body);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='DESELECT')
dec=body.modifiers.new('dec2','DECIMATE');dec.decimate_type='DISSOLVE';dec.angle_limit=math.radians(2.5);dec.delimit={'MATERIAL','SEAM','SHARP'}
bpy.ops.object.mode_set(mode='OBJECT');bpy.ops.object.modifier_apply(modifier='dec2')
tri=body.modifiers.new('tri','TRIANGULATE');bpy.ops.object.modifier_apply(modifier='tri');print('BODY TRIS',len(body.data.polygons))
# ---- decals: KiraVault image + text sponsors, projected onto the body ----
def place(o,center,normal,offset,spin=0):
  n=Vector(normal).normalized();q=n.to_track_quat('Z','Y' if abs(n.z)<0.9 else 'X')
  o.rotation_mode='QUATERNION';o.rotation_quaternion=q@Quaternion((0,0,1),spin)
  o.location=Vector(center)+n*0.35
  sel(o);sw=o.modifiers.new('sw','SHRINKWRAP');sw.target=body;sw.wrap_method='PROJECT';sw.use_project_z=True
  sw.use_negative_direction=True;sw.use_positive_direction=True;sw.offset=offset;sw.project_limit=0.6
  bpy.ops.object.modifier_apply(modifier='sw');return o
FONT={}
def font(f):
  if f not in FONT:FONT[f]=bpy.data.fonts.load(FONTS+f)
  return FONT[f]
TXT=M('SponsorText',(0.95,0.95,0.95),0.5);ACC=M('SponsorAccent',(0.05,0.6,0.65),0.5)
parts=[]
def text(body_,f,size,center,normal,mat=TXT,spin=0,offset=0.004,space=1.0):
  cu=bpy.data.curves.new('t','FONT');cu.body=body_;cu.font=font(f);cu.size=size;cu.align_x='CENTER';cu.align_y='CENTER';cu.space_character=space;cu.resolution_u=2
  o=bpy.data.objects.new('txt_'+body_[:8],cu);sc.collection.objects.link(o);sel(o);bpy.ops.object.convert(target='MESH')
  o=bpy.context.active_object;bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
  bpy.ops.mesh.quads_convert_to_tris(quad_method='BEAUTY',ngon_method='BEAUTY');bpy.ops.object.mode_set(mode='OBJECT')
  o.data.materials.clear();o.data.materials.append(mat);place(o,center,normal,offset,spin);parts.append(o);return o
kvimg=bpy.data.images.load(SP+'/kiravault.png');kvimg.pack()
KV=bpy.data.materials.new('Sponsor_kv');KV.use_nodes=True;nt=KV.node_tree;b=nt.nodes['Principled BSDF']
tx=nt.nodes.new('ShaderNodeTexImage');tx.image=kvimg;nt.links.new(tx.outputs['Color'],b.inputs['Base Color']);nt.links.new(tx.outputs['Alpha'],b.inputs['Alpha']);b.inputs['Roughness'].default_value=0.5
def logo(size,center,normal,offset=0.004):
  bpy.ops.mesh.primitive_grid_add(x_subdivisions=8,y_subdivisions=8,size=size);o=bpy.context.active_object;o.name='kv'
  o.data.materials.append(KV);place(o,center,normal,offset);parts.append(o);return o
F=(0,-1,0);B=(0,1,0)
# chest, like a real race suit: La' Mara (upper left), KiraVault badge (upper right), MINDSTRIKE / KIRAVAULT across the chest
text("La' Mara",'Brush Script.ttf',0.05,(-0.095,0,0.505),F)
text('IMAGE | MOTION','DIN Alternate Bold.ttf',0.016,(-0.095,0,0.468),F,mat=ACC)
logo(0.075,(0.1,0,0.5),F)
text('MINDSTRIKE','Impact.ttf',0.07,(0,0,0.385),F,space=1.05)
text('KIRAVAULT','DIN Condensed Bold.ttf',0.05,(0.0,0,0.315),F,mat=ACC,space=1.35)
text('SHANIX','Bodoni 72 Smallcaps Book.ttf',0.03,(0.06,0,0.132),F,space=1.3)        # belt
text('MINDSTRIKE','Impact.ttf',0.026,(0.33,0,0.42),(1,-0.2,0),spin=math.pi/2)          # free arm sleeve
text('Shanix Boutique','Brush Script.ttf',0.045,(0.1,0,-0.2),F)                         # thigh
text('KIRAVAULT','DIN Condensed Bold.ttf',0.04,(-0.13,0,-0.45),(-0.5,-0.85,0),spin=-math.pi/2,space=1.2)
logo(0.05,(0,0,0.86),(0,-1,0.15),offset=0.003)                                          # cap
# back
text('KIRAVAULT','DIN Condensed Bold.ttf',0.08,(0,0,0.47),B,space=1.2)
logo(0.1,(0,0,0.33),B)
text("La' Mara",'Brush Script.ttf',0.07,(0,0,0.18),B)
# helmet under the arm
logo(0.05,(-0.2,0,0.33),(0,-0.6,0.8),offset=0.003)
text('KIRAVAULT','DIN Condensed Bold.ttf',0.022,(-0.2,0,0.295),F,mat=ACC,offset=0.003)
# ---- export ----
for o in sc.objects:o.select_set(False)
dg=bpy.context.evaluated_depsgraph_get();tris=0
for o in sc.objects:
  if o.type=='MESH':o.data.calc_loop_triangles();tris+=len(o.data.loop_triangles)
print('TRIS',tris,sorted(((len(o.data.loop_triangles),o.name) for o in sc.objects if o.type=='MESH'),reverse=True)[:4])
bpy.ops.export_scene.gltf(filepath=DST,export_format='GLB',export_yup=True,export_apply=True)
# ---- review renders ----
sc.render.engine='BLENDER_EEVEE_NEXT';sc.render.resolution_x=600;sc.render.resolution_y=900
w=bpy.data.worlds.new('w');w.color=(0.55,0.55,0.58);sc.world=w
for e,r in((3,(0.9,0.2,0.4)),(1.5,(0.9,0.2,3.5))):
  L=bpy.data.lights.new('s','SUN');L.energy=e;lo=bpy.data.objects.new('s',L);lo.rotation_euler=r;sc.collection.objects.link(lo)
cam=bpy.data.cameras.new('c');cam.type='ORTHO';cam.ortho_scale=2.15;co=bpy.data.objects.new('c',cam);sc.collection.objects.link(co);sc.camera=co
for name,loc,sc_,cz in[('front',(0,-5,0),2.15,0),('back',(0,5,0),2.15,0),('chest',(0,-5,0.4),0.9,0.4),('side',(5,-1.2,0),2.15,0)]:
  cam.ortho_scale=sc_;co.location=loc;co.rotation_euler=(Vector((0,0,cz))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
  sc.render.filepath=f'{REN}_{name}.png';bpy.ops.render.render(write_still=True)
