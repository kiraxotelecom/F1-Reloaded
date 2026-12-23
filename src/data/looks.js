// Per-driver looks (driver v3). A driver listed in LOOKS gets the individual model; everyone else keeps the shared v2 figure.
// KITS: per team. slots = logo positions if not the default (decals_<slots>.glb), logos = extra logo files, suit = panel mask assets/drivers/v3/suit_<suit>.png, colours [main, R, G, B]; gloves / boots: [main, panel, piping, trim].
// LOOKS: per driver. face -> <face>_face.bin / _skin / _orm, hair -> hair_<hair>.glb, flag: upright stripes, or {bands (lying), sun}, gloves / boots / collar: own colours, hips: 1 = slimmer hips and thighs, hands: bare hands in this skin colour (gloves only in the car), strip: sun strip of the visor, belt: name on the belt, h = height (m), w = build (1 = v2), helmet -> art in drivers/kit.js.
// Files are made by tools/driver_v3/build.py.
export const KITS={
  redbull:{suit:'redbull',slots:'redbull',logos:{bulls:'logo_bulls.png',bullsW:'logo_bulls_white.png',rb:'logo_redbull.png'},c:['#0e152b','#d8202b','#fdb913','#070b16'],gloves:['#0e152b','#0e152b','#d8202b','#0b1122'],bootMask:'alpine',boots:['#131c34','#131c34','#d8202b','#0b0f1a'],cap:['#0e1425','#d8202b']},
  alpine:{suit:'alpine',c:['#0d0f16','#dd6fa8','#0f74bd','#f3f3f5'],gloves:['#0f1016','#0f1016','#dd6fa8','#1b1d24'],bootMask:'alpine',boots:['#151d33','#151d33','#dd6fa8','#0b0f1a'],cap:['#0d0f16','#dd6fa8'],
    team:'ALPINE',logo:'alpineA',band:{ink:'#0c3f94',edge:'#ffffff'},accent:'#ee86b9'},
};
export const LOOKS={
  VER:{kit:'redbull',face:'VER',hair:'sidepart',hairColor:'#584130',brow:'#4a3220',matteBrow:true,eyes:'greygreen',eyeTint:'#c9c1bb',h:1.81,w:1.0,hips:1,helmet:'leeuw',visor:'#1a2c6c',strip:{c:'#18213f',t:'KIRA VAULT'},flag:{bands:['#ae1c28','#ffffff','#21468b']},hands:'#dda48c',belt:'MAX'},
  HAD:{kit:'redbull',face:'HAD',hair:'crop',hairColor:'#2a201b',brow:'#120c09',matteBrow:true,eyes:'darkbrown',eyeTint:'#cbc2bb',h:1.71,w:0.97,hips:1,helmet:'braise',visor:'#1f56a8',strip:{c:'#12151f',t:'KIRA VAULT'},flag:['#1c3fa0','#ffffff','#e0202c']},
  COL:{kit:'alpine',face:'COL',hair:'wavy',hairColor:'#46301f',brow:'#1d110b',matteBrow:true,eyes:'greyhazel',h:1.75,w:0.94,helmet:'albiceleste',visor:'#2f78b8',flag:{bands:['#5aa5dc','#ffffff','#5aa5dc'],sun:'#f6b40e'},
    gloves:['#0d1528','#0d1528','#dd6fa8','#141d33'],boots:['#141c2e','#141c2e','#2b8fd8','#0b0f1a'],collar:'#f08cc0'},
  GAS:{kit:'alpine',face:'GAS',hair:'fringe',hairColor:'#442f22',brow:'#2e1c12',eyes:'greyblue',h:1.77,w:0.95,helmet:'hexagone',visor:'#2a6fc0',flag:['#1c3fa0','#ffffff','#e0202c']},
};
