// Per-driver looks (driver v3). A driver listed in LOOKS gets the individual model; everyone else keeps the shared v2 figure.
// KITS: per team. slots = logo positions if not the default (decals_<slots>.glb), logos = extra logo files, suit = panel mask assets/drivers/v3/suit_<suit>.png, colours [main, R, G, B]; gloves / boots: [main, panel, piping, trim].
// LOOKS: per driver. face -> <face>_face.bin / _skin / _orm, hair -> hair_<hair>.glb, flag: upright stripes, or {bands (lying), sun}, gloves / boots / collar: own colours, hips: 1 = slimmer hips and thighs, hands: bare hands in this skin colour (gloves only in the car), strip: sun strip of the visor, belt: name on the belt, h = height (m), w = build (1 = v2), helmet -> art in drivers/kit.js.
// Files are made by tools/driver_v3/build.py.
export const KITS={
  mercedes:{suit:'mercedes',slots:'mercedes',logos:{star:'logo_star.png'},c:['#080a10','#0a857d','#c3cad1','#0b0d12'],gloves:['#080a10','#080a10','#0a857d','#101319'],bootMask:'alpine',boots:['#090b10','#090b10','#0a857d','#08090c'],cap:['#0b0d12','#14a79d']},
  ferrari:{suit:'ferrari',slots:'ferrari',logos:{shield:'logo_ferrari.png',shell:'logo_shell.png'},c:['#8c0a15','#f1f0ec','#4f060c','#ffcb05'],gloves:['#8c0a15','#8c0a15','#f1f0ec','#1a0d0e'],bootMask:'alpine',boots:['#7e0a14','#7e0a14','#eceae6','#3c070c'],cap:['#8c0a15','#6d0911']},
  ferrari16:{suit:'ferrari',slots:'ferrari16',logos:{shield:'logo_ferrari.png',shell:'logo_shell.png'},c:['#8c0a15','#f1f0ec','#4f060c','#ffcb05'],gloves:['#8c0a15','#8c0a15','#f1f0ec','#1a0d0e'],bootMask:'alpine',boots:['#7e0a14','#7e0a14','#eceae6','#3c070c'],cap:['#8c0a15','#6d0911']},
  redbull:{suit:'redbull',slots:'redbull',logos:{bulls:'logo_bulls.png',bullsW:'logo_bulls_white.png',rb:'logo_redbull.png'},c:['#0e152b','#d8202b','#fdb913','#070b16'],gloves:['#0e152b','#0e152b','#d8202b','#0b1122'],bootMask:'alpine',boots:['#131c34','#131c34','#d8202b','#0b0f1a'],cap:['#0e1425','#d8202b']},
  mclaren:{suit:'mclaren',slots:'mclaren',logos:{mcl:'logo_mclaren.png',mclW:'logo_mclaren_white.png',okx:'logo_okx.png',bot:'logo_android.png',android:'logo_android_word.png'},c:['#f0680c','#0d0f13','#f0680c','#0d0f13'],gloves:['#0e1014','#0e1014','#ff7410','#0b0c0f'],bootMask:'alpine',boots:['#0d0f13','#0d0f13','#ff6a10','#08090b'],cap:['#f0680c','#0d0f13']},
  mclaren81:{suit:'mclaren',slots:'mclaren81',logos:{mcl:'logo_mclaren.png',mclW:'logo_mclaren_white.png',okx:'logo_okx.png',bot:'logo_android.png',android:'logo_android_word.png'},c:['#f0680c','#0d0f13','#f0680c','#0d0f13'],gloves:['#0e1014','#0e1014','#ff7410','#0b0c0f'],bootMask:'alpine',boots:['#0d0f13','#0d0f13','#ff6a10','#08090b'],cap:['#f0680c','#0d0f13']},
  alpine:{suit:'alpine',c:['#0d0f16','#dd6fa8','#0f74bd','#f3f3f5'],gloves:['#0f1016','#0f1016','#dd6fa8','#1b1d24'],bootMask:'alpine',boots:['#151d33','#151d33','#dd6fa8','#0b0f1a'],cap:['#0d0f16','#dd6fa8'],
    team:'ALPINE',logo:'alpineA',band:{ink:'#0c3f94',edge:'#ffffff'},accent:'#ee86b9'},
};
KITS.mercedes_sh={...KITS.mercedes,suit:'mercedes_sh'};      // with the shoulder stripes
// second driver of each team: own glove colour, so teammates can be told apart [main, panel, piping, trim]
export const GLOVES2={
  HAD:['#c21f2a','#c21f2a','#fdb913','#0e152b'],ANT:['#0b8f86','#0b8f86','#e6eaec','#080a10'],COL:['#d4659f','#d4659f','#f3f3f5','#0d1528'],
  LIN:['#1634cc','#1634cc','#f4f4f4','#14161b'],HAM:['#e4e3e0','#e4e3e0','#b0101e','#8c0a15'],PIA:['#f0680c','#f0680c','#0d0f13','#0d0f13'],
  STR:['#b9c800','#b9c800','#0f4a3a','#14161b'],SAI:['#eef1f5','#eef1f5','#1868db','#14161b'],BEA:['#d1002a','#d1002a','#f4f4f4','#14161b'],
  BOR:['#d80a35','#d80a35','#f4f4f4','#14161b'],BOT:['#d4d4d4','#d4d4d4','#2b2b2b','#14161b'],
};
export const LOOKS={
  VER:{kit:'redbull',face:'VER',hair:'sidepart',hairColor:'#584130',brow:'#4a3220',matteBrow:true,eyes:'greygreen',eyeTint:'#c9c1bb',h:1.81,w:1.0,hips:1,helmet:'leeuw',visor:'#1a2c6c',strip:{c:'#18213f',t:'KIRA VAULT'},flag:{bands:['#ae1c28','#ffffff','#21468b']},hands:'#dda48c',belt:'MAX'},
  HAD:{kit:'redbull',face:'HAD',hair:'crop',hairColor:'#2a201b',brow:'#120b07',matteBrow:true,eyes:'darkbrown',eyeTint:'#cbc2bb',h:1.71,w:0.97,hips:1,helmet:'braise',visor:'#1f56a8',strip:{c:'#12151f',t:'KIRA VAULT'},flag:['#1c3fa0','#ffffff','#e0202c']},
  ANT:{kit:'mercedes_sh',face:'ANT',hair:'curls',hairColor:'#43352b',brow:'#5e2f16',matteBrow:true,eyes:'darkbrown',eyeTint:'#cdc5c0',h:1.72,w:0.95,hips:1,helmet:'tricolore',visor:'#1c4a9c',strip:{c:'#eceef1',t:'KIRA VAULT',ink:'#0a0c11'},flag:['#0a8a45','#f4f5f7','#cc2433']},
  LEC:{kit:'ferrari16',face:'LEC',hair:'tumble',hairColor:'#332015',brow:'#22150d',matteBrow:true,eyes:'greygreen',eyeTint:'#c8c4be',h:1.80,w:0.95,hips:1,helmet:'principe',visor:'#5a3038',visor2:'#1c0d12',strip:{c:'#f1f0ec',t:'KIRA VAULT',ink:'#14110d'},flag:{bands:['#ce1126','#ffffff']}},
  HAM:{kit:'ferrari',face:'HAM',hair:'braids',hairColor:'#523c2e',brow:'#120c09',matteBrow:true,eyes:'darkbrown',eyeTint:'#bfb2a8',h:1.74,w:0.98,hips:1,helmet:'ambra',visor:'#5a3038',visor2:'#1c0d12',strip:{c:'#f1f0ec',t:'KIRA VAULT',ink:'#14110d',ends:'#e8a90a'},flag:'GB'},
  RUS:{kit:'mercedes',face:'RUS',hair:'quiff',hairColor:'#43301f',brow:'#2e1d12',matteBrow:true,eyes:'greygreen',eyeTint:'#ced2d6',h:1.85,w:0.95,hips:1,helmet:'zephyr',visor:'#1c4a9c',strip:{c:'#1e8fb6',t:'KIRA VAULT',ink:'#0a0c11'},flag:'GB'},
  NOR:{kit:'mclaren',face:'NOR',hair:'mop',hairColor:'#402b1f',brow:'#2b1c13',matteBrow:true,eyes:'hazel',eyeTint:'#aca093',h:1.71,w:0.96,hips:1,helmet:'lumen',visor:'#5a2c3a',visor2:'#160b10',strip:{c:'#14161a',logo:'mclW',t:'McLAREN',ink:'#fff',ends:'#22252b'},flag:'GB'},
  PIA:{kit:'mclaren81',face:'PIA',hair:'curtain',hairColor:'#4a3426',brow:'#38261a',matteBrow:true,eyes:'hazel',eyeTint:'#a98468',h:1.78,w:0.95,hips:1,helmet:'oscar',visor:'#5a2c3a',visor2:'#160b10',strip:{c:'#14161a',logo:'mclW',t:'McLAREN',ink:'#fff',ends:'#22252b'},flag:'AU'},
  COL:{kit:'alpine',face:'COL',hair:'wavy',hairColor:'#46301f',brow:'#1d110b',matteBrow:true,eyes:'greyhazel',h:1.75,w:0.94,helmet:'albiceleste',visor:'#2f78b8',flag:{bands:['#5aa5dc','#ffffff','#5aa5dc'],sun:'#f6b40e'},
    boots:['#141c2e','#141c2e','#2b8fd8','#0b0f1a'],collar:'#f08cc0'},
  GAS:{kit:'alpine',face:'GAS',hair:'fringe',hairColor:'#442f22',brow:'#2e1c12',eyes:'greyblue',h:1.77,w:0.95,helmet:'hexagone',visor:'#2a6fc0',flag:['#1c3fa0','#ffffff','#e0202c']},
};
