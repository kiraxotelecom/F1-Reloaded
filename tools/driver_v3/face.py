# F1 Reloaded - driver v3: per-driver face. Mixes MPFB face targets on top of the v2 head and moves head, brows, lashes, eyes,
# teeth and tongue with it. The scalp and the neck under the collar stay as they are, so hair, cap, helmet and suit fit everyone.
# FACES[code]: MPFB target -> weight (0 = the v2 face's own value is replaced; names not listed keep the v2 value).
import bpy, gzip, os, numpy as np
from mathutils import Vector
from mathutils.kdtree import KDTree

TG = os.path.expanduser("~/Library/Application Support/Blender/4.5/extensions/user_default/mpfb/data/targets/")
LR = lambda d: {p + k: v for k, v in d.items() for p in ('l-', 'r-')}
JAW = {'PIA': (.05, .003), 'NOR': (.115, .004, 1.650), 'LEC': (.03, .003), 'HAM': (.085, .002), 'ANT': (-.005, .004), 'RUS': (.075, .003), 'HAD': (.05, .002), 'VER': (.075, .002)}      # narrows the jaw towards the chin (share of its width) and lifts its corners (m): a rounded instead of a square lower face
SHORT = {'PIA': .07, 'NOR': .045, 'LEC': .075, 'HAM': .0, 'ANT': .065, 'HAD': .05, 'VER': .07}             # shortens the face between eyes and chin (share)
EARS = {'PIA': (.93, .002, -.04), 'NOR': (.88, .0005, 0), 'LEC': (.94, .006, -.03), 'HAM': (1.06, .0045, -.05), 'ANT': (.88, .003, .0), 'RUS': (.90, .004, -.08), 'HAD': (.94, .006, -.05), 'VER': (.96, .004, -.05)}      # ear height (share, measured from the lobe), drop (m), how much further the lower half stands out (share, minus = closer to the head)
TAPER = {'NOR': .16, 'PIA': .40}      # ears widest at the top, running in to the jaw: how far the lobe still stands out (share)
SKULL = {'NOR': (.90, .965)}      # height of the skull above the brow, width of the head above the jaw (share)
LASH = {'PIA': .50, 'NOR': .50, 'LEC': .60, 'HAM': .50, 'ANT': .60, 'RUS': .50, 'HAD': .55, 'VER': .40}              # length of the lashes
UP = {}      # how far the brows moved with the face (filled by apply)
ARCH = {'PIA': ([9, 13, 18, 28, 38, 45, 51, 58], [1697.6, 1698.2, 1699.0, 1700.8, 1702.2, 1702.2, 1700.4, 1696.6], [1.3, 1.6, 1.75, 1.8, 1.7, 1.5, 1.1, .7]),
        'NOR': ([9, 13, 18, 28, 38, 45, 51, 58], [1699.6, 1700.0, 1700.6, 1701.8, 1702.4, 1701.6, 1699.0, 1694.6], [1.6, 1.9, 2.1, 2.2, 2.2, 2.0, 1.6, 1.1]),
        'LEC': ([9, 18, 28, 38, 45, 51, 58], [1700.6, 1701.4, 1702.4, 1703.0, 1702.6, 1700.8, 1696.4], [1.3, 1.8, 2.05, 1.95, 1.7, 1.35, .85]),
        'HAM': ([9, 18, 28, 38, 45, 51, 58], [1700.6, 1702.0, 1703.6, 1704.8, 1704.8, 1702.4, 1697.4], [1.3, 1.9, 2.4, 2.4, 2.2, 1.7, .9]),
        'ANT': ([9, 18, 28, 38, 45, 51, 58], [1700.2, 1701.6, 1703.4, 1704.8, 1704.8, 1703.0, 1698.6], [1.35, 1.75, 1.9, 1.8, 1.6, 1.3, .9]),
        'RUS': ([9, 18, 28, 38, 45, 51, 58], [1700.0, 1701.4, 1703.0, 1704.2, 1704.2, 1702.6, 1698.8], [1.1, 1.8, 2.2, 2.1, 1.9, 1.5, 1.0]),
        'HAD': ([9, 18, 28, 38, 45, 51, 58], [1698.6, 1699.4, 1700.6, 1701.6, 1701.6, 1700.2, 1696.6], [1.0, 1.45, 1.65, 1.55, 1.40, 1.15, .85]),
        'VER': ([9, 18, 28, 38, 45, 51, 58], [1696.9, 1698.3, 1699.8, 1701.2, 1701.4, 1700.0, 1696.2], [1.15, 1.65, 2.0, 2.0, 1.85, 1.5, 1.0])}      # brow: x (mm), height of its middle (mm), thickness
BROWS = {'PIA': 2.0, 'NOR': 2.0, 'LEC': 2.0, 'HAM': 2.0, 'ANT': 2.0, 'RUS': 2.0, 'HAD': 1.4, 'GAS': 1.5, 'COL': 1.7}
POSE = {'PIA': {'jawOpen': -.16, 'mouthSmileLeft': .32, 'mouthSmileRight': .22, 'browInnerUp': .14}, 'NOR': {'jawOpen': -.16, 'mouthSmileLeft': .16, 'mouthSmileRight': .16, 'browInnerUp': .05}, 'LEC': {'jawOpen': -.16, 'mouthSmileLeft': .24, 'mouthSmileRight': .24, 'browInnerUp': .15}, 'HAM': {'jawOpen': -.16, 'mouthSmileLeft': .06, 'mouthSmileRight': .06, 'browInnerUp': .05}, 'ANT': {'jawOpen': -.16, 'mouthSmileLeft': .30, 'mouthSmileRight': .22, 'browInnerUp': .10}, 'RUS': {'jawOpen': -.16, 'mouthSmileLeft': .24, 'mouthSmileRight': .20, 'browInnerUp': .12}, 'HAD': {'jawOpen': -.16, 'mouthSmileLeft': .20, 'mouthSmileRight': .20, 'browInnerUp': .15}, 'VER': {'jawOpen': -.16, 'browInnerUp': .12}, 'GAS': {'jawOpen': -.17, 'mouthSmileLeft': .16, 'mouthSmileRight': .16, 'browInnerUp': .30}, 'COL': {'jawOpen': -.15, 'mouthSmileLeft': .10, 'mouthSmileRight': .10, 'browInnerUp': .15}}      # resting expression, mixed into the face (jawOpen backwards closes the lips)
FACES = {
    'PIA': {'head/head-rectangular': 0.30, 'head/head-square': 0.0, 'head/head-oval': 0.22, 'head/head-age-decr': 0.5, 'chin/chin-width-incr': 0.05, 'chin/chin-width-decr': 0.0, 'chin/chin-bones-incr': 0.10, 'chin/chin-prominent-incr': 0.10, 'chin/chin-height-incr': 0.10,
            'nose/nose-scale-vert-incr': 0.0, 'nose/nose-scale-vert-decr': 0.10, 'nose/nose-hump-incr': 0.0, 'nose/nose-point-width-incr': 0.45, 'nose/nose-width3-incr': 0.15, 'nose/nose-point-down': 0.0, 'nose/nose-scale-horiz-decr': 0.0, 'nose/nose-nostrils-angle-down': 0.1,
            'mouth/mouth-lowerlip-volume-incr': 0.50, 'mouth/mouth-upperlip-volume-incr': 0.35, 'mouth/mouth-scale-horiz-incr': 0.30, 'mouth/mouth-cupidsbow-incr': 0.2, 'mouth/mouth-lowerlip-middle-up': 0.3, 'mouth/mouth-upperlip-middle-down': 0.3, 'mouth/mouth-angles-up': 0.10,
            'eyebrows/eyebrows-trans-down': 0.65, 'eyebrows/eyebrows-trans-forward': 0.25,
            **{'cheek/' + k: v for k, v in LR({'cheek-bones-incr': 0.05, 'cheek-volume-decr': 0.0, 'cheek-inner-decr': 0.0}).items()},
            **{'ears/' + k: v for k, v in LR({'ear-wing-incr': 0.45, 'ear-scale-incr': 0.05, 'ear-shape-round': 0.6, 'ear-lobe-incr': 0.2}).items()},
            **{'eyes/' + k: v for k, v in LR({'eye-eyefold-down': 0.75, 'eye-height2-decr': 0.75, 'eye-trans-in': 0.05, 'eye-bag-incr': 0.25, 'eye-scale-decr': 0.0, 'eye-scale-incr': 0.45}).items()}},
    'NOR': {'head/head-rectangular': 0.10, 'head/head-square': 0.0, 'head/head-oval': 0.24, 'head/head-age-decr': 0.4, 'chin/chin-width-incr': 0.0, 'chin/chin-width-decr': 0.05, 'chin/chin-bones-incr': 0.15, 'chin/chin-prominent-incr': 0.15, 'chin/chin-height-incr': 0.05,
            'nose/nose-scale-vert-incr': 0.0, 'nose/nose-scale-vert-decr': 0.18, 'mouth/mouth-trans-up': 0.50, 'nose/nose-hump-incr': 0.0, 'nose/nose-point-width-incr': 0.40, 'nose/nose-width3-incr': 0.25, 'nose/nose-scale-horiz-incr': 0.0, 'nose/nose-point-down': 0.05, 'nose/nose-scale-horiz-decr': 0.0, 'nose/nose-nostrils-angle-down': 0.1,
            'mouth/mouth-lowerlip-volume-incr': 0.65, 'mouth/mouth-upperlip-volume-incr': 0.50, 'mouth/mouth-scale-horiz-incr': 0.35, 'mouth/mouth-cupidsbow-incr': 0.3, 'mouth/mouth-lowerlip-middle-up': 0.3, 'mouth/mouth-upperlip-middle-down': 0.3, 'mouth/mouth-angles-up': 0.10,
            'eyebrows/eyebrows-trans-down': 0.55, 'eyebrows/eyebrows-trans-forward': 0.20,
            **{'cheek/' + k: v for k, v in LR({'cheek-bones-incr': 0.15, 'cheek-volume-decr': 0.10, 'cheek-inner-decr': 0.0}).items()},
            **{'ears/' + k: v for k, v in LR({'ear-wing-incr': 0.60, 'ear-scale-incr': 0.05, 'ear-shape-round': 0.6, 'ear-lobe-incr': 0.2}).items()},
            **{'eyes/' + k: v for k, v in LR({'eye-eyefold-down': 0.80, 'eye-height2-decr': 0.85, 'eye-trans-in': 0.10, 'eye-bag-incr': 0.20, 'eye-scale-decr': 0.0, 'eye-scale-incr': 0.45}).items()}},
    'LEC': {'head/head-rectangular': 0.28, 'head/head-square': 0.0, 'head/head-oval': 0.25, 'head/head-age-decr': 0.4, 'chin/chin-width-incr': 0.15, 'chin/chin-width-decr': 0.0, 'chin/chin-bones-incr': 0.15, 'chin/chin-prominent-incr': 0.10, 'chin/chin-height-incr': 0.05,
            'nose/nose-scale-vert-incr': 0.05, 'nose/nose-hump-incr': 0.0, 'nose/nose-point-width-incr': 0.25, 'nose/nose-width3-incr': 0.0, 'nose/nose-point-down': 0.0, 'nose/nose-scale-horiz-decr': 0.22, 'nose/nose-nostrils-angle-down': 0.05,
            'mouth/mouth-lowerlip-volume-incr': 0.75, 'mouth/mouth-upperlip-volume-incr': 0.70, 'mouth/mouth-scale-horiz-incr': 0.25, 'mouth/mouth-cupidsbow-incr': 0.4, 'mouth/mouth-lowerlip-middle-up': 0.2, 'mouth/mouth-upperlip-middle-down': 0.2, 'mouth/mouth-angles-up': 0.10,
            'eyebrows/eyebrows-trans-down': 0.45, 'eyebrows/eyebrows-trans-forward': 0.15,
            **{'cheek/' + k: v for k, v in LR({'cheek-bones-incr': 0.15, 'cheek-volume-decr': 0.10, 'cheek-inner-decr': 0.0}).items()},
            **{'ears/' + k: v for k, v in LR({'ear-wing-incr': 0.32, 'ear-scale-incr': 0.05, 'ear-shape-round': 0.6, 'ear-lobe-incr': 0.2}).items()},
            **{'eyes/' + k: v for k, v in LR({'eye-eyefold-down': 0.45, 'eye-height2-decr': 0.48, 'eye-trans-in': 0.10, 'eye-bag-incr': 0.15, 'eye-scale-decr': 0.0, 'eye-scale-incr': 0.65}).items()}},
    'HAM': {'head/head-rectangular': 0.20, 'head/head-square': 0.0, 'head/head-oval': 0.30, 'head/head-age-decr': 0.1, 'chin/chin-width-incr': 0.05, 'chin/chin-width-decr': 0.0, 'chin/chin-bones-incr': 0.15, 'chin/chin-prominent-incr': 0.10, 'chin/chin-height-incr': 0.10,
            'nose/nose-scale-vert-incr': 0.35, 'nose/nose-hump-incr': 0.0, 'nose/nose-point-width-incr': 0.45, 'nose/nose-width3-incr': 0.30, 'nose/nose-width2-incr': 0.0, 'nose/nose-scale-horiz-incr': 0.0, 'nose/nose-flaring-incr': 0.05, 'mouth/mouth-trans-down': 0.40, 'nose/nose-point-down': 0.05, 'nose/nose-scale-horiz-decr': 0.0, 'nose/nose-nostrils-angle-down': 0.1,
            'mouth/mouth-lowerlip-volume-incr': 0.75, 'mouth/mouth-upperlip-volume-incr': 0.9, 'mouth/mouth-upperlip-height-incr': 0.35, 'mouth/mouth-lowerlip-width-decr': 0.20, 'mouth/mouth-scale-horiz-incr': 0.40, 'mouth/mouth-cupidsbow-incr': 0.6, 'mouth/mouth-lowerlip-height-incr': 0.60, 'mouth/mouth-lowerlip-middle-up': 0.0, 'mouth/mouth-upperlip-middle-down': 0.15, 'mouth/mouth-angles-up': 0.05,
            'eyebrows/eyebrows-trans-down': 0.45, 'eyebrows/eyebrows-trans-forward': 0.15,
            **{'cheek/' + k: v for k, v in LR({'cheek-bones-incr': 0.25, 'cheek-volume-decr': 0.10, 'cheek-inner-decr': 0.0}).items()},
            **{'ears/' + k: v for k, v in LR({'ear-wing-incr': 0.22, 'ear-scale-incr': 0.05, 'ear-shape-round': 0.6, 'ear-lobe-incr': 0.3}).items()},
            **{'eyes/' + k: v for k, v in LR({'eye-eyefold-down': 0.45, 'eye-height2-decr': 0.45, 'eye-trans-in': 0.35, 'eye-bag-incr': 0.15, 'eye-scale-decr': 0.0, 'eye-scale-incr': 0.80}).items()}},
    'ANT': {'head/head-rectangular': 0.22, 'head/head-square': 0.0, 'head/head-oval': 0.32, 'head/head-age-decr': 0.8, 'chin/chin-width-incr': 0.10, 'chin/chin-width-decr': 0.0, 'chin/chin-bones-incr': 0.05, 'chin/chin-prominent-incr': 0.05, 'chin/chin-height-incr': 0.05,
            'nose/nose-scale-vert-incr': 0.10, 'nose/nose-hump-incr': 0.0, 'nose/nose-point-width-incr': 0.35, 'nose/nose-width3-incr': 0.0, 'nose/nose-point-down': 0.0, 'nose/nose-scale-horiz-decr': 0.0, 'nose/nose-nostrils-angle-down': 0.1,
            'mouth/mouth-lowerlip-volume-incr': 0.90, 'mouth/mouth-upperlip-volume-incr': 0.95, 'mouth/mouth-scale-horiz-incr': 0.05, 'mouth/mouth-lowerlip-middle-up': 0.4, 'mouth/mouth-upperlip-middle-down': 0.4, 'mouth/mouth-angles-up': 0.20,
            'eyebrows/eyebrows-trans-down': 0.45, 'eyebrows/eyebrows-trans-forward': 0.10,
            **{'cheek/' + k: v for k, v in LR({'cheek-bones-incr': 0.0, 'cheek-volume-decr': 0.0, 'cheek-volume-incr': 0.15, 'cheek-inner-decr': 0.0}).items()},
            **{'ears/' + k: v for k, v in LR({'ear-wing-incr': 0.34, 'ear-scale-incr': 0.05, 'ear-shape-round': 0.6, 'ear-lobe-incr': 0.2}).items()},
            **{'eyes/' + k: v for k, v in LR({'eye-eyefold-down': 0.50, 'eye-height2-decr': 0.28, 'eye-trans-in': 0.0, 'eye-trans-out': 0.10, 'eye-bag-incr': 0.05, 'eye-scale-decr': 0.0, 'eye-scale-incr': 0.65}).items()}},
    'RUS': {'head/head-rectangular': 0.42, 'head/head-square': 0.0, 'head/head-oval': 0.20, 'head/head-age-decr': 0.3, 'chin/chin-width-incr': 0.08, 'chin/chin-width-decr': 0.0, 'chin/chin-bones-incr': 0.35, 'chin/chin-prominent-incr': 0.60, 'chin/chin-height-incr': 0.05,
            'nose/nose-scale-vert-incr': 0.15, 'nose/nose-hump-incr': 0.0, 'nose/nose-point-width-incr': 0.20, 'nose/nose-width3-incr': 0.0, 'nose/nose-point-down': 0.10, 'nose/nose-scale-horiz-decr': 0.10, 'nose/nose-nostrils-angle-down': 0.1,
            'mouth/mouth-lowerlip-volume-incr': 0.75, 'mouth/mouth-upperlip-volume-incr': 0.80, 'mouth/mouth-scale-horiz-incr': 0.05, 'mouth/mouth-lowerlip-middle-up': 0.4, 'mouth/mouth-upperlip-middle-down': 0.4, 'mouth/mouth-angles-up': 0.25,
            'eyebrows/eyebrows-trans-down': 0.45, 'eyebrows/eyebrows-trans-forward': 0.10,
            **{'cheek/' + k: v for k, v in LR({'cheek-bones-incr': 0.25, 'cheek-volume-decr': 0.50, 'cheek-inner-decr': 0.1}).items()},
            **{'ears/' + k: v for k, v in LR({'ear-wing-incr': 0.26, 'ear-scale-incr': 0.05, 'ear-shape-round': 0.6, 'ear-lobe-incr': 0.2}).items()},
            **{'eyes/' + k: v for k, v in LR({'eye-eyefold-down': 0.40, 'eye-height2-decr': 0.15, 'eye-trans-in': 0.20, 'eye-bag-incr': 0.15, 'eye-scale-decr': 0.0, 'eye-scale-incr': 0.70}).items()}},
    'HAD': {'head/head-rectangular': 0.05, 'head/head-square': 0.0, 'head/head-oval': 0.30, 'head/head-age-decr': 0.5, 'chin/chin-width-incr': 0.05, 'chin/chin-width-decr': 0.0, 'chin/chin-bones-incr': 0.05, 'chin/chin-prominent-incr': 0.05, 'chin/chin-height-incr': 0.05,
            'nose/nose-scale-vert-incr': 0.0, 'nose/nose-scale-vert-decr': 0.10, 'nose/nose-hump-incr': 0.0, 'nose/nose-point-width-incr': 0.80, 'nose/nose-width3-incr': 0.70, 'nose/nose-scale-horiz-incr': 0.25, 'nose/nose-flaring-incr': 0.25, 'nose/nose-point-down': 0.10, 'nose/nose-scale-horiz-decr': 0.0, 'nose/nose-nostrils-angle-down': 0.1,
            'mouth/mouth-lowerlip-volume-incr': 0.10, 'mouth/mouth-upperlip-volume-incr': 0.20, 'mouth/mouth-scale-horiz-incr': 0.20, 'mouth/mouth-lowerlip-middle-up': 0.4, 'mouth/mouth-upperlip-middle-down': 0.4, 'mouth/mouth-angles-up': 0.35, 'mouth/mouth-trans-up': 0.1,
            'eyebrows/eyebrows-trans-down': 0.25, 'eyebrows/eyebrows-trans-forward': 0.05,
            **{'cheek/' + k: v for k, v in LR({'cheek-bones-incr': 0.05, 'cheek-volume-decr': 0.0, 'cheek-inner-decr': 0.0}).items()},
            **{'ears/' + k: v for k, v in LR({'ear-wing-incr': 0.22, 'ear-scale-incr': 0.08, 'ear-shape-round': 0.7, 'ear-lobe-incr': 0.2}).items()},
            **{'eyes/' + k: v for k, v in LR({'eye-eyefold-down': 0.35, 'eye-height2-decr': 0.10, 'eye-trans-in': 0.20, 'eye-bag-incr': 0.15, 'eye-scale-decr': 0.0, 'eye-scale-incr': 0.10}).items()}},
    'VER': {'head/head-rectangular': 0.10, 'head/head-square': 0.0, 'head/head-oval': 0.22, 'head/head-age-decr': 0.1, 'chin/chin-width-incr': 0.0, 'chin/chin-width-decr': 0.1, 'chin/chin-bones-incr': 0.15, 'chin/chin-prominent-incr': 0.10, 'chin/chin-height-incr': 0.15, 'chin/chin-cleft-incr': 0.15,
            'nose/nose-scale-vert-incr': 0.0, 'nose/nose-scale-vert-decr': 0.25, 'nose/nose-hump-incr': 0.1, 'nose/nose-point-width-incr': 0.35, 'nose/nose-width3-incr': 0.15, 'nose/nose-point-down': 0.0, 'mouth/mouth-trans-up': 0.25, 'nose/nose-scale-horiz-decr': 0.0, 'nose/nose-nostrils-angle-down': 0.15,
            'mouth/mouth-lowerlip-volume-incr': 0.9, 'mouth/mouth-upperlip-volume-incr': 0.9, 'mouth/mouth-scale-horiz-incr': 0.20, 'mouth/mouth-lowerlip-middle-up': 0.4, 'mouth/mouth-upperlip-middle-down': 0.4, 'mouth/mouth-angles-up': 0.05,
            'eyebrows/eyebrows-trans-down': 0.45, 'eyebrows/eyebrows-trans-forward': 0.15,
            **{'cheek/' + k: v for k, v in LR({'cheek-bones-incr': 0.25, 'cheek-volume-decr': 0.35, 'cheek-inner-decr': 0.1}).items()},
            **{'ears/' + k: v for k, v in LR({'ear-wing-incr': 0.24, 'ear-scale-incr': 0.10, 'ear-shape-round': 0.7, 'ear-lobe-incr': 0.3}).items()},
            **{'eyes/' + k: v for k, v in LR({'eye-eyefold-down': 0.75, 'eye-height2-decr': 0.60, 'eye-trans-in': 0.30, 'eye-bag-incr': 0.25, 'eye-scale-decr': 0.0, 'eye-scale-incr': 0.0, 'eye-height2-incr': 0.0}).items()}},
    'COL': {'head/head-rectangular': 0.0, 'head/head-square': 0.05, 'head/head-oval': 0.5, 'head/head-age-decr': 0.4, 'chin/chin-width-incr': 0.0, 'chin/chin-width-decr': 0.25, 'chin/chin-bones-incr': 0.1, 'chin/chin-prominent-incr': 0.1, 'chin/chin-height-incr': 0.0,
            'nose/nose-scale-vert-incr': 0.15, 'nose/nose-hump-incr': 0.0, 'nose/nose-point-width-incr': 0.25, 'nose/nose-point-down': 0.0, 'nose/nose-scale-horiz-decr': 0.0, 'nose/nose-nostrils-angle-down': 0.1,
            'mouth/mouth-lowerlip-volume-incr': 0.9, 'mouth/mouth-upperlip-volume-incr': 0.9, 'mouth/mouth-scale-horiz-incr': 0.05, 'mouth/mouth-lowerlip-middle-up': 0.4, 'mouth/mouth-upperlip-middle-down': 0.45, 'mouth/mouth-angles-up': 0.3,
            'eyebrows/eyebrows-trans-down': 0.35, 'eyebrows/eyebrows-trans-forward': 0.0,
            **{'cheek/' + k: v for k, v in LR({'cheek-bones-incr': 0.15, 'cheek-volume-decr': 0.25, 'cheek-inner-decr': 0.0}).items()},
            **{'eyes/' + k: v for k, v in LR({'eye-eyefold-down': 0.15, 'eye-scale-decr': 0.0, 'eye-scale-incr': 0.15, 'eye-height2-incr': 0.0}).items()}},
    'GAS': {'head/head-rectangular': 0.1, 'head/head-oval': 0.6, 'chin/chin-width-incr': 0.0, 'chin/chin-width-decr': 0.5, 'chin/chin-bones-incr': 0.1, 'chin/chin-prominent-incr': 0.1, 'chin/chin-height-incr': 0.05,
            'nose/nose-scale-vert-incr': 0.35, 'nose/nose-hump-incr': 0.1, 'nose/nose-point-width-decr': 0.0, 'nose/nose-point-down': 0.35, 'nose/nose-scale-horiz-decr': 0.1, 'nose/nose-nostrils-angle-down': 0.3,
            'mouth/mouth-lowerlip-volume-incr': 0.5, 'mouth/mouth-upperlip-volume-incr': 0.4, 'mouth/mouth-scale-horiz-incr': 0.15, 'mouth/mouth-lowerlip-middle-up': 0.45, 'mouth/mouth-upperlip-middle-down': 0.6, 'mouth/mouth-angles-up': 0.35,
            'eyebrows/eyebrows-trans-down': 0.0, 'eyebrows/eyebrows-trans-forward': 0.0,
            **{'cheek/' + k: v for k, v in LR({'cheek-bones-incr': 0.2, 'cheek-volume-decr': 0.35, 'cheek-inner-decr': 0.1}).items()},
            **{'eyes/' + k: v for k, v in LR({'eye-eyefold-down': 0.0, 'eye-scale-decr': 0.0, 'eye-scale-incr': 0.2, 'eye-height2-incr': 0.12}).items()}},
}


def target(name, n):
    d = np.zeros((n, 3))
    with gzip.open(TG + name + '.target.gz', 'rt') as f:
        for ln in f:
            p = ln.split()
            if len(p) == 4 and p[0][0] != '#':
                x, y, z = map(float, p[1:]); d[int(p[0])] = (x * 0.1, -z * 0.1, y * 0.1)
    return d


def full_body():
    body = bpy.data.objects['Driver.body']; kb = body.data.shape_keys.key_blocks
    B = np.array([v.co for v in kb['Basis'].data]); F = B.copy()
    skip = ('eye', 'brow', 'jaw', 'mouth', 'cheek', 'nose', 'tongue')
    for k in kb:
        if k.name != 'Basis' and k.value and not (k.name.startswith(skip) and '-' not in k.name):
            F += (np.array([v.co for v in k.data]) - B) * k.value
    return F, {k.name: k.value for k in kb}


def sm(t):
    t = np.clip(t, 0, 1); return t * t * (3 - 2 * t)


def face_delta(code):
    F, cur = full_body(); D = np.zeros_like(F)
    for name, w in FACES[code].items():
        dw = w - cur.get(name.split('/')[1], 0.0)
        if abs(dw) > 1e-4 and os.path.exists(TG + name + '.target.gz'):
            D += target(name, len(F)) * dw
    x, y, z = F.T
    keep = sm((z - 1.50) / 0.06) * (1 - sm((z - (1.735 + 0.25 * np.clip(-0.10 - y, 0, 1))) / 0.03)) * (1 - 0.0 * x)
    D = D * keep[:, None]
    if code in JAW:
        P = F + D; t, lift, *z0 = JAW[code]; z0 = z0[0] if z0 else 1.626; f = sm((-.030 - P[:, 1]) / .045) * sm((P[:, 2] - 1.535) / .025); k = sm((z0 - P[:, 2]) / (z0 - 1.582))
        D[:, 0] -= P[:, 0] * t * k * f; D[:, 2] += lift * f * sm((np.abs(P[:, 0]) - .022) / .030) * sm((1.622 - P[:, 2]) / .028)
    if code in SHORT:
        P = F + D; D[:, 2] += SHORT[code] * np.clip(1.684 - P[:, 2], 0, .125) * sm((-.030 - P[:, 1]) / .050) * sm((P[:, 2] - 1.530) / .030)
    if code in EARS:
        P = F + D; s, dn, wd = EARS[code]; e = sm((np.abs(P[:, 0]) - .073) / .007) * sm((P[:, 1] + .080) / .010) * sm((.010 - P[:, 1]) / .010) * sm((P[:, 2] - 1.625) / .012) * sm((1.750 - P[:, 2]) / .022)
        D[:, 2] -= ((P[:, 2] - 1.640) * (1 - s) + dn) * e
        D[:, 0] += np.sign(P[:, 0]) * np.clip(np.abs(P[:, 0]) - .073, 0, .03) * wd * sm((P[:, 2] - 1.632) / .014) * sm((1.712 - P[:, 2]) / .030) * e
    if code in TAPER:
        P = F + D; ax = np.abs(P[:, 0]); e = sm((P[:, 1] + .085) / .012) * sm((.016 - P[:, 1]) / .012) * sm((P[:, 2] - 1.612) / .012) * sm((1.750 - P[:, 2]) / .022); k = TAPER[code] + (1 - TAPER[code]) * sm((P[:, 2] - 1.628) / .062)
        D[:, 0] -= np.sign(P[:, 0]) * np.maximum(0, ax - .0695) * (1 - k) * e
    if code in SKULL:
        P = F + D; h, w = SKULL[code]; D[:, 2] -= np.maximum(0, P[:, 2] - 1.725) * (1 - h) * sm((P[:, 2] - 1.725) / .030); D[:, 0] -= P[:, 0] * (1 - w) * sm((P[:, 2] - 1.625) / .045)
    return F, D


def apply(code, names=('DRV_Head', 'DRV_Eyebrows', 'DRV_Eyelashes', 'DRV_Eyes', 'DRV_Teeth', 'DRV_Tongue')):
    F, D = face_delta(code); kd = KDTree(len(F))
    for i, c in enumerate(F):
        kd.insert(Vector(c), i)
    kd.balance(); out = {}
    for n in names:
        o = bpy.data.objects[n]; me = o.data
        co = np.array([v.co for v in me.vertices]); d = np.zeros_like(co)
        for i, c in enumerate(co):
            near = kd.find_n(Vector(c), 1 if n == 'DRV_Head' else 6); w = np.array([1 / (q[2] + 1e-4) for q in near])
            d[i] = (D[[q[1] for q in near]] * w[:, None]).sum(0) / w.sum()
        if n == 'DRV_Eyes':                     # eyeballs move rigidly, or they would stop being round
            for s in (co[:, 0] > 0, co[:, 0] <= 0):
                d[s] = d[s].mean(0)
        if me.shape_keys:
            K = me.shape_keys.key_blocks; b0 = np.array([v.co for v in K[0].data])
            for k, w in POSE.get(code, {}).items():
                if k in K: d += (np.array([v.co for v in K[k].data]) - b0) * w
        if n in ('DRV_Teeth', 'DRV_Tongue'): d[:, 1] += .005
        if me.shape_keys:
            for k in me.shape_keys.key_blocks:
                a = np.array([v.co for v in k.data]) + d; k.data.foreach_set('co', a.astype(np.float32).ravel())
        me.vertices.foreach_set('co', (co + d).astype(np.float32).ravel()); me.update(); out[n] = d
    b = bpy.data.objects['DRV_Eyebrows'].data; k = BROWS.get(code, 1.0)      # fuller brows: taller strip, inner ends kept low
    for s in (() if code in ARCH else (1, -1)):
        ids = [v.index for v in b.vertices if v.co.x * s > 0]; lay = [q.data for q in b.shape_keys.key_blocks]
        c = np.array([b.vertices[i].co for i in ids]); fit = np.polyfit(c[:, 0], c[:, 2], 3)
        for i, q in zip(ids, c):
            dz = (q[2] - np.polyval(fit, q[0])) * (k - 1) - .0015
            for L in lay: L[i].co.z += dz; L[i].co.y -= .0006
            b.vertices[i].co.z += dz
    if code in ARCH:
        X, Z, T = (np.array(q, float) for q in ARCH[code]); lay = [q.data for q in b.shape_keys.key_blocks]; dm = out['DRV_Eyebrows']
        for s in (1, -1):
            ids = [v.index for v in b.vertices if v.co.x * s > 0]; c = np.array([b.vertices[i].co for i in ids]); ax = np.abs(c[:, 0]) * 1000; up = dm[ids, 2].mean(); UP[code] = float(up); g = np.linspace(9, 59, 26)
            mid = np.array([(c[np.abs(ax - q) < 4, 2].min() + c[np.abs(ax - q) < 4, 2].max()) / 2 for q in g])
            for i, q, a in zip(ids, c, ax):
                dz = np.interp(a, X, Z) / 1000 + up + (q[2] - np.interp(a, g, mid)) * np.interp(a, X, T) - q[2]
                for L in lay: L[i].co.z += dz; L[i].co.y -= .0006
                b.vertices[i].co.z += dz
    if code in LASH:
        e = bpy.data.objects['DRV_Eyes'].data; kd = KDTree(len(e.vertices)); [kd.insert(v.co, v.index) for v in e.vertices]; kd.balance(); m = bpy.data.objects['DRV_Eyelashes'].data; lay = [q.data for q in m.shape_keys.key_blocks] if m.shape_keys else []
        for v in m.vertices:
            p, _, r = kd.find(v.co); dv = (p - v.co) * (max(0, r - .0022) / max(r, 1e-6)) * (1 - LASH[code])
            for L in lay: L[v.index].co += dv
            v.co += dv
    print('face', code, 'max move mm', round(float(np.abs(D).max()) * 1000, 1))
    return out
