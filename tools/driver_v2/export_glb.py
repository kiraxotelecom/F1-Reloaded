# F1 Reloaded - driver v2: helmet sockets + GLB export + livery masks for the game.
# Sockets (bone-parented empties): Socket_HelmetHand on hand_r (= the Helmet object's current placement,
# i.e. the reference "helmet under the right arm" pose) and Socket_HelmetHead on head (helmet worn).
import bpy, os, shutil
from mathutils import Matrix, Vector

ROOT = os.path.expanduser("~/Desktop/Games/F1-Reloaded/assets/drivers/")
TEX = ROOT + 'src/textures/'
HEAD_HELMET = Matrix.Translation(Vector((0.0, -0.052, 1.672)))      # helmet cavity centre when worn
arma = bpy.data.objects['Driver']; col = bpy.data.collections['EXPORT_driver']
helmet = bpy.data.objects['Helmet']; visor = bpy.data.objects['Helmet_Visor']
arma.animation_data.action = bpy.data.actions['HelmetUnderArm']; bpy.context.scene.frame_set(1)
bpy.context.view_layer.update()


def socket(name, bone, mw):
    e = bpy.data.objects.get(name)
    if not e:
        e = bpy.data.objects.new(name, None); col.objects.link(e)
    e.empty_display_type = 'ARROWS'; e.empty_display_size = 0.08
    e.parent = arma; e.parent_type = 'BONE'; e.parent_bone = bone
    bpy.context.view_layer.update()
    e.matrix_world = mw; bpy.context.view_layer.update()
    return e


socket('Socket_HelmetHand', 'hand_r', helmet.matrix_world.copy())
socket('Socket_HelmetHead', 'head', HEAD_HELMET)

common = dict(export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_image_format='WEBP',
              export_image_quality=88, export_texcoords=True, export_normals=True, export_tangents=False, export_materials='EXPORT')
for o in bpy.context.selected_objects:
    o.select_set(False)
arma.select_set(True)
for o in col.objects:
    o.hide_viewport = False; o.hide_set(False); o.select_set(True)
bpy.context.view_layer.objects.active = arma
bpy.ops.export_scene.gltf(filepath=ROOT + 'driver_v2.glb', export_skins=True, export_morph=True, export_morph_normal=False,
                          export_try_sparse_sk=True, export_animations=True, export_animation_mode='ACTIONS',
                          export_rest_position_armature=False, export_def_bones=False, export_force_sampling=True, **common)
mw = helmet.matrix_world.copy(); helmet.matrix_world = Matrix.Identity(4)
for o in bpy.context.selected_objects:
    o.select_set(False)
helmet.select_set(True); visor.select_set(True); bpy.context.view_layer.objects.active = helmet
bpy.ops.export_scene.gltf(filepath=ROOT + 'helmet_v2.glb', export_animations=False, export_skins=False, export_morph=False, **common)
helmet.matrix_world = mw
# livery masks + decal sources for in-game recolouring / team swaps
md = ROOT + 'v2_livery/'
os.makedirs(md, exist_ok=True)
for f in ('suit_mask.png', 'gloves_mask.png', 'boots_mask.png', 'helmet_mask.png', 'helmet_decals.png'):
    shutil.copy(TEX + f, md + f)
for f in ('team_name.png', 'team_logo.png'):
    shutil.copy(TEX + 'decals/' + f, md + f)
print('exported', [(f, round(os.path.getsize(ROOT + f) / 1e6, 2)) for f in ('driver_v2.glb', 'helmet_v2.glb')])
