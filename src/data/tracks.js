// Circuit registry, in 2026 calendar order. `sectors` = S1/S2 end as a fraction of the lap (approximate).
// env = lighting / white balance / sky per venue (sun [azimuth°, elevation°]).
// Centrelines: TUMFTM racetrack-database (LGPL-3.0), converted by tools/track2json.py.
// circuits raced by day or by night (times): `env` is the look for the time chosen (tod.v, saved with the settings)
export const tod={v:'night'};
const YAS={
  night:{night:true,stars:1,fireworks:true,skyRamp:[[0,.05,.032,.04],[.1,.012,.015,.042],[.5,.0015,.003,.01]],lamps:true,skySun:[.62,62],sun:[120,62],sunColor:0xf0f4ff,sunI:3.2,sky:0x05070f,fog:0x1a1420,fogNear:500,fogFar:5200,hemi:[0x5c6c9c,0x2c2824,0.4],exposure:1.05,floodAmb:[.40,.42,.47],gloss:.2,grade:{sat:1.15,con:1.17,warm:0,vig:0.25},ground:0x1a1712},
  // the Grand Prix starts at sunset: gold on the horizon, rose, then deep blue with the first stars
  dusk:{night:true,label:'Dusk',stars:.4,fireworks:true,skyRamp:[[0,.78,.36,.13],[.08,.66,.29,.19],[.24,.30,.17,.27],[.52,.075,.075,.20],[1,.022,.032,.105]],skyGlow:[.70,.13,[1.1,.46,.08]],lamps:true,skySun:[.62,62],sun:[120,62],sunColor:0xffdcc0,sunI:2.9,sky:0x2a2348,fog:0x8c5c58,fogNear:320,fogFar:4600,floodAmb:[.55,.47,.54],hemi:[0x8f7cc0,0x5c4638,.6],exposure:1.0,gloss:.15,grade:{sat:1.17,con:1.22,warm:.015,vig:.24},ground:0x4a3a34},
  day:{skyHdr:'assets/sky/kloofendal_2k.hdr',skyEnv:'assets/sky/kloofendal_env.hdr',skySun:[0.5947,48.2],skyTurn:.2803,sun:[315,33],sunColor:0xffe3bc,sunI:4.7,sky:0x8cbde8,skyGrey:.35,fog:0xe4dccb,fogNear:320,fogFar:5600,hemi:[0xf2ecea,0xb89868,0.26],exposure:0.9,grade:{sat:1.15,con:1.14,warm:0.03,vig:0.17},ground:0xb09a72}};
const BAHRAIN={
  night:{...YAS.night,exposure:1.05,stars:.6,skyRamp:[[0,.055,.04,.03],[.1,.013,.013,.028],[.5,.0015,.0025,.008]],sunColor:0xfff0dc,fog:0x1c1612,floodAmb:[.38,.36,.33],hemi:[0x5c6c9c,0x3a3024,.36],gloss:.2,grade:{sat:1.12,con:1.18,warm:.012,vig:.26},ground:0x2a2118},
  // just after sunset, floodlights on: orange along the horizon, pink, then violet with the first stars (skyGlow: where the sun went down)
  dusk:{...YAS.night,label:'Dusk',stars:.45,skyRamp:[[0,.62,.30,.17],[.10,.56,.27,.24],[.30,.235,.145,.27],[.62,.075,.058,.165],[1,.035,.032,.105]],skyGlow:[.70,.13,[.95,.36,.06]],
    sunColor:0xffd9bc,sunI:2.9,fog:0x8a5a55,fogNear:260,fogFar:4200,floodAmb:[.56,.47,.52],hemi:[0x9a7cb4,0x6a4c34,.62],exposure:1.0,grade:{sat:1.17,con:1.24,warm:.02,vig:.24},ground:0x5a4232},
  day:{...YAS.day,skyGrey:.55,skyBounce:[.55,.49,.40],fog:0xe9dfc8,fogNear:180,fogFar:4600,sunColor:0xffe9c8,sunI:4.9,hemi:[0xf2efe8,0xbfa678,0.26],grade:{sat:1.08,con:1.10,warm:.02,vig:.16},ground:0xcdb88a}};
// Singapore: humid air lit by the city, grey-violet over the skyline; no stars to speak of
const MARINA={
  night:{...YAS.night,wetHaze:{c:[.016,.018,.026],far:[3200,1500]},exposure:1.12,stars:1.9,skyRamp:[[0,.075,.048,.055],[.10,.018,.017,.034],[.45,.0016,.0026,.008]],sunColor:0xf4f6ff,fog:0x1d1a26,fogNear:350,fogFar:4600,floodAmb:[.50,.51,.54],hemi:[0x5c6c9c,0x33302e,.48],gloss:.034,grade:{sat:1.16,con:1.18,warm:.004,vig:.21},ground:0x15161a},
  dusk:{...YAS.dusk,stars:.4,skyRamp:[[0,.72,.38,.22],[.09,.55,.31,.27],[.26,.25,.19,.31],[.55,.07,.085,.21],[1,.024,.036,.115]],fog:0x75606e,fogNear:300,fogFar:4200,floodAmb:[.66,.63,.71],exposure:1.08,sunColor:0xffe8d8,gloss:.05,ground:0x2c2c33}};
export const TRACKS=[
  {id:'albert_park',name:'Albert Park',country:'Australia',flag:'🇦🇺',laps:58,sectors:[0.33,0.66],env:{sun:[60,55],sunColor:0xffffff,sunI:2.0,sky:0x6fb0f0,fog:0xbcd9f2,fogNear:400,fogFar:2600,hemi:[0xffffff,0x4a6a3a,1.0],exposure:1.05,ground:0x5b7d3a}},
  {id:'suzuka',name:'Suzuka',country:'Japan',flag:'🇯🇵',laps:53,sectors:[0.3,0.68],env:{sun:[230,32],sunColor:0xffe0bc,sunI:1.7,sky:0x9cc2e4,fog:0xc8d8e6,fogNear:350,fogFar:2400,hemi:[0xf4f0ff,0x48603a,0.95],exposure:1.0,ground:0x4d6a34}},
  {id:'bahrain',card:'bahrain_gp_v2',name:'Bahrain',country:'Bahrain',flag:'🇧🇭',data:'bahrain_gp',adSwap:{SHANIX:"LA' MARA",shanix:'lamara'},laps:57,sectors:[0.27,0.745],realism:true,line:true,over:1,times:['day','dusk','night'],flyIn:.15,grid:{first:11,gap:8,lane:2.85,side:1},
    pit:{path:[[984,3],[997,7],[1005,9.3],[1013,11.6],[1021,14.1],[1026,14.3],[1121,14.3],[1129,10.9],[1137,6.2],[1145,2]],box:{from:1061.96,to:1098.04,lat:22},limit:[1024,1118],speed:22.2,take:986,own:1008,stands:11.3,fence:{from:1024,to:1117,in:.2}},get env(){return BAHRAIN[tod.v]||BAHRAIN.night}},
  {id:'silverstone',name:'Silverstone',country:'Great Britain',flag:'🇬🇧',laps:52,sectors:[0.33,0.66],env:{sun:[200,28],sunColor:0xeef2ff,sunI:1.15,sky:0xb4c2cf,fog:0xc4ccd4,fogNear:250,fogFar:1800,hemi:[0xe6ecf4,0x4b5e3c,1.1],exposure:0.95,ground:0x56743a}},
  {id:'spa',name:'Spa-Francorchamps',country:'Belgium',flag:'🇧🇪',laps:44,sectors:[0.3,0.7],env:{sun:[160,24],sunColor:0xe4ecff,sunI:1.0,sky:0xa6b4c4,fog:0xb8c2cc,fogNear:180,fogFar:1500,hemi:[0xdde6f0,0x3c5233,1.1],exposure:0.9,ground:0x3f5e2e}},
  {id:'hungaroring',name:'Hungaroring',country:'Hungary',flag:'🇭🇺',laps:70,sectors:[0.33,0.66],env:{sun:[210,58],sunColor:0xfff0d6,sunI:2.0,sky:0x8cc0ec,fog:0xd8e2ea,fogNear:400,fogFar:2600,hemi:[0xfff8ec,0x6a6a3c,1.0],exposure:1.05,ground:0x8a8a4a}},
  {id:'zandvoort',name:'Zandvoort',country:'Netherlands',flag:'🇳🇱',laps:72,sectors:[0.33,0.66],env:{sun:[240,38],sunColor:0xfff6e6,sunI:1.7,sky:0xa4cbea,fog:0xd6e4ee,fogNear:300,fogFar:2200,hemi:[0xf6f8ff,0xa89a6a,1.0],exposure:1.0,ground:0xb8a878}},
  {id:'monza',card:'monza_v2',name:'Monza',country:'Italy',flag:'🇮🇹',laps:53,sectors:[0.30,0.63],realism:true,line:true,edges:true,startAt:289.5,grid:{first:4.8,gap:5,lane:2.7,side:1,foot:1.8},caps:[{from:1046,to:1165,r:6},{from:0,to:64,r:6}],pitEntry:{path:[[1058,5.5],[1108,5.5]]},
    pit:{path:[[1040,1.5],[1052,3.5],[1062,4.6],[1072,6],[1080,7.2],[1088,8.8],[1096,11],[1104,13],[1112,15.5],[1120,16],[1160,16],[1166,12.6],[1172,10],[1178,8.7],[1184,8.2],[1190,8.4],[1198,8.2],[1206,6.6],[1214,4.6],[1221,3]],box:{from:1119.2,to:1152.06,lat:24},limit:[1094,1184],speed:22.2,take:1056,own:1088,stands:11.5,fence:{from:1112,to:1159,in:.25,base:.7,foot:.7}},env:{skyHdr:'assets/sky/kloofendal_2k.hdr',skyEnv:'assets/sky/kloofendal_env.hdr',skySun:[0.5947,48.2],sunEl:58,sun:[250,40],sunColor:0xfff6e8,sunI:5.2,sky:0x8cbde8,fog:0xc4d8ec,fogNear:1400,fogFar:8000,hemi:[0xdfeeff,0x55703a,0.18],exposure:0.92,grade:{sat:1.24,con:1.1,warm:0.025,vig:0.14},ground:0x4f6a30}},
  {id:'marina_bay',name:'Marina Bay',country:'Singapore',flag:'🇸🇬',data:'marina_bay_gp',adSwap:{SHANIX:"LA' MARA",shanix:'lamara'},laps:62,sectors:[0.33,0.66],realism:true,line:true,over:1,times:['dusk','night'],flyIn:.15,grid:{line:135,foot:2.85,footR:3.75,first:11,gap:8,lane:2.85,side:1},
    pit:{path:[[920,-1.6],[924,-2.3],[926,-2.7],[928,-4],[930,-6.7],[932,-9.5],[934,-11],[936,-11.4],[944,-12],[950,-13.8],[953,-16],[956,-15.9],[960,-15.1],[962,-15],[1026,-14.9],[1032,-14.7],[1035,-14.6],[1037,-14.0],[1039,-13.2],[1041,-12.3],[1043,-10.5],[1046,-10.0],[1052,-10.5]],box:{from:977.96,to:1014.04,lat:-23},limit:[941,1051],bend:[926,936,16],exitAt:1045.5,give:1069,slow:14,speed:22.2,take:921,own:936,stands:-11.3,garages:false,fence:{from:947,to:1034,in:.12}},get env(){return MARINA[tod.v]||MARINA.night}},
  {id:'cota',name:'Circuit of the Americas',country:'USA',flag:'🇺🇸',laps:56,sectors:[0.33,0.66],env:{sun:[220,50],sunColor:0xfff2dc,sunI:2.0,sky:0x78b4ee,fog:0xd4e2ee,fogNear:400,fogFar:2600,hemi:[0xfff8ee,0x7a6a48,1.0],exposure:1.05,ground:0x8a7a4a}},
  {id:'sepang',name:'Sepang',country:'Malaysia',flag:'🇲🇾',laps:56,sectors:[0.33,0.66],env:{sun:[200,55],sunColor:0xfff0d8,sunI:1.9,sky:0x8ab8e6,fog:0xd0dde8,fogNear:350,fogFar:2400,hemi:[0xfff6ea,0x5a6a3a,1.0],exposure:1.0,ground:0x56743a}},
  {id:'nurburgring',name:'Nürburgring',country:'Germany',flag:'🇩🇪',laps:60,sectors:[0.33,0.66],env:{sun:[170,30],sunColor:0xf0f2ff,sunI:1.3,sky:0xa8bccd,fog:0xc0cad4,fogNear:250,fogFar:1800,hemi:[0xe4ecf4,0x44583a,1.05],exposure:0.95,ground:0x4a6633}},
  {id:'yas_marina',card:'yas_marina_v3',name:'Yas Marina',country:'Abu Dhabi',flag:'🇦🇪',laps:58,sectors:[0.33,0.66],realism:true,line:true,over:1,times:['day','dusk','night'],flyIn:.15,grid:{line:120,hold:100,foot:2.1,portal:24,first:11,gap:8,lane:2.85,side:1},
    pit:{path:[[1008,5],[1016,5.6],[1019,7.9],[1021,11.3],[1024,15],[1028,14.4],[1120,14.4]],box:{from:1063.84,to:1099.91,lat:18.9},limit:[1030,1117],bend:[1018,1029,19.5],exitAt:1116,speed:22.2,take:1009,own:1023,stands:10.9,fence:{from:1034,to:1118,in:.1}},get env(){return YAS[tod.v]||YAS.night}},
];
// Release 1.0 (PLAN Phase M): Monza is the benchmark, Yas Marina and Bahrain are open too; the others return as updates
export const OPEN=new Set(['monza','yas_marina','bahrain','marina_bay']);
for(const t of TRACKS)if(!OPEN.has(t.id))t.soon=true;
// start line: metres ahead of the finish line (grid.line), where the two are apart (Yas Marina, as in reality: the whole
// grid then stands on the straight, and the first lap is that much shorter)
// grid.hold: metres after which the AI cars are on the racing line (short run to the first corner)
// grid.foot: metres from the road edge to the light gantry's feet (footR: the right one); grid.portal: sample of the model's plain portal it replaces
export const startU=T=>Math.round((T.info&&T.info.grid&&T.info.grid.line||0)/T.step);
export const trackInfo=id=>TRACKS.find(t=>t.id===id);
