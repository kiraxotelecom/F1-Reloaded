// Team garages along the pit lane (assets/crew/garage.bin + garage_light.webp, made by tools/pit_garage.py: one garage with
// everything in it and its baked light), the team sign over each opening, the painted box on the apron and the overhead boom.
import * as THREE from 'three';
import{mark}from'./drivers/marks.js';
import{DIR as V3}from'./drivers/kit.js';
const DIR='assets/crew/';

// per team: garage colours [main, accent, dark] and the sign: background, ink, name, logo files
export const STYLE={
  red_bull:{c:['#16224a','#e0202c','#0a1022'],bg:['#17244f','#0b1229'],ink:'#ffffff',line:'#e0202c',name:'RED BULL RACING',logo:'logo_bulls.png',ends:['MINDSTRIKE','KIRA VAULT']},
  racing_bulls:{c:['#e9ebef','#1f46c4','#152c78'],bg:['#ffffff','#e4e7ee'],ink:'#152c78',line:'#1f46c4',name:'RACING BULLS',logo:'logo_vcarb.png',tint:'#152c78',endTint:'#1a3fb5',ends:['VISA','KIRA VAULT'],endLogo:{VISA:'logo_visa.png'}},
  mercedes:{c:['#0c0e13','#00b8a0','#07080b'],bg:['#15181f','#07080b'],ink:'#ffffff',line:'#00c8ae',name:'MERCEDES',logo:'logo_star.png',ends:['KIRA VAULT',"LA' MARA"]},
  ferrari:{c:['#b00a18','#f3f1ec','#4c060d'],bg:['#c80d1d','#94081a'],ink:'#ffffff',line:'#ffcb05',name:'FERRARI',logo:'logo_ferrari.png',ends:['SHANIX','KIRA VAULT']},
  mclaren:{c:['#f0680c','#101216','#15171b'],bg:['#ff7d14','#e8600a'],ink:'#101216',line:'#101216',name:'',logo:'logo_mclaren.png',wide:1,ends:['MINDSTRIKE','KIRA VAULT']},
  aston_martin:{c:['#02514b','#b4d62a','#032b29'],bg:['#04625a','#023c38'],ink:'#ffffff',line:'#b4d62a',name:'',logo:'logo_aston.png',logo2:'logo_aston_word.png',ends:['KIRA VAULT','SHANIX']},
  alpine:{c:['#0f6fbe','#ee86b9','#0b1430'],bg:['#0f78cc','#0b3f8c'],ink:'#ffffff',line:'#ee86b9',name:'ALPINE',mark:'alpineA',ends:['KIRA VAULT','MINDSTRIKE']},
  williams:{c:['#12284f','#4aa8ff','#0a1530'],bg:['#17356e','#0b1d42'],ink:'#ffffff',line:'#4aa8ff',name:'',logo:'logo_williams.png',tint:'#ffffff',wide:1,ends:['KIRA VAULT','SHANIX']},
  haas:{c:['#e4e4e2','#c01020','#17181c'],bg:['#f4f4f3','#dcdcda'],ink:'#17181c',line:'#c01020',name:'HAAS F1 TEAM',logo:'logo_haas_box.png',ends:['MONEYGRAM','KIRA VAULT'],endLogo:{MONEYGRAM:'logo_moneygram.png'}},
  audi:{c:['#7e8187','#c4190f','#17181c'],bg:['#1c1e23','#0c0d10'],ink:'#ffffff',line:'#d81e10',name:'AUDI',logo:'logo_audi.png',tint:'#ffffff',ends:['REVOLUT','KIRA VAULT'],endLogo:{REVOLUT:'logo_revolut.png'},endTint:'#ffffff'},
  kiraxo:{c:['#0b6f72','#7b3fd0','#06232c'],bg:['#141a4a','#070b22'],ink:'#ffffff',line:'#19c8b4',name:'KIRAXO',ends:['KIRA VAULT',"LA' MARA"]},
  cadillac:{c:['#1a1c21','#c9ccd1','#0b0c0e'],bg:['#212329','#0b0c0f'],ink:'#ffffff',line:'#c9ccd1',name:'',logo:'logo_cadillac.png',logo2:'logo_cadillac_word.png',ends:['KIRA VAULT',"LA' MARA"]},
};
const pics=new Map(),pic=f=>{if(!pics.has(f))pics.set(f,new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=V3+f}));return pics.get(f)};
// the opaque part of a logo, optionally in one colour
function logo(im,tint){const k=Math.min(1,900/im.naturalWidth),c=document.createElement('canvas');c.width=im.naturalWidth*k|0;c.height=im.naturalHeight*k|0;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,c.width,c.height);
  const d=g.getImageData(0,0,c.width,c.height).data;let x0=c.width,x1=0,y0=c.height,y1=0;for(let y=0;y<c.height;y+=2)for(let x=0;x<c.width;x+=2)if(d[(y*c.width+x)*4+3]>40){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
  if(tint){g.globalCompositeOperation='source-in';g.fillStyle=tint;g.fillRect(0,0,c.width,c.height)}return{c,x:x0,y:y0,w:x1-x0+2,h:y1-y0+2}}
const fit=(g,L,x,y,w,h)=>{const k=Math.min(w/L.w,h/L.h),a=L.w*k,b=L.h*k;g.drawImage(L.c,L.x,L.y,L.w,L.h,x+(w-a)/2,y+(h-b)/2,a,b);return a};
function text(g,t,x,y,w,h,c,al='center',f='900 S "Arial Black",Arial,sans-serif',ls=0){let s=h*1.35;const F=()=>{g.font=f.replace('S',s+'px');if('letterSpacing'in g)g.letterSpacing=s*ls+'px';return g.measureText(t)};let m=F();const q=Math.min(w/m.width,h/m.actualBoundingBoxAscent,1);s*=q;m=F();g.fillStyle=c;g.textBaseline='alphabetic';g.textAlign='left';const X=al==='center'?x+(w-m.width)/2:al==='right'?x+w-m.width:x;g.fillText(t,X,y+(h+m.actualBoundingBoxAscent)/2);if('letterSpacing'in g)g.letterSpacing='0px';return m.width}

// one sheet per team, 2048 x 640: sign (0-256), wall logo (256-640, left 768), painted box (256-640, right 1280)
export const SHEET={w:2048,h:640,sign:[0,0,2048,256],wall:[0,256,768,384],box:[768,256,1280,384]};
// swap: sponsor names to replace on this circuit's signs (track info adSwap)
export async function teamSheet(id,swap){const S0=STYLE[id],S=swap?{...S0,ends:S0.ends.map(n=>swap[n]||n)}:S0,[a,b,...e]=await Promise.all([S.logo?pic(S.logo):null,S.logo2?pic(S.logo2):null,...S.ends.map(n=>S.endLogo&&S.endLogo[n]?pic(S.endLogo[n]):null)]),A=a&&logo(a,S.tint),B=b&&logo(b,null);
  const c=document.createElement('canvas');c.width=SHEET.w;c.height=SHEET.h;const g=c.getContext('2d');
  const back=(x,y,w,h)=>{const q=g.createLinearGradient(0,y,0,y+h);q.addColorStop(0,S.bg[0]);q.addColorStop(1,S.bg[1]);g.fillStyle=q;g.fillRect(x,y,w,h)};
  const sym=(x,y,w,h)=>S.mark?mark(g,S.mark,x,y,w,h,S.ink):A?fit(g,A,x,y,w,h):0;
  // sign over the opening: logo and name in the middle, sponsors at the ends
  {const W=2048,H=256;back(0,0,W,H);g.fillStyle=S.line;g.fillRect(0,H-16,W,16);g.fillRect(0,0,W,5);
    for(const x of[470,W-470]){g.save();g.beginPath();g.moveTo(x-16,5);g.lineTo(x-6,5);g.lineTo(x-46+30,H-16);g.lineTo(x-56+30,H-16);g.closePath();g.fill();g.restore()}
    if(S.wide)fit(g,A,540,40,968,164);
    else if(B){fit(g,A,660,18,728,130);fit(g,B,660,162,728,56)}
    else{g.font='900 100px "Arial Black",Arial';const w=Math.min(620,g.measureText(S.name).width*.98),lw=A?Math.min(300,A.w/A.h*204):290,t=w+lw+44,x=(W-t)/2;sym(x,20,lw,206);text(g,S.name,x+lw+44,76,w,92,S.ink)}
    S.ends.forEach((n,i)=>{const x=i?W-424:44,L=e[i]&&logo(e[i],S.endTint);if(L)fit(g,L,x,66,380,116);else text(g,n,x,84,380,76,S.ink,'center',n==='SHANIX'?'700 S Georgia,serif':n==="LA' MARA"?'700 S Arial,sans-serif':'italic 900 S "Arial Black",Arial,sans-serif')})}
  // wall panel at the back of the garage
  {const[x,y,w,h]=SHEET.wall;back(x,y,w,h);if(S.wide)fit(g,A,x+60,y+80,w-120,h-160);else if(B){fit(g,A,x+60,y+50,w-120,h-190);fit(g,B,x+90,y+h-120,w-180,64)}else{sym(x+80,y+30,w-160,h-140);text(g,S.name,x+90,y+h-96,w-180,56,S.ink)}g.fillStyle=S.line;g.fillRect(x,y+h-10,w,10)}
  // the box painted on the ground: frame, stop marks for the wheels, team name to read from the car
  {const[x,y,w,h]=SHEET.box;g.save();g.translate(x,y);g.clearRect(0,0,w,h);const m=S.c[0]==='#0c0e13'||id==='cadillac'?S.c[1]:S.c[0];g.strokeStyle=m;g.lineWidth=18;g.strokeRect(16,16,w-32,h-32);g.strokeStyle='#ffffff';g.lineWidth=5;g.strokeRect(34,34,w-68,h-68);
    const px=v=>w/2+v*w/8,pz=v=>h/2+v*h/2.7;g.fillStyle='#ffffff';for(const a of[1.72,-1.8])for(const s of[-1,1]){g.fillRect(px(a+.42),pz(s*.62)-22,8,44);g.fillRect(px(a-.45),pz(s*.62)-22,8,44)}
    g.fillStyle=m;for(let i=0;i<4;i++)g.fillRect(w-150+i*30,54,14,h-108);
    g.globalAlpha=.9;const n=(S.name||{mclaren:'McLAREN',aston_martin:'ASTON MARTIN',williams:'WILLIAMS',cadillac:'CADILLAC'}[id]);g.translate(px(-.05),h/2);text(g,n,-190,-34,380,68,'#ffffff');g.restore()}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}

// eight working screens: timing, telemetry, track map, tyres
function screens(){const c=document.createElement('canvas');c.width=2048;c.height=1024;const g=c.getContext('2d'),W=256,H=256;g.scale(2,2);const cell=(k,f)=>{g.save();g.translate(k%4*W,(k>>2)*H);g.beginPath();g.rect(0,0,W,H);g.clip();g.fillStyle='#060a12';g.fillRect(0,0,W,H);f();g.restore()};let r=5;const rn=()=>(r=r*16807%2147483647)/2147483647;
  const wave=(y,h,col,n=60)=>{g.strokeStyle=col;g.lineWidth=2;g.beginPath();let v=.5;for(let i=0;i<=n;i++){v=Math.max(.05,Math.min(.95,v+(rn()-.5)*.5));g.lineTo(10+i*236/n,y+h-v*h)}g.stroke()},head=(t,col='#1d6fff')=>{g.fillStyle=col;g.fillRect(0,0,W,22);g.fillStyle='#fff';g.font='bold 14px Arial';g.fillText(t,8,16)};
  const codes='ANT RUS LEC HAM NOR PIA VER HAD LAW LIN ALO STR GAS COL OCO BEA HUL BOR'.split(' ');
  cell(0,()=>{head('LIVE TIMING');codes.slice(0,14).forEach((q,i)=>{g.fillStyle=i%2?'#0c1422':'#101b2e';g.fillRect(4,26+i*16,248,15);g.fillStyle='#fff';g.font='bold 12px Arial';g.fillText(String(i+1),10,38+i*16);g.fillText(q,38,38+i*16);g.fillStyle=['#ffd21f','#ff3b3b','#eeeeee'][i%3];g.fillRect(84,29+i*16,9,9);g.fillStyle=i%4?'#c8d4e6':'#c050ff';g.fillText(i?'+'+(i*1.7+rn()).toFixed(3):'1:20.4',110,38+i*16);g.fillStyle='#35d06a';g.fillText((26+rn()*3).toFixed(1),196,38+i*16)})});
  cell(1,()=>{head('TELEMETRY','#0f8a60');[['#35d06a',40],['#ffcc22',95],['#ff4a4a',150],['#4aa8ff',205]].forEach(([q,y])=>{g.strokeStyle='#1a2740';g.strokeRect(8,y-12,240,48);wave(y-10,44,q)})});
  cell(2,()=>{head('TRACK MAP');g.strokeStyle='#e8eef8';g.lineWidth=5;g.lineJoin='round';g.beginPath();[[200,225],[60,225],[42,200],[52,120],[70,95],[62,62],[84,42],[108,60],[150,120],[178,128],[214,150],[222,205]].forEach(([x,y],i)=>g[i?'lineTo':'moveTo'](x,y));g.closePath();g.stroke();for(const[x,y,q]of[[120,225,'#ff3b3b'],[47,160,'#ffcc22'],[130,90,'#35d06a'],[218,180,'#4aa8ff']]){g.fillStyle=q;g.beginPath();g.arc(x,y,7,0,7);g.fill()}});
  cell(3,()=>{head('TYRES','#a01c1c');for(let i=0;i<4;i++){const x=40+(i%2)*120,y=48+(i>>1)*104;g.fillStyle=['#35d06a','#9bd035','#ffcc22','#35d06a'][i];g.fillRect(x,y,56,72);g.fillStyle='#04101a';g.font='bold 20px Arial';g.fillText(String(92+i*4),x+14,y+34);g.font='12px Arial';g.fillText((22+i*.4).toFixed(1),x+16,y+54)}});
  cell(4,()=>{head('RACE PACE','#5a2ca0');for(let i=0;i<22;i++){const h=60+rn()*110;g.fillStyle=i%5===0?'#c050ff':'#4aa8ff';g.fillRect(12+i*10.8,240-h,7,h)}});
  cell(5,()=>{head('STRATEGY','#c06a10');for(let i=0;i<9;i++){let x=44;g.fillStyle='#fff';g.font='bold 11px Arial';g.fillText(codes[i],8,42+i*23);for(const q of['#ff3b3b','#ffd21f','#e8e8e8']){const w=40+rn()*44;g.fillStyle=q;g.fillRect(x,30+i*23,Math.min(w,250-x),14);x+=w+3;if(x>240)break}}});
  cell(6,()=>{head('ENGINE','#0f8a60');for(let i=0;i<3;i++){g.strokeStyle='#22324e';g.lineWidth=12;g.beginPath();g.arc(48+i*80,86,30,2.4,7);g.stroke();g.strokeStyle=['#35d06a','#ffcc22','#4aa8ff'][i];g.beginPath();g.arc(48+i*80,86,30,2.4,3.4+rn()*2.6);g.stroke()}wave(140,46,'#ff4a4a',90);wave(192,46,'#4aa8ff',90)});
  cell(7,()=>{const q=g.createLinearGradient(0,0,0,H);q.addColorStop(0,'#7fb2e4');q.addColorStop(.45,'#cfe2f0');q.addColorStop(.46,'#4c7a38');q.addColorStop(1,'#33552a');g.fillStyle=q;g.fillRect(0,0,W,H);g.fillStyle='#4a4d54';g.beginPath();g.moveTo(112,118);g.lineTo(140,118);g.lineTo(256,256);g.lineTo(0,256);g.fill();for(const[x,y,s,q]of[[120,140,.5,'#e8002d'],[140,170,.9,'#ff8000'],[104,205,1.5,'#1e2a55']]){g.fillStyle='#111';g.fillRect(x-14*s,y,28*s,9*s);g.fillStyle=q;g.fillRect(x-6*s,y-6*s,12*s,13*s)}g.fillStyle='#e01020';g.fillRect(8,8,42,18);g.fillStyle='#fff';g.font='bold 13px Arial';g.fillText('LIVE',13,22)});
  const t=new THREE.CanvasTexture(c);t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}

let kitP=null;
export function garageKit(){return kitP||(kitP=(async()=>{
  const geo={},read=async f=>{const buf=await fetch(DIR+f).then(r=>{if(!r.ok)throw Error('garage '+r.status);return r.arrayBuffer()}),hl=new DataView(buf).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,hl))),base=4+hl,TY={f4:Float32Array,i1:Int8Array,u1:Uint8Array,u2:Uint16Array,u4:Uint32Array};
  for(const[n,r]of Object.entries(head)){const G=new THREE.BufferGeometry(),at=k=>{const[o,l,t]=r[k];return new TY[t](buf,base+o,l)};
    G.setAttribute('position',new THREE.BufferAttribute(at('pos'),3));G.setAttribute('normal',new THREE.BufferAttribute(at('nrm'),3,true));G.setAttribute('uv',new THREE.BufferAttribute(at('uv'),2));if(r.uv1)G.setAttribute('uv1',new THREE.BufferAttribute(at('uv1'),2));
    G.setAttribute('gc',new THREE.BufferAttribute(at('color'),3,true));G.setAttribute('gm',new THREE.BufferAttribute(at('mode'),1));G.setIndex(new THREE.BufferAttribute(at('index'),1));geo[n]=G}};await Promise.all(['garage.bin','pitwall.bin'].map(read));
  const light=new THREE.TextureLoader().load(DIR+'garage_light.webp');light.flipY=false;light.channel=1;light.anisotropy=4;
  return{geo,light,scr:screens()}})())}

const GLSL=`uniform vec3 tC[3];varying vec3 vGc;flat varying float vGm;vec3 teamCol(){vec3 c=vGc*vGc;int m=int(vGm+.5);return m==1?c*tC[0]:m==2?c*tC[1]:m==5?c*tC[2]:c;}\n`;
const VERT=['#include <common>\nattribute vec3 gc;attribute float gm;varying vec3 vGc;flat varying float vGm;varying vec3 vLp;','#include <begin_vertex>\nvGc=gc;vGm=gm;vLp=position;'];
// sun-lit equipment in team colours (boom, guns, jacks, wings)
export function gearMaterial(id){const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.42,metalness:.1,side:THREE.DoubleSide}),u={tC:{value:STYLE[id].c.map(c=>new THREE.Color(c))}};
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader=s.vertexShader.replace('#include <common>',VERT[0]).replace('#include <begin_vertex>',VERT[1]);s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+GLSL+'varying vec3 vLp;').replace('#include <map_fragment>','diffuseColor.rgb=teamCol();')};m.customProgramCacheKey=()=>'gear1';return m}
// inside: baked light, shining lamps and screens; the floor mirrors the lamp frames
export function garageMaterial(id,K){const m=new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide,lightMap:K.light}),u={tC:{value:STYLE[id].c.map(c=>new THREE.Color(c))},scr:{value:K.scr},eye:{value:new THREE.Vector3()}};m.userData.eye=u.eye;
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader=s.vertexShader.replace('#include <common>',VERT[0]+'varying vec2 vSu;').replace('#include <begin_vertex>',VERT[1]+'vSu=uv;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+GLSL+`varying vec3 vLp;varying vec2 vSu;uniform sampler2D scr;uniform vec3 eye;
      float bar(vec2 p,vec2 c,vec2 h,float b){vec2 d=abs(p-c)-h;return smoothstep(b,-b,d.x)*smoothstep(b,-b,d.y);}`)
      .replace('#include <map_fragment>','diffuseColor.rgb=teamCol();vec3 sc=texture2D(scr,vSu).rgb;')
      .replace('#include <lightmap_fragment>','')
      .replace(/#ifdef USE_LIGHTMAP[\s\S]*?#else/,'#ifdef USE_LIGHTMAP\nvec3 lt=texture2D(lightMap,vLightMapUv).rgb;reflectedLight.indirectDiffuse+=lt*lt*LRANGE*GAIN;\n#else'.replace('LRANGE','6.0').replace('GAIN','1.45'))
      .replace('#include <opaque_fragment>',`if(vGm>2.5&&vGm<3.5)outgoingLight=vGc*vGc*3.2;else if(vGm>3.5&&vGm<4.5)outgoingLight=sc*1.25;
        else if(vLp.y<.02){vec3 v=normalize(vLp-eye);v.y=max(abs(v.y),.01);float f=.04+.55*pow(1.-v.y,5.);vec2 h=vLp.xz+v.xz*(2.79/v.y);float b=.10+.05*length(h-vLp.xz);vec2 q=vec2(abs(h.x)-3.55,h.y);
          float L=0.;for(int i=-1;i<2;i+=2)L=max(L,bar(q,vec2(float(i)*1.25,8.6),vec2(.08,2.8),b));for(int i=-1;i<2;i++)L=max(L,bar(q,vec2(0.,8.6+float(i)*2.8),vec2(1.25,.08),b));outgoingLight=mix(outgoingLight,vec3(.34,.35,.37),f)+vec3(1.,.98,.95)*L*f*2.4;}
        #include <opaque_fragment>`)};m.customProgramCacheKey=()=>'garage1';return m}

// one team's place: F = its box frame {x,y,z,h, slope}
// left: the pit lane is on the left of the track, the garage frame points against the cars
export function buildGarage(id,F,K,left){const g=new THREE.Group();g.name='garage-'+id;g.position.set(F.x,F.y,F.z);g.rotation.order='YZX';g.rotation.y=-F.h;g.rotation.z=Math.atan(F.slope||0);
  const inside=new THREE.Mesh(K.geo.garage,garageMaterial(id,K));inside.userData.shadowSet=true;inside.position.y=.06;inside.onBeforeRender=(r,s,cam)=>{const e=inside.material.userData.eye.value.copy(cam.position);inside.worldToLocal(e)};g.add(inside);
  const boom=new THREE.Mesh(K.geo.boom,gearMaterial(id));boom.castShadow=true;boom.receiveShadow=true;if(left){boom.scale.x=-1;boom.material.side=THREE.DoubleSide}g.add(boom);
  // lamps for the driver: red while the car is being worked on, green at the release
  const lm=[];for(const z of[-.3,0,.3]){const m=new THREE.MeshBasicMaterial({color:0x140404}),b=new THREE.Mesh(LAMP,m);b.rotation.y=left?Math.PI/2:-Math.PI/2;b.position.set(left?-3.845:3.845,2.23,.05+z);g.add(b);lm.push(m)}
  const u=(r,x,y)=>[(r[0]+x*r[2])/SHEET.w,1-(r[1]+y*r[3])/SHEET.h],plane=(r,P)=>{const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(P.flat(),3));G.setAttribute('uv',new THREE.Float32BufferAttribute([u(r,0,0),u(r,1,0),u(r,1,1),u(r,0,1)].flat(),2));G.setIndex([0,2,1,0,3,2]);G.computeVertexNormals();return G};
  const mt=new THREE.MeshStandardMaterial({roughness:.5,side:THREE.DoubleSide}),wl=new THREE.MeshBasicMaterial({color:0x9a9a9a,side:THREE.DoubleSide}),pt=new THREE.MeshStandardMaterial({roughness:.8,transparent:true,alphaTest:.02,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6});
  // seen from the lane (looking to +z) the viewer's left is +x
  const y0=3.03,y1=4.72,z=4.02,sign=new THREE.Mesh(plane(SHEET.sign,[[7.4,y1,z],[-7.4,y1,z],[-7.4,y0,z],[7.4,y0,z]]),mt);sign.receiveShadow=true;g.add(sign);
  const rim=new THREE.Mesh(new THREE.BoxGeometry(14.86,y1-y0+.06,.24),new THREE.MeshStandardMaterial({color:0x16181c,roughness:.5}));rim.position.set(0,(y0+y1)/2,z+.125);rim.castShadow=true;g.add(rim);
  g.add(new THREE.Mesh(plane(SHEET.wall,[[1.35,2.5,14.6],[-1.25,2.5,14.6],[-1.25,1.2,14.6],[1.35,1.2,14.6]]),wl));
  // painted box, read from behind the car: text runs across the lane... laid out along it, top towards the garage
  const box=new THREE.Mesh(plane(SHEET.box,[[4,.02,1.35],[-4,.02,1.35],[-4,.02,-1.35],[4,.02,-1.35]]),pt);box.receiveShadow=true;box.renderOrder=1;if(left)box.rotation.y=Math.PI;g.add(box);
  teamSheet(id,K.swap).then(t=>{for(const m of[mt,wl,pt]){m.map=t;m.needsUpdate=true}mt.emissive.set(0xffffff);mt.emissiveMap=t;mt.emissiveIntensity=.32});
  g.traverse(o=>{if(o.isMesh)o.userData.shadowSet=true});return{g,inside,lm,boom}}
const LAMP=new THREE.CircleGeometry(.12,20);

// one team's stand on the pit wall (tools/pit_wall.py): F = its place {x,y,z,h,slope}, z = towards the pit lane
export function buildStand(id,F,K){const g=new THREE.Group();g.name='stand-'+id;g.position.set(F.x,F.y,F.z);g.rotation.order='YZX';g.rotation.y=-F.h;g.rotation.z=Math.atan(F.slope||0);
  const m=gearMaterial(id),own=m.onBeforeCompile;m.onBeforeCompile=s=>{own(s);s.uniforms.scr={value:K.scr};
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vSu;').replace('#include <begin_vertex>','#include <begin_vertex>\nvSu=uv;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vSu;uniform sampler2D scr;').replace('#include <emissivemap_fragment>','vec3 sc=texture2D(scr,vSu).rgb;if(vGm>2.5&&vGm<3.5)totalEmissiveRadiance=vec3(1.6);else if(vGm>3.5&&vGm<4.5){diffuseColor.rgb=vec3(.02);totalEmissiveRadiance=sc*1.35;}')};m.customProgramCacheKey=()=>'stand1';
  const b=new THREE.Mesh(K.geo.stand,m);b.castShadow=b.receiveShadow=true;g.add(b);
  // the team's sign on the canopy, both sides, and its logo on the end panels
  const u=(r,x,y)=>[(r[0]+x*r[2])/SHEET.w,1-(r[1]+y*r[3])/SHEET.h],P=[],U=[],I=[],card=(r,q)=>{const n=P.length/3;P.push(...q.flat());for(const[x,y]of[[0,0],[1,0],[1,1],[0,1]])U.push(...u(r,x,y));I.push(n,n+2,n+1,n,n+3,n+2)};
  const S=SHEET.sign,w=2.28,t=2.975,d=2.405;
  card(S,[[-w,t,1.06],[w,t,1.06],[w,d,1.06],[-w,d,1.06]]);card(S,[[w,t,-1.31],[-w,t,-1.31],[-w,d,-1.31],[w,d,-1.31]]);   // full sign, 8:1
  for(const s of[-1,1])card(SHEET.wall,[[s*3.222,1.95,s*.58-.08],[s*3.222,1.95,-s*.58-.08],[s*3.222,1.37,-s*.58-.08],[s*3.222,1.37,s*.58-.08]]);
  const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(P,3));G.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));G.setIndex(I);G.computeVertexNormals();const sm=new THREE.MeshStandardMaterial({roughness:.5,side:THREE.DoubleSide}),sg=new THREE.Mesh(G,sm);sg.receiveShadow=true;g.add(sg);
  teamSheet(id,K.swap).then(x=>{sm.map=x;sm.emissive.set(0xffffff);sm.emissiveMap=x;sm.emissiveIntensity=.22;sm.needsUpdate=true});
  g.traverse(o=>{if(o.isMesh)o.userData.shadowSet=true});return g}

// the model's grey umbrellas, benches and cut-out people on the pit wall: whole pieces between the two walls are folded away
export function clearWall(T,scene,I,u0,u1){const A=new THREE.Vector3(),box=new THREE.Box3(),reg=new THREE.Box3();let n=0;
  const i0=T.M(Math.floor((u0+u1)/2)),p=T.pts[i0],h=T.ang(i0),c=Math.cos(h),s=Math.sin(h),y=T.elev[i0],half=(u1-u0)/2*T.step+12;
  for(const a of[-half,half])for(const l of[15.3,18.95])reg.expandByPoint(A.set(p[0]+c*a-s*l,y,p[1]+s*a+c*l));reg.min.y-=1.5;reg.max.y+=5;
  scene.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||!o.geometry.attributes.position||!o.geometry.index)return;for(let q=o;q;q=q.parent)if(q.name==='pit-crew')return;
    box.setFromObject(o);if(!box.intersectsBox(reg))return;const P=o.geometry.attributes.position,ix=o.geometry.index,par=new Map(),pc=new Map(),f=k=>{let r=k;while(par.get(r)!==r)r=par.get(r);par.set(k,r);return r},tri=[];
    for(let t=0;t<ix.count;t+=3){let ok=true;const K=[];for(let k=0;k<3&&ok;k++){A.fromBufferAttribute(P,ix.getX(t+k)).applyMatrix4(o.matrixWorld);const dx=A.x-p[0],dz=A.z-p[1],al=c*dx+s*dz,la=-s*dx+c*dz,hh=A.y-y;if(Math.abs(al)>half||la<15.3||la>19||hh<-1.2||hh>4.6){ok=false;break}K.push([Math.round(al*200)+','+Math.round(la*200)+','+Math.round(hh*200),al,la,hh])}
      if(!ok)continue;for(const q of K){if(!par.has(q[0]))par.set(q[0],q[0]);const a=f(q[0]),b=f(K[0][0]);if(a!==b)par.set(a,b)}tri.push([t,K])}
    for(const[,K]of tri){const r=f(K[0][0]);let b=pc.get(r);if(!b)pc.set(r,b=[1e9,-1e9,1e9,-1e9]);for(const q of K){b[0]=Math.min(b[0],q[1]);b[1]=Math.max(b[1],q[1]);b[2]=Math.min(b[2],q[3]);b[3]=Math.max(b[3],q[3])}}
    let hit=0;for(const[t,K]of tri){const b=pc.get(f(K[0][0]));if(b[1]-b[0]<3.6&&b[3]-b[2]>.02){const a=ix.getX(t);ix.setX(t+1,a);ix.setX(t+2,a);hit++}}
    if(hit){ix.needsUpdate=true;n+=hit}});return n}

// the circuit model's own partition walls inside the row of garages: folded away (their triangles become points)
export function clearBays(T,scene,I,u0,u1){const A=new THREE.Vector3(),box=new THREE.Box3(),reg=new THREE.Box3(),L=I.box.lat;let n=0;
  const i0=T.M(Math.floor((u0+u1)/2)),p=T.pts[i0],h=T.ang(i0),c=Math.cos(h),s=Math.sin(h),y=T.elev[i0],half=(u1-u0)/2*T.step,mid=((u0+u1)/2-Math.floor((u0+u1)/2))*T.step;
  for(const a of[-half,half])for(const l of[L+4.4,L+14.9])reg.expandByPoint(A.set(p[0]+c*(a+mid)-s*l,y,p[1]+s*(a+mid)+c*l));reg.min.y-=1;reg.max.y+=4;
  scene.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||!o.geometry.attributes.position||o.name.startsWith('garage'))return;for(let q=o;q;q=q.parent)if(q.name==='pit-crew')return;
    box.setFromObject(o);if(!box.intersectsBox(reg))return;const P=o.geometry.attributes.position,ix=o.geometry.index;if(!ix)return;let hit=0;const M=o.matrixWorld;
    for(let t=0;t<ix.count;t+=3){let ok=true,lo=9,hi=-9,la0=99,la1=-99;for(let k=0;k<3&&ok;k++){A.fromBufferAttribute(P,ix.getX(t+k)).applyMatrix4(M);const dx=A.x-p[0],dz=A.z-p[1],al=c*dx+s*dz-mid,la=-s*dx+c*dz-L,hh=A.y-y;
        if(Math.abs(al)>half+.12||la<4.42||la>14.95||hh<-.6||hh>3.6)ok=false;lo=Math.min(lo,hh);hi=Math.max(hi,hh)}
      if(ok&&hi-lo>.5){const a=ix.getX(t);ix.setX(t+1,a);ix.setX(t+2,a);hit++}}
    if(hit){ix.needsUpdate=true;n+=hit}});return n}

// Monza's own tarmac runs on under the garages, in places a little above their floor: cut out along the walls (pieces keep their looks)
export function cutFloor(scene,garages){const v=new THREE.Vector3(),box=new THREE.Box3(),reg=new THREE.Box3(),W=7.42,Z0=4.8,Z1=14.7,GET=['getX','getY','getZ','getW'],LINES=[[0,-W,1],[0,W,-1],[2,Z0,1],[2,Z1,-1]],todo=[];let n=0;
  const flat=(p,ax,at,sg)=>{const r=[];p.forEach((a,i)=>{const b=p[(i+1)%p.length],da=(a.l[ax]-at)*sg,db=(b.l[ax]-at)*sg;if(da>=0)r.push(a);if(da*db<0){const t=da/(da-db);r.push({l:a.l.map((q,k)=>q+(b.l[k]-q)*t)})}});return r};
  for(const g of garages){g.updateMatrixWorld(true);for(const x of[-W,W])for(const z of[Z0,Z1])reg.expandByPoint(v.set(x,0,z).applyMatrix4(g.matrixWorld))}reg.min.y-=.3;reg.max.y+=.4;
  scene.updateMatrixWorld(true);scene.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||!o.geometry.index||!o.geometry.attributes.position||Array.isArray(o.material))return;for(let q=o;q;q=q.parent)if(q.name==='pit-crew'||q.name==='ground')return;if(box.setFromObject(o).intersectsBox(reg)&&box.max.x-box.min.x+box.max.z-box.min.z>60)todo.push(o)});   // big pieces of the circuit only, never a car
  for(const o of todo){const G=o.geometry,A=G.attributes,names=Object.keys(A),P=A.position;const add=Object.fromEntries(names.map(k=>[k,[]])),ix=[];let base=P.count,cut=0;
    const M=garages.map(g=>g.matrixWorld.clone().invert().multiply(o.matrixWorld)),get=(k,i)=>{const a=A[k],r=[];for(let j=0;j<a.itemSize;j++)r.push(a[GET[j]](i));return r};
    const lerp=(a,b,t)=>({l:a.l.map((q,i)=>q+(b.l[i]-q)*t),a:Object.fromEntries(names.map(k=>[k,a.a[k].map((q,i)=>q+(b.a[k][i]-q)*t)]))});
    // the part of a piece on one side of a line
    const side=(p,ax,at,sg)=>{const r=[];p.forEach((a,i)=>{const b=p[(i+1)%p.length],da=(a.l[ax]-at)*sg,db=(b.l[ax]-at)*sg;if(da>=0)r.push(a);if(da*db<0)r.push(lerp(a,b,da/(da-db)))});return r};
    const src=G.index.array;for(let t=0;t<src.length;t+=3){const T=[src[t],src[t+1],src[t+2]];let hit=-1,L=null;if(T[0]!==T[1])for(let m=0;m<M.length;m++){L=T.map(i=>v.fromBufferAttribute(P,i).applyMatrix4(M[m]).toArray());const mx=k=>Math.max(L[0][k],L[1][k],L[2][k]),mn=k=>Math.min(L[0][k],L[1][k],L[2][k]);
        if(mx(0)>-W&&mn(0)<W&&mx(2)>Z0&&mn(2)<Z1&&mn(1)<.35){const e=(L[1][0]-L[0][0])*(L[2][2]-L[0][2])-(L[1][2]-L[0][2])*(L[2][0]-L[0][0]);if(Math.abs(e)<1e-4)continue;let p=L.map(l=>({l,a:{}}));for(const[ax,at,sg]of LINES)if(p.length)p=flat(p,ax,at,sg);if(p.length>2&&p.every(q=>q.l[1]>-.4&&q.l[1]<.35)){hit=m;break}}}
      if(hit<0){ix.push(...T);continue}cut++;
      let todo=[T.map((i,k)=>({l:L[k],a:Object.fromEntries(names.map(q=>[q,get(q,i)]))}))];
      for(let m=hit;m<M.length;m++){const nx=[];if(m>hit)for(const p of todo)for(const q of p)q.l=v.fromArray(q.a.position).applyMatrix4(M[m]).toArray();
        for(let p of todo)for(const[ax,at,sg]of LINES){const out=side(p,ax,at,-sg);if(out.length>2)nx.push(out);p=side(p,ax,at,sg);if(p.length<3)break}
        todo=nx}
      for(const p of todo){for(const q of p)for(const k of names)add[k].push(...q.a[k]);for(let i=2;i<p.length;i++)ix.push(base,base+i-1,base+i);base+=p.length}}
    if(!cut)continue;n+=cut;const N=new THREE.BufferGeometry();for(const k of names){const a=A[k],w=a.itemSize,src=a.isInterleavedBufferAttribute?a.data:a,st=a.isInterleavedBufferAttribute?a.data.stride:w,off=a.offset||0,q=new src.array.constructor(base*w);for(let i=0;i<P.count;i++)for(let j=0;j<w;j++)q[i*w+j]=src.array[i*st+off+j];const b=new THREE.BufferAttribute(q,w,a.normalized);let c=P.count*a.itemSize;for(let i=0;i<add[k].length;i++,c++)b.setComponent(c/a.itemSize|0,c%a.itemSize,add[k][i]);N.setAttribute(k,b)}
    N.setIndex(new THREE.BufferAttribute(new Uint32Array(ix),1));N.computeBoundingSphere();N.computeBoundingBox();for(const g of G.groups)if(G.groups.length<2)N.addGroup(0,ix.length,g.materialIndex);o.geometry=N}
  return n}

// the screens show this race: its circuit, its order, its picture
export function liveScreens(K,race){const t=K.scr,c=t.image,g=c.getContext('2d'),T=race.track,I=T.info,F='800 S system-ui,-apple-system,"Segoe UI",Arial,sans-serif',f=s=>F.replace('S',s+'px'),cell=(k,fn)=>{g.save();g.setTransform(2,0,0,2,k%4*512,(k>>2)*512);g.beginPath();g.rect(0,0,256,256);g.clip();g.fillStyle='#07090e';g.fillRect(0,0,256,256);fn();g.restore()},head=(n)=>{g.fillStyle='#e10600';g.fillRect(8,8,4,14);g.fillStyle='#fff';g.font=f(14);g.textAlign='left';g.fillText(n,18,20)};
  cell(0,()=>{head(I.name+' order');race.cars.slice(0,12).forEach((q,i)=>{const y=30+i*18.6,me=q===race.player;g.fillStyle=me?'#fff':i%2?'#0d1119':'#131823';g.fillRect(6,y,244,17);g.fillStyle=me?'#0a0b10':'#fff';g.font=f(12.5);g.textAlign='right';g.fillText(i+1,28,y+13);g.fillStyle=(TC(q.team));g.fillRect(34,y+3,4,11);g.fillStyle=me?'#0a0b10':'#fff';g.textAlign='left';g.fillText(q.code,46,y+13);g.textAlign='right';g.fillText(i?'+'+(i*.21+.08*((i*7)%5)).toFixed(3):'Pole',242,y+13)})});
  cell(2,()=>{head(I.name);const P=T.pts,xs=P.map(q=>q[0]),ys=P.map(q=>q[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),k=Math.min(216/(x1-x0),200/(y1-y0)),X=v=>128+(v-(x0+x1)/2)*k,Y=v=>140+(v-(y0+y1)/2)*k,N=P.length;g.lineJoin='round';['#ff3b30','#2f9bff','#ffd21f'].forEach((q,j)=>{g.strokeStyle=q;g.lineWidth=5;g.beginPath();for(let i=N*j/3|0;i<=N*(j+1)/3;i+=2){const p=P[i%N];g.lineTo(X(p[0]),Y(p[1]))}g.stroke()});g.fillStyle='#fff';g.fillRect(X(P[0][0])-4,Y(P[0][1])-4,8,8)});
  t.needsUpdate=true;const im=new Image();im.onload=()=>{cell(7,()=>{const k=Math.max(256/im.width,256/im.height),w=im.width*k,h=im.height*k;g.drawImage(im,(256-w)*.75,0,w,h);g.fillStyle='#e10600';g.fillRect(10,10,44,18);g.fillStyle='#fff';g.font=f(12);g.fillText('LIVE',17,23)});t.needsUpdate=true};im.src=`assets/ui/circuits/${I.id}_1.jpg`}
const TC=id=>STYLE[id]?STYLE[id].line:'#fff';
