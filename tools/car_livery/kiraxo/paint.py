# Blender -b -P paint.py  — paints the Kiraxo livery on cadillac_hi.glb (game GLB is not modified)
import bpy,bmesh,os
from mathutils import Vector
K=os.path.dirname(os.path.abspath(__file__)); G=os.path.abspath(K+'/../../..')
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
bpy.ops.import_scene.gltf(filepath=G+'/assets/cars/cadillac_hi.glb'); bpy.context.view_layer.update()
cars=[o for o in sc.objects if o.type=='MESH']
for o in cars:
    bad={i for i,m in enumerate(o.data.materials) if m and (m.name.endswith('_decals') or 'number' in m.name)}
    if bad:
        bm=bmesh.new(); bm.from_mesh(o.data)
        bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index in bad],context='FACES')
        bm.to_mesh(o.data); bm.free()
def lin(h): return tuple(((int(h[i:i+2],16)/255)/1.055+.0521)**2.4 for i in (0,2,4))+(1,)
BLUE,DARK='0478dc','18043f'
def livery(group):
    m=bpy.data.materials.new('kx_'+group); m.use_nodes=True
    N=m.node_tree.nodes; L=m.node_tree.links.new
    p=next(n for n in N if n.type=='BSDF_PRINCIPLED')
    p.inputs['Roughness'].default_value=.2; p.inputs['Metallic'].default_value=.12
    geo=N.new('ShaderNodeNewGeometry'); pos=N.new('ShaderNodeSeparateXYZ'); nor=N.new('ShaderNodeSeparateXYZ')
    L(geo.outputs['Position'],pos.inputs[0]); L(geo.outputs['Normal'],nor.inputs[0])
    def M(op,a,b=None):
        n=N.new('ShaderNodeMath'); n.operation=op
        for i,v in enumerate((a,b)):
            if v is None: continue
            if isinstance(v,(int,float)): n.inputs[i].default_value=v
            else: L(v,n.inputs[i])
        return n.outputs[0]
    X,Y,Z=(pos.outputs[i] for i in range(3)); nx,ny,nz=(nor.outputs[i] for i in range(3))
    base=N.new('ShaderNodeRGB'); base.outputs[0].default_value=lin(BLUE if group=='body' else DARK); col=base.outputs[0]
    if group=='rear':   # KiraVault load-screen gradient: royal blue -> emerald
        f=M('ADD',M('ADD',M('MULTIPLY',X,.55),M('MULTIPLY',M('SUBTRACT',Z,.62),1.5)),M('MULTIPLY',M('SINE',M('MULTIPLY',Y,9)),.09))
        r=N.new('ShaderNodeValToRGB'); e=r.color_ramp.elements
        e[0].position,e[0].color=0,lin('050c45'); e[1].position,e[1].color=.34,lin('0a2fb4')
        for t,c in ((.55,'067ab8'),(.76,'18c86e')): x=e.new(t); x.color=lin(c)
        L(f,r.inputs[0]); col=r.outputs[0]
    def layer(name,u,v,mask,prev):
        t=N.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(f'{K}/tex/{name}'); t.extension='CLIP'
        c=N.new('ShaderNodeCombineXYZ'); L(u,c.inputs[0]); L(v,c.inputs[1]); L(c.outputs[0],t.inputs[0])
        mix=N.new('ShaderNodeMixRGB'); L(M('MULTIPLY',t.outputs['Alpha'],mask),mix.inputs[0]); L(prev,mix.inputs[1]); L(t.outputs['Color'],mix.inputs[2]); return mix.outputs[0]
    u=M('DIVIDE',M('ADD',Y,2.8),5.6); v=M('DIVIDE',Z,1.2)
    pre={'body':'side','trim':'side','front':'fw','rear':'rw'}[group]; th=.25 if group in ('body','trim') else .6
    col=layer(pre+'_r.png',u,v,M('GREATER_THAN',nx,th),col)
    col=layer(pre+'_l.png',M('SUBTRACT',1,u),v,M('LESS_THAN',nx,-th),col)
    if group=='front':   # logos only on the outer endplates
        outer=M('GREATER_THAN',M('ABSOLUTE',X),.5)
        col=base.outputs[0]
        col=layer('fw_r.png',u,v,M('MULTIPLY',M('GREATER_THAN',nx,.6),M('GREATER_THAN',X,.5)),col)
        col=layer('fw_l.png',M('SUBTRACT',1,u),v,M('MULTIPLY',M('LESS_THAN',nx,-.6),M('LESS_THAN',X,-.5)),col)
    if group=='body':
        col=layer('top.png',u,M('DIVIDE',M('SUBTRACT',1,X),2),M('GREATER_THAN',nz,.62),col)
    if group=='rear':
        high=M('GREATER_THAN',Z,.8)
        col=layer('rw_top.png',M('DIVIDE',M('ADD',X,.6),1.2),M('DIVIDE',M('SUBTRACT',Y,2.0),.8),M('MULTIPLY',M('GREATER_THAN',nz,.3),high),col)
        col=layer('rw_back.png',M('DIVIDE',M('SUBTRACT',.6,X),1.2),M('DIVIDE',Z,1.2),M('MULTIPLY',M('GREATER_THAN',ny,.5),high),col)
    L(col,p.inputs['Base Color']); return m
mats={g:livery(g) for g in ('body','front','rear','trim')}
for o in cars:
    if o.name.startswith('wheel'): continue
    g='front' if o.name=='wing_front' else 'rear' if o.name=='wing_rear' else 'body'
    for i,m in enumerate(o.data.materials):
        if not m: continue
        n=m.name
        if n.endswith('_paint'): o.data.materials[i]=mats[g]
        elif 'carbon1' in n or 'carbon2' in n or n.endswith('_detail'): o.data.materials[i]=mats['rear'] if g=='rear' else mats['front'] if g=='front' else mats['trim']
for eng in ('BLENDER_EEVEE_NEXT','BLENDER_EEVEE'):
    try: sc.render.engine=eng; break
    except TypeError: pass
sc.view_settings.view_transform='Standard'; sc.view_settings.exposure=-0.35
try: sc.view_settings.look='Medium High Contrast'
except TypeError: pass
sc.render.resolution_x,sc.render.resolution_y=1920,1080
try: sc.eevee.use_raytracing=True
except AttributeError: pass
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True
bg=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND'); bg.inputs[0].default_value=(.012,.02,.045,1)
zmin=min((o.matrix_world@Vector(c)).z for o in cars for c in o.bound_box)
floor=bpy.data.materials.new('floor'); floor.use_nodes=True
fp=next(n for n in floor.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); fp.inputs['Base Color'].default_value=(.012,.014,.02,1); fp.inputs['Roughness'].default_value=.18
bpy.ops.mesh.primitive_plane_add(size=600,location=(0,0,zmin)); bpy.context.object.data.materials.append(floor)
def area(loc,e,size,c=(1,1,1)):
    l=bpy.data.lights.new('a','AREA'); l.energy=e; l.size=size; l.color=c
    o=bpy.data.objects.new('a',l); sc.collection.objects.link(o); o.location=loc
    o.rotation_euler=(Vector((0,0,.4))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
area((3,-3,4),350,3); area((6,2,2),180,4,(.6,.75,1)); area((-4,1,2.5),300,2,(.55,.3,1)); area((-1,5,2),300,2,(.3,.6,1)); area((0,0,4.5),150,5)
cam=bpy.data.cameras.new('c'); cam.lens=60; co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
def shot(name,loc,aim):
    co.location=loc; co.rotation_euler=(Vector(aim)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    sc.render.filepath=f'{G}/reference/ai/{name}'; bpy.ops.render.render(write_still=True)
shot('kiraxo_car_front.png',(7.6,-6.0,2.5),(0,-.1,.3))
shot('kiraxo_car_side.png',(10,0,1.6),(0,0,.4))
shot('kiraxo_car_rear.png',(5.2,8.0,2.9),(0,.2,.35))
