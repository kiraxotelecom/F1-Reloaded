// Painted parts of the driver looks, shared by the standing figure (ui/livery.js) and the seated one (cars.js): suit panel shader,
// the logo atlas (every logo, name and flag on the suit in one texture) and the helmet artwork. All drawn on canvases: no downloads per driver.
import * as THREE from 'three';
import{KITS,LOOKS}from'../data/looks.js';
import{DRIVERS}from'../data/drivers.js';
import{mark}from'./marks.js';
export const DIR='assets/drivers/v3/';
export const lookOf=code=>{const L=LOOKS[code];return L?{...L,code,kit:{...KITS[L.kit],...(L.gloves?{gloves:L.gloves}:{}),...(L.boots?{boots:L.boots}:{})},d:DRIVERS.find(d=>d.code===code)}:null};

const texs=new Map(),imgs=new Map();
export function tex(url,srgb){if(!texs.has(url)){const t=new THREE.TextureLoader().load(url);t.flipY=false;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=8;texs.set(url,t)}return texs.get(url)}   // shared, never disposed
const img=f=>{if(!imgs.has(f))imgs.set(f,new Promise(res=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>res(null);i.src=DIR+f}));return imgs.get(f)};
const LOGO={ms:'wordmark_mindstrike.png',kv:'wordmark_kiravault.png',icon:'sponsor_kiravault.png',lamara:'sponsor_lamara_onsuit.png'};
const logos=async()=>{const k=Object.keys(LOGO),v=await Promise.all(k.map(x=>img(LOGO[x])));return Object.fromEntries(k.map((x,i)=>[x,v[i]]))};
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const toTex=c=>{const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.flipY=false;t.anisotropy=8;return t};

// panels: mask R, G, B pick colours 1..3 over the main colour; the mask is the material's own map
export function panels(mt,mask,cols){
  const U={};cols.forEach((c,i)=>U['uK'+i]={value:new THREE.Color(c)});mt.map=mask;mt.color.set('#fff');
  mt.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uK0,uK1,uK2,uK3;')
    .replace('#include <map_fragment>','vec3 km=texture2D(map,vMapUv).rgb;diffuseColor.rgb*=mix(mix(mix(uK0,uK1,km.r),uK2,km.g),uK3,km.b);')};
  mt.customProgramCacheKey=()=>'kit3';mt.needsUpdate=true}

// text fitted into a box; o: {f weight/family, i italic, c fill, e edge colour, ew edge width, ls letter spacing, a align}
function word(g,t,x,y,w,h,o={}){
  if(o.sx){g.save();g.translate(x+w/2,0);g.scale(o.sx,1);word(g,t,-w/2/o.sx,y,w/o.sx,h,{...o,sx:0});g.restore();return}
  const F=s=>`${o.i?'italic ':''}${o.w||900} ${s}px ${o.f||'"Arial Black",Arial'},sans-serif`;let s=h*1.36;g.save();g.textBaseline='alphabetic';g.lineJoin='round';
  if('letterSpacing'in g)g.letterSpacing='0px';g.font=F(s);const ls=o.ls||0,W=()=>{if('letterSpacing'in g)g.letterSpacing=(s*ls)+'px';g.font=F(s);return g.measureText(t).width-s*ls};
  const tall=()=>{g.font=F(s);const q=g.measureText(t);return q.actualBoundingBoxAscent>h};while((W()>w||tall())&&s>6)s*=0.97;const tw=W(),m=g.measureText(t),bh=m.actualBoundingBoxAscent,x0=o.a==='l'?x:x+(w-tw)/2,y0=y+h/2+bh/2;
  if(o.e){g.strokeStyle=o.e;g.lineWidth=(o.ew||0.16)*s;g.strokeText(t,x0,y0)}g.fillStyle=o.c||'#fff';g.fillText(t,x0,y0);g.restore();return{x:x0,w:tw}}
function fit(g,im,x,y,w,h){if(!im)return;const k=Math.min(w/im.naturalWidth,h/im.naturalHeight),a=im.naturalWidth*k,b=im.naturalHeight*k;g.drawImage(im,x+(w-a)/2,y+(h-b)/2,a,b)}
function kira(g,I,x,y,w,h,B){const s=h*0.92;fit(g,I.icon,x,y+(h-s)/2,s,s);word(g,'KIRA VAULT',x+s+h*0.18,y+h*0.1,w-s-h*0.22,h*0.8,{i:1,c:B.ink,e:B.edge,ew:0.2})}   // block colour version for light panels
function flag(g,F,x,y,w,h,sk=0){if(F.bands){F.bands.forEach((c,i)=>{const s0=sk*(1-i/3),s1=sk*(1-(i+1)/3);g.fillStyle=c;g.beginPath();g.moveTo(x+s0,y+h*i/3);g.lineTo(x+w+s0,y+h*i/3);g.lineTo(x+w+s1,y+h*(i+1)/3+0.5);g.lineTo(x+s1,y+h*(i+1)/3+0.5);g.fill()});if(F.sun){g.fillStyle=F.sun;g.beginPath();g.arc(x+w/2+sk/2,y+h/2,h*0.12,0,7);g.fill()}return}
  F.forEach((c,i)=>{const a=x+w*i/3,b=x+w*(i+1)/3;g.fillStyle=c;g.beginPath();g.moveTo(a+sk,y);g.lineTo(b+sk+0.6,y);g.lineTo(b+0.6,y+h);g.lineTo(a,y+h);g.fill()})}

let slotsP=null;const slots=()=>slotsP||(slotsP=fetch(DIR+'slots.json').then(r=>r.json()));
export async function suitAtlas(L,size=2048){
  const[S,I]=await Promise.all([slots(),logos()]),c=canvas(size,size),g=c.getContext('2d'),K=L.kit,last=L.d.name.split(' ').pop().toUpperCase(),num=String(L.d.num);
  g.scale(size/S.size,size/S.size);const on=(n,f)=>{const[x,y,w,h]=S.slots[n];g.save();g.beginPath();g.rect(x,y,w,h);g.clip();f(x,y,w,h);g.restore()};
  const T=(n,t,o={},px=0.04,py=0.1)=>on(n,(x,y,w,h)=>word(g,t,x+w*px,y+h*py,w*(1-2*px),h*(1-2*py),o)),team=(n,c='#fff',px=0.02,py=0.08)=>on(n,(x,y,w,h)=>mark(g,K.team,x+w*px,y+h*py,w*(1-2*px),h*(1-2*py),c)),gold={f:'Georgia',ls:0.12,c:'#e8c15a'};
  // chest: one big block-letter sponsor with its second line, like a title sponsor
  on('chest',(x,y,w,h)=>word(g,'KIRA',x+26,y+16,w-52,h-32,{sx:1.32,c:K.band.ink,e:K.band.edge,ew:0.17}));on('chestSub',(x,y,w,h)=>word(g,'VAULT',x+10,y+h*0.12,w-20,h*0.76,{f:'Arial',ls:1.05}));
  on('under',(x,y,w,h)=>word(g,'MINDSTRIKE',x+16,y+22,w-32,h-44,{i:1,f:'Impact,"Arial Black"',ls:0.03,c:'#d3202c',e:'#ffffff',ew:0.2}));
  on('logoL',(x,y,w,h)=>mark(g,K.logo,x+3,y+3,w-6,h-6));on('logoL2',(x,y,w,h)=>word(g,"La' Mara",x+4,y+h*0.12,w-8,h*0.72,{f:'Arial',w:700,ls:0.04}));team('logoR');T('logoR2','SHANIX',gold,0.08,0.14);
  on('collar',(x,y,w,h)=>{fit(g,I.icon,x+4,y+4,h-8,h-8);word(g,'KIRA VAULT',x+h+4,y+h*0.2,w-h-12,h*0.6,{i:1,c:L.collar||'#fff'})});
  on('belt',(x,y,w,h)=>{const fh=h*0.62,u=w/3;if(last.length>6){mark(g,K.logo,x+4,y+h*0.16,u*0.74,h*0.68);flag(g,L.flag,x+u*0.86,y+(h-fh)/2,fh*1.6,fh,fh*0.3);word(g,last,x+u*1.46,y+h*0.2,u*1.5,h*0.6,{f:'Arial',ls:0.03,a:'l',w:700});return}mark(g,K.logo,x+6,y+h*0.12,u*0.86,h*0.76);flag(g,L.flag,x+u*1.08,y+(h-fh)/2,fh*1.75,fh,fh*0.42);word(g,last,x+u*1.92,y+h*0.2,u*1.05,h*0.6,{f:'Arial',ls:0.05,a:'l',w:700})});
  T('backName',last,{f:'Arial',ls:0.12,w:700});team('backTeam');on('backSp',(x,y,w,h)=>fit(g,I.kv,x+8,y+8,w-16,h-16));
  for(const s of'LR'){on('arm'+s,(x,y,w,h)=>{const q=h/4,r=(i,f)=>f(x+4,y+i*q+q*0.16,w-8,q*0.68);r(0,(a,b,c2,d)=>fit(g,I.icon,a,b,c2,d));r(1,(a,b,c2,d)=>word(g,'MINDSTRIKE',a,b,c2,d,{i:1}));r(2,(a,b,c2,d)=>fit(g,I.lamara,a,b,c2,d));r(3,(a,b,c2,d)=>word(g,'SHANIX',a,b,c2,d,{f:'Georgia',ls:0.1}))});
    T('fore'+s,'KIRA VAULT',{f:'Impact,"Arial Black"',c:K.band.ink,e:K.band.edge,ew:0.2},0.05,0.2);T('shoulder'+s,num,{i:1,e:'#0a0c12',ew:0.2},0.16,0.2);on('shin'+s,(x,y,w,h)=>mark(g,K.logo,x+4,y+6,w-8,h-12))}
  team('legR');T('legL','MINDSTRIKE',{i:1,c:K.accent},0.03,0.16);
  return toTex(c)}
export function capBadge(L){const c=canvas(256,256),g=c.getContext('2d');g.fillStyle=L.kit.cap[0];g.fillRect(0,0,256,256);mark(g,L.kit.logo,22,40,212,112);mark(g,L.kit.team,34,182,188,34);return toTex(c)}   // team logo over team name
export const preload=L=>{slots();logos();[`suit_${L.kit.suit}.png`,`boots_${L.kit.bootMask}.png`].forEach(f=>tex(DIR+f));tex(`${DIR}${L.face}_skin.webp`,true);tex(`${DIR}${L.face}_orm.webp`);tex(`${DIR}eye_${L.eyes}.webp`,true)};   // start every download at once
export function decalMaterial(mt,t){mt.map=t;mt.color.set('#fff');mt.transparent=true;mt.depthWrite=false;mt.alphaTest=0.02;
  // creases in the posed cloth can cover the lettering: draw it 1 cm nearer the camera (same place on screen)
  mt.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n{vec3 q=mvPosition.xyz;q*=1.0-min(0.5,0.010/length(q));gl_Position=projectionMatrix*vec4(q,1.0);}')};
  mt.customProgramCacheKey=()=>'suitDecal';mt.needsUpdate=true}

// ---------- helmet artwork ----------
// The helmet's UVs are azimuth (0 = front, + = his left) x elevation (-62..90 degrees), see tools/driver_v2/helmet.py. Shapes are
// filled row by row from el -> [az0, az1], so stripes over the crown stay straight; logos are stretched to undo the map's widening.
const R=Math.PI/180;
function sheet(W){const H=W/2,c=canvas(W,H),g=c.getContext('2d'),X=az=>(az+180)/360*W,Y=el=>(1-(0.04+0.92*(el+62)/152))*H,elOf=y=>((1-(y+0.5)/H)-0.04)/0.92*152-62;
  const span=(col,f)=>{g.fillStyle=col;for(let y=0;y<H;y++){const el=elOf(y),s=f(el);if(!s)continue;for(const[a,b]of s)if(b>a)g.fillRect(X(a),y,X(b)-X(a),1)}};
  // stripe between a and b (sideways position, 1 = the shell's half width) running over the crown from el0 at the front to el1 at the back
  const crown=(col,a,b,el0,el1)=>span(col,el=>{const k=Math.cos(Math.max(-62,Math.min(89.9,el))*R),q=v=>Math.asin(Math.max(-1,Math.min(1,v/k)))/R,o=[];if(el>=el0)o.push([q(a),q(b)]);if(el>=el1)o.push([180-q(b),180-q(a)],[-180-q(b),-180-q(a)]);return o});
  const art=(az,el,wd,hd,draw,wrap=true)=>{const w=wd/360*W/Math.cos(el*R),h=hd*0.92/152*H;for(const o of wrap?[-360,0,360]:[0]){g.save();g.translate(X(az+o),Y(el));g.scale(1/Math.cos(el*R),1);const u=wd/360*W;draw(-u/2,-h/2,u,h);g.restore()}};
  return{c,g,W,H,X,Y,span,crown,art}}
const ease=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
// blue marbling over the shell
function marble({g,W,X,Y}){let r=7;const rn=()=>(r=(r*16807)%2147483647)/2147483647;g.lineCap='round';
    for(let i=0;i<260;i++){let az=rn()*360-180,el=rn()*120-40,a=rn()*6.28;g.strokeStyle=i%3?`rgba(60,120,240,${0.06+rn()*0.2})`:`rgba(150,190,255,${0.05+rn()*0.12})`;g.lineWidth=W*(0.0004+rn()*0.0022);g.beginPath();g.moveTo(X(az),Y(el));for(let k=0;k<7;k++){a+=(rn()-0.5)*1.5;az+=Math.cos(a)*3/Math.max(0.3,Math.cos(el*R));el+=Math.sin(a)*3;g.lineTo(X(az),Y(el))}g.stroke()}}
// polygon given for his left side, mirrored to the right
function shaper({g,W,X,Y}){return (pts,fill,line,lw=1)=>{for(const s of[1,-1]){g.beginPath();pts.forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(s*a),Y(e)));g.closePath();if(fill){g.fillStyle=fill;g.fill()}if(line){g.strokeStyle=line;g.lineWidth=lw*W/360;g.lineJoin='round';g.stroke()}}};}
// line round the visor opening, p degrees outside it
function visorRim({g,W,X,Y}){return (p,col,lw)=>{g.strokeStyle=col;g.lineWidth=lw*W/360;g.beginPath();g.moveTo(X(-74-p),Y(12+p*.6));g.lineTo(X(-56),Y(15+p));g.lineTo(X(56),Y(15+p));g.lineTo(X(74+p),Y(12+p*.6));g.lineTo(X(74+p),Y(-5-p*.6));g.lineTo(X(56),Y(-9-p));g.lineTo(X(-56),Y(-9-p));g.lineTo(X(-74-p),Y(-5-p*.6));g.closePath();g.stroke()};}
const ART={
  // navy with marbled blue, a short blue / white / red panel on the crown, a pink sponsor shield on the brow, white side blocks edged in
  // pink round a navy window, and a white chin bar over a navy chin
  hexagone(S,L,I){const{g,W,H,X,Y,crown,art}=S,navy='#0f1c4a',pink='#f3a3cb',edge='#e0528f',white='#f4f5f8',ink='#12419a',last=L.d.name.split(' ').pop().toUpperCase();
    const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#16296b');gr.addColorStop(0.5,navy);gr.addColorStop(1,'#0b1233');g.fillStyle=gr;g.fillRect(0,0,W,H);
    marble(S);
    const shape=shaper(S);
    // white side block with its navy window, running back round the head
    shape([[40,20],[52,40],[74,47],[128,44],[150,30],[156,4],[140,-16],[118,-20],[100,-38],[62,-42],[50,-30],[62,-18],[84,-14],[84,14],[74,20]],white,edge,1);
    shape([[88,30],[122,29],[138,18],[140,2],[128,-8],[92,-10]],navy,edge,0.8);
    // crown: tricolour panel, then the pink shield below it
    crown(white,-0.27,0.27,50,-4);crown(L.flag[0]==='#1c3fa0'?'#2a6fd0':L.flag[0],-0.255,-0.085,51.5,-4);crown(L.flag[1],-0.085,0.085,51.5,-4);crown(L.flag[2],0.085,0.255,51.5,-4);
    g.beginPath();[[-34,46],[-25,49.5],[25,49.5],[34,46],[30,28],[0,21.5],[-30,28]].forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(a),Y(e)));g.closePath();g.fillStyle=pink;g.fill();g.strokeStyle=edge;g.lineWidth=0.7*W/360;g.stroke();
    // visor surround
    const vis=visorRim(S);
    g.lineJoin='round';vis(1.6,'#07080c',5);
    // chin bar: white with two dark vents, thin red edge
    g.beginPath();[[-48,-14],[48,-14],[44,-25],[-44,-25]].forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(a),Y(e)));g.closePath();g.fillStyle=white;g.fill();g.strokeStyle='#d4304a';g.lineWidth=0.7*W/360;g.stroke();
    g.fillStyle='#07080c';for(const s of[-1,1]){g.beginPath();[[14,-17.5],[36,-16],[37,-19.5],[15,-21]].forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(s*a),Y(e)));g.fill()}
    // logos
    art(0,37,44,12,(x,y,w,h)=>{const s=h*0.95;fit(g,I.icon,x,y,s,s);word(g,'KIRA VAULT',x+s*1.15,y+h*0.16,w-s*1.2,h*0.66,{f:'Impact,"Arial Black"',c:ink})});
    art(0,-36,38,9,(x,y,w,h)=>word(g,'MINDSTRIKE',x,y,w,h,{i:1,c:white}));
    for(const s of[-1,1]){art(s*96,37.5,40,8,(x,y,w,h)=>word(g,'KIRA VAULT',x,y,w,h,{i:1,c:ink}));art(s*113,10,34,24,(x,y,w,h)=>word(g,String(L.d.num),x,y,w,h,{i:1,c:white,e:edge,ew:0.08}));art(s*82,-29,30,7,(x,y,w,h)=>word(g,'SHANIX',x,y,w,h,{f:'Georgia',ls:0.12,c:ink}))}
    art(180,14,56,26,(x,y,w,h)=>mark(g,L.kit.logo,x,y,w,h));art(180,-14,46,8,(x,y,w,h)=>mark(g,L.kit.team,x,y,w,h));art(180,-34,40,8,(x,y,w,h)=>word(g,last,x,y,w,h,{f:'Arial',ls:0.12}))},
  // navy marbled crown with a white centre stripe, white brow band with the flag, pink edge over the visor, sky blue / white / sky blue
  // blocks on the sides, sky blue vent bar over a white chin
  albiceleste(S,L,I){const{g,W,H,X,Y,crown,art}=S,navy='#101b46',pink='#f07ab0',edge='#f0508c',white='#f4f5f8',sky='#5fc0e6',ink='#12286b',last=L.d.name.split(' ').pop().toUpperCase();
    const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#14246a');gr.addColorStop(0.5,navy);gr.addColorStop(1,'#0b1233');g.fillStyle=gr;g.fillRect(0,0,W,H);marble(S);
    const shape=shaper(S),vis=visorRim(S),poly=(pts,fill,line,lw=1)=>{const p=[...pts,...pts.slice().reverse().filter(q=>q[0]).map(([a,e])=>[-a,e])];g.beginPath();p.forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(a),Y(e)));g.closePath();g.fillStyle=fill;g.fill();if(line){g.strokeStyle=line;g.lineWidth=lw*W/360;g.lineJoin='round';g.stroke()}};
    crown(white,-0.10,0.10,46,20);crown(edge,-0.115,-0.10,46,20);crown(edge,0.10,0.115,46,20);
    // sides: three bands running back, cut on a slant in front
    shape([[88,26],[150,26],[150,14],[80,14]],sky);shape([[80,14],[150,14],[150,2],[80,2]],white);shape([[80,2],[150,2],[150,-14],[92,-14]],sky);shape([[88,26],[150,26],[150,-14],[92,-14],[80,2],[80,14]],null,edge,0.9);
    // brow: pink over the visor, white band above it with two peaks
    poly([[0,22.5],[44,26],[60,21],[62,15],[0,15]],pink);
    poly([[0,45],[24,46.5],[30,31],[35,47],[70,46],[112,41],[118,32],[88,30],[62,26],[36,24.5],[0,21.5]],white,edge,0.9);
    g.lineJoin='round';vis(1.6,'#07080c',5);
    // chin: sky blue bar with the vents, white below, pink lines along the bottom
    poly([[0,-20],[46,-20],[58,-32],[48,-41],[0,-43]],white,edge,0.9);poly([[0,-12.5],[50,-12.5],[46,-22.5],[0,-22.5]],sky);
    g.fillStyle='#07080c';for(const s of[-1,1]){g.beginPath();[[14,-15.5],[37,-14.5],[38,-18.5],[16,-19.5]].forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(s*a),Y(e)));g.fill()}
    shape([[30,-46],[74,-40],[78,-43],[30,-49]],pink);shape([[62,-20],[84,-20],[90,-34],[70,-34]],'#0b1130',edge,0.6);
    // logos
    art(0,34,30,15,(x,y,w,h)=>flag(g,{...L.flag,bands:['#4f9ad6','#ffffff','#4f9ad6']},x,y,w,h));art(0,-32,56,10,(x,y,w,h)=>{const s=h;fit(g,I.icon,x,y,s,s);word(g,'KIRA VAULT',x+s*1.15,y+h*0.1,w-s*1.2,h*0.8,{f:'Impact,"Arial Black"',c:ink})});
    for(const s of[-1,1]){art(s*66,36,46,8,(x,y,w,h)=>word(g,'MINDSTRIKE',x,y,w,h,{i:1,c:ink}));art(s*116,7,44,25,(x,y,w,h)=>word(g,String(L.d.num),x,y,w,h,{i:1,c:ink,e:white,ew:0.14}));art(s*76,-27,16,5,(x,y,w,h)=>word(g,'SHANIX',x,y,w,h,{f:'Georgia',ls:0.1,c:white}))}
    art(180,14,40,22,(x,y,w,h)=>mark(g,L.kit.logo,x,y,w,h));art(180,-14,46,8,(x,y,w,h)=>mark(g,L.kit.team,x,y,w,h));art(180,-34,46,8,(x,y,w,h)=>word(g,last,x,y,w,h,{f:'Arial',ls:0.12}))},
};
export async function helmetArt(L,W=3072){const I=await logos(),S=sheet(W);ART[L.helmet](S,L,I);return toTex(S.c)}
// visor: tinted mirror with a dark sun strip carrying the team name (visor UVs: u across, v = 1 at the top)
export function visorArt(L){const c=canvas(1024,256),g=c.getContext('2d'),q=g.createLinearGradient(0,0,0,256);q.addColorStop(0.34,L.visor);q.addColorStop(1,'#0c1c44');g.fillStyle=q;g.fillRect(0,0,1024,256);
  g.fillStyle='#050608';g.fillRect(0,0,1024,92);mark(g,L.kit.team,322,26,380,42);return toTex(c)}
export async function dressHelmet(root,L,own,size){   // root: helmet_v2.glb scene or the seated driver; materials must already be this figure's own
  const art=await helmetArt(L,size),v=visorArt(L);own&&own.push(art,v);
  root.traverse(o=>{if(!o.isMesh)return;const m=o.material,n=m.name;if(n==='M_Helmet'||n==='Helmet'){m.map=art;m.color.set('#fff');m.roughness=0.22;m.needsUpdate=true}
    if(n==='M_HelmetVisor'||n==='Visor'){m.map=v;m.color.set('#fff');m.metalness=0.75;m.roughness=0.09;m.needsUpdate=true}})}
