// Per-driver looks (driver v3). A driver listed in LOOKS gets the individual model; everyone else keeps the shared v2 figure.
// KITS: per team. suit = panel mask assets/drivers/v3/suit_<suit>.png, colours [main, R, G, B]; gloves / boots: [main, panel, piping, trim].
// LOOKS: per driver. face -> <face>_face.bin / _skin / _orm, hair -> hair_<hair>.glb, flag: upright stripes, or {bands (lying), sun}, gloves / boots / collar: own colours, h = height (m), w = build (1 = v2), helmet -> art in drivers/kit.js.
// Files are made by tools/driver_v3/build.py.
export const KITS={
  alpine:{suit:'alpine',c:['#0d0f16','#dd6fa8','#0f74bd','#f3f3f5'],gloves:['#0f1016','#0f1016','#dd6fa8','#1b1d24'],bootMask:'alpine',boots:['#151d33','#151d33','#dd6fa8','#0b0f1a'],cap:['#0d0f16','#dd6fa8'],
    team:'ALPINE',logo:'alpineA',band:{ink:'#0c3f94',edge:'#ffffff'},accent:'#ee86b9'},
};
export const LOOKS={
  COL:{kit:'alpine',face:'COL',hair:'wavy',hairColor:'#46301f',brow:'#1d110b',matteBrow:true,eyes:'greyhazel',h:1.75,w:0.94,helmet:'albiceleste',visor:'#2f78b8',flag:{bands:['#5aa5dc','#ffffff','#5aa5dc'],sun:'#f6b40e'},
    gloves:['#0d1528','#0d1528','#dd6fa8','#141d33'],boots:['#141c2e','#141c2e','#2b8fd8','#0b0f1a'],collar:'#f08cc0'},
  GAS:{kit:'alpine',face:'GAS',hair:'fringe',hairColor:'#442f22',brow:'#2e1c12',eyes:'greyblue',h:1.77,w:0.95,helmet:'hexagone',visor:'#2a6fc0',flag:['#1c3fa0','#ffffff','#e0202c']},
};
