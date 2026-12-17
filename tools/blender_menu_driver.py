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
MATS=[M('Suit',(0.05,0.08,0.2),0.75),M('Helmet',(0.05,0.5,0.6),0.25,0.1),M('Gloves',(0.02,0.03,0.08),0.8),M('Boots',(0.02,0.03,0.08),0.5),
      M('Skin',(0.62,0.45,0.36),0.55),M('Cap',(0.02,0.03,0.09),0.7)]
for m in MATS:body.data.materials.append(m)
SUIT,HELM,GLOVE,BOOT,SKIN,CAP=range(6)
# ---- skeleton per pose (Blender: z up, front -Y). Joints measured from cross-sections/renders of each mesh; y is filled in
#      from the mesh (mean depth of the surface around the joint). Every vertex goes to its nearest bone (distance - radius). ----
if POSE=='podium':
  J=dict(pelvis=(0.0,0.02),chest=(0.0,0.42),neck=(-0.02,0.6),head=(-0.02,0.78),
    shR=(0.19,0.55),elR=(0.29,0.26),wrR=(0.31,-0.02),haR=(0.29,-0.22),shL=(-0.22,0.55),elL=(-0.32,0.26),wrL=(-0.33,-0.02),haL=(-0.32,-0.22),
    hiR=(0.06,-0.03),knR=(0.1,-0.45),anR=(0.14,-0.86),toR=(0.15,-1.0),hiL=(-0.1,-0.03),knL=(-0.15,-0.45),anL=(-0.17,-0.86),toL=(-0.18,-1.0))
else:
  J=dict(pelvis=(0.01,0.02),chest=(0.02,0.42),neck=(0.04,0.6),head=(0.045,0.74),
    shR=(0.22,0.55),elR=(0.335,0.25),wrR=(0.35,0.0),haR=(0.32,-0.2),shL=(-0.22,0.55),elL=(-0.4,0.28),wrL=(-0.37,0.07),haL=(-0.26,0.03),
    hiR=(0.1,-0.03),knR=(0.17,-0.45),anR=(0.22,-0.86),toR=(0.23,-1.0),hiL=(-0.09,-0.03),knL=(-0.12,-0.45),anL=(-0.11,-0.86),toL=(-0.12,-1.0))
V=[v.co.copy() for v in body.data.vertices]
def depth(x,z):
  ys=[p.y for p in V if abs(p.x-x)<0.05 and abs(p.z-z)<0.03];return (min(ys)+max(ys))/2 if ys else 0.0
P={k:Vector((x,depth(x,z),z)) for k,(x,z) in J.items()}
BONES=[('spine','pelvis','chest',0.15),('spine2','chest','neck',0.14),('neck','neck','head',0.06),('head','head','head',0.12),
  ('uaR','shR','elR',0.06),('faR','elR','wrR',0.05),('hR','wrR','haR',0.045),('uaL','shL','elL',0.06),('faL','elL','wrL',0.05),('hL','wrL','haL',0.045),
  ('thR','hiR','knR',0.085),('shinR','knR','anR',0.06),('ftR','anR','toR',0.05),('thL','hiL','knL',0.085),('shinL','knL','anL',0.06),('ftL','anL','toL',0.05)]
# torso panels follow the surface direction of a heavily smoothed copy (broad shape, no wrinkles)
tmp=body.copy();tmp.data=body.data.copy();sc.collection.objects.link(tmp);smo=tmp.modifiers.new('sm','SMOOTH');smo.factor=1.0;smo.iterations=50
dg=bpy.context.evaluated_depsgraph_get();SNV=[v.normal.copy() for v in tmp.evaluated_get(dg).data.vertices];bpy.data.objects.remove(tmp,do_unlink=True)
bm=bmesh.new();bm.from_mesh(body.data);bm.faces.ensure_lookup_table();bm.verts.ensure_lookup_table()
HC=None;HR=0.0
if POSE!='podium':   # held helmet: sphere fitted to the surface inside its box
  hv=[f.calc_center_median() for f in bm.faces if -0.36<f.calc_center_median().x<-0.04 and 0.03<f.calc_center_median().z<0.38]
  hx=(min(v.x for v in hv)+max(v.x for v in hv))/2;hz=(min(v.z for v in hv)+max(v.z for v in hv))/2;HR=(max(v.x for v in hv)-min(v.x for v in hv))/2
  HC=Vector((hx,min(v.y for v in hv)+HR,hz))
else:                # worn helmet: around the head
  hv=[v.co for v in bm.verts if v.co.z>0.64];HR=(max(v.x for v in hv)-min(v.x for v in hv))/2
  HC=Vector(((max(v.x for v in hv)+min(v.x for v in hv))/2,(max(v.y for v in hv)+min(v.y for v in hv))/2,max(v.z for v in hv)-HR))
print('HELMET',HC,HR)
def seg(p,a,b):
  ab=b-a;t=0.0 if ab.length_squared<1e-9 else max(0.0,min(1.0,(p-a).dot(ab)/ab.length_squared));q=a+ab*t;return (p-q).length,q,ab
part=[None]*len(bm.verts);near=[None]*len(bm.verts)
for v in bm.verts:
  best=(1e9,None,None)
  for name,a,b,r in BONES:
    d,q,ab=seg(v.co,P[a],P[b]);d-=r
    if d<best[0]:best=(d,name,(q,ab))
  if POSE!='podium':
    d=(v.co-HC).length-HR
    out=(v.co-HC).normalized().dot(SNV[v.index]) if (v.co-HC).length>1e-6 else 0
    if d<0.035 and d<best[0]+0.03 and out>0.35 and v.co.x<HC.x+HR*0.95 and not best[1].startswith('h'):best=(d,'helmet',None)   # shell facing outward; hands win
  part[v.index]=best[1];near[v.index]=best[2]
# ---- materials per face from its vertices' parts ----
def fpart(f):
  cnt={}
  for v in f.verts:cnt[part[v.index]]=cnt.get(part[v.index],0)+1
  return max(cnt,key=cnt.get)
NECK_TOP=0.655 if POSE!='podium' else 0.0
for f in bm.faces:
  p=fpart(f);c=f.calc_center_median()
  if p in('hR','hL'):k=GLOVE
  elif p in('ftR','ftL') or c.z<-0.85:k=BOOT
  elif p=='helmet':k=HELM
  elif p=='head':k=HELM if POSE=='podium' else (CAP if c.z>0.81 else SKIN)
  elif p=='neck':k=HELM if (POSE=='podium' and c.z>0.622) else (SKIN if (POSE!='podium' and c.z>NECK_TOP) else SUIT)
  else:k=SUIT
  f.material_index=k
for it in range(3):   # tidy part borders
  new={}
  for f in bm.faces:
    cnt={}
    for e in f.edges:
      for g in e.link_faces:cnt[g.material_index]=cnt.get(g.material_index,0)+1
    new[f]=max(cnt,key=cnt.get)
  for f,k in new.items():f.material_index=k
# ---- livery coordinate R (suit): 0 base .. 0.66+ panel, a thin band just below = piping.
#      torso: both sides (angle around the spine); legs and arms: their outer side; belt + collar: full panel ----
X=Vector((1,0,0))
def radial(p,q,ab):
  r=p-q
  if ab.length_squared>1e-9:a=ab.normalized();r=r-a*r.dot(a)
  return r.normalized() if r.length>1e-6 else r
R=[0.0]*len(bm.verts)
for v in bm.verts:
  p=part[v.index];nb=near[v.index];co=v.co
  if nb is None or p in('head','helmet','hR','hL','ftR','ftL'):continue
  rd=radial(co,*nb)
  if p in('spine','spine2'):s=abs(SNV[v.index].x);lo=0.62    # torso: side panels where the (smoothed) surface faces sideways
  elif p.startswith(('th','shin')):s=max(0.0,rd.x if p.endswith('R') else -rd.x);lo=0.42   # legs: wide outer panel
  elif p.endswith('R'):s=max(0.0,rd.x);lo=0.6            # arms: outer stripe
  elif p.endswith('L'):s=max(0.0,-rd.x);lo=0.6
  else:s=0.0;lo=1.0
  r=max(0.0,min(1.0,0.68+(s-lo)*2.2)) if s>lo-0.05 else 0.0   # 0.68 at the panel edge; piping just outside it
  if p in('spine','spine2') and 0.112<co.z<0.152:r=1.0                 # belt
  nd=Vector((co.x-P['neck'].x,co.y-P['neck'].y)).length                   # collar: a ring round the neck only
  if p in('neck','spine2') and POSE!='podium' and 0.595<co.z<=NECK_TOP+0.002 and nd<0.115:r=1.0
  if p in('neck','spine2') and POSE=='podium' and 0.585<co.z<0.625 and nd<0.115:r=1.0
  R[v.index]=r
for it in range(3):                                   # light smoothing of the coordinate
  nxt=R[:]
  for v in bm.verts:
    nb=[e.other_vert(v).index for e in v.link_edges]
    if nb:nxt[v.index]=0.6*R[v.index]+0.4*sum(R[j] for j in nb)/len(nb)
  R=nxt
PARTS=part
bm.to_mesh(body.data);bm.free()
me=body.data
attr=me.color_attributes.new('livery','FLOAT_COLOR','POINT')
for v in me.vertices:
  d=(v.co-HC)/HR
  attr.data[v.index].color=(R[v.index],max(0.0,min(1.0,-d.y)),max(0.0,min(1.0,0.5+0.5*d.z)),1.0)
ao=me.color_attributes.new('ao','FLOAT_COLOR','POINT');me.color_attributes.active_color=ao
sc.render.engine='CYCLES';sc.cycles.samples=96;sc.cycles.device='CPU'
sel(body);bpy.ops.object.bake(type='AO',target='VERTEX_COLORS')
for i,v in enumerate(ao.data):
  c=attr.data[i].color;attr.data[i].color=(c[0],c[1],c[2],0.35+0.65*v.color[0])
me.color_attributes.remove(ao);me.color_attributes.active_color=me.color_attributes['livery']
me.color_attributes.render_color_index=me.color_attributes.active_color_index
# shrink-wrap targets per region, so chest text can't land on an arm in front of it
def region_copy(name,keep):
  o=body.copy();o.data=body.data.copy();o.name=name;sc.collection.objects.link(o)
  b2=bmesh.new();b2.from_mesh(o.data);b2.verts.ensure_lookup_table()
  bmesh.ops.delete(b2,geom=[v for v in b2.verts if not keep(PARTS[v.index])],context='VERTS');b2.to_mesh(o.data);b2.free();return o
TORSO=region_copy('t_torso',lambda p:p in('spine','spine2','neck'))
ARMS=region_copy('t_arms',lambda p:p in('uaR','faR','uaL','faL'))
LEGS=region_copy('t_legs',lambda p:p in('thR','thL','shinR','shinL'))
HEADT=region_copy('t_head',lambda p:p in('head','helmet','neck'))
print('BODY TRIS',len(me.polygons)*2)
# ---- decals: KiraVault image + text sponsors, projected onto the body ----
def place(o,center,normal,offset,spin=0,target=None):
  n=Vector(normal).normalized();q=n.to_track_quat('Z','Y' if abs(n.z)<0.9 else 'X')
  o.rotation_mode='QUATERNION';o.rotation_quaternion=q@Quaternion((0,0,1),spin)
  o.location=Vector(center)+n*0.35
  sel(o);sw=o.modifiers.new('sw','SHRINKWRAP');sw.target=target or body;sw.wrap_method='PROJECT';sw.use_project_z=True
  sw.use_negative_direction=True;sw.use_positive_direction=True;sw.offset=offset;sw.project_limit=0.6
  bpy.ops.object.modifier_apply(modifier='sw');return o
FONT={}
def font(f):
  if f not in FONT:FONT[f]=bpy.data.fonts.load(FONTS+f)
  return FONT[f]
TXT=M('SponsorText',(0.95,0.95,0.95),0.5);ACC=M('SponsorAccent',(0.05,0.6,0.65),0.5)
parts=[]
def text(body_,f,size,center,normal,mat=TXT,spin=0,offset=0.004,space=1.0,target=None):
  cu=bpy.data.curves.new('t','FONT');cu.body=body_;cu.font=font(f);cu.size=size;cu.align_x='CENTER';cu.align_y='CENTER';cu.space_character=space;cu.resolution_u=2
  o=bpy.data.objects.new('txt_'+body_[:8],cu);sc.collection.objects.link(o);sel(o);bpy.ops.object.convert(target='MESH')
  o=bpy.context.active_object;bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
  bpy.ops.mesh.quads_convert_to_tris(quad_method='BEAUTY',ngon_method='BEAUTY');bpy.ops.object.mode_set(mode='OBJECT')
  o.data.materials.clear();o.data.materials.append(mat);place(o,center,normal,offset,spin,target);parts.append(o);return o
kvimg=bpy.data.images.load(SP+'/kiravault.png');kvimg.pack()
KV=bpy.data.materials.new('Sponsor_kv');KV.use_nodes=True;nt=KV.node_tree;b=nt.nodes['Principled BSDF']
tx=nt.nodes.new('ShaderNodeTexImage');tx.image=kvimg;nt.links.new(tx.outputs['Color'],b.inputs['Base Color']);nt.links.new(tx.outputs['Alpha'],b.inputs['Alpha']);b.inputs['Roughness'].default_value=0.5
TEAM=M('TeamLogo',(1,1,1),0.5)   # the game puts the driver's team logo (assets/ui/teams/<id>.jpg) on this material
def logo(size,center,normal,offset=0.004,mat=None,aspect=1.0,name='kv',target=None):
  bpy.ops.mesh.primitive_grid_add(x_subdivisions=10,y_subdivisions=6,size=size);o=bpy.context.active_object;o.name=name;o.scale.y=1/aspect;bpy.ops.object.transform_apply(scale=True)
  o.data.materials.append(mat or KV);place(o,center,normal,offset,0,target);parts.append(o);return o
F=(0,-1,0);B=(0,1,0)
# Sponsor layout after a real race suit (both poses): team badge upper right chest, La' Mara upper left, MINDSTRIKE / KIRAVAULT
# across the chest, SHANIX on the belt, MINDSTRIKE down both sleeves, KIRAVAULT down the outer thigh, Shanix Boutique on the
# thigh front, KIRAVAULT + badge + La' Mara on the back, team badge across the shoulders, KiraVault on the cap / helmet.
ch=P['chest'];cx=ch.x
text("La' Mara",'Brush Script.ttf',0.045,(cx-0.1,0,0.5),F,target=TORSO)
text('IMAGE | MOTION','DIN Alternate Bold.ttf',0.014,(cx-0.1,0,0.468),F,mat=ACC,target=TORSO)
logo(0.1,(cx+0.1,0,0.495),F,mat=TEAM,aspect=320/116,name='team_logo',target=TORSO)
text('MINDSTRIKE','Impact.ttf',0.062,(cx,0,0.39),F,space=1.05,target=TORSO)
text('KIRAVAULT','DIN Condensed Bold.ttf',0.04,(cx,0,0.326),F,mat=ACC,space=1.3,target=TORSO)
text('SHANIX','Bodoni 72 Smallcaps Book.ttf',0.026,(cx,0,0.132),F,space=1.3,target=TORSO)
logo(0.13,(cx,0,0.55),B,mat=TEAM,aspect=320/116,name='team_logo_back',offset=0.005,target=TORSO)
text('KIRAVAULT','DIN Condensed Bold.ttf',0.065,(cx,0,0.44),B,space=1.2,target=TORSO)
logo(0.09,(cx,0,0.32),B,target=TORSO)
text("La' Mara",'Brush Script.ttf',0.065,(cx,0,0.19),B,target=TORSO)
for s_,sh,el in((1,'shR','elR'),(-1,'shL','elL')):
  m=(P[sh]+P[el])/2
  if POSE=='podium' or s_>0:text('MINDSTRIKE','Impact.ttf',0.024,(m.x+0.05*s_,0,m.z),(s_,-0.15,0),spin=math.pi/2*s_,target=ARMS)
for s_,hi,kn in((1,'hiR','knR'),(-1,'hiL','knL')):
  m=P[hi]*0.45+P[kn]*0.55
  text('KIRAVAULT','DIN Condensed Bold.ttf',0.032,(m.x+0.035*s_,0,m.z),(0.45*s_,-0.9,0),spin=math.pi/2*s_,space=1.2,target=LEGS)
th=P['hiR']*0.7+P['knR']*0.3
text('Shanix Boutique','Brush Script.ttf',0.032,(th.x,0,th.z),F,offset=0.006,target=LEGS)
if POSE=='podium':
  logo(0.06,(HC.x,0,HC.z+HR*0.75),(0,-0.55,0.85),offset=0.003,target=HEADT)
  for s_ in(1,-1):text('KIRAVAULT','DIN Condensed Bold.ttf',0.026,(HC.x+HR*0.95*s_,0,HC.z+0.02),(s_,0,0),mat=ACC,offset=0.003,target=HEADT)
else:
  logo(0.045,(P['head'].x,0,0.86),(0,-1,0.15),offset=0.003,target=HEADT)                          # cap
  logo(0.05,(HC.x,0,HC.z+HR*0.75),(0,-0.6,0.8),offset=0.003,target=HEADT)                        # held helmet
  text('KIRAVAULT','DIN Condensed Bold.ttf',0.022,(HC.x,0,HC.z+HR*0.55),F,mat=ACC,offset=0.003,target=HEADT)
for o in(TORSO,ARMS,LEGS,HEADT):bpy.data.objects.remove(o,do_unlink=True)
# ---- export ----
for o in sc.objects:o.select_set(False)
dg=bpy.context.evaluated_depsgraph_get();tris=0
for o in sc.objects:
  if o.type=='MESH':o.data.calc_loop_triangles();tris+=len(o.data.loop_triangles)
print('TRIS',tris,sorted(((len(o.data.loop_triangles),o.name) for o in sc.objects if o.type=='MESH'),reverse=True)[:4])
bpy.ops.export_scene.gltf(filepath=DST,export_format='GLB',export_yup=True,export_apply=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False)
# ---- review renders (Suit shows the livery coordinate: navy base, teal panel, orange piping - the reference colours) ----
sm_=bpy.data.materials['Suit'];nt=sm_.node_tree;bs=nt.nodes['Principled BSDF']
at=nt.nodes.new('ShaderNodeAttribute');at.attribute_name='livery';sp=nt.nodes.new('ShaderNodeSeparateColor');nt.links.new(at.outputs['Color'],sp.inputs['Color'])
cr=nt.nodes.new('ShaderNodeValToRGB');el=cr.color_ramp.elements;cr.color_ramp.interpolation='CONSTANT'
el[0].position=0.0;el[0].color=(0.02,0.03,0.09,1);el[1].position=0.68;el[1].color=(0.05,0.55,0.6,1)
e2=el.new(0.61);e2.color=(0.9,0.3,0.05,1)
nt.links.new(sp.outputs['Red'],cr.inputs['Fac']);nt.links.new(cr.outputs['Color'],bs.inputs['Base Color'])
sc.render.engine='BLENDER_EEVEE_NEXT';sc.render.resolution_x=600;sc.render.resolution_y=900
w=bpy.data.worlds.new('w');w.color=(0.55,0.55,0.58);sc.world=w
for e,r in((3,(0.9,0.2,0.4)),(1.5,(0.9,0.2,3.5))):
  L=bpy.data.lights.new('s','SUN');L.energy=e;lo=bpy.data.objects.new('s',L);lo.rotation_euler=r;sc.collection.objects.link(lo)
cam=bpy.data.cameras.new('c');cam.type='ORTHO';cam.ortho_scale=2.15;co=bpy.data.objects.new('c',cam);sc.collection.objects.link(co);sc.camera=co
for name,loc,sc_,cz in[('front',(0,-5,0),2.15,0),('back',(0,5,0),2.15,0),('chest',(0,-5,0.4),0.9,0.4),('side',(5,-1.2,0),2.15,0)]:
  cam.ortho_scale=sc_;co.location=loc;co.rotation_euler=(Vector((0,0,cz))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
  sc.render.filepath=f'{REN}_{name}.png';bpy.ops.render.render(write_still=True)
