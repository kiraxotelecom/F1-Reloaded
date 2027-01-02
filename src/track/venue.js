// Own-built circuits (JSON model.whole: ground, water and buildings are all in the model). Yas Marina and Bahrain:
//  - day and night colours of every material (night = as built in the model, day = the table below)
//  - night floodlights without real lights: a map of how much lamp light reaches each spot of ground (made from the masts'
//    places and aims), which scales the one flood light in every material: bright track, dark desert, pools of light between
//  - fine asphalt grain on the painted run-off
//  - palms, yachts and masts drawn as copies, in blocks that are skipped when out of sight
import * as THREE from 'three';
import{tod}from'../data/tracks.js';
import{cityPics}from'./hotel.js';
import{vegasShow}from'./vegas.js';

// c colour, gain / add on the picture, glow light given off (0 when not listed), r roughness, a opacity, flat: no picture
const DAY={tent:{c:[.95,.93,.88],tint:[1.1,1.24,.76],glow:.5},yas_sand:{wall:.7},yas_back:{wall:.7},yas_boxes:{glass:.8},yas_glass:{glass:.8},pit_slab:{c:[.62,.53,.40],wall:.5},yas_screen:{glow:.75},yas_led:{glow:.35},seats:{gain:[.6,.6,.62]},runoff_blue:{c:[0,.4,.42]},runoff_dark:{c:[.128,.124,.12]},paving:{gain:[1.1,1.08,1.05],add:[.07,.069,.067]},sand:{dune:[.60,.49,.32]},concrete:{c:[.5,.49,.47],wall:1},boards:{gain:[1.5,1.5,1.5],back:1},line:{c:[.85,.85,.84]},
  water:{c:[.004,.075,.09],r:.08,water:1},canopy:{c:[.86,.82,.74]},roof:{c:[.4,.39,.37]},city:{glass:.9},hotel_rooms:{glass:.8,r:.15},hotel_base:{wall:.6},pod_window:{glass:.85},pit_glass:{glass:1},garages:{glow:.25},
  led_panes:{c:[.5,.72,.68],flat:1,a:.9,r:.15},led_nodes:{c:[.7,.74,.74],flat:1},white_shell:{c:[.80,.80,.79]},violet_mast:{c:[.42,.43,.45]},tower_crown:{c:[.5,.42,.33]},street:{c:[.2,.19,.18]},pier:{c:[.36,.29,.21]},frond:{},trunk:{c:[.30,.22,.14]}};
// night: only what looks different under the game's lights from the model's own picture
const NIGHT={red_roof:{r:.9,env:.15},tent:{c:[.30,.27,.31],glow:.55},tent_rim:{glow:1.6},yas_sand:{c:[.27,.235,.18],wall:.7},yas_back:{gain:[.34,.33,.32]},yas_boxes:{gain:[.4,.38,.36],glow:.8},yas_glass:{r:.4,env:.35,glow:1},pit_slab:{c:[.30,.26,.20]},yas_drum:{gain:[.30,.29,.28],glow:.28},yas_cup:{c:[.05,.045,.05]},tower_rim:{glow:2.4},yas_flag:{gain:[.6,.6,.6]},yas_wood:{gain:[.5,.45,.42]},yas_led:{glow:1},yas_screen:{glow:1.1},yas_paint:{gain:[.6,.6,.6]},yas_emblem:{gain:[.8,.8,.8]},yas_steel:{c:[.2,.2,.21]},grass:{dim:[.45,.42,.42]},blades:{dim:[.45,.42,.42]},violet_mast:{glow:.3},canopy:{c:[.50,.46,.56]},seats:{gain:[.55,.55,.6]},boards:{back:1},concrete:{wall:1},sand:{dune:[.26,.215,.15]},city:{gain:[.30,.285,.27]},yacht_glass:{glow:.16},pit_glass:{glass:.2},hotel_rooms:{r:.4,env:.35,glow:1.15},frond:{c:[.62,.62,.62]},yacht_white:{c:[.15,.155,.18]},hotel_slab:{c:[.25,.24,.29],r:.7,env:.4},white_shell:{c:[.30,.29,.35]},hotel_base:{gain:[.28,.27,.31]},hotel_fin:{c:[.06,.10,.10],r:.7,env:.3},pod_window:{glow:.8},pod_sign:{glow:.7},water:{water:1}};
// sunset: the sky still gives light, warm on the sand and the white roofs
const DUSK={...NIGHT,tent:{c:[.50,.43,.43],glow:.28},yas_sand:{c:[.40,.32,.25],wall:.7},pit_slab:{c:[.42,.34,.27]},yas_back:{gain:[.50,.46,.44]},yas_drum:{gain:[.46,.42,.41],glow:.16},grass:{dim:[.68,.58,.56]},blades:{dim:[.68,.58,.56]},canopy:{c:[.58,.50,.54]},sand:{dune:[.36,.27,.19]},yacht_white:{c:[.27,.245,.26]},hotel_slab:{c:[.42,.38,.41],r:.7,env:.4},white_shell:{c:[.46,.42,.45]},hotel_base:{gain:[.55,.52,.54]},pod_window:{glow:.55},city:{gain:[.46,.42,.40]},yacht_glass:{glow:.12},pit_glass:{glass:.4},hotel_rooms:{r:.4,env:.4}};
// flat layers a few cm apart, seen from far away: which one wins (higher = on top)
// Bahrain: sandy paving and paint, white tents, palms; the lap climbs 16 m, so lamp light and fades follow the ground
const ART={gain:[1.15,1.12,1.08]},DAY_BH={ground:{dune:[.56,.46,.285]},sand:{dune:[.585,.48,.30]},runoff_sand:{c:[.60,.485,.30]},runoff_dark:{c:[.108,.107,.104],grain:.3},paving:{c:[.38,.35,.31]},service:{c:[.118,.117,.113],grain:.3},concrete:{c:[.50,.485,.455],wall:1},slab:{wall:1},steel:{c:[.36,.365,.37]},pit_glass:{glass:1},tower_glass:{glass:1},city:{glass:1},line:{c:[.85,.85,.84]},rock:{c:[.42,.35,.24]},
  water:{c:[.008,.10,.11],r:.12},seats:{gain:[.7,.7,.7]},boards:{gain:[1.4,1.4,1.4],back:1},lattice:{c:[.62,.61,.60]},frond:{},scrub:{c:[.25,.26,.12]},trunk:{c:[.30,.22,.14]},garages:{glow:.25},tower_dot:{c:[.7,.68,.62]},pond_led:{c:[.10,.28,.36]},
  far_lights:{hide:1},far_lights_cool:{hide:1},art_tri:ART,art_swirl:ART,art_gold:ART,art_multi:ART,art_red:ART,art_calli:ART,art_script:ART};
const ART_N={gain:[.62,.60,.58]},NIGHT_BH={seats:{gain:[.6,.6,.6]},frond:{c:[.62,.62,.62]},boards:{back:1},pit_glass:{glass:.5},tower_glass:{glass:.5},grass:{dim:[.45,.42,.42]},blades:{dim:[.45,.42,.42]},ground:{dune:[.29,.235,.15]},sand:{dune:[.27,.22,.14]},runoff_sand:{c:[.33,.265,.165]},runoff_dark:{c:[.062,.0615,.06],grain:.3},service:{c:[.07,.069,.067],grain:.3},paving:{c:[.22,.205,.185]},concrete:{c:[.25,.24,.225],wall:1},line:{c:[.62,.62,.6]},white_roof:{c:[.30,.29,.27]},slab:{c:[.31,.29,.26],wall:.8},
  tower_ring:{c:[.24,.225,.2]},crown:{c:[.5,.42,.28],glow:1.15},canopy:{c:[.55,.5,.42],glow:.34},membrane:{glow:.8},lattice:{glow:1.4},
  art_tri:ART_N,art_swirl:ART_N,art_gold:ART_N,art_multi:ART_N,art_red:ART_N,art_calli:ART_N,art_script:ART_N};
// dusk: the night look with the sky still giving light, and the Sakhir tower lit blue
const DUSK_BH={...NIGHT_BH,grass:{dim:[.68,.58,.56]},blades:{dim:[.68,.58,.56]},ground:{dune:[.36,.265,.185]},sand:{dune:[.34,.25,.175]},concrete:{c:[.29,.265,.255],wall:1},crown:{c:[.42,.37,.34],glow:.55},tower_ring:{c:[.09,.14,.42],e:[.03,.10,.62],glow:.7},tower_glass:{glass:.6},tower_dot:{c:[.3,.45,1],e:[.25,.45,1]}};
const LOOK={yas_marina:{day:DAY,night:NIGHT,dusk:DUSK,palms:true,haze:true,walls:true,city:true,mirror:true},bahrain:{day:DAY_BH,night:NIGHT_BH,dusk:DUSK_BH,infield:.32,palms:true,haze:true,layer:{grass:1}}};
// Singapore: grey concrete streets, blue-white-yellow paint; the city is lit as built. Low lamps on trusses along the track
const NIGHT_SG={bay_rooms:{r:.9,env:.08,gain:[.55,.55,.6],glow:2.7},bay_rooms_garden:{r:.9,env:.08,gain:[.45,.42,.4],glow:3.4},bay_floor:{r:1,env:.05},bay_fin:{r:.8,env:.15},wheel_column:{c:[.06,.058,.072],glow:.042,env:.3},wheel_cabin:{env:.3},seats:{gain:[.6,.6,.62]},boards:{back:1},grass:{dim:[.40,.44,.40]},blades:{dim:[.40,.44,.40]},frond:{c:[.62,.62,.62]},water:{water:1},concrete:{wall:.7},ground:{gain:[.55,.56,.55]},service:{c:[.040,.0404,.0412],grain:.6,env:.2},manhole:{c:[.011,.011,.0115],r:.9,env:.2},road:{env:.2},line:{r:.9,env:.2},line_yellow:{r:.9,env:.2},runoff_navy:{r:.95,env:.2},runoff_dark:{r:.95,env:.2},runoff_grey:{r:.95,env:.2},runoff_blue:{r:.95,env:.2},runoff_yellow:{r:.95,env:.2},runoff_green:{r:.95,env:.2},runoff_white:{r:.95,env:.2},art_wave:{r:.95,env:.2},sign_red:{c:[.20,.003,.004],e:[.62,.004,.007],glow:1},sign_blue:{c:[.006,.016,.16],e:[.006,.028,.42],glow:1}};
const DUSK_SG={...NIGHT_SG,wheel_column:{c:[.34,.32,.36],glow:.06},wheel_steel:{c:[.26,.25,.28]},grass:{dim:[.62,.60,.56]},blades:{dim:[.62,.60,.56]},ground:{gain:[.9,.86,.88]}};
LOOK.marina_bay={night:NIGHT_SG,day:NIGHT_SG,dusk:DUSK_SG,infield:.16,palms:true,haze:true,walls:true,lampH:10.4,lampR:62,dryGloss:.72,street:'streetlamp',bay:[-350,4,100,520],show:{wheel:{at:[345,90,-150],n:[-.613,-.79],r:73.2,c:[.46,.22,1]},beamC:[.30,.42,1],beams:[[20,209,589,-.55,.35,620],[24,209,578,-.15,-.10,700],[77,209,488,-.30,.12,720],[80,209,480,.25,-.30,660],[110,209,382,-.10,.20,700],[112,209,372,.50,-.45,600]]},layer:{ground:-6,grass:-4,contact:3,street_marks:3,line_yellow:2,manhole:2}};
// Spa: green forest country, grey run-off, red and yellow paint; the lap climbs 100 m
LOOK.spa={day:{crowd:{cut:.4,r:.95,gain:[1.45,1.42,1.4]},concrete_wall:{gain:[1.2,1.2,1.2]},grass:{},ground:{mead:[.040,.078,.018],r:1},forest:{mead:[.018,.024,.009],r:1},concrete:{c:[.5,.495,.48]},service:{c:[.09,.09,.092],grain:.6},paving:{c:[.13,.128,.125],grain:.6},line:{c:[.82,.82,.81]},runoff_grey:{c:[.135,.131,.126],grain:.9,paint:1},runoff_dark:{c:[.075,.075,.077],grain:.8},runoff_green:{c:[.024,.165,.088],grain:.9,paint:1},runoff_red:{c:[.44,.035,.025],grain:.7,paint:1},runoff_yellow:{c:[.62,.41,.035],grain:.7,paint:1},runoff_black:{c:[.020,.020,.023],grain:.7,paint:1},runoff_white:{c:[.60,.60,.58],grain:.7,paint:1},seats:{gain:[.75,.75,.75]},seats_blue:{gain:[.75,.75,.75]},seats_grey:{gain:[.75,.75,.75]},pit_glass:{glass:.9},rail_steel:{cut:.5},rail_grn:{cut:.5},red_roof:{r:.95,env:.35}},night:{},haze:true,layer:{ground:-6,grass:-4}};
// Mara de Aris (Kampala): green hills on red earth, the lake, black-yellow-red paint
const LAKE_BR=[112.0,436.0,-0.9880,-0.1547,0,230.0,-95.0,325.0];
LOOK.mara_de_aris={...LOOK.spa,palms:true,palmNear:484,noShade:/^(props_lo|wire|ink_|ledge|leaves|roof_flat|rust_roof|bridge_(rail|cable|socket)|rail_glass|gold_|town|deck_wood)/,paths:{file:'mara_earth.webp',x:-1300,z:-1100,size:2600},lake:{file:'mara_lake.webp',box:[-1300,150,2600,800],bridge:LAKE_BR},day:{...LOOK.spa.day,ground:{mead:[.050,.098,.020],earth:[.175,.070,.036],r:1},frond:{c:[.86,1.22,.62]},water:{c:[.010,.043,.050],r:.10,water:1},runoff_teal:{c:[.008,.17,.17],grain:.7,paint:1}}};
// Interlagos: green infield over red earth, green and yellow paint, two lakes
LOOK.interlagos={...LOOK.spa,noShade:/^(props_lo|ink_|ledge|roof_flat|rail_glass|town|street|mural|casa|fac_|crowd)/,paths:{file:'interlagos_earth.webp',x:-1240,z:-1310,size:2600},day:{...LOOK.spa.day,runoff_green:{c:[.010,.225,.105],grain:.8,paint:1},ground:{mead:[.058,.088,.022],earth:[.138,.093,.052],r:1},town:{r:1},water:{c:[.014,.040,.040],r:.12,water:1}}};
// Mexico City: dry highland grass on pale brown earth, the flag's green, white and red as paint
LOOK.mexico={...LOOK.spa,noShade:/^(props_lo|ink_|ledge|roof_flat|rail_glass|town|street|casa|fac_|crowd|hill_|lamp_strip)/,paths:{file:'mexico_earth.webp',x:-1200,z:-1100,size:2600},day:{...LOOK.spa.day,runoff_green:{c:[.003,.100,.040],grain:.8,paint:1},runoff_blue:{c:[.004,.040,.300],grain:.7,paint:1},runoff_red:{c:[.50,.022,.024],grain:.7,paint:1},ground:{mead:[.074,.092,.028],earth:[.200,.158,.105],r:1},grass:{},town:{r:1}}};
// Las Vegas: everything is lit as built; lamps on a truss along the whole lap, desert ground, neon paint
const LV=(c,g=.55)=>({c,r:.92,env:.15,grain:g,paint:1}),NIGHT_LV={wheel_steel:{},seats_night:{gain:[.62,.62,.66]},boards:{back:1},concrete:{c:[.27,.27,.275],wall:.6},line:{c:[.62,.62,.62],r:.9,env:.2},service:{c:[.050,.0503,.0515],grain:.6,env:.2},paving:{c:[.075,.075,.078],grain:.6,env:.2},
  runoff_dark:LV([.050,.0505,.052],.7),runoff_grey:LV([.085,.085,.088],.7),runoff_blue:LV([.006,.075,.46]),runoff_pink:LV([.56,.008,.19]),runoff_violet:LV([.17,.035,.48]),runoff_turq:LV([.0,.30,.34]),runoff_white:LV([.60,.60,.60]),
  ground:{c:[.076,.077,.083],r:1,env:.05},town:{gain:[.60,.62,.68],r:.95,env:.1},street:{gain:[1.5,1.5,1.55],r:.9,env:.1},slab:{c:[.26,.255,.25]},steel_white:{c:[.46,.46,.48],env:.5},tent_white:{c:[.55,.54,.54],glow:.10},water:{water:1},frond:{c:[.62,.62,.62]},crowd:{cut:.4,r:.95,gain:[.72,.71,.72]},concrete_wall:{gain:[.5,.5,.52]},
  lamp_face:{glow:2.6},slamp:{glow:1.5},lounge:{glow:.95,env:.3},roof_night:{glow:.8,env:.05},roller_led:{glow:1.9},pod_glass:{glow:.9},eiffel_iron:{glow:.62},eiffel_low:{glow:.80},balloon_skin:{glow:1.05},hill_far:{env:0},hill_near:{env:0},far_amber:{glow:1.15},far_white:{glow:1.0},far_warm:{glow:1.1}};
for(const n of['amber','gold','white','cool','blue','cyan','mag','pink','violet','red','green','orange'])NIGHT_LV['glow_'+n]={glow:n==='white'||n==='gold'||n==='cool'?1.15:1.5,env:.1};
for(const n of['venetian','palazzo','caesars','bellagio','paris','planet','elara','flamingo','linq','harrahs','island','wynn','cosmo','aria','green','gold','red','violet','beige','grey','dark'])NIGHT_LV['h_'+n]={gain:[.3,.3,.3],glow:.92,env:.12};
for(const n of['shops','rooms','cars','hall','columns'])NIGHT_LV['l_'+n]={gain:[.3,.3,.3],glow:n==='shops'?1.05:.8,env:.1};for(let i=0;i<4;i++)NIGHT_LV['led_'+i]={gain:[.2,.2,.2],glow:1.25};
LOOK.vegas={night:NIGHT_LV,day:NIGHT_LV,dusk:{...NIGHT_LV,ground:{c:[.125,.112,.100],r:1,env:.08},steel_white:{c:[.40,.39,.41],env:.5}},infield:.16,palms:true,palmNear:2500,haze:true,walls:true,lampH:10.4,lampR:62,dryGloss:.72,street:'streetlamp',trace:.42,hub:99.4,water:[-665,16.03,229],show:{}};
const LAYER={sand:-3,ground:-3,grass:-2,street:1,line:2},GRAIN={runoff_blue:1,runoff_dark:1,paving:1,street:1,runoff_sand:1,service:1,art_tri:1,art_swirl:1,art_gold:1,art_multi:1,art_red:1,art_calli:1,art_script:1};
const FL=1.6;   // brightest value the light map can hold

// lamp light on the ground, 1 = the usual level on the track
// infield: the lamps light the track up to its barriers, the land behind them gets only this share
function floodMap(T,infield,h=26,R=130,posts=null,trace=.13){const S=512,pad=220,b=T.bounds,x0=b.minx-pad,z0=b.miny-pad,W=Math.max(b.maxx-b.minx,b.maxy-b.miny)+2*pad,c=W/S,E=new Float32Array(S*S),A=new Float32Array(S*S);
  for(const[x,z,ax,az,k]of T.model.masts||[]){const L=Math.hypot(ax-x,az-z,h),dx=(ax-x)/L,dz=(az-z)/L,dy=h/L;
    for(let j=Math.max(0,(z-R-z0)/c|0);j<Math.min(S,(z+R-z0)/c);j++)for(let i=Math.max(0,(x-R-x0)/c|0);i<Math.min(S,(x+R-x0)/c);i++){const px=x0+(i+.5)*c-x,pz=z0+(j+.5)*c-z,d2=px*px+pz*pz+h*h,d=Math.sqrt(d2);if(d2>R*R)continue;
      const cs=(px*dx+pz*dz+h*dy)/d,q=Math.max(0,Math.min(1,(cs-.42)/.4));E[j*S+i]+=k*q*q*(3-2*q)*h/(d2*d)*1e3}}
  const cell=(x,z)=>Math.min(S-1,Math.max(0,(z-z0)/c|0))*S+Math.min(S-1,Math.max(0,(x-x0)/c|0));
  const on=T.pts.map(p=>E[cell(p[0],p[1])]).sort((a,b)=>a-b),mid=on[on.length>>1]||1,r=Math.ceil((infield?74:46)/c);
  T.pts.forEach((p,n)=>{const i0=(p[0]-x0)/c|0,j0=(p[1]-z0)/c|0,far=infield?Math.min(74,Math.max(T.ground.wallR[n],-T.ground.wallL[n])+13):46,soft=infield?15:34;for(let j=j0-r;j<=j0+r;j++)for(let i=i0-r;i<=i0+r;i++){if(i<0||j<0||i>=S||j>=S)continue;const d=Math.hypot(x0+(i+.5)*c-p[0],z0+(j+.5)*c-p[1]),v=Math.max(0,Math.min(1,(far-d)/soft));if(v>A[j*S+i])A[j*S+i]=v}});
  const D=new Uint8Array(S*S);for(let k=0;k<D.length;k++){const e=E[k]/mid,q=e/(1+.35*e)*1.35*(infield?infield+(1-infield)*A[k]:1);D[k]=255*Math.min(1,Math.max(q,.82*A[k])/FL)}
  // street lamps (city circuits): second channel, a warm pool of light under each and a trace of city light everywhere
  let W2=null;if(posts){const q=Math.ceil(34/c);W2=new Uint8Array(S*S*2);const P=new Float32Array(S*S).fill(trace);for(const[x,,z]of posts){const i0=(x-x0)/c|0,j0=(z-z0)/c|0;for(let j=j0-q;j<=j0+q;j++)for(let i=i0-q;i<=i0+q;i++){if(i<0||j<0||i>=S||j>=S)continue;const d=((x0+(i+.5)*c-x)**2+(z0+(j+.5)*c-z)**2)/110;P[j*S+i]+=.62/(1+d)**1.5}}
    for(let k=0;k<D.length;k++){W2[k*2]=D[k];W2[k*2+1]=255*Math.min(1,P[k]*(1-.85*A[k])/FL)}}
  const t=new THREE.DataTexture(W2||D,S,S,W2?THREE.RGFormat:THREE.RedFormat);t.magFilter=t.minFilter=THREE.LinearFilter;t.unpackAlignment=1;t.needsUpdate=true;
  return{t,box:new THREE.Vector3(x0,z0,1/W)}}
// hilly circuits (model.relief): height of the ground over the same square, from the nearest piece of track
function reliefMap(T,box){const S=96,c=1/box.z/S,H=new Float32Array(S*S);for(let j=0;j<S;j++)for(let i=0;i<S;i++){const x=box.x+(i+.5)*c,z=box.y+(j+.5)*c;let w=0,h=0;for(let k=0;k<T.N;k+=3){const p=T.pts[k],d=(p[0]-x)**2+(p[1]-z)**2+30,q=1/(d*d);w+=q;h+=q*T.elev[k]}H[j*S+i]=h/w}
  const D=new Uint8Array(S*S),lo=Math.min(...H),hi=Math.max(...H)+.01;for(let k=0;k<D.length;k++)D[k]=255*(H[k]-lo)/(hi-lo);const t=new THREE.DataTexture(D,S,S,THREE.RedFormat);t.magFilter=t.minFilter=THREE.LinearFilter;t.unpackAlignment=1;t.needsUpdate=true;return{t,lo,span:hi-lo}}

// glossy night (env.gloss): the floodlight masts mirrored in the asphalt, the painted run-off, the kerbs and the walls, as long
// streaks towards the viewer. The masts nearest to the camera are handed to every surface once per picture
const NM=6,SHINY=/^(road|runoff_(?!sand)|service|street|line|art_)|kerb/i;
function lampSpec(T,k,h=25,wet=null,dry=0){const M=(T.model.masts||[]).map(([x,z,,,w])=>{let y=0,b=1e9;for(let i=0;i<T.N;i+=4){const p=T.pts[i],d=(p[0]-x)**2+(p[1]-z)**2;if(d<b){b=d;y=T.elev[i]}}return[x,y+h,z,w]}),V=Array.from({length:NM},()=>new THREE.Vector4()),dir=new THREE.Vector3();let fr=-1,cid=-1;
  const u={sM:{value:V},sK:{value:k}};return{u,tick(r,s,cam){if(wet)u.sK.value=k*(dry+(1-dry)*wet.value);const f=r.info.render.frame;if(f===fr&&cam.id===cid)return;fr=f;cid=cam.id;cam.getWorldDirection(dir);const p=cam.position,L=[];
    for(const m of M){const dx=m[0]-p.x,dz=m[2]-p.z,d=Math.hypot(dx,dz);if(d>420||(dx*dir.x+dz*dir.z)<d*.35)continue;L.push([d,m])}L.sort((a,b)=>a[0]-b[0]);const end=L.length>NM?L[NM][0]:420;
    for(let i=0;i<NM;i++){const q=L[i];if(q)V[i].set(q[1][0],q[1][1],q[1][2],q[1][3]*Math.min(1,(end-q[0])/50));else V[i].set(0,1e4,0,0)}}}}
const SPEC=(rg,bump,k='1.')=>`#include <lights_fragment_end>
  {vec3 wV=normalize(cameraPosition-vFW),wN=normalize(mix(inverseTransformDirection(geometryNormal,viewMatrix),inverseTransformDirection(normal,viewMatrix),${bump}));if(dot(wN,wV)<0.)wN=-wN;float a=mix(${rg},.10,fWet);a*=a;float a2=a*a,nv=max(dot(wN,wV),.02),sp=0.;
   for(int i=0;i<${NM};i++){vec3 l=sM[i].xyz-vFW;float d2=dot(l,l);l*=inversesqrt(d2);float nl=max(dot(wN,l),.001);vec3 h=normalize(l+wV);float nh=max(dot(wN,h),0.),q=nh*nh*(a2-1.)+1.,vh=1.-max(dot(wV,h),0.),v2=vh*vh;
    sp+=sM[i].w*nl*a2/(3.1416*q*q)*(.04+.96*v2*v2*vh)*.5/(nl*(nv*(1.-a)+a)+nv*(nl*(1.-a)+a))*900./(d2+900.);}
   reflectedLight.directSpecular+=vec3(1.,.965,.90)*min(sp*sK*${k},7.);}`;
function patch(mt,o,U,night){const shine=night&&U.lamps&&(SHINY.test(mt.name)||mt.userData.kerb||mt.name==='water');const hill=night&&U.flood.fRel;
  const own=Object.prototype.hasOwnProperty.call(mt,'customProgramCacheKey'),was=own?mt.customProgramCacheKey:null,prev=own||Object.prototype.hasOwnProperty.call(mt,'onBeforeCompile')?mt.onBeforeCompile:null,grain=(GRAIN[mt.name]||o.paint)&&U.aCol;
  const G=o.gain&&mt.map?new THREE.Vector3(...o.gain):null,A=G?new THREE.Vector3(...(o.add||[0,0,0])):null;const wat=o.water&&U.sand;const mead=o.mead&&U.sand,dune=o.dune&&U.sand,wall=o.wall&&U.rel,glass=o.glass,back=o.back,leaf=mt.name==='leafy'||mt.name==='frond'&&mt.userData.palm;if(!night&&!G&&!grain&&!dune&&!mead&&!wall&&!glass&&!back&&!leaf&&!wat&&!o.dim)return;
  mt.onBeforeCompile=(sh,r)=>{prev&&prev.call(mt,sh,r);Object.assign(sh.uniforms,U.flood,night?{fWet:U.aWet}:{},shine?U.lamps.u:{},grain?{gA:U.aCol,gN:U.aNrm,gV:U.aAvg,gW:U.aWet}:{},G?{vGain:{value:G},vAdd:{value:A}}:{},dune?{...U.sand,sTint:{value:new THREE.Vector3(...o.dune)}}:{},mead?{...U.sand,sTint:{value:new THREE.Vector3(...o.mead)}}:{},wall?{...U.rel,...(dune?{}:U.sand)}:{},wat?{...U.sand,uTm:U.tm,...(U.lake||{})}:{});const hot=wat&&night&&U.hot,bay=wat&&night&&U.bay;if(bay)Object.assign(sh.uniforms,U.bay.u);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vFW;').replace('#include <project_vertex>','#include <project_vertex>\n{vec4 fw=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nfw=instanceMatrix*fw;\n#endif\nvFW=(modelMatrix*fw).xyz;}');
    let f=sh.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vFW;${night?'uniform sampler2D fMap;uniform vec3 fBox,fAmb;uniform float fWet;'+(hill?'uniform sampler2D fRel;uniform vec2 fSpan;':'')+(shine?`uniform vec4 sM[${NM}];uniform float sK;`:''):''}${grain?'uniform sampler2D gA,gN;uniform float gV,gW;':''}${G?'uniform vec3 vGain,vAdd;':''}`);
    if(G)f=f.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb=diffuseColor.rgb*vGain+vAdd;');
    if(o.dim)f=f.replace('#include <color_fragment>',`#include <color_fragment>\ndiffuseColor.rgb*=vec3(${o.dim.map(v=>v.toFixed(3))});`);   // lawn under lamps
    if(grain)f=f.replace('#include <color_fragment>',`#include <color_fragment>
  {float n=dot(texture2D(gA,vFW.xz/1.6).rgb+texture2D(gA,vFW.xz/4.3+.53).rgb,vec3(.15,.295,.055))/gV,b=texture2D(gA,vFW.xz/37.+.2).g/gV;diffuseColor.rgb*=mix(1.,n,${(.5*(o.grain??1)).toFixed(3)})*(.82+.18*b)*(1.-.4*gW);}`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(max(roughnessFactor,.8),.25,gW);')
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n{vec3 tn=texture2D(gN,vFW.xz/1.6).xyz*2.-1.;normal=normalize(normal+(viewMatrix*vec4(tn.x*GN*(1.-gW),0.,-tn.y*GN*(1.-gW),0.)).xyz);}'.replace(/GN/g,(.45*(o.grain??1)).toFixed(3)));
    if(mead&&o.earth&&U.earth)Object.assign(sh.uniforms,U.earth);f=extras(f,{dune,mead,earth:mead&&o.earth,paths:mead&&o.earth&&U.earth,bare:U.earth&&'.74,.60',wall:wall&&o.wall,glass,back,leaf,wat,lake:wat&&!!U.lake});
    if(night)f=f.replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
  vec2 fq=(vFW.xz-fBox.xy)*fBox.z;float fy=vFW.y${hill?'-(fSpan.x+fSpan.y*texture2D(fRel,fq).r)':''};float floodK=texture2D(fMap,fq).r*${FL.toFixed(2)}*step(abs(fq.x-.5),.5)*step(abs(fq.y-.5),.5)*(1.-smoothstep(${hill?'11.,25.':'16.,44.'},fy)*.9)*smoothstep(${hill?'-16.,-8.':'-6.,-1.'},fy);${U.street?`vec3 streetK=vec3(1.,.63,.33)*(texture2D(fMap,fq).g*${FL.toFixed(2)}*step(abs(fq.x-.5),.5)*step(abs(fq.y-.5),.5)*(1.-smoothstep(7.,22.,fy)));`:''}`)
      .replace('#include <lights_fragment_begin>',THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );','getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color*=floodK'+(U.street?'+streetK':'')+';'))
      // wet ground at night: it mirrors the dark sky and a trace of the lamps; the reflection map's own lamps (for the cars) made white patches
      .replace('#include <lights_fragment_maps>','#include <lights_fragment_maps>\n#if defined( RE_IndirectDiffuse )\nirradiance+=fAmb*(floodK+STREET);\n#endif\n#if defined( RE_IndirectSpecular )\n{float up=smoothstep(.85,.98,inverseTransformDirection(normal,viewMatrix).y)*smoothstep(.02,.3,fWet);radiance=mix(radiance,radiance*.07+vec3(.012,.017,.034),up);}\n#endif'.replace('+STREET',U.street?'+streetK':'').replace('radiance*.07',U.lamps?'min(radiance*.07,vec3(.01))':'radiance*.07'));
    // the lit hotel mirrored in the harbour, broken up by the waves
    if(hot)f=f.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  {vec3 V=normalize(vFW-cameraPosition),wN=inverseTransformDirection(normal,viewMatrix);wN=normalize(vec3(wN.x*.8,wN.y,wN.z*.8));vec3 R=reflect(V,wN),C=vec3(165.,29.,268.)-vFW;float t=dot(C.xz,R.xz)/max(dot(R.xz,R.xz),1e-3);vec3 d=abs(R*t-C)/vec3(140.,17.,58.);float k=t>0.?(1.-smoothstep(.55,1.35,d.x))*(1.-smoothstep(.2,1.7,d.y))*(1.-smoothstep(.6,1.6,d.z)):0.;float nv=1.-max(dot(-V,wN),0.);totalEmissiveRadiance+=vec3(.46,.27,1.)*k*(.05+.95*pow(nv,5.))*.8;}`);
    if(bay)f=f.replace('#include <common>','#include <common>\nuniform samplerCube bMap;uniform vec4 bAt;').replace('#include <emissivemap_fragment>',BAY).replace('#include <lights_fragment_end>','radiance=vec3(0.);\n#include <lights_fragment_end>');
    if(shine)f=f.replace('#include <lights_fragment_end>',mt.name==='water'?SPEC('.24','1.','2.6'):SPEC('.37','.5'));
    sh.fragmentShader=f};
  const key=(night?hill?'H':'N':'D')+(U.street?'c':'')+(U.lamps?'k':'')+(shine?'s':'')+(G?'g':'')+(grain?'a'+(o.grain??''):'')+(dune?'d':'')+(mead?'e'+(o.earth||'')+(o.earth&&U.earth?'p':''):'')+(wall?'w'+o.wall:'')+(glass?'l'+o.glass:'')+(back?'b':'')+(leaf?'f':'')+(o.dim?'m'+o.dim:'')+(wat?'~'+(U.hot?'h':U.bay?'b':U.lake?'k':''):'');mt.customProgramCacheKey=()=>(was?was.call(mt):prev?prev.toString():'')+'|venue2'+key;mt.needsUpdate=true}

// Bahrain's surfaces. dune: wind-blown sand (fine grain, ripples, stony patches, pale yellow) in place of the blurred aerial
// picture; wall: shade and dust where a wall meets the ground, faint rain streaks; glass: dark panes mirror the sky; back:
// the back of a board is plain (the print read backwards); leaf: palm leaves lit as one soft crown
// the lake: wind waves of four sizes with calm and ruffled patches, muddy shallows and a lapping edge, and the shore and
// the bridge mirrored in it. kMap: red = height of the land, green = metres of water before the land (40 = 1).
// kBr: a point of the bridge and its direction; kTw: the towers and the ends of the deck, metres from that point.
function lakeWater(f,nor){
  nor.push(`vec2 kw=vFW.xz;float kd=length(vViewPosition),kg=.5+.5*smoothstep(.93,1.07,sG(kw/430.+uTm*.0011)*.6+sG(kw.yx/170.-uTm*.0016)*.4);
  vec2 kq=(kw-kBox.xy)*kBox.zw;float kin=step(abs(kq.x-.5),.5)*step(abs(kq.y-.5),.5);vec4 kS=mix(vec4(0.,1.,0.,1.),texture2D(kMap,kq),kin);float kM=kS.g*40.;
  vec2 kN=vec2(0.);{mat2 r=mat2(.8,.6,-.6,.8);vec2 a=kw,b=r*kw,c=r*b;
   vec2 n1=texture2D(sNrm,c/71.+uTm*vec2(.011,.004)).xy*2.-1.,n2=texture2D(sNrm,b/27.+uTm*vec2(-.013,.017)).xy*2.-1.,n3=texture2D(sNrm,a/10.3+uTm*vec2(.024,.019)).xy*2.-1.,n4=texture2D(sNrm,c/3.7+uTm*vec2(-.05,.035)).xy*2.-1.;
   kN=n1*.13+n2*.22/(1.+kd*.0012)+n3*.30*kg/(1.+kd*.004)+n4*.20*kg/(1.+kd*.025);}
  kN*=(.35+.65*kg)*(.45+.55*smoothstep(0.,14.,kM));normal=normalize(normal+(viewMatrix*vec4(kN.x,0.,-kN.y,0.)).xyz);
  roughnessFactor=mix(.15,.30,clamp(kd/800.,0.,1.))+.10*(kg-.5);
  {float sh=1.-smoothstep(1.,26.,kM+(sG(kw/19.)-1.)*9.);diffuseColor.rgb=mix(diffuseColor.rgb*(.8+.4*sG(kw/260.+.3)),vec3(.085,.088,.040),sh*.75);
   float lap=kM-1.6-1.1*sin(uTm*.55+sG(kw/13.)*9.);float fo=(1.-smoothstep(0.,1.5,abs(lap)))*smoothstep(.92,1.12,sG(kw/2.3+uTm*.02))*kin;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.62,.58),fo*.55);roughnessFactor=mix(roughnessFactor,.8,fo*.6);}`);
  return f.replace('#include <common>','#include <common>\nuniform sampler2D kMap;uniform vec4 kBox,kBr,kTw;').replace('#include <lights_fragment_end>',`{vec3 kV=normalize(vFW-cameraPosition),wN=inverseTransformDirection(normal,viewMatrix),R=reflect(kV,normalize(vec3(wN.x*.7,wN.y,wN.z*.7)));R.y=max(R.y,.004);float hit=0.,ht=0.,t=6.;
   if(kin>.5)for(int i=0;i<7;i++){vec4 q=texture2D(kMap,kq+R.xz*t*kBox.zw);float h=q.r*60.-5.+9.*smoothstep(.09,.13,q.r),y=R.y*t,k=(1.-smoothstep(h-3.,h+1.,y))*step(.05,q.r);if(k>hit){hit=k;ht=y/max(h,1.);}t*=1.75;}
   vec3 land=mix(vec3(.030,.044,.017),vec3(.055,.085,.030),ht);radiance=mix(radiance,land*KSUN,hit*.88);
   vec2 bn=vec2(-kBr.w,kBr.z),rel=vFW.xz-kBr.xy;float sd=dot(rel,bn),dn=dot(R.xz,bn),e=sd>0.?13.:-13.,tb=(e-sd)/(abs(dn)<1e-3?1e-3:dn);
   if(tb>0.||abs(sd)<13.){tb=max(tb,0.);float al=dot(rel+R.xz*tb,kBr.zw),y=R.y*tb,on=step(kTw.z,al)*step(al,kTw.w),sf=.6+tb*.006;
    float deck=smoothstep(7.4-sf,7.4+sf,y)*(1.-smoothstep(10.6-sf,10.6+sf,y))*on,tw=min(abs(al-kTw.x),abs(al-kTw.y)),to=(1.-smoothstep(2.5-sf*.4,2.5+sf,tw))*(1.-smoothstep(62.,68.,y));
    if(abs(sd)<13.)deck=1.;radiance=mix(radiance,vec3(.17,.16,.14)*KSUN,max(deck,to)*.85);}
  }\n#include <lights_fragment_end>`.replace(/KSUN/g,'2.2'))}
function extras(f,k){
  const com=[],nor=[];
  if(k.wat)com.push('uniform float uTm;');if(k.dune||k.mead||k.wall||k.wat)com.push('uniform sampler2D sCol,sNrm;uniform float sAvg;');
  if(k.lake)com.push('float sG(vec2 p){return texture2D(sCol,p).g/sAvg;}');
  if(k.paths)com.push('uniform sampler2D eMap;uniform vec3 eBox;');if(k.dune||k.mead)com.push('uniform vec3 sTint;float sG(vec2 p){return texture2D(sCol,p).g/sAvg;}');
  if(k.wall)com.push('uniform sampler2D rMap;uniform vec3 rBox;uniform vec2 rSpan;');
  if(com.length)f=f.replace('#include <common>','#include <common>\n'+com.join('\n'));
  // meadow: lush and dry patches, tufts close by, darker damp hollows
  if(k.mead){f=f.replace('#include <color_fragment>',`#include <color_fragment>
  {vec2 dp=vFW.xz;float mB=sG(dp/210.+.13)*.55+sG(dp/67.+.71)*.45,mM=sG(dp/19.+.37),g1=sG(dp/1.3),g2=sG(dp/4.7+.41),mF=1./(1.+dot(vViewPosition,vViewPosition)*.00004);
   vec3 c=mix(sTint,sTint*vec3(1.75,1.20,1.15),smoothstep(.96,1.16,mB+.35*(mM-1.)));c=mix(c,c*vec3(.62,.70,.66),smoothstep(1.02,.84,mB+.3*(g2-1.)));${k.earth?`
   {float up=dot(normalize(vNormal),viewMatrix[1].xyz);c=mix(c,vec3(${k.earth.map(v=>v.toFixed(3))}),clamp(smoothstep(1.05,1.12,sG(dp/53.+.55)*.55+sG(dp/13.+.21)*.45+(1.-up)*${k.bare?'.35':'1.1'})+smoothstep(${k.bare||'.90,.80'},up),0.,1.)*mix(.55,.95,smoothstep(.9,1.1,g2)));${k.paths?`float pe=texture2D(eMap,(dp-eBox.xy)*eBox.z).r;pe=smoothstep(.18,.62,pe+(g2-1.)*.35+(mM-1.)*.3);c=mix(c,vec3(${k.earth.map(v=>(v*1.12).toFixed(3))})*mix(.8,1.15,g1*.5),pe*.92);`:''}}`:''}
   diffuseColor.rgb=c*mix(1.,g1,.55*mF)*mix(1.,g2,.55)*mix(1.,mM,.4);}`);
    nor.push(`{vec2 dp=vFW.xz;float fd=1./(1.+dot(vViewPosition,vViewPosition)*.0004);vec2 t=(texture2D(sNrm,dp/1.3).xy*2.-1.)*1.1*fd+(texture2D(sNrm,dp/4.7+.41).xy*2.-1.)*.8*(.3+.7*fd)+(texture2D(sNrm,dp/37.).xy*2.-1.)*.5;normal=normalize(normal+(viewMatrix*vec4(t.x,0.,-t.y,0.)).xyz);}`)}
  if(k.dune){f=f.replace('#include <color_fragment>',`#include <color_fragment>
  vec2 dp=vFW.xz;float dBig=sG(dp/310.+.13)*.6+sG(dp/97.+.71)*.4,dMid=sG(dp/27.+.37),dSt=smoothstep(.98,1.16,dBig+.25*(dMid-1.));
  {float pic=dot(diffuseColor.rgb,vec3(.3,.55,.15)),g1=sG(dp/1.7),g2=sG(dp/6.1+.41);
   vec3 c=sTint*mix(1.,clamp(pic/.42,.55,1.25),.45);c=mix(c,c*vec3(.80,.79,.80),dSt);c*=mix(1.,g1,.42+.3*dSt)*mix(1.,g2,.30)*mix(1.,dMid,.22)*mix(1.,dBig,.35);
   diffuseColor.rgb=c;}`);
    nor.push(`{vec2 dp=vFW.xz;float far=length(vViewPosition),fd=1./(1.+far*far*.0009);vec2 t=(texture2D(sNrm,dp/1.7).xy*2.-1.)*.75+(texture2D(sNrm,dp/6.1+.41).xy*2.-1.)*.6;
   float wv=dot(dp,vec2(.86,.51))*9.+sG(dp/9.)*9.+sG(dp/31.)*12.,rp=cos(wv)*fd*.13*(1.-dSt)*smoothstep(.93,1.08,sG(dp/61.+.27));t+=vec2(.86,.51)*rp;t+=(texture2D(sNrm,dp/47.).xy*2.-1.)*.6;
   normal=normalize(normal+(viewMatrix*vec4(t.x,0.,-t.y,0.)).xyz);}`)}
  if(k.wall)nor.push(`{vec2 rq=(vFW.xz-rBox.xy)*rBox.z;float hg=vFW.y-(rSpan.x+rSpan.y*texture2D(rMap,rq).r),up=abs(inverseTransformDirection(normal,viewMatrix).y),side=(1.-smoothstep(.3,.7,up))*${(+k.wall).toFixed(2)};
   float st=texture2D(sCol,vec2((vFW.x-vFW.z)*.31,vFW.y*.018)).g/sAvg,n=st;
   float ao=mix(1.,mix(.58,1.,smoothstep(-.1,1.7,hg)),side);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.86,.74,.54),side*(1.-smoothstep(.1,1.1+.5*n,hg))*.6)*ao*mix(1.,clamp(st,.7,1.15),.34*side);}`);
  // harbour water: two sheets of small waves drifting across each other, calmer far away
  if(k.lake)f=lakeWater(f,nor);else if(k.wat)nor.push(`{vec2 w=vFW.xz;float fd=1./(1.+dot(vViewPosition,vViewPosition)*.00002);vec2 t=(texture2D(sNrm,w/9.+uTm*vec2(.016,.010)).xy+texture2D(sNrm,w.yx/23.-uTm*vec2(.007,.011)).xy*1.2-1.1)*.22*fd;normal=normalize(normal+(viewMatrix*vec4(t.x,0.,-t.y,0.)).xyz);}`);
  if(nor.length)f=f.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+nor.join('\n'));
  if(k.glass)f=f.replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
  {float pane=1.-smoothstep(.02,.09,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)));pane*=${(+k.glass).toFixed(2)};roughnessFactor=mix(roughnessFactor,.07,pane);metalnessFactor=mix(metalnessFactor,1.,pane);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.36,.40),pane);}`);
  if(k.back)f=f.replace('#include <color_fragment>','#include <color_fragment>\nif(!gl_FrontFacing)diffuseColor.rgb=vec3(.20,.20,.205);');
  if(k.leaf)f=f.replace('#include <normal_fragment_begin>',THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0','1.0'));
  return f}

// date palms: a ringed, slightly bent trunk and arching feathery fronds, the oldest hanging brown. In place of the model's plain ones
let palmTex=null;
function leafPicture(){if(palmTex)return palmTex;const W=512,H=128,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');let s=11;const r=()=>(s=s*16807%2147483647)/2147483647;
  g.lineCap='round';for(let i=0;i<150;i++){const u=i/150,x=14+u*(W-40),L=(H/2-3)*Math.min(1,.35+u*3.2)*Math.pow(1-u*.86,.55);for(const d of[-1,1]){const k=.72+.38*r(),v=70+r()*75|0;g.strokeStyle=`rgb(${v*.86|0},${v},${v*.46|0})`;g.lineWidth=2.6+1.6*r();g.beginPath();g.moveTo(x,H/2);g.quadraticCurveTo(x+L*.35,H/2+d*L*k*.55,x+L*(.75+.3*r()),H/2+d*L*k);g.stroke()}}
  g.strokeStyle='#a8a05c';g.lineWidth=5;g.beginPath();g.moveTo(0,H/2);g.lineTo(W-26,H/2);g.stroke();
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return palmTex=t}
function palmLeaves(n,seg,wide){const P=[],N=[],U=[],C=[],I=[],top=7.5;let s=5;const r=()=>(s=s*16807%2147483647)/2147483647;
  for(let i=0;i<n;i++){const q=i/n,dead=n>14&&q>.84,a=i*2.39996+r()*.3,el=dead?-.95-.35*r():1.25-1.45*q+.15*r(),L=(dead?2.5:3.5+.7*r())*(1-.12*(1-q)),dr=dead?.35:1.15+.35*r(),w=wide*(dead?.7:1),ca=Math.cos(a),sa=Math.sin(a),b=P.length/3;
    let R=.16,y=top+(dead?-.15:.1),e=el;for(let k=0;k<=seg;k++){const u=k/seg;const nx=-Math.sin(e),ny=Math.cos(e);
      for(const v of[-1,0,1]){const lift=Math.abs(v)*w*.42;const x=R+nx*lift,yy=y+ny*lift;P.push(x*ca-sa*v*w,yy,x*sa+ca*v*w);
        const m=[x*ca-sa*v*w*.6,(yy-top)*.8+1.5,x*sa+ca*v*w*.6],l=Math.hypot(...m);N.push(m[0]/l,m[1]/l,m[2]/l);U.push(u,.5+.5*v);const sh=(.62+.38*u)*(dead?1:.85+.3*r());C.push(...(dead?[1.25*sh,.86*sh,.55*sh]:[sh,sh,sh]))}
      R+=Math.cos(e)*L/seg;y+=Math.sin(e)*L/seg;e-=dr/seg}
    for(let k=0;k<seg;k++)for(const o of[0,1]){const j=b+k*3+o;I.push(j,j+3,j+1,j+1,j+3,j+4)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);return g}
function palmTrunk(sides,rings){const P=[],N=[],C=[],I=[];for(let k=0;k<=rings;k++){const u=k/rings,y=u*7.6,R=.25-.08*u+(k===0?.07:0)+(k%2?.018:0)+(u>.93?.07:0),bx=.12*Math.sin(u*2.6)-.12*Math.sin(2.6)*u;for(let i=0;i<=sides;i++){const a=i/sides*6.2832;P.push(bx+Math.cos(a)*R,y,Math.sin(a)*R);N.push(Math.cos(a),0,Math.sin(a));const q=(k%2?1.12:.72)*(.75+.25*Math.min(1,u*5));C.push(q,q,q)}}
  for(let k=0;k<rings;k++)for(let i=0;i<sides;i++){const j=k*(sides+1)+i,m=j+sides+1;I.push(j,m,j+1,j+1,m,m+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);return g}
function betterPalms(root,own){for(const[name,near]of[['palm',true],['palm_far',false]]){const node=root.children.find(o=>new RegExp('^'+name+'\\d*$').test(o.name));if(!node)continue;const parts=[];node.traverse(o=>{if(o.isMesh)parts.push(o)});
    for(const o of parts){const leaf=o.material.name==='frond',g=leaf?(near?palmLeaves(26,4,.66):palmLeaves(11,2,.86)):near?palmTrunk(6,12):palmTrunk(4,1);o.geometry=g;own.push(g);const m=o.material;m.vertexColors=true;if(leaf){m.map=leafPicture();m.userData.palm=true;m.roughness=1;m.envMapIntensity=.6;m.metalness=0}m.needsUpdate=true;
      // the model's parts may carry their own scale: the new ones are in metres
      o.position.set(0,0,0);o.quaternion.identity();o.scale.set(1,1,1);o.updateMatrix()}node.scale.set(1,1,1);node.quaternion.identity()}}

// dusty air: the sky fades into the colour of the haze towards the horizon, so the desert has no hard edge
function hazeDome(own){const g=new THREE.CylinderGeometry(1,1,1.2,24,8,true),m=new THREE.ShaderMaterial({uniforms:{hc:{value:new THREE.Color()},ht:{value:new THREE.Vector2(.30,.97)}},side:THREE.BackSide,transparent:true,depthWrite:false,fog:false,
    vertexShader:'varying float vE;void main(){vE=position.y/length(position);vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*50.,1.);gl_Position=p.xyww;gl_Position.z*=.99999;}',
    fragmentShader:'uniform vec3 hc;uniform vec2 ht;varying float vE;void main(){float a=ht.y*exp(-max(vE,0.)/ht.x*4.6);gl_FragColor=vec4(hc,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});
  const o=new THREE.Mesh(g,m);o.name='haze';o.frustumCulled=false;o.renderOrder=-5;o.onBeforeRender=(r,s)=>{if(s.fog)m.uniforms.hc.value.copy(s.fog.color)};own.push(g,m);return o}

// the lit skyline mirrored in a bay: one picture all round, taken from the middle of the water the first time the circuit is
// drawn (at: x, height, z of that place and the distance to the shore); the water bends and stretches it with its waves
function bayMirror(at,own){const rt=new THREE.WebGLCubeRenderTarget(512,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter}),cc=new THREE.CubeCamera(2,5000,rt);cc.position.set(at[0],at[1],at[2]);cc.updateMatrixWorld(true);own.push(rt);let done=false;
  return{u:{bMap:{value:rt.texture},bAt:{value:new THREE.Vector4(...at)}},shoot(r,s,water){if(done)return;done=true;const v=water.visible,a=r.shadowMap.autoUpdate,x=r.info.autoReset;water.visible=false;r.shadowMap.autoUpdate=false;cc.update(r,s);water.visible=v;r.shadowMap.autoUpdate=a;r.info.autoReset=x}}}
const BAY=`#include <emissivemap_fragment>
  {vec3 bV=normalize(vFW-cameraPosition),bN=inverseTransformDirection(normal,viewMatrix);bN=normalize(vec3(bN.x*.55,bN.y,bN.z*.55));vec3 bR=reflect(bV,bN);bR.y=abs(bR.y);vec2 q=vFW.xz-bAt.xz,d=normalize(bR.xz+1e-5);float b=dot(q,d),t=-b+sqrt(max(b*b-dot(q,q)+bAt.w*bAt.w,1.));
   float up=bR.y/max(length(bR.xz),.02)*max(t,60.);vec3 C=vec3(0.);for(int i=0;i<6;i++){float k=.30+float(i)*.34;C+=min(textureLod(bMap,vec3(q.x+d.x*t,up*k+1.,q.y+d.y*t),1.5+float(i)*.35).rgb,vec3(3.));}
   float nv=max(dot(-bV,bN),0.);totalEmissiveRadiance+=C/6.*(.05+.95*pow(1.-nv,4.))*1.25*(1.-smoothstep(bAt.w*.8,bAt.w*1.25,length(q)));}`;

// night show (LOOK.show): soft light round a lit wheel {at,n,r}, and slow light beams into the sky [x,y,z, lean x, lean z, length]
function nightShow(o,k,own){const g=new THREE.Group();g.name='show';const add=(geo,mt)=>{const m=new THREE.Mesh(geo,mt);m.frustumCulled=false;m.renderOrder=4;g.add(m);own.push(geo,mt);return m},base={transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false};
  const end='\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
  if(o.wheel){const w=o.wheel,m=add(new THREE.RingGeometry(w.r-11,w.r+13,96,1),new THREE.ShaderMaterial({...base,uniforms:{R:{value:w.r},c:{value:new THREE.Color(...w.c)},k:{value:k}},vertexShader:'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform float R,k;uniform vec3 c;varying vec2 q;void main(){float d=length(q)-R,e=d<0.?d/10.:d/12.,f=max(1.-abs(e),0.);gl_FragColor=vec4(c*k*(f*f*f*.42+exp(-d*d/5.)*.35),1.);'+end}));m.position.set(...w.at);m.lookAt(w.at[0]+w.n[0],w.at[1],w.at[2]+w.n[1])}
  if(o.beams){const P=[],D=[],S=[],I=[];o.beams.forEach((b,i)=>{for(const t of[0,1])for(const s of[-1,1]){P.push(b[0],b[1],b[2]);D.push(b[3],b[4],b[5]);S.push(s,t,i)}const v=i*4;I.push(v,v+1,v+2,v+2,v+1,v+3)});
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(P,3));geo.setAttribute('dir',new THREE.Float32BufferAttribute(D,3));geo.setAttribute('st',new THREE.Float32BufferAttribute(S,3));geo.setIndex(I);
    const mt=new THREE.ShaderMaterial({...base,uniforms:{t:{value:0},k:{value:k},c:{value:new THREE.Color(...o.beamC)}},vertexShader:'attribute vec3 dir,st;uniform float t;varying vec2 q;void main(){float w=t*.11+st.z*1.7;vec3 d=normalize(vec3(dir.x+sin(w)*.16,1.,dir.y+cos(w*.83)*.16)),a=position,b=a+d*dir.z*st.y,v=normalize(cross(d,cameraPosition-b));q=st.xy;gl_Position=projectionMatrix*viewMatrix*vec4(b+v*st.x*(1.6+st.y*15.),1.);}',
      fragmentShader:'uniform vec3 c;uniform float k;varying vec2 q;void main(){float e=1.-q.x*q.x,f=pow(1.-q.y,1.7);gl_FragColor=vec4(c*k*e*e*f*.30,1.);'+end});add(geo,mt).onBeforeRender=()=>{mt.uniforms.t.value=performance.now()/1000%3600}}
  return g}

// copies of one thing, in blocks of ground so far ones are skipped
// palms well away from the track get the light version, where the model does not already do so
function farPalms(root,T,R2=6400){const I=T.model.inst;if(I.palm_far||!I.palm)return I;const node=root.children.find(o=>/^palm\d*$/.test(o.name));if(!node)return I;const far=node.clone();far.name='palm_far';root.add(far);
  const near=p=>{for(let i=0;i<T.N;i+=4){const q=T.pts[i];if((q[0]-p[0])**2+(q[1]-p[2])**2<R2)return true}return false};return{...I,palm:I.palm.filter(near),palm_far:I.palm.filter(p=>!near(p))}}
function copies(root,inst){const g=new THREE.Group();g.name='copies';const q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),M=new THREE.Matrix4(),B=280;root.updateMatrixWorld(true);
  for(const[name,L]of Object.entries(inst||{})){const node=root.children.find(o=>new RegExp('^'+name+'\\d*$').test(o.name));if(!node){console.warn('no',name);continue}
    const parts=[];node.traverse(o=>{if(o.isMesh)parts.push(o)});node.parent.remove(node);const by=new Map();for(const p of L){const k=Math.floor(p[0]/B)+','+Math.floor(p[2]/B);(by.get(k)||by.set(k,[]).get(k)).push(p)}
    for(const P of by.values())for(const m of parts){const I=new THREE.InstancedMesh(m.geometry,m.material,P.length);P.forEach((p,i)=>{q.setFromAxisAngle(up,p[3]);I.setMatrixAt(i,M.compose(new THREE.Vector3(p[0],p[1],p[2]),q,new THREE.Vector3(p[4],p[4],p[4])))});I.userData.far=name==='palm_far';I.computeBoundingSphere();I.computeBoundingBox&&I.computeBoundingBox();g.add(I)}}
  return g}

// group: the circuit's root; UA: the asphalt pictures (realism.js); extra: other groups whose materials take the lamp light
export function dressVenue(T,root,UA,extra=[],US=null){
  const night=!!T.info.env.night,own=[],LK=LOOK[T.id]||LOOK.yas_marina,fm=night?floodMap(T,LK.infield,LK.lampH,LK.lampR,LK.street&&[...T.model.inst[LK.street],...(T.model.glow||[]).map(q=>[q[0],0,q[1]])],LK.trace):null,U={aCol:UA.aCol,aNrm:UA.aNrm,aAvg:UA.aAvg,aWet:UA.aWet,flood:night?{fMap:{value:fm.t},fBox:{value:fm.box},fAmb:{value:new THREE.Color(...(T.info.env.floodAmb||[.5,.52,.56]))}}:{}};if(fm)own.push(fm.t);
  if(fm&&T.model.relief){const R=reliefMap(T,fm.box);U.flood.fRel={value:R.t};U.flood.fSpan={value:new THREE.Vector2(R.lo,R.span)};own.push(R.t)}
  U.tm={value:0};U.street=night&&!!LK.street;U.hot=night&&LK.mirror;if(night&&LK.bay)U.bay=bayMirror(LK.bay,own);if(night&&T.info.env.gloss)U.lamps=lampSpec(T,T.info.env.gloss,LK.lampH,LK.dryGloss!=null&&UA.aWet,LK.dryGloss);
  if(LK.lake){const q=LK.lake,t=new THREE.TextureLoader().load('assets/tracks/'+q.file);t.flipY=false;t.anisotropy=4;own.push(t);const[a,b,w,h]=q.box,B=q.bridge;U.lake={kMap:{value:t},kBox:{value:new THREE.Vector4(a,b,1/w,1/h)},kBr:{value:new THREE.Vector4(B[0],B[1],B[2],B[3])},kTw:{value:new THREE.Vector4(B[4],B[5],B[6],B[7])}}}
  if(LK.paths){const q=LK.paths,t=new THREE.TextureLoader().load('assets/tracks/'+q.file);t.flipY=false;t.anisotropy=4;own.push(t);U.earth={eMap:{value:t},eBox:{value:new THREE.Vector3(q.x,q.z,1/q.size)}}}
  if(LK.haze&&US){U.sand={sCol:US.sCol,sNrm:US.sNrm,sAvg:US.sAvg};
    if(T.model.relief||LK.walls){const b=T.bounds,pad=220,x0=b.minx-pad,z0=b.miny-pad,box=fm?fm.box:new THREE.Vector3(x0,z0,1/(Math.max(b.maxx-b.minx,b.maxy-b.miny)+2*pad)),R=U.flood.fRel?{t:U.flood.fRel.value,lo:U.flood.fSpan.value.x,span:U.flood.fSpan.value.y}:reliefMap(T,box);
      U.rel={rMap:{value:R.t},rBox:{value:box},rSpan:{value:new THREE.Vector2(R.lo,R.span)}};if(!U.flood.fRel)own.push(R.t)}
    if(!night)root.add(hazeDome(own))}
  if(night&&T.id==='vegas')vegasShow(T,root,LK,own);
  if(night&&LK.show)root.add(nightShow(LK.show,tod.v==='dusk'?.45:1,own));
  const inst=LK.palms?farPalms(root,T,LK.palmNear):T.model.inst;if(LK.palms)betterPalms(root,own);
  root.add(copies(root,inst));const done=new Set();
  const dress=o=>{if(!o.isMesh)return;const m=o.material;if(!m.isMeshStandardMaterial)return;if(U.lamps&&!Object.hasOwn(o,'onBeforeRender'))o.onBeforeRender=U.lamps.tick;if(m.name==='water'){const f=U.lamps&&U.lamps.tick;o.onBeforeRender=(...a)=>{U.tm.value=performance.now()/1000%3600;U.bay&&U.bay.shoot(a[0],a[1],o);f&&f(...a)}}const n=m.name,L=LK.layer?.[n]??LAYER[n],d=(night?LK[tod.v]||LK.night:LK.day)[n]||{};if(d.hide)o.visible=false;
    o.receiveShadow=true;if(night||L!=null||LK.noShade&&LK.noShade.test(n)||/^(fence|led_panes|water|hotel_rooms|hotel_fin|hotel_rail|yas_(rail|boxes|glass|led|screen|paint|emblem|flag)|tent_rim|tower_rim|shell_bars|pod_.*)$/.test(n))o.castShadow=false;else if(!T.model.road.includes(o.name))o.castShadow=o.castShadow!==false&&!(LK.palms&&o.parent?.name==='copies'&&o.userData.far);
    if(done.has(m))return;done.add(m);
    if(!night||d.glow!=null)m.emissiveIntensity=d.glow||0;{if(d.flat){m.map=null;m.emissiveMap=null}if(d.c)m.color.setRGB(...d.c);if(d.e){m.emissive.setRGB(...d.e);m.emissiveMap=null}if(d.tint)m.emissive.setRGB(...d.tint);if(d.r!=null)m.roughness=d.r;if(d.a!=null)m.opacity=d.a;if(d.env!=null)m.envMapIntensity=d.env}
    if(L!=null){m.polygonOffset=true;m.polygonOffsetFactor=-L;m.polygonOffsetUnits=-4*L}
    if(night&&n==='water'){m.envMapIntensity=.01;m.emissive.setRGB(.003,.010,.019);m.emissiveIntensity=1}   // the reflection map's lamps are for the cars: on flat water they were white squares
    if(n==='city'&&LK.city){const[a,b]=cityPics();m.map=a;m.emissiveMap=b;m.roughness=.75;own.push(a,b)}
    if(n==='frond'||n==='leafy'){m.transparent=false;m.depthWrite=true;m.alphaTest=.4;m.polygonOffset=false;m.side=THREE.DoubleSide}
    if(n==='contact'){m.transparent=true;m.alphaTest=0;m.depthWrite=false;m.color.setRGB(0,0,0);m.roughness=1;m.envMapIntensity=0;o.renderOrder=1}   // soft shadows at the foot of walls, trees and pillars
    if(d.cut){m.transparent=false;m.depthWrite=true;m.alphaTest=d.cut}   // cut-out picture (open guard rails)
    if(n==='fence'||n==='led_panes')m.polygonOffset=false;
    if(m.map)m.map.anisotropy=8;if(m.emissiveMap&&/^(bay_|skypark)/.test(n))m.emissiveMap.anisotropy=8;
    patch(m,d,U,night)};
  root.traverse(dress);for(const g of extra)g&&g.traverse(dress);
  return{dispose(){own.forEach(o=>o.dispose())}}}
