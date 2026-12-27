# F1 Reloaded - driver v3: builds the shared body and the per-driver files from a COPY of assets/drivers/src/driver_v2.blend.
# blender -b <copy>.blend --python tools/driver_v3/build.py -- <what> <out dir> <cache dir>     (<copy dir>/textures -> src/textures)
#   body            driver_v3.glb (rig, base head with its new UVs, loose suit, kit, one decal mesh) + slots.json
#   hair:<style>    hair_<style>.glb (Hair_low stays under the cap, Hair_top doesn't), body space: hung on the head bone by the game
#   face:<code>     <code>_face.bin (vertex + normal offsets in driver_v3.glb's vertex order), <code>_skin.webp, <code>_orm.webp
#   helmet          helmet_v3.glb
#   eyes:<colour>   eye_<colour>.webp
#   boots:<layout>  boots_<layout>.png
#   suit:<layout>   suit_<layout>.png
#   decals:<layout> decals_<layout>.glb + slots_<layout>.json (logo positions of teams other than the default); full body in <cache>/body_<layout>.glb
#   hands           hands.glb: bare hands for drivers photographed without gloves
import bpy, sys, os, json, struct, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import face, skin, hair, suit
from mathutils import Vector
from mathutils.kdtree import KDTree
what, OUT, skin.CACHE = sys.argv[sys.argv.index('--') + 1:][:3]; kind, _, arg = what.partition(':'); D = bpy.data.objects
FACE = ['DRV_Head', 'DRV_Eyebrows', 'DRV_Eyelashes', 'DRV_Eyes', 'DRV_Teeth', 'DRV_Tongue']
GL = dict(export_format='GLB', use_selection=True, export_yup=True, export_image_format='WEBP', export_image_quality=88, export_materials='EXPORT', export_attributes=False)


def select(objs):
    skin.show(bpy.context.view_layer.layer_collection)
    for x in bpy.context.selected_objects: x.select_set(False)
    for o in objs: o.hide_viewport = False; o.hide_set(False); o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


def webp(png, out, q):
    im = bpy.data.images.load(png); im.pixels[0]; im.file_format = 'WEBP'; im.filepath_raw = out; im.save(quality=q); os.remove(png); print(out, os.path.getsize(out) // 1024, 'KB')


def body(layout=None):
    OUT = skin.CACHE if layout else globals()['OUT']; name = f'body_{layout}.glb' if layout else 'driver_v3.glb'
    src = os.path.expanduser('~/Desktop/Games/F1-Reloaded/assets/drivers/src')          # the copy sits elsewhere: re-anchor relative image paths
    for i in bpy.data.images:
        if i.filepath.startswith('//') and 'textures/' not in i.filepath: i.filepath = os.path.normpath(os.path.join(src, i.filepath[2:]))
    skin.uv(); me = D['DRV_Head'].data; me.uv_layers.remove(me.uv_layers['UVOld']); suit.strip(); suit.loosen(); suit.fit(); suit.decals(globals()['OUT'] + (f'/slots_{layout}.json' if layout else '/slots.json'), layout); suit.normal(OUT + '/_n.png')
    m = bpy.data.materials['M_Suit']; nt = m.node_tree; nm = next(n for n in nt.nodes if n.type == 'NORMAL_MAP'); im = bpy.data.images.load(OUT + '/_n.png'); im.colorspace_settings.name = 'Non-Color'; im.name = 'suit_normal_v3'; nm.inputs['Color'].links[0].from_node.image = im
    for n in ('M_Skin', 'M_Suit', 'M_Gloves', 'M_Boots', 'M_Eyes'):          # these colours come from the look files: don't ship them twice
        nt = bpy.data.materials[n].node_tree; b = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED')
        for k in (('Base Color', 'Roughness', 'Metallic') if n == 'M_Skin' else ('Base Color',)):
            for l in list(b.inputs[k].links): nt.links.remove(l)
        b.inputs['Base Color'].default_value = (1, 1, 1, 1)
        if n == 'M_Skin': b.inputs['Metallic'].default_value = 0; b.inputs['Roughness'].default_value = .5; [nt.nodes.remove(x) for x in list(nt.nodes) if x.type in ('TEX_IMAGE', 'GROUP')]
    D.remove(D['DRV_HairShells']); a = D['Driver']; a.animation_data.action = bpy.data.actions['HelmetUnderArm']; bpy.context.scene.frame_set(1); D['DRV_Suit'].data.color_attributes.active_color_index = -1
    select([a] + list(bpy.data.collections['EXPORT_driver'].objects))
    bpy.ops.export_scene.gltf(filepath=OUT + '/' + name, export_skins=True, export_morph=True, export_morph_normal=False, export_try_sparse_sk=True, export_animations=True, export_animation_mode='ACTIONS', export_rest_position_armature=False, export_force_sampling=True, export_vertex_color='NONE', **GL)
    os.remove(OUT + '/_n.png'); print(name, os.path.getsize(OUT + '/' + name) // 1024, 'KB')


def decals():
    body(arg); select([D['Driver'], D['DRV_Decals']]); f = f'{OUT}/decals_{arg}.glb'; bpy.ops.export_scene.gltf(filepath=f, export_skins=True, export_animations=False, export_rest_position_armature=True, export_vertex_color='NONE', **GL); print(f, os.path.getsize(f) // 1024, 'KB')


def hands():
    F, _ = face.full_body(); o = D['Driver.body']; me = o.data; G = {g.index: g.name for g in o.vertex_groups}; B = D['Driver'].data.bones; keep = np.zeros(len(F), bool); bones = {b.name for b in B}
    for s, sg in (('l', 1), ('r', -1)): w = np.array(B['hand_' + s].head_local); u = w - np.array(B['lowerarm_' + s].head_local); u /= np.linalg.norm(u); keep |= (F[:, 0] * sg > 0) & ((F - w) @ u > -.045) & (np.linalg.norm(F - w, axis=1) < .30)
    ok = np.zeros(len(F), bool)
    for v in me.vertices: ok[v.index] = any(G[g.group] == 'body' for g in v.groups) and sum(g.weight for g in v.groups if G[g.group].startswith(('hand_', 'lowerarm_', 'thumb_', 'index_', 'middle_', 'ring_', 'pinky_'))) > .5
    keep &= ok; ps = [p for p in me.polygons if all(keep[i] for i in p.vertices)]; ids = sorted({i for p in ps for i in p.vertices}); ix = {v: i for i, v in enumerate(ids)}; uv = me.uv_layers.active.data
    m = bpy.data.meshes.new('Hands'); m.from_pydata([tuple(F[i]) for i in ids], [], [[ix[i] for i in p.vertices] for p in ps]); UV = np.array([uv[l].uv for p in ps for l in p.loop_indices]); lo, hi = UV.min(0) - .004, UV.max(0) + .004; print('hands', len(ids), 'uv box KB', lo.round(3), hi.round(3))
    n = m.uv_layers.new(name='UVMap'); n.data.foreach_set('uv', ((UV - lo) / (hi - lo)).astype(np.float32).ravel()); m.polygons.foreach_set('use_smooth', [True] * len(ps)); h = bpy.data.objects.new('DRV_Hands', m); bpy.data.collections['EXPORT_driver'].objects.link(h)
    for v, i in ((a, b) for a, b in enumerate(ids)):
        W = [(G[g.group], g.weight) for g in me.vertices[i].groups if G[g.group] in bones and g.weight > 0]; W = sorted(W, key=lambda q: -q[1])[:4]; t = sum(q[1] for q in W) or 1
        for k, x in W: (h.vertex_groups.get(k) or h.vertex_groups.new(name=k)).add([v], x / t, 'REPLACE')
    im = bpy.data.images.load(skin.SKINS + 'young_caucasian_male/young_lightskinned_male_diffuse.png'); W, H = im.size; a = np.array(im.pixels[:], np.float32).reshape(H, W, 4)[int(lo[1] * H):int(hi[1] * H), int(lo[0] * W):int(hi[0] * W), :3]; med = np.median(a.reshape(-1, 3), 0); print('hands colour', med, a.shape)
    t = skin.save(np.clip(a / med * .72, 0, 1), OUT + '/_hd.png'); t.name = 'hands'; k = min(1, 1024 / max(a.shape[:2])); t.scale(int(a.shape[1] * k), int(a.shape[0] * k))      # grey-balanced: tinted per driver
    mt = bpy.data.materials.new('M_Hands'); mt.use_nodes = True; nt = mt.node_tree; bs = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'); bs.inputs['Roughness'].default_value = .55; ti = nt.nodes.new('ShaderNodeTexImage'); ti.image = t; nt.links.new(ti.outputs[0], bs.inputs['Base Color']); m.materials.append(mt)
    h.parent = D['Driver']; md = h.modifiers.new('Armature', 'ARMATURE'); md.object = D['Driver']; md2 = h.modifiers.new('S', 'SUBSURF'); md2.levels = 1; select([h]); bpy.ops.object.modifier_move_to_index(modifier='S', index=0); bpy.ops.object.modifier_apply(modifier='S')
    select([D['Driver'], h]); f = OUT + '/hands.glb'; bpy.ops.export_scene.gltf(filepath=f, export_skins=True, export_animations=False, export_rest_position_armature=True, export_vertex_color='NONE', **GL); os.remove(OUT + '/_hd.png'); print(f, os.path.getsize(f) // 1024, 'KB')


def studs(S):      # nose studs and a cluster of stones on each ear lobe, on the driver's own face
    import bmesh, math; from mathutils import Matrix; from mathutils.bvhtree import BVHTree
    h = D['DRV_Head'].data; vs = [v.co.copy() for v in h.vertices]; t = BVHTree.FromPolygons(vs, [p.vertices[:] for p in h.polygons]); b = bmesh.new()
    for x, z in S['nose']: q, n, _, _ = t.ray_cast(Vector((x, -.4, z)), Vector((0, 1, 0))); bmesh.ops.create_uvsphere(b, u_segments=10, v_segments=7, radius=.0011, matrix=Matrix.Translation(q + n * .0004))
    for s in (1, -1):
        c = [v for v in vs if v.x * s > .072 and -.075 < v.y < -.02 and 1.610 < v.z < 1.670]; lo = min(c, key=lambda v: v.z); r = S['ear']; o_ = Vector((s, -.25, 0)).normalized(); q = t.ray_cast(Vector((.2 * s, lo.y, lo.z + .0052)), Vector((-s, 0, 0)))[0]; q = q if q else lo; up = Vector((0, 0, 1)); rt = up.cross(o_).normalized(); print('lobe', [round(k, 4) for k in lo])
        for i in range(7): a = i * 1.0472; c_ = q + o_ * .0012 + ((rt * math.cos(a) + up * math.sin(a)) * r * 1.75 if i < 6 else o_ * .0006); bmesh.ops.create_icosphere(b, subdivisions=1, radius=r, matrix=Matrix.Translation(c_))
    bmesh.ops.recalc_face_normals(b, faces=b.faces); m = bpy.data.meshes.new('Studs'); b.to_mesh(m); b.free(); mt = bpy.data.materials.new('M_Studs'); mt.use_nodes = True; bs = next(x for x in mt.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'); bs.inputs['Base Color'].default_value = (.95, .95, .97, 1); bs.inputs['Metallic'].default_value = .55; bs.inputs['Roughness'].default_value = .10; next(i for i in bs.inputs if i.name.startswith('Emission') and i.type == 'RGBA').default_value = (.16, .17, .18, 1); bs.inputs['Emission Strength'].default_value = 1
    m.materials.append(mt); o = bpy.data.objects.new('Hair_studs', m); bpy.data.collections['EXPORT_driver'].objects.link(o); return o


def hairs():
    t = hair.strand_texture(OUT + f'/_h_{arg}.png'); objs = []
    for p in ('low', 'top'):
        o = hair.build(arg, t, part=p); o.parent = None; o.modifiers.clear(); o.vertex_groups.clear(); o.name = 'Hair_' + p; objs.append(o)
        nt = o.data.materials[0].node_tree; b = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'); im = next(x for x in nt.nodes if x.type == 'TEX_IMAGE'); nt.links.new(im.outputs[0], b.inputs['Base Color']); o.data.materials[0] = objs[0].data.materials[0]
    sd = hair.STYLES[arg].get('studs')
    if sd: objs.append(studs(sd))
    select(objs); f = f'{OUT}/../src/hair/hair_{arg}.glb'   # then run pack_hair.py
    bpy.ops.export_scene.gltf(filepath=f, export_animations=False, export_skins=False, export_morph=False, export_vertex_color='ACTIVE', **GL); os.remove(OUT + f'/_h_{arg}.png'); print(f, os.path.getsize(f) // 1024, 'KB')


def faces():
    old = {n: np.array([v.co for v in D[n].data.vertices]) for n in FACE}; n0 = {n: np.array([v.normal for v in D[n].data.vertices]) for n in FACE}; skin.uv(); face.apply(arg)
    new = {n: np.array([v.co for v in D[n].data.vertices]) for n in FACE}; n1 = {n: np.array([v.normal for v in D[n].data.vertices]) for n in FACE}
    raw = open(OUT + '/driver_v3.glb', 'rb').read(); jl = struct.unpack('<I', raw[12:16])[0]; J = json.loads(raw[20:20 + jl]); BIN = raw[28 + jl:]; blob = b''; head = []
    for nd in J['nodes']:
        if nd.get('name') not in FACE: continue
        n = nd['name']; kd = KDTree(len(old[n])); [kd.insert(Vector(c), i) for i, c in enumerate(old[n])]; kd.balance()
        for pi, p in enumerate(J['meshes'][nd['mesh']]['primitives']):
            A = J['accessors'][p['attributes']['POSITION']]; bv = J['bufferViews'][A['bufferView']]; P = np.frombuffer(BIN, '<f4', A['count'] * 3, bv.get('byteOffset', 0) + A.get('byteOffset', 0)).reshape(-1, 3)
            hit = [kd.find(Vector((x, -z, y))) for x, y, z in P]; ix = [h[1] for h in hit]; assert max(h[2] for h in hit) < 1e-4, n
            y = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], -1)
            d = np.round(y(new[n] - old[n])[ix] * 1e5).clip(-32767, 32767).astype('<i2'); q = np.round(y(n1[n] - n0[n])[ix] * 63).clip(-127, 127).astype('i1'); head.append([n, pi, len(ix)]); blob += d.tobytes() + q.tobytes()
            blob += b'\0' * (len(blob) % 2)
    h = json.dumps(head).encode(); h += b' ' * (-(len(h) + 4) % 4); open(f'{OUT}/{arg}_face.bin', 'wb').write(struct.pack('<I', len(h)) + h + blob); print('face.bin', len(blob) // 1024, 'KB', head)
    skin.paint(arg, OUT); webp(f'{OUT}/{arg}_skin.png', f'{OUT}/{arg}_skin.webp', 90); webp(f'{OUT}/{arg}_orm.png', f'{OUT}/{arg}_orm.webp', 80)


def helmet():
    # v2 shell, new visor: rows follow the opening's curve (no stepped corners) and a pivot disc on each side
    import bmesh; ns = {}; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../driver_v2/helmet.py')).read().split('helmet, visor = build()')[0], ns); pt, ez = ns['shell_point'], ns['_smooth']
    A, V = D['Helmet'], D['Helmet_Visor']; b = bmesh.new(); uvl = b.loops.layers.uv.new('UVMap'); NU, NV, AZ = 72, 12, 78; g = []
    for j in range(NV + 1):
        r = []
        for i in range(NU + 1):
            az = -AZ + 2 * AZ * i / NU; k = ez((abs(az) - 52) / 26); lo, hi = -12.5 + 6.5 * k, 19.5 - 6.5 * k; r.append((b.verts.new(pt(az, lo + (hi - lo) * j / NV, 1.012) + Vector((0, -.002, 0))), (i / NU, j / NV)))
        g.append(r)
    for j in range(NV):
        for i in range(NU):
            q = (g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]); f = b.faces.new([a[0] for a in q])
            for lp, a in zip(f.loops, q): lp[uvl].uv = a[1]
    bmesh.ops.solidify(b, geom=b.faces[:], thickness=.003)
    for s in (-1, 1):
        c = pt(s * 73, 3, 1.0); n = (pt(s * 73, 3, 1.05) - pt(s * 73, 3, 1.0)).normalized(); r = bmesh.ops.create_cone(b, cap_ends=True, segments=20, radius1=.0115, radius2=.009, depth=.007, matrix=__import__('mathutils').Matrix.Translation(c + n * .005) @ n.to_track_quat('Z', 'Y').to_matrix().to_4x4())
        for f in {f for v in r['verts'] for f in v.link_faces}:
            for lp in f.loops: lp[uvl].uv = (.02, .97)
    m = bpy.data.meshes.new('Helmet_Visor'); b.to_mesh(m); b.free(); [setattr(p, 'use_smooth', True) for p in m.polygons]; m.materials.append(V.data.materials[0]); V.data = m; m.set_sharp_from_angle(angle=.7)
    nt = bpy.data.materials['M_Helmet'].node_tree; bs = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'); [nt.links.remove(l) for l in list(bs.inputs['Base Color'].links)]; bs.inputs['Base Color'].default_value = (1, 1, 1, 1)
    A.matrix_world = __import__('mathutils').Matrix.Identity(4); select([A, V]); bpy.ops.export_scene.gltf(filepath=OUT + '/helmet_v3.glb', export_animations=False, **GL); print('helmet', os.path.getsize(OUT + '/helmet_v3.glb') // 1024, 'KB')


EYES = {'hazel': ('grey', (.98, .75, .55), .50), 'darkbrown': ('brown', (1.0, .84, .74), .85), 'greygreen': ('grey', (.88, .82, .78), .46), 'greyhazel': ('grey', (.90, .78, .72), .58), 'greyblue': ('grey', (.62, .76, .82), .60)}       # base texture, iris tint (sRGB), iris contrast darkening


def eyes():
    base, tint, dk = EYES.get(arg, (arg, (1, 1, 1), 1)); im = bpy.data.images.load(skin.SKINS + f'../eyes/materials/{base}_eye.png'); im.scale(1024, 1024); a = np.array(im.pixels[:], np.float32).reshape(1024, 1024, 4)[..., :3]; Y, X = np.mgrid[:1024, :1024] + .5
    r = np.minimum(np.hypot(X - .704 * 1024, 1024 - Y - .298 * 1024), np.hypot(X - .293 * 1024, 1024 - Y - .702 * 1024)) / 1024; k = (1 - skin.sm(.112, .118, r))[..., None]; ring = np.exp(-((r - .110) / .009) ** 2)[..., None]
    a = a * (1 - k) * np.float32([1.13, 1.12, 1.12]) + (a * np.float32(tint)) ** 1.25 * dk * (1 - .45 * ring) * k * 1.15; skin.save(a, f'{OUT}/_e.png'); webp(f'{OUT}/_e.png', f'{OUT}/eye_{arg}.webp', 90)


{'body': body, 'decals': decals, 'hands': hands, 'eyes': eyes, 'helmet': helmet, 'hair': hairs, 'face': faces, 'boots': lambda: suit.boots(f'{OUT}/boots_{arg}.png'), 'suit': lambda: suit.paint(arg, f'{OUT}/suit_{arg}.png')}[kind]()
