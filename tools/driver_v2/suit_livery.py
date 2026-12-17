# F1 Reloaded - driver v2: race-suit livery masks (run inside Blender after baking Suit_Pos/Suit_Nrm/Suit_Region).
# Output suit_mask.png, read by the game shader:
#   R = panel (team secondary colour: side panels + shoulder yokes)
#   G = piping (team accent colour: thin lines bordering the panels)
#   B = trim  (dark knit: wrist / ankle cuffs)
#   base (where R,G,B are 0) = team primary colour
import bpy, numpy as np, os

SCR = bpy.app.driver_namespace.get('scratch', '/private/tmp/claude-502/s/749852929523/scratchpad/')
OUTD = os.path.expanduser("~/Desktop/Games/F1-Reloaded/assets/drivers/src/textures/")
P = np.load(SCR + 'suitP.npy'); Nn = np.load(SCR + 'suitN.npy'); Rg = np.load(SCR + 'suitReg.npy')
PT = np.round(np.load(SCR + 'suitPart.npy')).astype(int)  # 0 suit,1 collar,2 cuff,3 belt,4 zip,5 epaulette,6 buckle
H, W = P.shape[:2]
x, y, z = P[..., 0], P[..., 1], P[..., 2]
nx, ny, nz = Nn[..., 0], Nn[..., 1], Nn[..., 2]
nl = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
nx, ny, nz = nx / nl, ny / nl, nz / nl
arm = Rg[..., 0] > 0.5
leg = Rg[..., 1] > 0.5
side = np.where(x >= 0, 1.0, -1.0)
az = np.degrees(np.arctan2(nx * side, -ny))   # 0 = front, 90 = outer side, 180 = back


def band(v, lo, hi, soft):
    return np.clip((v - lo) / soft + 0.5, 0, 1) * np.clip((hi - v) / soft + 0.5, 0, 1)


arm_f = arm.astype(np.float32)
body_f = 1 - arm_f
# side panels on torso (below armpit) and outer legs
low = np.clip((1.34 - z) / 0.03, 0, 1)
panel = band(az, 52, 118, 1.5) * low * body_f
pipe = band(az, 47.0, 50.5, 1.0) * low * body_f
# shoulder yokes (top of shoulder, onto upper arm)
# yoke edge is a clean line that drops from the collar base towards the shoulder tip
ax_ = np.abs(x)
edge = 1.47 - 0.42 * np.clip(ax_ - 0.07, 0, None)
yoke_reg = (ax_ > 0.07) & ~arm | (arm & (z > 1.30))
yoke = np.clip((z - edge) / 0.002, 0, 1) * yoke_reg
yoke_pipe = band(z - edge, -0.008, -0.0015, 0.0015) * yoke_reg
# outer upper-arm stripe continuing from the yoke (arm-local: normal facing up/out)
arm_up = arm & (z > 1.12)
arm_stripe = band(nz, 0.74, 1.1, 0.03) * arm_up
arm_pipe = band(nz, 0.67, 0.72, 0.02) * arm_up
R = np.clip(panel + yoke + arm_stripe, 0, 1)
G = np.clip(pipe + yoke_pipe + arm_pipe, 0, 1) * (1 - R)
# cuffs: wrists (near the hand bones) and ankle hems
arma = bpy.data.objects['Driver']
B = np.zeros_like(z)
for s in 'lr':
    hb = arma.matrix_world @ arma.data.bones['hand_' + s].head_local
    d = np.sqrt((x - hb.x) ** 2 + (y - hb.y) ** 2 + (z - hb.z) ** 2)
    B = np.maximum(B, np.clip((0.075 - d) / 0.004, 0, 1) * arm_f)
B = np.maximum(B, np.clip((0.165 - z) / 0.004, 0, 1) * leg)
B = np.maximum(B, (PT == 2).astype(np.float32))
R *= (1 - B); G *= (1 - B)
# detail parts override: collar & belt & zip = primary, collar inner lip = secondary, epaulettes = secondary, buckle = trim
for k in (1, 3, 4):
    R[PT == k] = 0; G[PT == k] = 0; B[PT == k] = 0
inner = (PT == 1) & (z > 1.555) & (nz < 0.2)
R[inner] = 1
belt_edge = (PT == 3) & ((np.abs(z - 1.005) < 0.0035) | (np.abs(z - 1.055) < 0.0035))
G[belt_edge] = 1
R[PT == 5] = 1; G[PT == 5] = 0; B[PT == 5] = 0
B[PT == 6] = 1; R[PT == 6] = 0; G[PT == 6] = 0
valid = (z > -0.99).astype(np.float32)
mask = np.stack([R, G, B, valid], -1).astype(np.float32)
os.makedirs(OUTD, exist_ok=True)
im = bpy.data.images.get('Suit_Mask') or bpy.data.images.new('Suit_Mask', W, H)
im.colorspace_settings.name = 'Non-Color'
im.pixels.foreach_set(mask.ravel()); im.filepath_raw = OUTD + 'suit_mask.png'; im.file_format = 'PNG'; im.save()
print('suit mask saved', R.mean(), G.mean(), B.mean())
