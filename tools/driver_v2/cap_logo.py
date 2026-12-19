# F1 Reloaded - driver v2: team-logo patch on the front of the cap ('Decal_CapLogo', 100% 'head' bone).
# Same scheme as decals.py: own mesh, UVs 0..1, own material; the game swaps its map per team.
import bpy, bmesh, os
from mathutils import Vector
from mathutils.bvhtree import BVHTree

TEX = os.path.expanduser("~/Desktop/Games/F1-Reloaded/assets/drivers/src/textures/decals/")
cap = bpy.data.objects['Cap']; arma = bpy.data.objects['Driver']
CENTER_Z, W, H, RES, OFFSET = 1.775, 0.058, 0.058, 8, 0.0015

me = cap.data
bvh = BVHTree.FromPolygons([cap.matrix_world @ v.co for v in me.vertices], [p.vertices[:] for p in me.polygons])
fwd = Vector((0, -1, 0)); right = Vector((1, 0, 0)); up = Vector((0, 0, 1))
org = bvh.ray_cast(Vector((0, -1, CENTER_Z)), -fwd)[0]
name = 'Decal_CapLogo'
if name in bpy.data.objects:
    bpy.data.objects.remove(bpy.data.objects[name])
m = bpy.data.meshes.new(name); b = bmesh.new(); uvl = b.loops.layers.uv.new('UVMap')
grid = []
for j in range(RES + 1):
    row = []
    for i in range(RES + 1):
        u, v = i / RES, j / RES
        p = org + right * ((u - 0.5) * W) + up * ((v - 0.5) * H)
        hit = bvh.ray_cast(p + fwd * 0.1, -fwd)
        loc = hit[0] if hit[0] is not None else bvh.find_nearest(p)[0]
        n = bvh.find_nearest(loc)[1]
        if n.dot(fwd) < 0:
            n = -n
        row.append((b.verts.new(loc + n * OFFSET), u, v))
    grid.append(row)
for j in range(RES):
    for i in range(RES):
        q = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]]
        f = b.faces.new([x[0] for x in q])
        for lp, (_, u, v) in zip(f.loops, q):
            lp[uvl].uv = (u, v)
b.normal_update()
for f in b.faces:
    if f.normal.dot(fwd) < 0:
        f.normal_flip()
b.to_mesh(m); b.free()
o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o)
vg = o.vertex_groups.new(name='head'); vg.add(list(range(len(m.vertices))), 1.0, 'REPLACE')
mod = o.modifiers.new('Armature', 'ARMATURE'); mod.object = arma
o.parent = arma
mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
mat.use_nodes = True; nt = mat.node_tree; nt.nodes.clear()
out = nt.nodes.new('ShaderNodeOutputMaterial'); bs = nt.nodes.new('ShaderNodeBsdfPrincipled')
t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(TEX + 'team_logo.png', check_existing=True)
nt.links.new(t.outputs['Color'], bs.inputs['Base Color']); nt.links.new(t.outputs['Alpha'], bs.inputs['Alpha'])
nt.links.new(bs.outputs[0], out.inputs[0]); bs.inputs['Roughness'].default_value = 0.7
mat.surface_render_method = 'BLENDED'
m.materials.append(mat)
for p in m.polygons:
    p.use_smooth = True
print('cap logo at', [round(c, 3) for c in org])
