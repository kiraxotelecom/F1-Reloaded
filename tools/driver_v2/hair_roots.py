# F1 Reloaded - driver v2: helpers for MPFB hair-editor curves (run inside Blender).
# MPFB's hair assets are authored on the default human; transfer() moves them onto a customised body,
# roots_uv() maps each strand root to the body's UV (used to paint stubble / buzz-cut scalp).
import bpy, mathutils, numpy as np
from mathutils.kdtree import KDTree
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform


def _coords(o):
    st = [(m, m.show_viewport) for m in o.modifiers]
    for m, _ in st:
        m.show_viewport = False
    d = bpy.context.evaluated_depsgraph_get(); d.update()
    c = [o.matrix_world @ v.co for v in o.evaluated_get(d).data.vertices]
    for m, s in st:
        m.show_viewport = s
    return c


def transfer(body, assets):
    """Load MPFB hair-editor curve assets and fit them to `body` (a customised MPFB basemesh)."""
    from bl_ext.user_default.mpfb.services.humanservice import HumanService
    tmp = HumanService.create_human(); tmp.name = 'TMP_default'
    for a in assets:
        bpy.ops.object.select_all(action='DESELECT')
        bpy.context.view_layer.objects.active = tmp; tmp.select_set(True)
        bpy.ops.mpfb.apply_hair_operator(hair_asset=a)
    A = _coords(tmp); B = _coords(body)
    kd = KDTree(len(A))
    for i, c in enumerate(A):
        kd.insert(c, i)
    kd.balance()
    out = []
    for a in assets:
        o = bpy.data.objects[a]
        sd = o.modifiers.get('Surface Deform')
        if sd:
            o.modifiers.remove(sd)
        mw = o.matrix_world.copy(); inv = mw.inverted()
        for p in o.data.points:
            w = mw @ p.position; tot = mathutils.Vector(); ws = 0
            for co, i, d in kd.find_n(w, 6):
                f = 1 / (d + 1e-4); tot += (B[i] - A[i]) * f; ws += f
            p.position = inv @ (w + tot / ws)
        o.parent = None; o.matrix_world = mw
        o.parent = body; o.matrix_parent_inverse = body.matrix_world.inverted()
        out.append(o)
    bpy.data.objects.remove(tmp)
    return out


def roots_uv(body, curve_objs, max_dist=0.02):
    st = [(m, m.show_viewport) for m in body.modifiers]
    for m, _ in st:
        m.show_viewport = False
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    ev = body.evaluated_get(dg); me = ev.to_mesh(); me.calc_loop_triangles()
    verts = [body.matrix_world @ v.co for v in me.vertices]
    tris = [t.vertices[:] for t in me.loop_triangles]
    bvh = BVHTree.FromPolygons(verts, tris)
    uvd = me.uv_layers.active.data
    tuv = [[mathutils.Vector((*uvd[l].uv, 0)) for l in t.loops] for t in me.loop_triangles]
    res = {}
    for o in curve_objs:
        cu = o.data; R = []
        for c in cu.curves:
            p = o.matrix_world @ cu.points[c.first_point_index].position
            loc, n, i, d = bvh.find_nearest(p)
            if i is None or d > max_dist:
                continue
            a, b, cc = [verts[k] for k in tris[i]]
            u = barycentric_transform(loc, a, b, cc, *tuv[i]); R.append((u.x, u.y))
        res[o.name] = np.array(R)
    ev.to_mesh_clear()
    for m, s in st:
        m.show_viewport = s
    return res
