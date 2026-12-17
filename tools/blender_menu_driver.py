"""Menu driver figure (driver selection screen), styled after the players' reference renders: slim photoscan body, team livery
(base / side panels / piping), helmet + visor, gloves, boots; KiraVault logo + text sponsors (MindStrike, La' Mara, Shanix, KiraVault).
Base: white_mesh.glb (the players' own image-to-3D of their reference driver).

Blender 4.5:  Blender -b --factory-startup --python tools/blender_menu_driver.py -- scene.gltf assets/sponsors out.glb render_prefix
Material names are read by src/ui/preview.js: Suit Helmet Gloves Boots Skin Cap SponsorText SponsorAccent Sponsor_kv.
Vertex colour 'livery' (COLOR_0): R side factor, G helmet front, B helmet height, A baked ambient occlusion.
"""
import bpy,bmesh,sys,math
from mathutils import Vector,Quaternion
ARGS=sys.argv[sys.argv.index('--')+1:];SRC,SP,DST,REN=ARGS[:4]
POSE=ARGS[4] if len(ARGS)>4 else 'menu'   # menu: cap + helmet under the arm (white_mesh.glb); podium: helmet on, arms down (white_mesh (1).glb)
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
# One material per part. The suit's panels/piping and the helmet's visor/stripe are drawn per pixel in the game (preview.js)
# from the per-vertex 'livery' attribute below, so their edges are smooth instead of following triangles.
MATS=[M('Suit',(0.05,0.08,0.2),0.75),M('Helmet',(0.05,0.5,0.6),0.25,0.1),M('Gloves',(0.02,0.03,0.08),0.8),M('Boots',(0.02,0.03,0.08),0.5),
      M('Skin',(0.62,0.45,0.36),0.55),M('Cap',(0.02,0.03,0.09),0.7)]
for m in MATS:body.data.materials.append(m)
SUIT,HELM,GLOVE,BOOT,SKIN,CAP=range(6)
bm=bmesh.new();bm.from_mesh(body.data);bm.faces.ensure_lookup_table();bm.verts.ensure_lookup_table()
# helmet under the arm: a sphere fitted to the front-most surface inside its box (x -0.36..-0.04, z 0.03..0.38)
if POSE=='podium':   # helmet worn: everything above the collar (z 0.63); centre/radius from its bounds
  hv=[f.calc_center_median() for f in bm.faces if f.calc_center_median().z>0.64]
  hx=(min(v.x for v in hv)+max(v.x for v in hv))/2;HR=(max(v.x for v in hv)-min(v.x for v in hv))/2;hz=max(v.z for v in hv)-HR
  hy=(min(v.y for v in hv)+max(v.y for v in hv))/2
else:
  hv=[f.calc_center_median() for f in bm.faces if -0.36<f.calc_center_median().x<-0.04 and 0.03<f.calc_center_median().z<0.38]
  hx=(min(v.x for v in hv)+max(v.x for v in hv))/2;hz=(min(v.z for v in hv)+max(v.z for v in hv))/2;HR=(max(v.x for v in hv)-min(v.x for v in hv))/2
  hy=min(v.y for v in hv)+HR
HC=Vector((hx,hy,hz));print('HELMET',HC,HR)
def in_helmet(c):return (c-HC).length<HR*1.04
for f in bm.faces:
  c=f.calc_center_median();ax=abs(c.x)
  if POSE=='podium':
    if c.z>0.625:k=HELM
    elif c.z<-0.84:k=BOOT
    elif ax>0.2 and -0.26<c.z<-0.03:k=GLOVE
    else:k=SUIT
    f.material_index=k;continue
  if c.z>0.81:k=CAP
  elif c.z>0.63 and ax<0.12:k=SKIN
  elif in_helmet(c):k=HELM
  elif c.z<-0.84:k=BOOT
  elif (c.x>0.26 and -0.24<c.z<0.05) or (-0.42<c.x<-0.2 and 0.0<c.z<0.2 and c.y<-0.02):k=GLOVE
  else:k=SUIT
  f.material_index=k
# tidy part borders (majority vote among neighbours)
for it in range(5):
  new={}
  for f in bm.faces:
    cnt={}
    for e in f.edges:
      for g in e.link_faces:cnt[g.material_index]=cnt.get(g.material_index,0)+1
    new[f]=max(cnt,key=cnt.get)
  for f,k in new.items():f.material_index=k
# ---- per-vertex livery attribute: R = side (0 front/back centre of the limb or torso cross-section -> 1 at its sides),
#      G = helmet 'front' (direction from helmet centre), B = helmet height in the band (0.5 = centre), A = ambient occlusion
suitv=set(v.index for f in bm.faces if f.material_index==SUIT for v in f.verts)
side=[0.0]*len(bm.verts);bins={}
for i in suitv:
  v=bm.verts[i].co;bins.setdefault(round(v.z/0.012),[]).append(i)
for key,ids in bins.items():
  ids.sort(key=lambda i:bm.verts[i].co.x);clusters=[[ids[0]]]
  for a,b in zip(ids,ids[1:]):
    (clusters[-1].append(b) if bm.verts[b].co.x-bm.verts[a].co.x<0.03 else clusters.append([b]))
  for cl in clusters:
    x0=bm.verts[cl[0]].co.x;x1=bm.verts[cl[-1]].co.x;w=max(x1-x0,1e-4)
    for i in cl:side[i]=abs(2*(bm.verts[i].co.x-x0)/w-1)
for it in range(6):                                            # soften bin-to-bin noise
  nxt=side[:]
  for i in suitv:
    nb=[e.other_vert(bm.verts[i]).index for e in bm.verts[i].link_edges];nb=[j for j in nb if j in suitv]
    if nb:nxt[i]=0.5*side[i]+0.5*sum(side[j] for j in nb)/len(nb)
  side=nxt
bm.to_mesh(body.data);bm.free()
me=body.data
attr=me.color_attributes.new('livery','FLOAT_COLOR','POINT')
for v in me.vertices:
  d=(v.co-HC)/HR
  attr.data[v.index].color=(side[v.index],max(0.0,min(1.0,-d.y)),max(0.0,min(1.0,0.5+0.5*d.z)),1.0)
# ---- ambient occlusion baked per vertex (Cycles) into A: gives the folds and the face real depth ----
ao=me.color_attributes.new('ao','FLOAT_COLOR','POINT');me.color_attributes.active_color=ao
sc.render.engine='CYCLES';sc.cycles.samples=96;sc.cycles.device='CPU'
sel(body);bpy.ops.object.bake(type='AO',target='VERTEX_COLORS')
for i,v in enumerate(ao.data):
  c=attr.data[i].color;attr.data[i].color=(c[0],c[1],c[2],0.35+0.65*v.color[0])
me.color_attributes.remove(ao);me.color_attributes.active_color=me.color_attributes['livery']
me.color_attributes.render_color_index=me.color_attributes.active_color_index
print('BODY TRIS',len(me.polygons)*2)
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
TEAM=M('TeamLogo',(1,1,1),0.5)   # the game puts the driver's team logo (assets/ui/teams/<id>.jpg) on this material
def logo(size,center,normal,offset=0.004,mat=None,aspect=1.0,name='kv'):
  bpy.ops.mesh.primitive_grid_add(x_subdivisions=10,y_subdivisions=6,size=size);o=bpy.context.active_object;o.name=name;o.scale.y=1/aspect;bpy.ops.object.transform_apply(scale=True)
  o.data.materials.append(mat or KV);place(o,center,normal,offset);parts.append(o);return o
F=(0,-1,0);B=(0,1,0)
if POSE=='podium':
  text("La' Mara",'Brush Script.ttf',0.05,(-0.095,0,0.5),F)
  text('IMAGE | MOTION','DIN Alternate Bold.ttf',0.016,(-0.095,0,0.463),F,mat=ACC)
  logo(0.11,(0.1,0,0.5),F,mat=TEAM,aspect=320/116,name='team_logo')
  logo(0.13,(0,0,0.56),B,mat=TEAM,aspect=320/116,name='team_logo_back',offset=0.005)
  text('MINDSTRIKE','Impact.ttf',0.07,(0,0,0.385),F,space=1.05)
  text('KIRAVAULT','DIN Condensed Bold.ttf',0.042,(0.0,0,0.318),F,mat=ACC,space=1.3)
  text('SHANIX','Bodoni 72 Smallcaps Book.ttf',0.03,(0.0,0,0.132),F,space=1.3)
  for s_ in(1,-1):text('MINDSTRIKE','Impact.ttf',0.026,(0.3*s_,0,0.42),(s_,-0.2,0),spin=math.pi/2*s_)
  text('Shanix Boutique','Brush Script.ttf',0.038,(0.11,0,-0.16),F,offset=0.006)
  text('KIRAVAULT','DIN Condensed Bold.ttf',0.04,(-0.13,0,-0.45),(-0.5,-0.85,0),spin=-math.pi/2,space=1.2)
  text('KIRAVAULT','DIN Condensed Bold.ttf',0.07,(0,0,0.46),B,space=1.2)
  logo(0.1,(0,0,0.33),B)
  text("La' Mara",'Brush Script.ttf',0.07,(0,0,0.18),B)
  logo(0.06,(0,0,0.92),(0,-0.55,0.85),offset=0.003)                                   # helmet crown
  for s_ in(1,-1):text('KIRAVAULT','DIN Condensed Bold.ttf',0.028,(HC.x+HR*0.95*s_,0,HC.z+0.02),(s_,0,0),mat=ACC,offset=0.003,spin=0)
else:
  # chest, like a real race suit: La' Mara (upper left), KiraVault badge (upper right), MINDSTRIKE / KIRAVAULT across the chest
  text("La' Mara",'Brush Script.ttf',0.05,(-0.095,0,0.505),F)
  text('IMAGE | MOTION','DIN Alternate Bold.ttf',0.016,(-0.095,0,0.468),F,mat=ACC)
  logo(0.11,(0.1,0,0.5),F,mat=TEAM,aspect=320/116,name='team_logo')                       # team badge, upper right chest
  logo(0.13,(0,0,0.56),B,mat=TEAM,aspect=320/116,name='team_logo_back',offset=0.005)  # and across the shoulders
  text('MINDSTRIKE','Impact.ttf',0.07,(0,0,0.385),F,space=1.05)
  text('KIRAVAULT','DIN Condensed Bold.ttf',0.042,(0.035,0,0.318),F,mat=ACC,space=1.3)
  text('SHANIX','Bodoni 72 Smallcaps Book.ttf',0.03,(0.06,0,0.132),F,space=1.3)        # belt
  text('MINDSTRIKE','Impact.ttf',0.026,(0.33,0,0.42),(1,-0.2,0),spin=math.pi/2)          # free arm sleeve
  text('Shanix Boutique','Brush Script.ttf',0.038,(0.11,0,-0.16),F,offset=0.006)                         # thigh
  text('KIRAVAULT','DIN Condensed Bold.ttf',0.04,(-0.13,0,-0.45),(-0.5,-0.85,0),spin=-math.pi/2,space=1.2)
  logo(0.05,(0,0,0.86),(0,-1,0.15),offset=0.003)                                          # cap
  # back
  text('KIRAVAULT','DIN Condensed Bold.ttf',0.07,(0,0,0.46),B,space=1.2)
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
bpy.ops.export_scene.gltf(filepath=DST,export_format='GLB',export_yup=True,export_apply=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False)
# ---- review renders ----
sc.render.engine='BLENDER_EEVEE_NEXT';sc.render.resolution_x=600;sc.render.resolution_y=900
w=bpy.data.worlds.new('w');w.color=(0.55,0.55,0.58);sc.world=w
for e,r in((3,(0.9,0.2,0.4)),(1.5,(0.9,0.2,3.5))):
  L=bpy.data.lights.new('s','SUN');L.energy=e;lo=bpy.data.objects.new('s',L);lo.rotation_euler=r;sc.collection.objects.link(lo)
cam=bpy.data.cameras.new('c');cam.type='ORTHO';cam.ortho_scale=2.15;co=bpy.data.objects.new('c',cam);sc.collection.objects.link(co);sc.camera=co
for name,loc,sc_,cz in[('front',(0,-5,0),2.15,0),('back',(0,5,0),2.15,0),('chest',(0,-5,0.4),0.9,0.4),('side',(5,-1.2,0),2.15,0)]:
  cam.ortho_scale=sc_;co.location=loc;co.rotation_euler=(Vector((0,0,cz))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
  sc.render.filepath=f'{REN}_{name}.png';bpy.ops.render.render(write_still=True)
