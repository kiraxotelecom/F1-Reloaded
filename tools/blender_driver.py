"""Refine 'Race Car Driver - Low Poly' (tomkart, CC BY 4.0): smooth + subdivide, greyscale tintable suit, sponsor decals.
Blender 4.5: Blender -b --factory-startup --python driver_build.py -- in.glb sponsors_dir out.glb render_prefix"""
import bpy,bmesh,sys,math,numpy as np
from mathutils import Vector
SRC,SP,DST,REN=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
sc=bpy.context.scene
meshes=[o for o in sc.objects if o.type=='MESH']
def mat(o):return o.data.materials[0].name if o.data.materials else ''
def sel(o):
  bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
# ---- geometry: weld, subdivide, smooth ----
LEVEL={'RT_DriverSuit':2,'RT_Helemt':2,'RT_HANS':1,'RT_Gloves':1,'RT_DRIVER_Face':1}
for o in meshes:
  sel(o);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=0.0005);bpy.ops.object.mode_set(mode='OBJECT')
  lv=LEVEL.get(mat(o),0)
  if lv:
    m=o.modifiers.new('sub','SUBSURF');m.levels=lv;m.render_levels=lv;m.boundary_smooth='PRESERVE_CORNERS';m.uv_smooth='PRESERVE_BOUNDARIES'
    bpy.ops.object.modifier_apply(modifier='sub')
  if mat(o) not in('RT_HELMET_Glass','RT_HELMET_Strip','RT_Helemt_trasparent'):
    bpy.ops.object.shade_smooth()
# ---- suit texture -> light greyscale (game multiplies it by the chosen suit colour) ----
for m in bpy.data.materials:
  if m.name!='RT_DriverSuit':continue
  for n in m.node_tree.nodes:
    if n.type=='TEX_IMAGE' and n.image:
      im=n.image;w,h=im.size;p=np.array(im.pixels[:],dtype=np.float32).reshape(-1,4)
      r,g,b=p[:,0],p[:,1],p[:,2];mx=np.maximum(np.maximum(r,g),b);mn=np.minimum(np.minimum(r,g),b);sat=mx-mn;L=0.3*r+0.59*g+0.11*b
      ref=np.percentile(mx[sat>0.25],95) if (sat>0.25).any() else 1
      vred=0.5+0.5*np.clip(mx/ref,0,1);t=np.clip((sat-0.1)/0.25,0,1);v=np.clip(t*vred+(1-t)*np.clip(L*1.05,0,1),0,1)
      p[:,0]=p[:,1]=p[:,2]=v;im.pixels[:]=p.ravel();im.update();im.pack()
# ---- sponsor decals: subdivided planes shrink-wrapped onto the suit/helmet ----
def load(name,round_=False):
  im=bpy.data.images.load(f'{SP}/{name}');im.colorspace_settings.name='sRGB'
  if round_:
    w,h=im.size;p=np.array(im.pixels[:],dtype=np.float32).reshape(h,w,4);yy,xx=np.mgrid[0:h,0:w]
    d=np.hypot((xx+0.5)/w-0.5,(yy+0.5)/h-0.5);p[:,:,3]=np.clip((0.49-d)*w/2,0,1)*np.maximum(p[:,:,3],0);im.pixels[:]=p.ravel();im.update()
  im.pack();return im
IM={'kv':load('kiravault.png'),'ms':load('mindstrike.png'),'sx':load('shanix.jpg',True),'lm':load('lamara.png')}
def dmat(key,bg=None):
  m=bpy.data.materials.new('Sponsor_'+key);m.use_nodes=True;nt=m.node_tree;bs=nt.nodes['Principled BSDF']
  tx=nt.nodes.new('ShaderNodeTexImage');tx.image=IM[key];tx.interpolation='Linear'
  nt.links.new(tx.outputs['Color'],bs.inputs['Base Color']);nt.links.new(tx.outputs['Alpha'],bs.inputs['Alpha'])
  bs.inputs['Roughness'].default_value=0.6;m.blend_method='BLEND' if hasattr(m,'blend_method') else None
  return m
def patchmat(rgb):
  m=bpy.data.materials.new('Sponsor_patch');m.use_nodes=True;m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(*rgb,1)
  m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=0.7;return m
target={}
for o in meshes:
  bb=[o.matrix_world@Vector(c) for c in o.bound_box];cz=sum(v.z for v in bb)/8;cx=sum(v.x for v in bb)/8
  target.setdefault(mat(o),[]).append((o,cx,cz,bb))
def find(m,x,z):return min(target[m],key=lambda t:(t[1]-x)**2+(t[2]-z)**2)[0]
def decal(name,material,tgt,center,normal,size,offset=0.012,up=(0,0,1),seg=14,nearest=False):
  bpy.ops.mesh.primitive_grid_add(x_subdivisions=seg,y_subdivisions=seg,size=1);p=bpy.context.active_object;p.name=name
  p.scale=(size[0],size[1],1);bpy.ops.object.transform_apply(scale=True)
  n=Vector(normal).normalized()
  # grid faces local +Z: point it along the outward normal with local +Y up (logo upright), place outside, project inward
  rot=n.to_track_quat('Z','Y' if abs(n.z)<0.9 else 'X');p.rotation_euler=rot.to_euler()
  p.location=Vector(center)+n*(0.05 if nearest else 0.8)
  sw=p.modifiers.new('sw','SHRINKWRAP');sw.target=tgt;sw.offset=offset
  if nearest:sw.wrap_method='NEAREST_SURFACEPOINT'
  else:sw.wrap_method='PROJECT';sw.use_project_z=True;sw.use_negative_direction=True;sw.use_positive_direction=True
  sel(p);bpy.ops.object.modifier_apply(modifier='sw');bpy.ops.object.shade_smooth()
  p.data.materials.append(material);return p
# rotation helper: grid plane UV has +Y up in local; for side planes make local Y = world Z
def side_rot(p,n):
  pass
kv=dmat('kv');ms=dmat('ms');sx=dmat('sx');lm=dmat('lm');navy=patchmat((0.02,0.06,0.18))
chest=find('RT_DriverSuit',0,1.2)
cz=[c for c in target['RT_DriverSuit'] if c[0]==chest][0]
DEC=[]
waist=find('RT_DriverSuit',0,0.67)
DEC.append(decal('d_chest_kv',kv,chest,(0,0,1.09),(0,-1,0),(0.34,0.34)))
DEC.append(decal('d_waist_sx',sx,waist,(0,0,0.62),(0,-1,0),(0.26,0.26)))
DEC.append(decal('d_back_patch',navy,chest,(0,0,1.02),(0,1,0),(0.52,0.34),offset=0.010,seg=10))
DEC.append(decal('d_back_lm',lm,chest,(0,0,1.02),(0,1,0),(0.56,0.56),offset=0.018))
helm=target['RT_Helemt'][0][0]
for s_ in(1,-1):
  arm=find('RT_DriverSuit',0.55*s_,0.9)
  DEC.append(decal(f'd_arm_ms{s_}',ms,arm,(0.58*s_,-0.16,0.92),(s_,0,0),(0.2,0.2)))
  leg=find('RT_DriverSuit',0.22*s_,-0.65)
  DEC.append(decal(f'd_leg_kv{s_}',kv,leg,(0.22*s_,0,-0.55),(0,-1,0),(0.22,0.22)))
  DEC.append(decal(f'd_helm_kv{s_}',kv,helm,(0.3*s_,-0.3,1.78),(s_,0,0),(0.17,0.17),offset=0.006,seg=10,nearest=True))
# side planes: make the logo upright (local Y -> world Z)
for p in DEC:
  pass
for o in sc.objects:o.select_set(False)
tris=sum(len(o.data.loop_triangles) if (o.data.calc_loop_triangles() or True) else 0 for o in sc.objects if o.type=='MESH')
print('TRIS',tris)
bpy.ops.export_scene.gltf(filepath=DST,export_format='GLB',export_yup=True,export_apply=True)
# ---- review renders ----
sc.render.engine='BLENDER_EEVEE_NEXT';sc.render.resolution_x=700;sc.render.resolution_y=900
w=bpy.data.worlds.new('w');w.color=(0.3,0.3,0.33);sc.world=w
for e,r in((3.5,(0.9,0.2,0.4)),(2,(0.9,0.2,3.5))):
  L=bpy.data.lights.new('s','SUN');L.energy=e;lo=bpy.data.objects.new('s',L);lo.rotation_euler=r;sc.collection.objects.link(lo)
cam=bpy.data.cameras.new('c');cam.type='ORTHO';cam.ortho_scale=4.6;co=bpy.data.objects.new('c',cam);sc.collection.objects.link(co);sc.camera=co
for name,loc in[('front',(1.2,-5,0)),('back',(-1,5,0)),('side',(5,-1.5,0))]:
  co.location=loc;co.rotation_euler=(Vector((0,0,0))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
  sc.render.filepath=f'{REN}_{name}.png';bpy.ops.render.render(write_still=True)
