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
const logos=async K=>{const A={...LOGO,...K.logos},k=Object.keys(A),v=await Promise.all(k.map(x=>img(A[x])));return Object.fromEntries(k.map((x,i)=>[x,v[i]]))};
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

const tint=(im,c)=>{const q=canvas(im.naturalWidth,im.naturalHeight),g=q.getContext('2d');g.drawImage(im,0,0);g.globalCompositeOperation='source-in';g.fillStyle=c;g.fillRect(0,0,q.width,q.height);q.naturalWidth=q.width;q.naturalHeight=q.height;return q};   // white lettering in another colour
const bullPair=(g,I,x,y,w,h,o={})=>{fit(g,o.white?I.bullsW:I.bulls,x,y,w,h*0.60);fit(g,tint(I.rb,o.c||'#e01c2b'),x+w*0.04,y+h*0.66,w*0.92,h*0.34)};   // bulls over the lettering

const slotsP=new Map(),slots=K=>{const f=`slots${K.slots?'_'+K.slots:''}.json`;if(!slotsP.has(f))slotsP.set(f,fetch(DIR+f).then(r=>r.json()));return slotsP.get(f)};
// logos of the Red Bull suit: the bulls and team lettering stay, every other sponsor is one of the game's own
function redbullSuit({on,T},L,I,last,num){
  const red='#e01c2b',yel='#fdc010',ink='#131b33',B=(n,f)=>on(n,(x,y,w,h)=>f(x+w*0.03,y+h*0.05,w*0.94,h*0.9)),oval=(g,t,x,y,w,h,o)=>{g.fillStyle=yel;g.beginPath();g.ellipse(x+w/2,y+h/2,w/2,h/2,0,0,7);g.fill();g.strokeStyle=red;g.lineWidth=h*0.05;g.beginPath();g.ellipse(x+w/2,y+h/2,w/2-h*0.09,h/2-h*0.09,0,0,7);g.stroke();word(g,t,x+w*0.13,y+h*0.28,w*0.74,h*0.44,{c:ink,...o})};
  B('title',(x,y,w,h,g=on.g)=>word(g,'KIRA VAULT',x,y,w,h,{f:'Eurostile,"Arial Black"',c:'#eef1f6',sx:1.42}));B('bulls',(x,y,w,h)=>fit(on.g,I.bulls,x,y,w,h));B('rb',(x,y,w,h)=>fit(on.g,tint(I.rb,red),x,y,w,h));B('collar',(x,y,w,h)=>bullPair(on.g,I,x,y,w,h));
  for(const n of['r1','l1'])B(n,(x,y,w,h)=>fit(on.g,I.icon,x,y,w,h));B('r2',(x,y,w,h)=>fit(on.g,I.lamara,x,y,w,h));T('r3','MINDSTRIKE',{i:1});B('l2',(x,y,w,h)=>oval(on.g,'SHANIX',x,y,w,h,{f:'Georgia'}));T('l3',"La' Mara",{f:'Arial',w:700});T('l4','MINDSTRIKE',{f:'Georgia',ls:0.06});
  on('beltL',(x,y,w,h)=>{flag(on.g,L.flag,x+4,y+h*0.2,h*0.95,h*0.6);word(on.g,(L.belt||last),x+h*1.2,y+h*0.2,w-h*1.3,h*0.6,{f:'Arial',ls:0.05,a:'l',w:700})});B('beltR',(x,y,w,h)=>word(on.g,'SHANIX',x,y+h*0.12,w,h*0.7,{f:'Georgia',ls:0.1}));
  T('backName',last,{f:'Arial',ls:0.1,w:700});B('backSp',(x,y,w,h)=>word(on.g,'KIRA VAULT',x,y,w,h,{f:'Eurostile,"Arial Black"',c:'#eef1f6',sx:1.1}));
  for(const s of'LR'){on('arm'+s,(x,y,w,h)=>{const g=on.g,q=h/5,r=(i,f)=>f(x+4,y+i*q+q*0.13,w-8,q*0.74);r(0,(a,b,c,d)=>fit(g,I.icon,a,b,c,d));r(1,(a,b,c,d)=>word(g,"La' Mara",a,b,c,d,{f:'Arial',w:700}));
      r(2,(a,b,c,d)=>{g.fillStyle=yel;g.fillRect(a,b,c,d);word(g,'MINDSTRIKE',a+6,b+d*0.2,c-12,d*0.6,{i:1,c:red})});r(3,(a,b,c,d)=>oval(g,'SHANIX',a,b,c,d,{f:'Georgia'}));r(4,(a,b,c,d)=>word(g,'KIRA VAULT',a,b,c,d,{i:1}))});
    on('fore'+s,(x,y,w,h)=>{const g=on.g,im=I.bulls,k=im.naturalWidth/2,sx=s==='L'?k:0;g.save();g.beginPath();g.rect(x,y,w,h);g.clip();const H=w*0.98*im.naturalHeight/k;g.drawImage(im,sx,0,k,im.naturalHeight,x+w*0.01,y+(h-H)/2,w*0.98,H);g.restore()});
    T('shoulder'+s,num,{i:1,c:'#4c5a7c'},0.16,0.2);T('shin'+s,'SHANIX',{f:'Georgia',ls:0.1,c:'#cfd5e2'});T('leg'+s,s==='R'?'KIRA VAULT':'MINDSTRIKE',{f:'Eurostile,"Arial Black"',c:'#dfe4ee',ls:0.02},0.02,0.12)}}
export async function suitAtlas(L,size=2048){
  const[S,I]=await Promise.all([slots(L.kit),logos(L.kit)]),c=canvas(size,size),g=c.getContext('2d'),K=L.kit,last=L.d.name.split(' ').pop().toUpperCase(),num=String(L.d.num);
  g.scale(size/S.size,size/S.size);const on=(n,f)=>{const[x,y,w,h]=S.slots[n];g.save();g.beginPath();g.rect(x,y,w,h);g.clip();f(x,y,w,h);g.restore()};
  const T=(n,t,o={},px=0.04,py=0.1)=>on(n,(x,y,w,h)=>word(g,t,x+w*px,y+h*py,w*(1-2*px),h*(1-2*py),o)),team=(n,c='#fff',px=0.02,py=0.08)=>on(n,(x,y,w,h)=>mark(g,K.team,x+w*px,y+h*py,w*(1-2*px),h*(1-2*py),c)),gold={f:'Georgia',ls:0.12,c:'#e8c15a'};
  if(K.slots==='redbull'){on.g=g;redbullSuit({on,T},L,I,last,num);return toTex(c)}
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
export async function capBadge(L){const c=canvas(256,256),g=c.getContext('2d');g.fillStyle=L.kit.cap[0];g.fillRect(0,0,256,256);if(L.kit.slots==='redbull'){bullPair(g,await logos(L.kit),12,48,232,160);return toTex(c)}mark(g,L.kit.logo,22,40,212,112);mark(g,L.kit.team,34,182,188,34);return toTex(c)}   // team logo over team name
export const preload=L=>{slots(L.kit);logos(L.kit);[`suit_${L.kit.suit}.png`,`boots_${L.kit.bootMask}.png`].forEach(f=>tex(DIR+f));tex(`${DIR}${L.face}_skin.webp`,true);tex(`${DIR}${L.face}_orm.webp`);tex(`${DIR}eye_${L.eyes}.webp`,true)};   // start every download at once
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
  // black-navy shell with glowing orange-red bands: thin red lines round the crown, dark brow plate, band sweeping back from the visor with a
  // yellow panel at the pivot, orange chin bar under the visor over a dark chin
  braise(S,L,I){const{g,W,X,Y,art,span}=S,shape=shaper(S),vis=visorRim(S),ink='#11131d',fire='#ee3f26',yel='#fbb51a',pale='#e9e4e2',last=L.d.name.split(' ').pop().toUpperCase(),ring=(el,col,lw)=>{g.fillStyle=col;g.fillRect(0,Y(el)-lw*W/720,W,lw*W/360)};
    span(ink,()=>[[-180,180]]);ring(58,fire,0.7);ring(47,fire,0.45);
    g.lineJoin='round';g.strokeStyle='#5b5f6b';g.lineWidth=1.1*W/360;for(const s of[1,-1])for(const a of[28,78,128]){g.beginPath();[[a,62],[a+13,70],[a+26,62]].forEach(([q,e],i)=>g[i?'lineTo':'moveTo'](X(s*q),Y(e)));g.closePath();g.stroke()}
    // upper band and the block beside the brow plate
    shape([[31,41],[70,42],[120,37],[180,34],[180,24],[126,26],[96,33],[72,33],[56,28],[52,17],[29,17]],fire,pale,0.45);shape([[30,33.5],[62,35],[62,34],[30,32.5]],ink);
    // yellow panel at the pivot, dark window and red block behind it
    shape([[74,27],[96,29],[106,20],[107,2],[98,-9],[82,-7],[82,8],[74,16]],yel);shape([[112,22],[142,20],[134,-6],[110,-7],[114,8]],fire);
    // chin: orange bar under the visor, side block, dark chin with pale edges
    shape([[0,-11],[56,-11],[64,-21],[40,-28],[22,-26],[16,-30],[0,-30]],fire);shape([[56,-22],[74,-20],[80,-44],[54,-46],[42,-31]],fire,pale,0.45);
    shape([[84,-26],[176,-29],[176,-32],[86,-30]],fire);shape([[90,-38],[176,-40],[176,-41.5],[90,-39.5]],pale);
    g.beginPath();[[-11,-12],[11,-12],[7,-27],[-7,-27]].forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(a),Y(e)));g.closePath();g.fillStyle='#c22c18';g.fill();g.strokeStyle=pale;g.lineWidth=0.4*W/360;g.stroke();g.fillStyle='#07080c';g.beginPath();g.ellipse(X(0),Y(-20),W*0.006,W*0.004,0,0,7);g.fill();
    // brow plate
    g.beginPath();[[-31,56],[31,56],[27,17],[-27,17]].forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(a),Y(e)));g.closePath();g.fillStyle='#151826';g.fill();g.strokeStyle=fire;g.lineWidth=0.6*W/360;g.stroke();
    vis(1.6,'#07080c',5);
    // logos
    art(0,37,40,27,(x,y,w,h)=>bullPair(g,I,x,y,w,h,{c:fire}));art(0,-35,13,9,(x,y,w,h)=>fit(g,I.icon,x,y,w,h));art(0,-43,38,5.5,(x,y,w,h)=>word(g,'KIRA VAULT',x,y,w,h,{c:'#f2f3f6'}));
    for(const s of[-1,1]){art(s*112,-17,48,13,(x,y,w,h)=>fit(g,tint(I.rb,fire),x,y,w,h));art(s*64,-35,16,7,(x,y,w,h)=>word(g,'KV',x,y,w,h,{i:1,c:'#fff'}));art(s*100,50,44,7,(x,y,w,h)=>word(g,'MINDSTRIKE',x,y,w,h,{i:1,c:'#e9ebf0'}))}
    art(180,8,44,24,(x,y,w,h)=>word(g,String(L.d.num),x,y,w,h,{i:1,c:'#fff',e:fire,ew:0.12}));art(180,42,44,8,(x,y,w,h)=>word(g,last,x,y,w,h,{f:'Arial',ls:0.08,c:'#fff'}));art(180,-14,60,14,(x,y,w,h)=>fit(g,I.bulls,x,y,w,h))},
  // white shell with a red crown and silver line work, white logo plate on the brow, blue sweep round the visor with a yellow panel at
  // the pivot, team lettering low on the sides, white chin between two red blocks
  leeuw(S,L,I){const{g,W,H,X,Y,art,span}=S,shape=shaper(S),vis=visorRim(S),red='#d3141f',blue='#1b3a94',navy='#17245a',white='#f5f6f8',yel='#fbbf10',silver='#d9dde4',num=String(L.d.num),last=L.d.name.split(' ').pop().toUpperCase(),line=(el,col,lw,a0=-180,a1=180)=>{g.fillStyle=col;g.fillRect(X(a0),Y(el)-lw*W/720,X(a1)-X(a0),lw*W/360)};
    g.fillStyle=white;g.fillRect(0,0,W,H);
    // crown
    span(red,el=>el>55?[[-180,180]]:null);line(55,navy,0.7);line(52.6,red,0.7);
    g.lineJoin='round';for(const s of[1,-1])for(const p of[[[24,57],[24,64],[52,66],[52,72],[20,74]],[[70,57],[70,68],[104,68],[104,60],[132,60],[132,72],[160,73]],[[150,57],[150,65],[176,66]]])for(const[c,lw]of[[navy,2.6],[silver,1.7]]){g.strokeStyle=c;g.lineWidth=lw*W/360;g.beginPath();p.forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(s*a),Y(e)));g.stroke()}
    // blue sweep: over the visor, round the sides and back
    shape([[0,30],[60,31],[110,33],[180,33],[180,-23],[120,-23],[84,-19],[66,-12],[0,-12]],blue);line(33.8,navy,0.6);line(36,navy,0.5);
    // yellow panel and the red one behind it
    shape([[68,30],[94,31],[104,24],[108,8],[104,-4],[84,-6],[82,4],[74,14],[68,20]],yel);shape([[108,30],[130,31],[126,-4],[108,-4],[112,8]],red);
    // lower side: white with navy pinstripes, red blocks beside the chin
    shape([[88,-29],[176,-31],[176,-30],[88,-28]],navy);shape([[92,-39],[176,-40],[176,-37],[92,-36]],blue);
    shape([[24,-10.5],[60,-10.5],[82,-44],[78,-50],[48,-50]],red);shape([[60,-10.5],[63,-10.5],[85,-44],[82,-44]],navy);span('#10162c',el=>el<-51?[[-180,180]]:null);
    // brow plate
    g.beginPath();[[-31,54],[31,54],[27,17],[-27,17]].forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(a),Y(e)));g.closePath();g.fillStyle=white;g.fill();g.strokeStyle='#c9ced8';g.lineWidth=0.5*W/360;g.stroke();
    vis(1.6,'#07080c',5);g.fillStyle='#8b909a';for(const s of[-1,1]){g.beginPath();[[13,-25],[25,-20],[25,-26]].forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(s*a),Y(e)));g.fill()}g.fillStyle='#22262f';g.beginPath();g.ellipse(X(0),Y(-19),W*0.006,W*0.004,0,0,7);g.fill();
    // logos
    art(0,37,40,27,(x,y,w,h)=>bullPair(g,I,x,y,w,h,{white:1}));art(0,-29,15,10,(x,y,w,h)=>fit(g,I.icon,x,y,w,h));art(0,-38.5,38,5.5,(x,y,w,h)=>word(g,'KIRA VAULT',x,y,w,h,{c:'#14161c'}));
    for(const s of[-1,1]){art(s*62,44,44,8,(x,y,w,h)=>word(g,'MINDSTRIKE',x,y,w,h,{i:1,c:navy}));art(s*110,-14,48,13,(x,y,w,h)=>{const t=tint(I.rb,'#fff'),r=tint(I.rb,red);for(let i=0;i<16;i++)fit(g,t,x+Math.cos(i*0.393)*h*0.07,y+Math.sin(i*0.393)*h*0.07,w,h);fit(g,r,x,y,w,h)});art(s*68,-40,18,5,(x,y,w,h)=>word(g,'MINDSTRIKE',x,y,w,h,{c:white}))}
    art(180,12,44,26,(x,y,w,h)=>word(g,num,x,y,w,h,{i:1,c:white,e:navy,ew:0.12}));art(180,44,44,8,(x,y,w,h)=>word(g,last,x,y,w,h,{f:'Arial',ls:0.08,c:navy}));art(180,-12,60,14,(x,y,w,h)=>fit(g,I.bulls,x,y,w,h))},
};
export async function helmetArt(L,W=3072){const I=await logos(L.kit),S=sheet(W);ART[L.helmet](S,L,I);return toTex(S.c)}
// visor: tinted mirror with a dark sun strip carrying the team name (visor UVs: u across, v = 1 at the top)
export function visorArt(L){const c=canvas(1024,256),g=c.getContext('2d'),q=g.createLinearGradient(0,0,0,256);q.addColorStop(0.34,L.visor);q.addColorStop(1,'#0c1c44');g.fillStyle=q;g.fillRect(0,0,1024,256);
  g.fillStyle='#050608';g.fillRect(0,0,1024,92);if(L.strip){for(const[x,w]of[[300,60],[590,46],[700,14]]){g.fillStyle='rgba(90,160,200,0.30)';g.fillRect(x,92,w,164)}g.fillStyle=L.strip.c;g.fillRect(0,0,1024,92);for(const s of[0,1]){const x=s?850:0;g.fillStyle='#f4f5f8';g.beginPath();g.moveTo(x+(s?14:0),0);g.lineTo(x+(s?174:160),0);g.lineTo(x+174,92);g.lineTo(x,92);g.fill();flag(g,L.flag,x+(s?34:92),30,48,32);g.fillStyle='#07080c';g.fillRect(x?984:0,0,40,18)}word(g,L.strip.t,260,18,504,56,{f:'Eurostile,"Arial Black"'})}else mark(g,L.kit.team,322,26,380,42);return toTex(c)}
export async function dressHelmet(root,L,own,size){   // root: helmet_v2.glb scene or the seated driver; materials must already be this figure's own
  const art=await helmetArt(L,size),v=visorArt(L);own&&own.push(art,v);
  root.traverse(o=>{if(!o.isMesh)return;const m=o.material,n=m.name;if(n==='M_Helmet'||n==='Helmet'){m.map=art;m.color.set('#fff');m.roughness=0.22;m.needsUpdate=true}
    if(n==='M_HelmetVisor'||n==='Visor'){m.map=v;m.color.set('#fff');m.metalness=0.75;m.roughness=0.09;if(L.strip){const c=canvas(4,256),q=c.getContext('2d');q.fillStyle='#ff0';q.fillRect(0,0,4,92);q.fillStyle='#fff';q.fillRect(0,92,4,164);const t=toTex(c);t.colorSpace=THREE.NoColorSpace;own&&own.push(t);m.metalnessMap=t}m.needsUpdate=true}})}
