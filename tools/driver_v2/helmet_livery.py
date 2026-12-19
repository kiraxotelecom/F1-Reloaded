# F1 Reloaded - driver v2: helmet livery mask + decal overlay (run after helmet.py, helmet at the origin).
# helmet_mask.png: R = secondary (navy chin + visor surround), G = accent (orange swoosh), B = trim (black seal)
# helmet_decals.png: RGBA overlay in helmet UV space (u = (azimuth+180)/360, azimuth 0 = front) with the
# team logo on the forehead, driver number on the chin and sponsors on the sides/back.
import bpy, numpy as np, os, math

OUTD = os.path.expanduser("~/Desktop/Games/F1-Reloaded/assets/drivers/src/textures/")
DEC = OUTD + 'decals/'
h = bpy.data.objects['Helmet']
S = 2048
LO = -62
vv, uu = np.mgrid[0:S, 0:S] + 0.5
az = uu / S * 360 - 180
el = LO + (vv / S - 0.04) / 0.92 * (90 - LO)
valid = np.ones_like(az, dtype=bool)
A = np.abs(az)
V_AZ, V_EL0, V_EL1 = 74, -9, 15


def sm(t):
    t = np.clip(t, 0, 1); return t * t * (3 - 2 * t)


# distance (deg) to the visor slot
k = sm((A - (V_AZ - 18)) / 18)
dz = np.maximum(V_EL0 + 4 * k - el, el - (V_EL1 - 3 * k))
da = A - V_AZ
dslot = np.maximum(dz, da)
# navy: chin bar + 6 deg visor surround
chin = sm((-el - 16) / 3) * sm((95 - A) / 10)
surround = (dslot < 7) & (dslot > -1)
R = np.maximum(chin, surround.astype(np.float32))
# orange swoosh: rises from the chin corners up the sides to the crown at the back
curve = -16 + 46 * sm((A - 55) / 110)
G = (np.abs(el - curve) < 5.0) & (A > 50)
G2 = (np.abs(el - (curve + 9)) < 1.2) & (A > 70)                 # thin pinstripe above
G = np.clip(G.astype(np.float32) + G2, 0, 1) * (1 - (surround.astype(np.float32)))
B = ((dslot < 1.5) & (dslot > -1)).astype(np.float32)             # black seal around the slot
R = R * (1 - B); G = G * (1 - B) * (1 - R * 0.0)
mask = np.stack([R, np.clip(G, 0, 1), B, valid.astype(np.float32)], -1).astype(np.float32)
img = bpy.data.images.get('helmet_mask') or bpy.data.images.new('helmet_mask', 2048, 2048)
img.colorspace_settings.name = 'Non-Color'
img.pixels.foreach_set(mask.ravel()); img.filepath_raw = OUTD + 'helmet_mask.png'; img.file_format = 'PNG'; img.save()

# ---- decal overlay in UV space: UV u = (az+180)/360, v = 0.04 + 0.92*(el - lo)/(90 - lo), lo = -62
over = np.zeros((S, S, 4), np.float32)


def uv_of(azd, eld):
    return (azd + 180) / 360, 0.04 + 0.92 * (eld - LO) / (90 - LO)


def stamp(path, azc, elc, w_deg, h_deg):
    im = bpy.data.images.load(path, check_existing=False)
    iw, ih = im.size; a = np.array(im.pixels[:], np.float32).reshape(ih, iw, 4); bpy.data.images.remove(im)
    u0, v0 = uv_of(azc - w_deg / 2, elc - h_deg / 2); u1, v1 = uv_of(azc + w_deg / 2, elc + h_deg / 2)
    x0, x1, y0, y1 = int(u0 * S), int(u1 * S), int(v0 * S), int(v1 * S)
    ys = np.linspace(0, ih - 1, y1 - y0).astype(int); xs = np.linspace(0, iw - 1, x1 - x0).astype(int)
    patch = a[ys][:, xs]
    al = patch[..., 3:4]
    cols = np.arange(x0, x1) % S          # wraps across the back seam (az = +-180)
    reg = over[y0:y1][:, cols]
    reg[..., :3] = reg[..., :3] * (1 - al) + patch[..., :3] * al
    reg[..., 3:4] = np.maximum(reg[..., 3:4], al)
    over[y0:y1, cols] = reg


stamp(DEC + 'team_logo.png', 0, 30, 26, 22)          # forehead, above the visor strip
stamp(DEC + 'team_name.png', 0, 19.5, 40, 6.5)        # visor top strip ("tear-off" band)
stamp(DEC + 'sponsor_kiravault.png', 112, 4, 22, 16)  # sides
stamp(DEC + 'sponsor_kiravault.png', -112, 4, 22, 16)
stamp(DEC + 'sponsor_lamara_onsuit.png', 180, 8, 34, 16)     # back
stamp(DEC + 'wordmark_mindstrike.png', 0, -31, 34, 8.5)  # chin
oi = bpy.data.images.get('helmet_decals') or bpy.data.images.new('helmet_decals', S, S, alpha=True)
oi.pixels.foreach_set(over.ravel()); oi.filepath_raw = OUTD + 'helmet_decals.png'; oi.file_format = 'PNG'; oi.save()


def helmet_material():
    m = bpy.data.materials.get('Helmet') or bpy.data.materials.new('Helmet')
    m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    t = nt.nodes.new('ShaderNodeTexImage'); t.name = 'Mask'; t.image = img
    g = nt.nodes.new('ShaderNodeGroup'); g.node_tree = bpy.data.node_groups['LiveryMix']; g.name = 'Livery'
    g.inputs['Primary'].default_value = (0.05, 0.45, 0.75, 1)
    g.inputs['Secondary'].default_value = (0.012, 0.016, 0.045, 1)
    g.inputs['Accent'].default_value = (0.95, 0.25, 0.02, 1)
    g.inputs['Trim'].default_value = (0.005, 0.005, 0.006, 1)
    td = nt.nodes.new('ShaderNodeTexImage'); td.name = 'Decals'; td.image = oi
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.name = 'DecalMix'
    nt.links.new(t.outputs[0], g.inputs['Mask'])
    nt.links.new(td.outputs['Alpha'], mx.inputs['Factor']); nt.links.new(g.outputs[0], mx.inputs[6]); nt.links.new(td.outputs['Color'], mx.inputs[7])
    nt.links.new(mx.outputs[2], b.inputs['Base Color']); nt.links.new(b.outputs[0], o.inputs[0])
    b.inputs['Roughness'].default_value = 0.18; b.inputs['Coat Weight'].default_value = 1.0; b.inputs['Coat Roughness'].default_value = 0.03
    m2 = bpy.data.materials.get('HelmetLining') or bpy.data.materials.new('HelmetLining'); m2.use_nodes = True
    b2 = next(n for n in m2.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b2.inputs['Base Color'].default_value = (0.01, 0.01, 0.012, 1); b2.inputs['Roughness'].default_value = 0.85
    h.data.materials[0] = m; h.data.materials[1] = m2
    mv = bpy.data.materials.get('HelmetVisor') or bpy.data.materials.new('HelmetVisor'); mv.use_nodes = True
    bv = next(n for n in mv.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bv.inputs['Base Color'].default_value = (0.004, 0.006, 0.012, 1); bv.inputs['Roughness'].default_value = 0.03
    bv.inputs['Metallic'].default_value = 0.35; bv.inputs['Coat Weight'].default_value = 1.0
    v = bpy.data.objects['Helmet_Visor']
    if len(v.data.materials):
        v.data.materials[0] = mv
    else:
        v.data.materials.append(mv)


helmet_material()
print('helmet livery done')
