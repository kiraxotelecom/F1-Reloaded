#!/bin/zsh
# Build game cars from the raw downloads in assets/src/cars/<team>/ (gitignored).
#   tools/build_cars.sh            -> all teams
#   tools/build_cars.sh ferrari    -> one team
# Output: assets/cars/<team>_hi.glb  LOD0 (player car, showroom): split nodes, simplified, 1024 webp textures
#         assets/cars/<team>.glb     LOD1 + "lod2" node (AI cars): one baked 1024 atlas, ~15k / ~2k tris
set -e
cd "${0:A:h}/.."
B=/Applications/Blender.app/Contents/MacOS/Blender
GT=(npx -y @gltf-transform/cli@4)
SRC=assets/src/cars; BUILD=assets/src/build; OUT=assets/cars
mkdir -p $BUILD $OUT

typeset -A SOURCES
SOURCES=(
  red_bull      rb22/rb22_sketchfab.glb
  racing_bulls  racing_bulls/gltf/scene.gltf
  mercedes      mercedes/2026_mercedes_w17.glb
  ferrari       ferrari/2026_ferrari_sf-26.glb
  mclaren       mclaren/gltf/scene.gltf
  aston_martin  aston_martin/gltf/scene.gltf
  alpine        alpine/alpine_a523_2023.glb
  haas          haas/2026_haas_vf-26.glb
  audi          audi/2026_audi_r26.glb
  cadillac      cadillac/2026_cadillac_mac-26.glb
)
teams=(${@:-${(k)SOURCES}})
for t in $teams; do
  s=$SRC/${SOURCES[$t]}
  [[ -f $s ]] || { echo "!! $t: missing $s"; continue }
  echo "== $t"
  $B -b --factory-startup --python tools/blender_split.py -- $PWD/$s $PWD/$BUILD/${t}_split.glb 2>&1 | grep -E "^(wheel|wheels|wing|normalised|EXPORTED)|Error" || true
  $GT optimize $BUILD/${t}_split.glb $OUT/${t}_hi.glb --compress quantize --texture-compress webp --texture-size 1024 \
      --simplify-ratio 0.2 --simplify-error 0.002 --join-named false --flatten false 2>&1 | grep -E "^info" || true
  $B -b --factory-startup --python tools/blender_lod.py -- $PWD/$BUILD/${t}_split.glb $PWD/$BUILD/${t}_lod.glb 1024 2>&1 | grep -E "tris|EXPORTED|Error" || true
  $GT optimize $BUILD/${t}_lod.glb $OUT/${t}.glb --compress quantize --texture-compress webp --texture-size 1024 \
      --simplify false --join-named false --flatten false 2>&1 | grep -E "^info" || true
done
ls -la $OUT
