# F1 Reloaded - driver v2: glTF-friendly materials on the EXPORT_driver copies + helmet.
# The default team livery is baked into *_basecolor.png (works with any glTF viewer); the masks stay as
# separate PNGs for in-game recolouring (see assets/drivers/v2/README in the integration note).
import bpy, numpy as np, os

OUTD = os.path.expanduser("~/Desktop/Games/F1-Reloaded/assets/drivers/src/textures/")
MPFB = os.path.expanduser("~/Library/Application Support/Blender/4.5/extensions/.user/user_default/mpfb/data/")
DEFAULT = dict(Primary=(0.012, 0.016, 0.045), Secondary=(0.0, 0.42, 0.48), Accent=(0.9, 0.2, 0.02), Trim=(0.01, 0.012, 0.02))


def lin2srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - 0.055).astype(np.float32)


def px(img):
    w, h = img.size
    return np.array(img.pixels[:], np.float32).reshape(h, w, 4)


def save(a, name, cs='sRGB'):
    h, w = a.shape[:2]
    im = bpy.data.images.get(name) or bpy.data.images.new(name, w, h, alpha=True)
    if tuple(im.size) != (w, h):
        im.scale(w, h)
    im.colorspace_settings.name = cs
    im.pixels.foreach_set(a.astype(np.float32).ravel()); im.filepath_raw = OUTD + name + '.png'; im.file_format = 'PNG'; im.save()
    return im


def livery_colors(mat):
    g = mat.node_tree.nodes.get('Livery')
    if not g:
        return DEFAULT
    return {k: tuple(g.inputs[k].default_value)[:3] for k in DEFAULT}


def compose(mask, cols, ao=None):
    R, G, B = mask[..., 0:1], mask[..., 1:2], mask[..., 2:3]
    c = np.ones(mask.shape[:2] + (3,), np.float32) * np.float32(cols['Primary'])
    c = c * (1 - R) + np.float32(cols['Secondary']) * R
    c = c * (1 - G) + np.float32(cols['Accent']) * G
    c = c * (1 - B) + np.float32(cols['Trim']) * B
    return c


def pbr(name, base_img, rough=0.6, metal=0.0, orm_img=None, normal_img=None, alpha=False, alpha_cut=None,
        coat=0.0, coat_rough=0.03, blend=False):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N, L = nt.nodes, nt.links
    out = N.new('ShaderNodeOutputMaterial'); b = N.new('ShaderNodeBsdfPrincipled'); L.new(b.outputs[0], out.inputs[0])
    if base_img is not None:
        t = N.new('ShaderNodeTexImage'); t.image = base_img; L.new(t.outputs['Color'], b.inputs['Base Color'])
        if alpha:
            if alpha_cut is not None:
                gt = N.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = alpha_cut
                L.new(t.outputs['Alpha'], gt.inputs[0]); L.new(gt.outputs[0], b.inputs['Alpha'])
            else:
                L.new(t.outputs['Alpha'], b.inputs['Alpha'])
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if orm_img is not None:
        to = N.new('ShaderNodeTexImage'); to.image = orm_img; to.image.colorspace_settings.name = 'Non-Color'
        sp = N.new('ShaderNodeSeparateColor'); L.new(to.outputs[0], sp.inputs[0])
        L.new(sp.outputs[1], b.inputs['Roughness']); L.new(sp.outputs[2], b.inputs['Metallic'])
        # occlusion for the glTF exporter
        grp = bpy.data.node_groups.get('glTF Material Output') or bpy.data.node_groups.get('glTF Settings')
        if grp is None:
            grp = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
            grp.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
        gn = N.new('ShaderNodeGroup'); gn.node_tree = grp
        L.new(sp.outputs[0], gn.inputs[0])
    if normal_img is not None:
        tn = N.new('ShaderNodeTexImage'); tn.image = normal_img; tn.image.colorspace_settings.name = 'Non-Color'
        nm = N.new('ShaderNodeNormalMap'); L.new(tn.outputs[0], nm.inputs['Color']); L.new(nm.outputs[0], b.inputs['Normal'])
    if coat:
        b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = coat_rough
    try:
        m.surface_render_method = 'BLENDED' if blend else 'DITHERED'
    except Exception:
        pass
    return m


def assign(obj_name, mat):
    o = bpy.data.objects[obj_name]
    o.data.materials.clear(); o.data.materials.append(mat)
    for p in o.data.polygons:
        p.material_index = 0


# ---- suit ----
sm = px(bpy.data.images['Suit_Mask'])
base = compose(sm, livery_colors(bpy.data.materials['Suit']))
suit_bc = save(np.concatenate([lin2srgb(base), np.ones_like(base[..., :1])], -1), 'suit_basecolor')
assign('DRV_Suit', pbr('M_Suit', suit_bc, orm_img=bpy.data.images['Suit_ORM'], normal_img=bpy.data.images['Suit_Normal']))
# ---- gloves / boots ----
for obj, mask, mat, rough in (('DRV_Gloves', 'gloves_mask', 'Gloves', 0.6), ('DRV_Boots', 'boots_mask', 'Boots', 0.45)):
    mk = px(bpy.data.images[mask])
    c = compose(mk, livery_colors(bpy.data.materials[mat]))
    img = save(np.concatenate([lin2srgb(c), np.ones_like(c[..., :1])], -1), mask.replace('_mask', '_basecolor'))
    assign(obj, pbr('M_' + mat, img, rough=rough))
# ---- cap: crown primary, brim underside accent ----
cap = bpy.data.objects['DRV_Cap']
m0 = pbr('M_Cap', None, rough=0.8); next(n for n in m0.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = DEFAULT['Primary'] + (1,)
m1 = pbr('M_CapUnder', None, rough=0.8); next(n for n in m1.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = DEFAULT['Accent'] + (1,)
cap.data.materials[0] = m0; cap.data.materials[1] = m1          # replace in place: clear() would reset face indices
# ---- head / skin ----
assign('DRV_Head', pbr('M_Skin', bpy.data.images['Head_BaseColor'], orm_img=bpy.data.images['Head_ORM']))
mskin = bpy.data.materials['M_Skin']
bs = next(n for n in mskin.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
bs.inputs['Subsurface Weight'].default_value = 0.1; bs.inputs['Subsurface Radius'].default_value = (1.0, 0.35, 0.2)
bs.inputs['Subsurface Scale'].default_value = 0.004
# ---- eyes: textured (MPFB brown iris) ----
eye_img = bpy.data.images.load(MPFB + 'eyes/materials/brown_eye.png', check_existing=True)
eo = bpy.data.objects['DRV_Eyes']
eo.data.materials[0] = pbr('M_Eyes', eye_img, rough=0.08, coat=1.0)
eo.data.materials[1] = bpy.data.materials['M_Cornea']
# ---- brows / lashes: darken diffuse into a new texture, alpha ----
for obj, name, mul in (('DRV_Eyebrows', 'eyebrows', (0.22, 0.17, 0.14)), ('DRV_Eyelashes', 'eyelashes', (0.5, 0.5, 0.5))):
    src = bpy.data.objects[obj].material_slots[0].material
    tex = next(n for n in src.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and 'bump' not in n.name.lower() and 'normal' not in n.name.lower())
    a = px(tex.image).copy(); a[..., :3] *= np.float32(mul)
    img = save(a, name + '_basecolor')
    assign(obj, pbr('M_' + name.capitalize(), img, rough=0.7, alpha=True, alpha_cut=None, blend=True))
# ---- teeth / tongue keep their MPFB textures but as plain PBR ----
for obj, name in (('DRV_Teeth', 'Teeth'), ('DRV_Tongue', 'Tongue')):
    src = bpy.data.objects[obj].material_slots[0].material
    tex = next((n for n in src.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and 'diffuse' in n.name.lower()), None)
    assign(obj, pbr('M_' + name, tex.image if tex else None, rough=0.35))
# ---- decals ----
for o in [x for x in bpy.data.collections['EXPORT_driver'].objects if x.name.startswith('DRV_Decal_')]:
    src = o.material_slots[0].material
    tex = next(n for n in src.node_tree.nodes if n.type == 'TEX_IMAGE')
    assign(o.name, pbr('M_' + o.name[4:], tex.image, rough=0.6, alpha=True, blend=True))
# ---- helmet: livery + decals composited ----
hm = px(bpy.data.images['helmet_mask']); hd = px(bpy.data.images['helmet_decals'])
hc = compose(hm, livery_colors(bpy.data.materials['Helmet']))
hc = lin2srgb(hc) * (1 - hd[..., 3:4]) + hd[..., :3] * hd[..., 3:4]
helmet_bc = save(np.concatenate([hc, np.ones_like(hc[..., :1])], -1), 'helmet_basecolor')
h = bpy.data.objects['Helmet']
lining = bpy.data.materials['HelmetLining']
mh = pbr('M_Helmet', helmet_bc, rough=0.2, coat=1.0, coat_rough=0.03)
h.data.materials[0] = mh; h.data.materials[1] = lining
mv = pbr('M_HelmetVisor', None, rough=0.03, metal=0.35, coat=1.0)
next(n for n in mv.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (0.004, 0.006, 0.012, 1)
bpy.data.objects['Helmet_Visor'].data.materials.clear(); bpy.data.objects['Helmet_Visor'].data.materials.append(mv)
print('gltf materials ready')

# readable mesh names in the GLB
for o in list(bpy.data.collections['EXPORT_driver'].objects) + [bpy.data.objects['Helmet'], bpy.data.objects['Helmet_Visor']]:
    if o.type == 'MESH':
        o.data.name = o.name.replace('DRV_', '')
